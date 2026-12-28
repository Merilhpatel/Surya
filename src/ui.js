/*
 * Home Solar Planner — main screen.
 *
 * All maths lives in calc.js and all state/format/share helpers in state.js.
 * All words live in src/text/en.js. This file only builds and updates the page.
 */
(function () {
  'use strict';

  var CFG = window.SolarConfig;
  var Calc = window.SolarCalc;
  var S = window.SolarState;
  var A = window.SolarAppliances;
  var T = window.SolarText.en;

  var F = {
    money: S.formatMoney,
    num: S.formatNumber,
    trim: S.formatTrim,
    kw: S.formatKw,
    date: S.formatDate
  };

  var ctx = {
    subsidyNotices: {
      conditions: T.sections.money.notices.conditions,
      paused: T.sections.money.notices.paused
    }
  };

  var THEME_KEY = 'homeSolarPlanner.theme';

  var state;
  var result;
  var storageOk = true;
  var restoreNote = false;
  var activeExplain = null;
  var steppers = [];
  var els = {};
  var lastAnswers = {};
  var firstRefresh = true;
  var toastTimer = null;
  var customDraft = { count: 1, watts: 100, hours: 1 };
  var selectedYear = null; // chosen in the 30-year chart/table; null follows payback year
  // Chart zoom: how many years are shown side by side. 0 = all 30 years.
  var ZOOM_WINDOWS = [30, 15, 10, 5, 3];
  var chartZoomIndex = 0;
  var chartWindowStart = 1;
  var nativeShareAvailable = !!(navigator.share && window.isSecureContext);

  /* ------------------------------------------------------------------ */
  /* Small DOM helpers                                                   */
  /* ------------------------------------------------------------------ */

  function h(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      for (var key in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, key)) continue;
        var val = attrs[key];
        if (val === null || val === undefined || val === false) continue;
        if (key === 'className') node.className = val;
        else if (key === 'text') node.textContent = val;
        else if (key === 'html') node.innerHTML = val; // static SVG only
        else if (key === 'checked' || key === 'disabled' || key === 'readOnly' || key === 'selected') node[key] = !!val;
        else if (key === 'on') {
          for (var ev in val) {
            if (Object.prototype.hasOwnProperty.call(val, ev)) node.addEventListener(ev, val[ev]);
          }
        } else if (key === 'value') node.value = val;
        else node.setAttribute(key, val === true ? '' : String(val));
      }
    }
    for (var i = 2; i < arguments.length; i++) addKid(node, arguments[i]);
    return node;
  }

  function addKid(node, kid) {
    if (kid === null || kid === undefined || kid === false) return;
    if (Array.isArray(kid)) { for (var i = 0; i < kid.length; i++) addKid(node, kid[i]); return; }
    if (kid.nodeType) { node.appendChild(kid); return; }
    node.appendChild(document.createTextNode(String(kid)));
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
    return node;
  }

  function byId(id) { return document.getElementById(id); }

  function setText(node, text) {
    if (node && node.textContent !== text) node.textContent = text;
  }

  function setHidden(node, hidden) {
    if (node && node.hidden !== !!hidden) node.hidden = !!hidden;
  }

  // Parts are short pieces of a sentence, some with a colour tone (for
  // example the money figure in "Ahead by Rs 500"). Plain pieces stay ink.
  function renderToneParts(node, parts) {
    if (!node) return;
    clear(node);
    parts.forEach(function (part) {
      if (!part || !part.text) return;
      if (part.tone) node.appendChild(h('span', { className: part.tone, text: part.text }));
      else node.appendChild(document.createTextNode(part.text));
    });
  }

  function syncPlainInput(node, value) {
    if (!node || document.activeElement === node) return;
    var next = value === null || value === undefined ? '' : String(value);
    if (node.value !== next) node.value = next;
  }

  function chevron() {
    return h('span', { className: 'chevron', 'aria-hidden': 'true' },
      h('span', { html: '<svg viewBox="0 0 24 24" focusable="false"><path d="M6 9.5l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path></svg>' })
    );
  }

  /* ------------------------------------------------------------------ */
  /* Icons for appliances (decorative, calm line drawings)               */
  /* ------------------------------------------------------------------ */

  var ICONS = {
    ledBulb: '<path d="M9 17h6M10 20h4M8.5 13.5A6 6 0 1 1 15.5 13.5c-.8.7-1.2 1.5-1.3 2.5h-4.4c-.1-1-.5-1.8-1.3-2.5Z"/>',
    ceilingFan: '<circle cx="12" cy="12" r="2.2"/><path d="M12 9.8c0-3 .8-5.3 2-5.3 1.6 0 2.2 2.4 1.2 4.3-.6 1.2-1.8 1.9-3.2 1.2M9.8 12c-3 0-5.3-.8-5.3-2 0-1.6 2.4-2.2 4.3-1.2 1.2.6 1.9 1.8 1.2 3.2M14.2 12c3 0 5.3.8 5.3 2 0 1.6-2.4 2.2-4.3 1.2-1.2-.6-1.9-1.8-1.2-3.2M12 14.2c0 3-.8 5.3-2 5.3-1.6 0-2.2-2.4-1.2-4.3.6-1.2 1.8-1.9 3.2-1.2"/>',
    fridge: '<rect x="6.5" y="3" width="11" height="18" rx="2"/><path d="M6.5 10h11M9.5 6.5v1.5M9.5 13v2"/>',
    ac15Ton: '<rect x="3.5" y="5.5" width="17" height="7" rx="2"/><path d="M7 9.5h10M8 16c.4 1.2.4 2.2 0 3.2M12 16c.4 1.2.4 2.2 0 3.2M16 16c.4 1.2.4 2.2 0 3.2"/>',
    geyser: '<rect x="7" y="3" width="10" height="18" rx="4"/><path d="M10 8c1.3 1.1 2.7 1.1 4 0M10 12c1.3 1.1 2.7 1.1 4 0M12 3V1.5"/>',
    washingMachine: '<rect x="4.5" y="3" width="15" height="18" rx="2"/><circle cx="12" cy="13" r="4"/><path d="M7.5 6.5h1M15.5 6.5h1M10 13c1.3 1.2 2.7 1.2 4 0"/>',
    waterPump: '<path d="M4 14h6l2-4h5v8h-5l-2-4M17 10V6h3M9 19c0 1.2-1 2-2 2s-2-.8-2-2 2-3 2-3 2 1.8 2 3Z"/>',
    inductionCooktop: '<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><circle cx="8.5" cy="10" r="2"/><circle cx="15.5" cy="14" r="2"/><path d="M15.5 7v5M8.5 13v4"/>',
    tv: '<rect x="3" y="5" width="18" height="11.5" rx="2"/><path d="M8.5 20h7M12 16.5V20"/>',
    laptop: '<rect x="5" y="5" width="14" height="9.5" rx="1.5"/><path d="M3 17.5h18l-1.5 2h-15Z"/>',
    mixerGrinder: '<path d="M9 3h6l-1 9h-4L9 3ZM8 15h8l1.5 6h-11L8 15ZM7 12h10"/><path d="M12 6v3"/>',
    phoneCharging: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M12.5 6l-2 4h3l-2 4M10.5 19h3"/>',
    wifiRouter: '<rect x="4" y="12" width="16" height="7" rx="2"/><path d="M7.5 16h.01M11 16h.01M8 8.5a6 6 0 0 1 8 0M5.5 6a9.5 9.5 0 0 1 13 0"/>',
    airCooler: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8 7h8M8 11c1.5 1.2 2.7 1.2 4 0s2.5-1.2 4 0M8 16h8"/>',
    microwave: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><rect x="6" y="8.5" width="8" height="7" rx="1"/><path d="M17.5 9v.01M17.5 12v.01M17.5 15v.01"/>',
    iron: '<path d="M4 16.5h15l1-5c.2-1.8-1-3.5-3-3.5H10c-3 0-5.2 3-6 8.5ZM4 19h16M9 8V6h4"/>',
    roomHeater: '<rect x="4" y="10" width="16" height="9" rx="2"/><path d="M8 7c0-1 .8-1.5.8-2.5S8 3 8 3M12 7c0-1 .8-1.5.8-2.5S12 3 12 3M16 7c0-1 .8-1.5.8-2.5S16 3 16 3M8 13v3M12 13v3M16 13v3"/>',
    desktopPc: '<rect x="3.5" y="4.5" width="17" height="11" rx="2"/><path d="M9 20h6M12 15.5V20"/>'
  };

  function iconSvg(id) {
    var body = ICONS[id] || '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12h8M12 8v8"/>';
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + body + '</g></svg>';
  }

  /* ------------------------------------------------------------------ */
  /* Number stepper: typed box with minus and plus buttons               */
  /* ------------------------------------------------------------------ */

  function parseNumberText(text) {
    var cleaned = String(text).replace(/,/g, '').replace(/\u2212/g, '-').trim();
    if (cleaned === '' || cleaned === '-' || cleaned === '.') return null;
    var n = Number(cleaned);
    return isFinite(n) ? n : null;
  }

  function roundStep(value, decimals) {
    var factor = Math.pow(10, decimals || 0);
    return Math.round(value * factor) / factor;
  }

  function formatInputValue(value, decimals) {
    if (value === null || value === undefined) return '';
    return S.formatTrim(value, decimals === undefined ? 2 : decimals);
  }

  // opts: get, set, step, min, max, decimals, unit, placeholder, small,
  //       ariaLabel, blank, blankFrom, group, prefix, tone. set() must only
  //       change state; the stepper calls changed() itself. tone is a colour
  //       class (metric-money, metric-power, unit-used...) for the number and
  //       its unit, so every number keeps the colour of its kind.
  function makeStepper(opts) {
    var input = h('input', {
      type: 'text',
      inputmode: opts.decimals > 0 ? 'decimal' : 'numeric',
      autocomplete: 'off',
      'aria-label': opts.ariaLabel,
      placeholder: opts.placeholder || ''
    });
    input.value = formatInputValue(opts.get(), opts.decimals);
    var minus = h('button', { type: 'button', className: 'step-btn', 'aria-label': T.a11y.minus, tabindex: '-1', text: '\u2212' });
    var plus = h('button', { type: 'button', className: 'step-btn', 'aria-label': T.a11y.plus, tabindex: '-1', text: '+' });
    // Minus, the box and plus sit inside one fused control so they read as a
    // single field.
    var tone = opts.tone ? ' ' + opts.tone : '';
    var box = h('div', { className: 'stepper-box' + (opts.moneyClass ? ' is-money' : '') + tone },
      minus, input, opts.unit ? h('span', { className: 'stepper-unit' + tone, text: opts.unit }) : null, plus);
    var wrap = h('div', { className: 'stepper' + (opts.small ? ' stepper-sm' : '') }, box);

    function nudge(dir) {
      var cur = parseNumberText(input.value);
      if (cur === null) {
        if (typeof opts.blankFrom === 'function') cur = opts.blankFrom();
        else if (opts.blankFrom !== undefined) cur = opts.blankFrom;
        else if (opts.min !== undefined && opts.min !== null) cur = opts.min;
        else cur = 0;
      }
      var next = cur + dir * opts.step;
      if (opts.min !== undefined && opts.min !== null) next = Math.max(opts.min, next);
      if (opts.max !== undefined && opts.max !== null) next = Math.min(opts.max, next);
      next = roundStep(next, opts.decimals || 0);
      opts.set(next);
      changed();
      // The box may still be focused from typing, so show the new value now.
      var shown = formatInputValue(opts.get(), opts.decimals);
      if (input.value !== shown) input.value = shown;
    }

    function handleTyped() {
      var raw = input.value;
      if (raw.trim() === '') {
        if (opts.blank) { opts.set(null); changed({ skipEl: input }); }
        return;
      }
      var v = parseNumberText(raw);
      if (v === null) return;
      if (opts.min !== undefined && opts.min !== null) v = Math.max(opts.min, v);
      if (opts.max !== undefined && opts.max !== null) v = Math.min(opts.max, v);
      v = roundStep(v, opts.decimals || 0);
      opts.set(v);
      changed({ skipEl: input });
    }

    minus.addEventListener('click', function () { nudge(-1); });
    plus.addEventListener('click', function () { nudge(1); });
    input.addEventListener('input', handleTyped);
    input.addEventListener('blur', function () { changed(); });

    var entry = {
      group: opts.group || 'main',
      refresh: function (skipEl) {
        if (document.activeElement === input || input === skipEl) return;
        var next = formatInputValue(opts.get(), opts.decimals);
        if (input.value !== next) input.value = next;
      }
    };
    steppers.push(entry);
    return { node: wrap, input: input, minus: minus, plus: plus, entry: entry };
  }

  function clearStepperGroup(group) {
    steppers = steppers.filter(function (s) { return s.group !== group; });
  }

  function bindTextInput(input, setter, opts) {
    opts = opts || {};
    input.addEventListener('input', function () {
      var value = opts.maxLength ? input.value.slice(0, opts.maxLength) : input.value;
      setter(value);
      changed({ skipEl: input });
    });
    input.addEventListener('blur', function () { changed(); });
    return input;
  }

  function field(labelText, control, helpText, extra) {
    return h('div', { className: 'field' },
      h('label', { className: 'field-label', text: labelText }),
      control,
      helpText ? h('p', { className: 'field-help', text: helpText }) : null,
      extra || null
    );
  }

  // Like field(), but wires label[for] to an input id.
  function labeledField(id, labelText, control, helpText) {
    return h('div', { className: 'field' },
      h('label', { className: 'field-label', for: id, text: labelText }),
      control,
      helpText ? h('p', { className: 'field-help', text: helpText }) : null
    );
  }

  /* ------------------------------------------------------------------ */
  /* App state, saving, shared links, theme                              */
  /* ------------------------------------------------------------------ */

  function readSavedState() {
    try {
      var raw = window.localStorage.getItem(S.STORE_KEY);
      if (!raw) return null;
      return S.sanitizeState(JSON.parse(raw));
    } catch (err) {
      storageOk = false;
      return null;
    }
  }

  function resolveInitialState() {
    var shared = null;
    try { shared = S.readPlanFromHash(window.location.hash); } catch (err) { shared = null; }
    var saved = shared ? null : readSavedState();
    if (shared) {
      state = shared;
      restoreNote = true;
    } else if (saved) {
      state = saved;
    } else {
      state = S.createInitialState();
    }
    if (!shared && saved && !storageOk) state = S.createInitialState();
    var storedTheme = null;
    try { storedTheme = window.localStorage.getItem(THEME_KEY); } catch (err) { storedTheme = null; }
    if (storedTheme === 'light' || storedTheme === 'dark' || storedTheme === 'auto') {
      state.ui.theme = storedTheme;
    }
  }

  function writeStorage() {
    try {
      window.localStorage.setItem(S.STORE_KEY, JSON.stringify(state));
      storageOk = true;
    } catch (err) {
      storageOk = false;
    }
  }

  function persist() {
    if (window.location.hash) {
      try { window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch (err) { /* ignore */ }
    }
    if (restoreNote) {
      restoreNote = false;
      setHidden(byId('restoreNote'), true);
    }
    writeStorage();
  }

  function applyTheme() {
    var rootEl = document.documentElement;
    if (state.ui.theme === 'auto') rootEl.removeAttribute('data-theme');
    else rootEl.setAttribute('data-theme', state.ui.theme);
    var effective = effectiveTheme();
    var label = byId('themeLabel');
    var btn = byId('themeToggle');
    if (label) label.textContent = effective === 'dark' ? T.a11y.themeToLight : T.a11y.themeToDark;
    if (btn) btn.setAttribute('aria-label', effective === 'dark' ? T.a11y.themeToLight : T.a11y.themeToDark);
  }

  function effectiveTheme() {
    if (state.ui.theme === 'light' || state.ui.theme === 'dark') return state.ui.theme;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function toggleTheme() {
    var next = effectiveTheme() === 'dark' ? 'light' : 'dark';
    state.ui.theme = next;
    try { window.localStorage.setItem(THEME_KEY, next); } catch (err) { /* ignore */ }
    applyTheme();
    writeStorage();
  }

  function recalc() {
    result = Calc.calculate(state.inputs);
  }

  // Every edit on screen goes through here.
  function changed(opts) {
    opts = opts || {};
    S.syncUnits(state);
    recalc();
    persist();
    refresh(opts);
  }

  /* ------------------------------------------------------------------ */
  /* Pinned answer and explanations                                      */
  /* ------------------------------------------------------------------ */

  function paybackShort(p) {
    if (p.years === null) return T.pinned.paybackNone;
    if (p.years === 0) return T.pinned.paybackNow;
    return T.pinned.paybackValue(p.years, F);
  }

  function flashIfChanged(node, nextText) {
    if (!node) return;
    var key = node.id;
    var prev = lastAnswers[key];
    if (node.textContent !== nextText) node.textContent = nextText;
    if (!firstRefresh && prev !== undefined && prev !== nextText) {
      node.classList.remove('value-changed');
      // Restart the small highlight so a change is easy to notice.
      void node.offsetWidth;
      node.classList.add('value-changed');
    }
    lastAnswers[key] = nextText;
  }

  // Long amounts (like ₹1,50,000) shrink a little so all three answers fit
  // on a narrow phone without spilling out of their columns.
  function fitAnswerValues() {
    ['ansSaving', 'ansPay', 'ansPayback'].forEach(function (id) {
      var node = byId(id);
      if (!node) return;
      node.style.fontSize = '';
      var parent = node.parentElement;
      var avail = parent ? parent.clientWidth - 12 : node.clientWidth;
      if (avail > 0 && node.scrollWidth > avail + 0.5) {
        var base = parseFloat(window.getComputedStyle(node).fontSize) || 22;
        var size = Math.max(12.5, Math.floor(base * (avail / node.scrollWidth) * 10) / 10 - 0.4);
        node.style.fontSize = size + 'px';
      }
    });
  }

  function refreshPinned() {
    var r = result;
    var y1 = r.years[0];
    var cost = r.cost;

    renderToneParts(byId('answerHeadline'), T.pinned.headlineParts(r));

    flashIfChanged(byId('ansSaving'), F.money(y1.saving));
    var savingNode = byId('ansSaving');
    if (savingNode) savingNode.classList.toggle('is-negative', y1.saving < 0);
    flashIfChanged(byId('ansPay'), F.money(cost.netCost));
    flashIfChanged(byId('ansPayback'), paybackShort(r.payback));
    fitAnswerValues();

    var savingNote = byId('ansSavingNote');
    var savingNoteText = y1.exportCreditAmount > 0 ? T.pinned.creditNote : '';
    setText(savingNote, savingNoteText);
    setHidden(savingNote, !savingNoteText);

    var payNote = byId('ansPayNote');
    var estimate = cost.isEstimate && r.size.panels > 0;
    var missingBattery = !!(r.battery && cost.batteryPriceMissing);
    var payNoteText = estimate && missingBattery
      ? T.pinned.estimateAndBatteryNote
      : estimate ? T.pinned.estimateNote
        : missingBattery ? T.pinned.batteryMissingNote : '';
    setText(payNote, payNoteText);
    setHidden(payNote, !payNoteText);

    setHidden(byId('ansPaybackNote'), true);

    var topics = ['size', 'saving', 'pay', 'payback'];
    var buttons = {
      size: byId('answerHeadline'),
      saving: byId('ansSavingBtn'),
      pay: byId('ansPayBtn'),
      payback: byId('ansPaybackBtn')
    };
    topics.forEach(function (topic) {
      var btn = buttons[topic];
      if (btn) btn.setAttribute('aria-expanded', activeExplain === topic ? 'true' : 'false');
    });
    refreshExplain();
  }

  function refreshExplain() {
    var box = byId('explainBox');
    if (!box) return;
    if (!activeExplain) {
      setHidden(box, true);
      return;
    }
    var fn = T.explain[activeExplain];
    setText(byId('explainTitle'), T.explain.titles[activeExplain]);
    setText(byId('explainText'), fn ? fn(result, F) : '');
    setHidden(box, false);
  }

  function setExplain(topic) {
    activeExplain = activeExplain === topic ? null : topic;
    refreshPinned();
    updatePinnedHeight();
  }

  function updatePinnedHeight() {
    var pinned = byId('pinned');
    if (pinned) document.documentElement.style.setProperty('--pinned-h', pinned.offsetHeight + 'px');
    if (result) fitAnswerValues();
  }

  /* ------------------------------------------------------------------ */
  /* Foldable sections                                                   */
  /* ------------------------------------------------------------------ */

  var SECTION_ORDER = ['use', 'panels', 'connection', 'money', 'fineTune', 'thirty', 'details', 'share'];
  var SECTION_TEXT = {
    use: T.sections.use,
    panels: T.sections.panels,
    connection: T.sections.connection,
    money: T.sections.money,
    fineTune: T.sections.fineTune,
    thirty: T.sections.thirty,
    details: T.details,
    share: T.share
  };
  var BUILDERS = {};

  function addFold(key, builder) {
    var text = SECTION_TEXT[key];
    var isOpen = state.ui.open[key] !== false;
    var body = h('div', { className: 'fold-body', id: 'body-' + key });
    var head = h('button', {
      type: 'button', className: 'fold-head', id: 'head-' + key,
      'aria-expanded': isOpen ? 'true' : 'false', 'aria-controls': 'body-' + key
    },
      h('span', { className: 'fold-head-copy' },
        h('span', { className: 'fold-title', text: text.title }),
        h('span', { className: 'fold-hint', text: text.hint })
      ),
      chevron()
    );
    var section = h('section', { className: 'fold', id: 'sec-' + key, 'data-key': key }, head, body);
    body.hidden = !isOpen;
    head.addEventListener('click', function () {
      var open = head.getAttribute('aria-expanded') === 'true';
      setFoldOpen(key, !open);
    });
    builder(body);
    els['fold-' + key] = { section: section, head: head, body: body };
    byId('sections').appendChild(section);
  }

  function setFoldOpen(key, open, skipSave) {
    var fold = els['fold-' + key];
    if (!fold) return;
    state.ui.open[key] = open;
    fold.head.setAttribute('aria-expanded', open ? 'true' : 'false');
    fold.body.hidden = !open;
    if (!skipSave) writeStorage();
  }

  function buildAll() {
    S.syncUnits(state);
    recalc();
    var sections = byId('sections');
    clear(sections);
    steppers = [];
    els = {};
    selectedYear = null;
    chartZoomIndex = 0;
    chartWindowStart = 1;
    SECTION_ORDER.forEach(function (key) {
      if (BUILDERS[key]) addFold(key, BUILDERS[key]);
    });
    refresh({ initial: true });
  }

  function jumpTo(key) {
    activeExplain = null;
    refreshPinned();
    setFoldOpen(key, true);
    var fold = els['fold-' + key];
    if (!fold) return;
    updatePinnedHeight();
    window.requestAnimationFrame(function () {
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      fold.section.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Section 1: Electricity use                                          */
  /* ------------------------------------------------------------------ */

  function applianceName(item) {
    if (item.custom) return item.name || T.sections.use.customFallback;
    return T.applianceNames[item.id] || item.id;
  }

  function isStarterAppliance(id) {
    for (var i = 0; i < A.DEFAULT_ITEMS.length; i++) {
      if (A.DEFAULT_ITEMS[i].id === id) return true;
    }
    return false;
  }

  BUILDERS.use = function (body) {
    var modeButtons = {};
    var seg = h('div', { className: 'segmented', role: 'group', 'aria-label': T.sections.use.modeLabel });
    ['units', 'rupees', 'appliances'].forEach(function (mode) {
      var btn = h('button', { type: 'button', text: T.sections.use.modes[mode], 'data-mode': mode });
      btn.addEventListener('click', function () {
        if (state.ui.useMode === mode) return;
        S.setUseMode(state, mode);
        changed();
      });
      modeButtons[mode] = btn;
      seg.appendChild(btn);
    });
    els.useModeButtons = modeButtons;
    body.appendChild(seg);

    /* Units panel */
    var unitsStepper = makeStepper({
      group: 'use', ariaLabel: T.sections.use.unitsLabel, unit: T.units.units, tone: 'unit-used',
      get: function () { return state.inputs.monthlyUnits; },
      set: function (v) { state.inputs.monthlyUnits = v; },
      step: 10, min: 0, decimals: 1
    });
    els.unitsBillLine = h('p', { className: 'inline-value' });
    var unitsPanel = h('div', { id: 'useUnitsPanel' },
      labeledField('useUnitsInput', T.sections.use.unitsLabel, unitsStepper.node, T.sections.use.unitsHelp),
      els.unitsBillLine
    );
    unitsStepper.input.id = 'useUnitsInput';
    body.appendChild(unitsPanel);

    /* Rupee bill panel */
    var billStepper = makeStepper({
      group: 'use', ariaLabel: T.sections.use.billLabel, unit: '\u20B9', moneyClass: true, tone: 'metric-money',
      get: function () { return state.ui.billRupees === null ? 0 : state.ui.billRupees; },
      set: function (v) { state.ui.billRupees = v; S.syncUnits(state); },
      step: 100, min: 0, decimals: 0, blankFrom: 0
    });
    els.billHelp = h('p', { className: 'field-help' });
    var rupeesPanel = h('div', { id: 'useRupeesPanel', hidden: true },
      h('div', { className: 'field' },
        h('label', { className: 'field-label', for: 'useBillInput', text: T.sections.use.billLabel }),
        billStepper.node,
        els.billHelp
      )
    );
    billStepper.input.id = 'useBillInput';
    body.appendChild(rupeesPanel);

    /* Appliances panel */
    var applianceList = h('ul', { className: 'appliance-list', id: 'applianceList' });
    var quickAdd = h('div', { className: 'quick-row', id: 'quickAddRow' });
    var listError = h('p', { className: 'form-error', id: 'customError', hidden: true });
    var customName = h('input', { type: 'text', className: 'text-input', id: 'customName', maxlength: '60', placeholder: T.sections.use.customNamePlaceholder, autocomplete: 'off' });
    bindTextInput(customName, function (v) { customDraft.name = v; }, { maxLength: 60 });
    var customCount = makeStepper({
      group: 'customForm', small: true, ariaLabel: T.sections.use.count, tone: 'metric-count',
      get: function () { return customDraft.count; },
      set: function (v) { customDraft.count = Math.max(0, Math.round(v)); },
      step: 1, min: 0, decimals: 0
    });
    var customWatts = makeStepper({
      group: 'customForm', small: true, ariaLabel: T.sections.use.watts, unit: 'W', tone: 'metric-power',
      get: function () { return customDraft.watts; },
      set: function (v) { customDraft.watts = v; },
      step: 10, min: 0, decimals: 0
    });
    var customHours = makeStepper({
      group: 'customForm', small: true, ariaLabel: T.sections.use.hours, unit: 'h', tone: 'metric-time',
      get: function () { return customDraft.hours; },
      set: function (v) { customDraft.hours = v; },
      step: 0.5, min: 0, decimals: 1
    });
    function miniField(label, control) {
      return h('div', { className: 'mini-field' }, h('span', { className: 'mini-label', text: label }), control);
    }
    var addCustomBtn = h('button', { type: 'button', className: 'btn btn-soft', text: T.sections.use.addCustom });
    addCustomBtn.addEventListener('click', function () {
      var name = String(customDraft.name || '').trim();
      if (!name) {
        setText(listError, T.sections.use.customNameMissing);
        setHidden(listError, false);
        customName.focus();
        return;
      }
      setHidden(listError, true);
      var watts = Number(customDraft.watts);
      var hours = Number(customDraft.hours);
      var count = Number(customDraft.count);
      state.ui.appliances.push({
        id: 'custom-' + Date.now(),
        name: name,
        count: count > 0 ? count : 0,
        watts: watts > 0 ? watts : 0,
        hours: hours > 0 ? hours : 0,
        custom: true
      });
      customDraft = { name: '', count: 1, watts: 100, hours: 1 };
      customName.value = '';
      renderApplianceList();
      renderQuickAdd();
      changed();
    });
    var resetListBtn = h('button', { type: 'button', className: 'btn btn-ghost btn-sm', text: T.sections.use.resetList });
    resetListBtn.addEventListener('click', function () {
      S.resetAppliances(state);
      customDraft = { name: '', count: 1, watts: 100, hours: 1 };
      customName.value = '';
      setHidden(listError, true);
      renderApplianceList();
      renderQuickAdd();
      changed();
    });

    var customForm = h('div', { className: 'custom-form' },
      h('p', { className: 'block-title', text: T.sections.use.customTitle }),
      h('div', { className: 'field' },
        h('label', { className: 'field-label', for: 'customName', text: T.sections.use.customName }),
        customName
      ),
      h('div', { className: 'custom-row' },
        miniField(T.sections.use.count, customCount.node),
        miniField(T.sections.use.watts, customWatts.node),
        miniField(T.sections.use.hours, customHours.node)
      ),
      listError,
      h('div', { className: 'btn-row' }, addCustomBtn, resetListBtn)
    );

    els.totalPower = h('strong', { className: 'output-value metric-power' });
    els.totalDay = h('strong', { className: 'output-value unit-used' });
    els.totalMonth = h('strong', { className: 'output-value unit-used' });
    var applianceTotalsBox = h('div', { className: 'output-box' },
      h('p', { className: 'output-title', text: T.sections.use.totalsTitle }),
      h('div', { className: 'output-grid' },
        h('div', { className: 'output-item' }, h('span', { className: 'output-label', text: T.sections.use.totalPower }), els.totalPower),
        h('div', { className: 'output-item' }, h('span', { className: 'output-label', text: T.sections.use.totalDay }), els.totalDay),
        h('div', { className: 'output-item' }, h('span', { className: 'output-label', text: T.sections.use.totalMonth }), els.totalMonth)
      ),
      h('p', { className: 'field-help', text: T.sections.use.totalsHelp })
    );
    var appliancesPanel = h('div', { id: 'useAppliancesPanel', hidden: true },
      h('p', { className: 'intro-text', text: T.sections.use.appliancesIntro }),
      applianceList,
      h('p', { className: 'block-title', text: T.sections.use.quickAddTitle }),
      quickAdd,
      customForm,
      applianceTotalsBox
    );
    body.appendChild(appliancesPanel);

    els.usePanels = { units: unitsPanel, rupees: rupeesPanel, appliances: appliancesPanel };
    els.applianceList = applianceList;
    els.quickAdd = quickAdd;
    els.customName = customName;

    renderApplianceList();
    renderQuickAdd();
  };

  function renderApplianceList() {
    var list = els.applianceList;
    if (!list) return;
    var useText = T.sections.use;
    clearStepperGroup('appliances');
    clear(list);
    els.applianceUsageRows = [];
    if (!state.ui.appliances.length) {
      list.appendChild(h('li', { className: 'empty-note', text: useText.emptyList }));
      return;
    }
    state.ui.appliances.forEach(function (item, index) {
      var countStep = makeStepper({
        group: 'appliances', small: true, ariaLabel: useText.count, tone: 'metric-count',
        get: function () { return item.count; },
        set: function (v) { item.count = v; },
        step: 1, min: 0, decimals: 0
      });
      var wattsStep = makeStepper({
        group: 'appliances', small: true, ariaLabel: useText.watts, unit: 'W', tone: 'metric-power',
        get: function () { return item.watts; },
        set: function (v) { item.watts = v; },
        step: 10, min: 0, decimals: 0
      });
      var hoursStep = makeStepper({
        group: 'appliances', small: true, ariaLabel: useText.hours, unit: 'h', tone: 'metric-time',
        get: function () { return item.hours; },
        set: function (v) { item.hours = v; },
        step: 0.5, min: 0, decimals: 1
      });
      function mini(label, control) {
        return h('div', { className: 'mini-field' }, h('span', { className: 'mini-label', text: label }), control);
      }
      var removeBtn = h('button', { type: 'button', className: 'appliance-remove', text: useText.remove, 'aria-label': useText.remove + ': ' + applianceName(item) });
      removeBtn.addEventListener('click', function () {
        S.removeAppliance(state, index);
        renderApplianceList();
        renderQuickAdd();
        changed();
      });
      var head = h('div', { className: 'appliance-head' },
        h('span', { className: 'appliance-icon', html: iconSvg(item.id) }),
        h('span', { className: 'appliance-name', text: applianceName(item) }),
        removeBtn
      );

      // What this one appliance uses on its own: power, units a day and a month.
      var usagePower = h('strong', { className: 'usage-value metric-power' });
      var usageDay = h('strong', { className: 'usage-value unit-used' });
      var usageMonth = h('strong', { className: 'usage-value unit-used' });
      var usage = h('p', { className: 'appliance-usage' },
        h('span', { className: 'usage-item' },
          h('span', { className: 'usage-label', text: useText.usagePower }), ' ', usagePower),
        h('span', { className: 'usage-item' },
          h('span', { className: 'usage-label', text: useText.usageDay }), ' ', usageDay),
        h('span', { className: 'usage-item' },
          h('span', { className: 'usage-label', text: useText.usageMonth }), ' ', usageMonth)
      );
      // The row holds one slice of the appliance list (always the same item
      // object), so typing or tapping + and - updates its numbers in place.
      els.applianceUsageRows.push({
        item: item,
        power: usagePower,
        day: usageDay,
        month: usageMonth,
        node: usage
      });

      list.appendChild(h('li', { className: 'appliance', 'data-id': item.id },
        head,
        h('div', { className: 'appliance-controls' },
          mini(useText.count, countStep.node),
          mini(useText.watts, wattsStep.node),
          mini(useText.hours, hoursStep.node)
        ),
        usage
      ));
    });
    updateApplianceUsage();
  }

  // Each appliance row shows its own kW, units used a day and units used a
  // month, worked out by calc.js from its count, watts and hours.
  function updateApplianceUsage() {
    var rows = els.applianceUsageRows || [];
    var useText = T.sections.use;
    rows.forEach(function (row) {
      var usage = Calc.applianceUsage(row.item);
      setText(row.power, useText.usagePowerValue(usage.powerKw, F));
      setText(row.day, useText.usageDayValue(usage.unitsPerDay, F));
      setText(row.month, useText.usageMonthValue(usage.unitsPerMonth, F));
    });
  }

  function renderQuickAdd() {
    var row = els.quickAdd;
    if (!row) return;
    clear(row);
    function present(id) {
      return state.ui.appliances.some(function (item) { return item.id === id; });
    }
    function addChip(source) {
      var name = T.applianceNames[source.id] || source.id;
      var chip = h('button', { type: 'button', className: 'chip' },
        '+ ' + name + ' \u00B7 ',
        h('span', { className: 'metric-power', text: source.watts + ' W' }),
        ', ',
        h('span', { className: 'metric-time', text: source.hours + ' h' })
      );
      chip.addEventListener('click', function () {
        S.addQuickAppliance(state, source.id);
        renderApplianceList();
        renderQuickAdd();
        changed();
      });
      row.appendChild(chip);
    }
    var added = 0;
    A.QUICK_ADD_ITEMS.forEach(function (source) {
      if (present(source.id)) { added += 1; return; }
      addChip(source);
    });
    // A starter appliance that was removed can be put back from the same row.
    var missingStarters = 0;
    A.DEFAULT_ITEMS.forEach(function (source) {
      if (present(source.id)) return;
      missingStarters += 1;
      addChip(source);
    });
    if (added === A.QUICK_ADD_ITEMS.length && missingStarters === 0) {
      row.appendChild(h('span', { className: 'field-help', text: T.sections.use.allAdded }));
    }
  }

  function refreshUse() {
    var mode = state.ui.useMode;
    if (els.useModeButtons) {
      for (var key in els.useModeButtons) {
        els.useModeButtons[key].setAttribute('aria-pressed', key === mode ? 'true' : 'false');
      }
    }
    if (els.usePanels) {
      els.usePanels.units.hidden = mode !== 'units';
      els.usePanels.rupees.hidden = mode !== 'rupees';
      els.usePanels.appliances.hidden = mode !== 'appliances';
    }
    var monthly = result.monthly;
    if (els.unitsBillLine) {
      renderToneParts(els.unitsBillLine, T.sections.use.unitsBillLineParts(monthly.billWithoutSolar, F));
    }
    if (els.billHelp) {
      renderToneParts(els.billHelp, T.sections.use.billHelpParts(
        state.ui.useMode === 'rupees' ? result.inputs.monthlyUnits : 0,
        result.inputs.rate, F));
    }
    if (els.totalPower) {
      var totals = S.applianceTotalsFor(state);
      setText(els.totalPower, F.trim(totals.totalPowerKw, 2) + ' kW');
      setText(els.totalDay, F.trim(totals.unitsPerDay, 1) + ' units');
      setText(els.totalMonth, F.trim(totals.unitsPerMonth, 1) + ' units');
      updateApplianceUsage();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Section 2: Panels                                                   */
  /* ------------------------------------------------------------------ */

  BUILDERS.panels = function (body) {
    var countStepper = makeStepper({
      group: 'panels', ariaLabel: T.sections.panels.countLabel, unit: T.units.panels, tone: 'metric-count',
      get: function () { return state.inputs.panelsManual === null ? result.size.panels : state.inputs.panelsManual; },
      set: function (v) { state.inputs.panelsManual = Math.max(0, Math.round(v)); },
      step: 1, min: 0, decimals: 0
    });
    var countHelp = h('p', { className: 'field-help' });
    var suggestBtn = h('button', { type: 'button', className: 'btn btn-soft', id: 'suggestPanelsBtn', text: T.sections.panels.suggest });
    suggestBtn.addEventListener('click', function () {
      state.inputs.panelsManual = null;
      changed();
    });
    var countField = h('div', { className: 'field' },
      h('label', { className: 'field-label', for: 'panelsCountInput', text: T.sections.panels.countLabel }),
      countStepper.node,
      countHelp,
      h('div', { className: 'btn-row' }, suggestBtn)
    );
    countStepper.input.id = 'panelsCountInput';
    body.appendChild(countField);
    els.panelsCountHelp = countHelp;
    els.suggestPanelsBtn = suggestBtn;

    var wattsStepper = makeStepper({
      group: 'panels', ariaLabel: T.sections.panels.wattsLabel, unit: 'W', tone: 'metric-power',
      get: function () { return state.inputs.panelWatts; },
      set: function (v) { state.inputs.panelWatts = v; },
      step: 50, min: 50, decimals: 0
    });
    wattsStepper.input.id = 'panelsWattsInput';
    body.appendChild(labeledField('panelsWattsInput', T.sections.panels.wattsLabel, wattsStepper.node, T.sections.panels.wattsHelp));

    var effStepper = makeStepper({
      group: 'panels', ariaLabel: T.sections.panels.efficiencyLabel, unit: '%', tone: 'metric-percent',
      get: function () { return state.inputs.efficiencyPct; },
      set: function (v) { state.inputs.efficiencyPct = v; },
      step: 1, min: 10, max: 100, decimals: 1
    });
    effStepper.input.id = 'panelsEffInput';
    var effPicks = {};
    var effRow = h('div', { className: 'quick-row', role: 'group', 'aria-label': T.sections.panels.quickPickLabel });
    var quickDefs = [
      { value: CFG.defaults.efficiencyQuickPicksPct[0], label: T.sections.panels.quickPickMore },
      { value: CFG.defaults.efficiencyQuickPicksPct[1], label: T.sections.panels.quickPickLess }
    ];
    quickDefs.forEach(function (pick) {
      var chip = h('button', { type: 'button', className: 'chip', text: pick.label });
      chip.addEventListener('click', function () {
        state.inputs.efficiencyPct = pick.value;
        changed();
      });
      effPicks[pick.value] = chip;
      effRow.appendChild(chip);
    });
    var effField = h('div', { className: 'field' },
      h('label', { className: 'field-label', for: 'panelsEffInput', text: T.sections.panels.efficiencyLabel }),
      effStepper.node,
      h('p', { className: 'field-help', text: T.sections.panels.efficiencyHelp }),
      h('p', { className: 'field-help', text: T.sections.panels.quickPickLabel }),
      effRow
    );
    body.appendChild(effField);
    els.effPicks = effPicks;

    els.panelSystem = h('strong', { className: 'output-value metric-power' });
    els.panelRoof = h('strong', { className: 'output-value metric-area' });
    els.panelUnits = h('strong', { className: 'output-value unit-made' });
    els.panelCover = h('strong', { className: 'output-value metric-percent' });
    els.roofFitLine = h('p', { className: 'field-help', id: 'roofFitLine', hidden: true });
    body.appendChild(h('div', { className: 'output-box' },
      h('p', { className: 'output-title', text: T.sections.panels.summaryTitle }),
      h('div', { className: 'output-grid cols-2' },
        h('div', { className: 'output-item' }, h('span', { className: 'output-label', text: T.sections.panels.systemSize }), els.panelSystem),
        h('div', { className: 'output-item' }, h('span', { className: 'output-label', text: T.sections.panels.roofNeeded }), els.panelRoof),
        h('div', { className: 'output-item' }, h('span', { className: 'output-label', text: T.sections.panels.yearOne }), els.panelUnits),
        h('div', { className: 'output-item' }, h('span', { className: 'output-label', text: T.sections.panels.coverUse }), els.panelCover)
      ),
      els.roofFitLine
    ));

    /* One small picture: a day of sun at work */
    els.dayPicture = h('div', { className: 'day-picture', id: 'dayPicture' });
    body.appendChild(els.dayPicture);
  };

  function dayBarRow(label, units, percent, fillClass, toneClass) {
    var fill = h('span', { className: 'day-fill ' + fillClass });
    fill.style.width = Math.max(0, Math.min(100, percent)) + '%';
    return h('div', { className: 'day-row' },
      h('span', { className: 'day-row-label', text: label }),
      h('span', { className: 'day-track', 'aria-hidden': 'true' }, fill),
      h('span', { className: 'day-value' + (toneClass ? ' ' + toneClass : ''), text: F.trim(units, 1) + ' ' + T.units.units })
    );
  }

  function renderDayPicture() {
    var root = els.dayPicture;
    if (!root) return;
    clear(root);
    var m = result.monthly;
    var made = m.unitsMade / 30;
    var used = m.unitsUsed / 30;
    var sent = Math.max(made - used, 0);
    var bought = Math.max(used - made, 0);
    var scale = Math.max(made, used, 0.0001);
    root.appendChild(h('p', { className: 'day-title', text: T.picture.title }));
    root.appendChild(dayBarRow(T.picture.made, made, made / scale * 100, 'solar', 'unit-made'));
    root.appendChild(dayBarRow(T.picture.used, used, used / scale * 100, 'used', 'unit-used'));
    if (result.inputs.connection !== 'offgrid') {
      // Extra units sent to the grid were made by the panels; units bought
      // from the grid are used at home, so both keep the made/used colours.
      if (sent > 0) root.appendChild(dayBarRow(T.picture.toGrid, sent, sent / scale * 100, 'extra', 'unit-made'));
      else if (bought > 0) root.appendChild(dayBarRow(T.picture.fromGrid, bought, bought / scale * 100, 'from', 'unit-used'));
    }
    root.appendChild(h('p', { className: 'day-caption', text: T.picture.caption(result, F) }));
  }

  function refreshPanels() {
    var s = result.size;
    if (els.panelsCountHelp) {
      setText(els.panelsCountHelp, s.isPanelCountAuto
        ? T.sections.panels.countHelpAuto(s.panelsNeeded)
        : T.sections.panels.countHelpManual(s.panelsNeeded));
    }
    if (els.suggestPanelsBtn) {
      var auto = s.isPanelCountAuto;
      els.suggestPanelsBtn.disabled = auto;
      setText(els.suggestPanelsBtn, auto ? T.sections.panels.usingSuggested : T.sections.panels.suggest);
    }
    if (els.effPicks) {
      for (var key in els.effPicks) {
        els.effPicks[key].setAttribute('aria-pressed', Number(key) === Number(result.inputs.efficiencyPct) ? 'true' : 'false');
      }
    }
    if (els.panelSystem) {
      setText(els.panelSystem, F.kw(s.systemKw));
      setText(els.panelRoof, F.trim(s.roofAreaM2, 1) + ' m\u00B2');
      setText(els.panelUnits, F.trim(result.years[0].unitsPerMonth, 0) + ' units');
      setText(els.panelCover, Math.round(s.shareOfUseCovered * 100) + '%');
      if (s.roofLimitPanels !== null) {
        renderToneParts(els.roofFitLine, T.sections.panels.fitsRoofParts(s.roofLimitPanels));
        setHidden(els.roofFitLine, false);
      } else {
        setHidden(els.roofFitLine, true);
      }
    }
    renderDayPicture();
  }

  /* ------------------------------------------------------------------ */
  /* Section 3: Grid connection and power cuts                           */
  /* ------------------------------------------------------------------ */

  BUILDERS.connection = function (body) {
    var stateInput = h('input', {
      type: 'text', className: 'text-input', id: 'stateInput', list: 'statesList',
      maxlength: '60', autocomplete: 'off', placeholder: T.sections.connection.stateLabel
    });
    stateInput.value = state.inputs.state || '';
    bindTextInput(stateInput, function (v) { state.inputs.state = v; }, { maxLength: 60 });
    var dataList = h('datalist', { id: 'statesList' });
    T.states.forEach(function (name) { dataList.appendChild(h('option', { value: name })); });
    body.appendChild(labeledField('stateInput', T.sections.connection.stateLabel, stateInput, T.sections.connection.stateHelp));
    body.appendChild(dataList);
    els.stateInput = stateInput;

    var roofStepper = makeStepper({
      group: 'connection', ariaLabel: T.sections.connection.roofLabel, unit: 'm\u00B2', tone: 'metric-area',
      get: function () { return state.inputs.roofAreaM2; },
      set: function (v) { state.inputs.roofAreaM2 = v; },
      step: 5, min: 0, decimals: 1, blank: true, blankFrom: 0,
      placeholder: T.details.common.notEntered
    });
    roofStepper.input.id = 'roofInput';
    els.roofHelp = h('p', { className: 'field-help' });
    body.appendChild(h('div', { className: 'field' },
      h('label', { className: 'field-label', for: 'roofInput', text: T.sections.connection.roofLabel }),
      roofStepper.node, els.roofHelp));

    var loadStepper = makeStepper({
      group: 'connection', ariaLabel: T.sections.connection.loadLabel, unit: 'kW', tone: 'metric-power',
      get: function () { return state.inputs.approvedLoadKw; },
      set: function (v) { state.inputs.approvedLoadKw = v; },
      step: 0.5, min: 0, decimals: 2, blank: true, blankFrom: 0
    });
    loadStepper.input.id = 'loadInput';
    loadStepper.input.placeholder = T.details.common.notEntered;
    body.appendChild(labeledField('loadInput', T.sections.connection.loadLabel, loadStepper.node, T.sections.connection.loadHelp));

    body.appendChild(h('p', { className: 'block-title', text: T.sections.connection.connectionLabel }));
    var choices = h('div', { className: 'choices', role: 'radiogroup', 'aria-label': T.sections.connection.connectionLabel });
    ['grid', 'hybrid', 'offgrid'].forEach(function (conn) {
      var text = T.sections.connection.choices[conn];
      var input = h('input', {
        type: 'radio', name: 'connection', id: 'conn-' + conn, value: conn,
        checked: state.inputs.connection === conn
      });
      input.addEventListener('change', function () {
        if (!input.checked) return;
        state.inputs.connection = conn;
        changed();
        updatePinnedHeight();
      });
      choices.appendChild(h('label', { className: 'choice', for: 'conn-' + conn },
        input,
        h('span', { className: 'choice-body' },
          h('span', { className: 'choice-dot', 'aria-hidden': 'true' }),
          h('span', { className: 'choice-copy' },
            h('span', { className: 'choice-title', text: text.label }),
            h('span', { className: 'choice-short', text: text.short })
          )
        )
      ));
    });
    body.appendChild(choices);
    els.connNote = h('p', { className: 'choice-note' });
    body.appendChild(els.connNote);

    /* Battery inputs, shown only for the two battery choices */
    var typeButtons = {};
    var typeSeg = h('div', { className: 'segmented segmented-sm', role: 'group', 'aria-label': T.sections.connection.batteryType });
    [['lithium', T.sections.connection.typeLithium], ['leadAcid', T.sections.connection.typeLead]].forEach(function (pair) {
      var btn = h('button', { type: 'button', text: pair[1] });
      btn.addEventListener('click', function () {
        state.inputs.battery.type = pair[0];
        changed();
      });
      typeButtons[pair[0]] = btn;
      typeSeg.appendChild(btn);
    });
    els.typeButtons = typeButtons;

    var backupStepper = makeStepper({
      group: 'battery', ariaLabel: T.sections.connection.backupWatts, unit: 'W', tone: 'metric-power',
      get: function () { return state.inputs.battery.backupWatts; },
      set: function (v) { state.inputs.battery.backupWatts = v; },
      step: 100, min: 0, decimals: 0
    });
    backupStepper.input.id = 'backupWattsInput';
    var hoursStepper = makeStepper({
      group: 'battery', ariaLabel: T.sections.connection.backupHours, unit: 'h', tone: 'metric-time',
      get: function () { return state.inputs.battery.hours; },
      set: function (v) { state.inputs.battery.hours = v; },
      step: 1, min: 0, decimals: 1
    });
    hoursStepper.input.id = 'backupHoursInput';
    var priceStepper = makeStepper({
      group: 'battery', ariaLabel: T.sections.connection.batteryPrice, unit: '\u20B9', moneyClass: true, tone: 'metric-money',
      get: function () { return state.inputs.battery.price; },
      set: function (v) { state.inputs.battery.price = v; },
      step: 500, min: 0, decimals: 0, blank: true, blankFrom: 0,
      placeholder: T.sections.connection.batteryPricePlaceholder
    });
    priceStepper.input.id = 'batteryPriceInput';
    els.batteryMissingNote = h('p', { className: 'inline-value is-warn', text: T.sections.connection.batteryMissing, hidden: true });
    els.batteryPriceNote = h('p', { className: 'field-help' });

    els.batteryBackup = h('strong', { className: 'output-value' });
    els.batteryCapacity = h('strong', { className: 'output-value metric-power' });
    els.batteryAh = h('strong', { className: 'output-value metric-power' });

    var batteryPanel = h('div', { className: 'block', id: 'batteryPanel' },
      h('p', { className: 'block-title', text: T.sections.connection.batteryTitle }),
      labeledField('backupWattsInput', T.sections.connection.backupWatts, backupStepper.node, T.sections.connection.backupWattsHelp),
      labeledField('backupHoursInput', T.sections.connection.backupHours, hoursStepper.node, null),
      h('div', { className: 'field' },
        h('span', { className: 'field-label', text: T.sections.connection.batteryType }),
        typeSeg,
        h('p', { className: 'field-help', text: T.sections.connection.typeHelp })
      ),
      h('div', { className: 'field' },
        h('label', { className: 'field-label', for: 'batteryPriceInput', text: T.sections.connection.batteryPrice }),
        priceStepper.node,
        els.batteryPriceNote,
        els.batteryMissingNote
      ),
      h('div', { className: 'output-box' },
        h('p', { className: 'output-title', text: T.sections.connection.totalsTitle }),
        h('div', { className: 'output-grid' },
          h('div', { className: 'output-item' }, h('span', { className: 'output-label', text: T.sections.connection.backupSummary }), els.batteryBackup),
          h('div', { className: 'output-item' }, h('span', { className: 'output-label', text: T.sections.connection.capacity }), els.batteryCapacity),
          h('div', { className: 'output-item' }, h('span', { className: 'output-label', text: T.sections.connection.ah }), els.batteryAh)
        ),
        h('p', { className: 'field-help', text: T.sections.connection.savingNote })
      )
    );
    body.appendChild(batteryPanel);
    els.batteryPanel = batteryPanel;
  };

  function refreshConnection() {
    var conn = result.inputs.connection;
    var radios = document.querySelectorAll('input[name="connection"]');
    for (var i = 0; i < radios.length; i++) {
      var want = radios[i].value === conn;
      if (radios[i].checked !== want) radios[i].checked = want;
    }
    setText(els.connNote, T.sections.connection.choices[conn].help);
    setHidden(els.batteryPanel, conn === 'grid');
    if (els.typeButtons) {
      for (var key in els.typeButtons) {
        els.typeButtons[key].setAttribute('aria-pressed', result.inputs.battery.type === key ? 'true' : 'false');
      }
    }
    if (els.roofHelp) {
      var area = result.inputs.panelWatts / 100;
      setText(els.roofHelp, T.sections.connection.roofHelp(F.trim(area, 1)));
    }
    if (els.batteryMissingNote) {
      var b = result.battery;
      var missing = !!(b && b.priceMissing);
      setHidden(els.batteryMissingNote, !missing);
      setText(els.batteryPriceNote, T.sections.connection.batteryPriceHelp);
      if (b) {
        renderToneParts(els.batteryBackup, T.sections.connection.backupSummaryParts(b.backupWatts, b.hours, F));
        setText(els.batteryCapacity, S.formatKwh(b.capacityKwh));
        setText(els.batteryAh, T.details.common.ahValue(b.ah48v));
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Section 4: Money                                                    */
  /* ------------------------------------------------------------------ */

  BUILDERS.money = function (body) {
    var rateStepper = makeStepper({
      group: 'money', ariaLabel: T.sections.money.rateLabel, unit: '\u20B9', tone: 'metric-money',
      get: function () { return state.inputs.rate; },
      set: function (v) { state.inputs.rate = v; S.syncUnits(state); },
      step: 0.5, min: 0.1, decimals: 2
    });
    rateStepper.input.id = 'rateInput';
    body.appendChild(labeledField('rateInput', T.sections.money.rateLabel, rateStepper.node, T.sections.money.rateHelp));

    var priceStepper = makeStepper({
      group: 'money', ariaLabel: T.sections.money.priceLabel, unit: '\u20B9', moneyClass: true, tone: 'metric-money',
      get: function () { return state.inputs.totalPrice; },
      set: function (v) { state.inputs.totalPrice = v; },
      step: 5000, min: 0, decimals: 0, blank: true,
      blankFrom: function () {
        return Math.max(0, Math.round((result.cost.systemPrice + result.cost.batteryPrice) / 1000) * 1000 - 5000);
      },
      placeholder: T.sections.money.pricePlaceholder
    });
    priceStepper.input.id = 'priceInput';
    els.priceLine = h('p', { className: 'inline-value' });
    body.appendChild(h('div', { className: 'field' },
      h('label', { className: 'field-label', for: 'priceInput', text: T.sections.money.priceLabel }),
      priceStepper.node,
      els.priceLine,
      h('p', { className: 'field-help', text: T.sections.money.priceHelp })
    ));

    /* Subsidy panel */
    els.subsidyAmount = h('strong', { className: 'subsidy-amount metric-money' });
    els.subsidyHelp = h('p');
    var specialCheckbox = h('input', { type: 'checkbox', id: 'specialToggle', checked: state.inputs.specialCategory });
    specialCheckbox.addEventListener('change', function () {
      state.inputs.specialCategory = specialCheckbox.checked;
      changed();
    });
    els.specialRow = h('label', { className: 'toggle-row', for: 'specialToggle' },
      specialCheckbox,
      h('span', null, T.sections.money.specialLabel, h('small', { text: T.sections.money.specialHelp }))
    );
    els.subsidyNotices = h('div');

    /* Manual subsidy override: central subsidy plus any state or local top-up */
    var overrideStepper = makeStepper({
      group: 'money', ariaLabel: T.sections.money.subsidyAmountLabel, unit: '\u20B9', moneyClass: true, tone: 'metric-money',
      get: function () { return state.inputs.subsidyOverride; },
      set: function (v) { state.inputs.subsidyOverride = v; },
      step: 5000, min: 0, decimals: 0, blank: true,
      blankFrom: function () { return Math.round(result.cost.automaticSubsidy); },
      placeholder: T.sections.money.subsidyAmountPlaceholder
    });
    overrideStepper.input.id = 'subsidyOverrideInput';
    els.subsidyAutoLine = h('p', { className: 'inline-value', hidden: true });
    els.subsidyResetBtn = h('button', { type: 'button', className: 'btn btn-ghost btn-sm', text: T.sections.money.subsidyUseAutomatic, hidden: true });
    els.subsidyResetBtn.addEventListener('click', function () {
      state.inputs.subsidyOverride = null;
      changed();
    });
    els.subsidyResetRow = h('div', { className: 'btn-row', hidden: true }, els.subsidyResetBtn);
    var overrideField = h('div', { className: 'subsidy-override' },
      h('label', { className: 'field-label', for: 'subsidyOverrideInput', text: T.sections.money.subsidyAmountLabel }),
      overrideStepper.node,
      h('p', { className: 'field-help', text: T.sections.money.subsidyAmountHelp }),
      els.subsidyAutoLine,
      els.subsidyResetRow
    );

    var subsidyPanel = h('div', { className: 'subsidy-panel' },
      h('div', { className: 'subsidy-top' },
        h('span', { className: 'subsidy-label', text: T.sections.money.subsidyTitle }),
        els.subsidyAmount
      ),
      els.subsidyHelp,
      els.specialRow,
      overrideField,
      els.subsidyNotices
    );
    body.appendChild(subsidyPanel);
    els.specialCheckbox = specialCheckbox;

    /* Export credit: important enough to sit with the other money inputs */
    var exportStepper = makeStepper({
      group: 'money', ariaLabel: T.sections.money.exportLabel, unit: '\u20B9', tone: 'metric-money',
      get: function () { return state.inputs.exportCredit; },
      set: function (v) { state.inputs.exportCredit = v; },
      step: 0.25, min: 0, decimals: 2
    });
    exportStepper.input.id = 'exportInput';
    var exportField = labeledField('exportInput', T.sections.money.exportLabel, exportStepper.node, T.sections.money.exportHelp);
    exportField.style.marginTop = '16px';
    body.appendChild(exportField);

    var riseStepper = makeStepper({
      group: 'money', ariaLabel: T.sections.money.priceRiseLabel, unit: '%', tone: 'metric-percent',
      get: function () { return state.inputs.priceRisePct; },
      set: function (v) { state.inputs.priceRisePct = v; },
      step: 0.5, min: 0, max: 100, decimals: 1
    });
    riseStepper.input.id = 'priceRiseInput';
    body.appendChild(h('div', { className: 'field', style: 'margin-top:16px' },
      h('label', { className: 'field-label', for: 'priceRiseInput', text: T.sections.money.priceRiseLabel }),
      riseStepper.node,
      h('p', { className: 'field-help', text: T.sections.money.priceRiseHelp })
    ));

    /* Optional quote details, closed by default */
    var panelMake = h('input', { type: 'text', className: 'text-input', id: 'panelMakeInput', maxlength: '60', autocomplete: 'off', placeholder: T.sections.money.panelMakePlaceholder });
    var inverterMake = h('input', { type: 'text', className: 'text-input', id: 'inverterMakeInput', maxlength: '60', autocomplete: 'off', placeholder: T.sections.money.inverterMakePlaceholder });
    panelMake.value = state.inputs.panelMake || '';
    inverterMake.value = state.inputs.inverterMake || '';
    bindTextInput(panelMake, function (v) { state.inputs.panelMake = v; }, { maxLength: 60 });
    bindTextInput(inverterMake, function (v) { state.inputs.inverterMake = v; }, { maxLength: 60 });
    els.panelMakeInput = panelMake;
    els.inverterMakeInput = inverterMake;

    var inverterKwStepper = makeStepper({
      group: 'money', ariaLabel: T.sections.money.inverterKw, unit: 'kW', tone: 'metric-power',
      get: function () { return state.inputs.inverterKw; },
      set: function (v) { state.inputs.inverterKw = v; },
      step: 0.5, min: 0, decimals: 2, blank: true, blankFrom: 0
    });
    inverterKwStepper.input.id = 'inverterKwInput';
    var warrantyStepper = makeStepper({
      group: 'money', ariaLabel: T.sections.money.warrantyYears, unit: T.units.yearShort, tone: 'metric-time',
      get: function () { return state.inputs.warrantyYears; },
      set: function (v) { state.inputs.warrantyYears = v; },
      step: 1, min: 0, decimals: 1, blank: true, blankFrom: 0
    });
    warrantyStepper.input.id = 'warrantyInput';
    els.inverterSuggested = h('p', { className: 'field-help' });
    els.inverterOwnNote = h('p', { className: 'inline-value', hidden: true });
    els.threePhaseNote = h('p', { className: 'inline-value is-warn', text: T.sections.money.inverterThreePhase, hidden: true });

    var quoteFold = h('details', { className: 'sub-fold', id: 'quoteDetails' },
      h('summary', { text: T.sections.money.quoteTitle + ' \u00B7 ' + T.sections.money.quoteHint }),
      h('div', { className: 'sub-fold-body' },
        labeledField('panelMakeInput', T.sections.money.panelMake, panelMake, null),
        labeledField('inverterMakeInput', T.sections.money.inverterMake, inverterMake, null),
        labeledField('inverterKwInput', T.sections.money.inverterKw, inverterKwStepper.node, null),
        els.inverterSuggested,
        els.inverterOwnNote,
        els.threePhaseNote,
        h('div', { style: 'height:12px' }),
        labeledField('warrantyInput', T.sections.money.warrantyYears, warrantyStepper.node, T.sections.money.warrantyHelp)
      )
    );
    body.appendChild(quoteFold);
  };

  function refreshMoney() {
    var r = result;
    var c = r.cost;
    if (els.priceLine) {
      clear(els.priceLine);
      if (c.isEstimate) {
        renderToneParts(els.priceLine, T.sections.money.estimateLineParts(c.systemPrice, F));
        els.priceLine.appendChild(document.createTextNode(' '));
        els.priceLine.appendChild(h('span', { className: 'tag tag-estimate', text: T.app.estimateTag }));
      } else {
        renderToneParts(els.priceLine, c.systemPrice === 0
          ? T.sections.money.typedZeroParts()
          : T.sections.money.typedLineParts(c.systemPrice, F));
        if (r.battery && c.batteryPriceMissing) {
          els.priceLine.appendChild(document.createTextNode(' ' + T.sections.connection.batteryMissing));
        }
      }
    }

    setText(els.subsidyAmount, F.money(c.subsidy));
    var conn = r.inputs.connection;
    var special = r.inputs.specialCategory;
    var helpText;
    if (conn === 'grid') {
      helpText = special
        ? T.sections.money.subsidyHelpSpecial(F)
        : T.sections.money.subsidyHelpGeneral(r.size.systemKw, F);
    } else if (conn === 'hybrid') {
      helpText = T.sections.money.subsidyHelpHybrid;
    } else {
      helpText = T.sections.money.subsidyHelpOffgrid;
    }
    setText(els.subsidyHelp, c.isSubsidyOverride ? T.sections.money.subsidyAmountTyped : helpText);
    if (c.isSubsidyOverride) {
      renderToneParts(els.subsidyAutoLine, T.sections.money.subsidyAutomaticLineParts(c.automaticSubsidy, F));
    } else {
      clear(els.subsidyAutoLine);
    }
    setHidden(els.specialRow, conn !== 'grid');
    els.specialCheckbox.checked = special;
    setHidden(els.subsidyAutoLine, !c.isSubsidyOverride);
    setHidden(els.subsidyResetRow, !c.isSubsidyOverride);

    clear(els.subsidyNotices);
    if (c.isSubsidyOverride) {
      els.subsidyNotices.appendChild(h('p', { className: 'notice', text: T.sections.money.notices.override }));
    } else if (conn === 'grid') {
      els.subsidyNotices.appendChild(h('p', { className: 'notice', text: T.sections.money.notices.conditions }));
      if (special) els.subsidyNotices.appendChild(h('p', { className: 'notice', text: T.sections.money.notices.specialList }));
      var warn = h('p', { className: 'notice notice-warn' }, T.sections.money.notices.paused + ' ');
      warn.appendChild(h('a', { href: CFG.subsidy.portalUrl, target: '_blank', rel: 'noopener noreferrer', text: CFG.subsidy.portalUrl.replace(/^https?:\/\//, '').replace(/\/$/, '') }));
      els.subsidyNotices.appendChild(warn);
    } else if (conn === 'hybrid') {
      els.subsidyNotices.appendChild(h('p', { className: 'notice', text: T.sections.money.notices.hybrid }));
    } else {
      els.subsidyNotices.appendChild(h('p', { className: 'notice', text: T.sections.money.notices.paused }));
    }

    if (els.inverterSuggested) {
      renderToneParts(els.inverterSuggested, T.sections.money.inverterSuggestedParts(r.inverter.suggestedKw));
      var own = r.inputs.inverterKw;
      if (own !== null && own > 0) {
        renderToneParts(els.inverterOwnNote, T.details.systemRows.inverterOwnParts(own));
        setHidden(els.inverterOwnNote, false);
      } else {
        setHidden(els.inverterOwnNote, true);
      }
      setHidden(els.threePhaseNote, !r.inverter.threePhaseNote);
    }

    syncPlainInput(els.stateInput, state.inputs.state || '');
    syncPlainInput(els.panelMakeInput, state.inputs.panelMake || '');
    syncPlainInput(els.inverterMakeInput, state.inputs.inverterMake || '');
    if (els.customName) syncPlainInput(els.customName, customDraft.name || '');
  }

  /* ------------------------------------------------------------------ */
  /* Section 5: Fine-tune (closed by default)                            */
  /* ------------------------------------------------------------------ */

  BUILDERS.fineTune = function (body) {
    var careCheckbox = h('input', { type: 'checkbox', id: 'careToggle', checked: state.inputs.careCostEnabled });
    careCheckbox.addEventListener('change', function () {
      state.inputs.careCostEnabled = careCheckbox.checked;
      changed();
    });
    body.appendChild(h('label', { className: 'toggle-row', for: 'careToggle', style: 'margin-top:0' },
      careCheckbox,
      h('span', null, T.sections.fineTune.careToggle, h('small', { text: T.sections.fineTune.careHelp }))
    ));
    var careStepper = makeStepper({
      group: 'fineTune', ariaLabel: T.sections.fineTune.careAmount, unit: '\u20B9', moneyClass: true, tone: 'metric-money',
      get: function () { return state.inputs.careCostPerYear; },
      set: function (v) { state.inputs.careCostPerYear = v; },
      step: 500, min: 0, decimals: 0
    });
    careStepper.input.id = 'careAmountInput';
    body.appendChild(h('div', { className: 'field', style: 'margin-top:14px' },
      h('label', { className: 'field-label', for: 'careAmountInput', text: T.sections.fineTune.careAmount }),
      careStepper.node
    ));
    els.careCheckbox = careCheckbox;

    body.appendChild(h('p', { className: 'block-title', style: 'margin-top:22px', text: T.sections.fineTune.expertTitle }));

    var sunStepper = makeStepper({
      group: 'fineTune', ariaLabel: T.sections.fineTune.sunLabel, unit: 'h', tone: 'metric-time',
      get: function () { return state.inputs.sunHours; },
      set: function (v) { state.inputs.sunHours = v; },
      step: 0.5, min: 0.1, max: 24, decimals: 2
    });
    sunStepper.input.id = 'sunInput';
    body.appendChild(labeledField('sunInput', T.sections.fineTune.sunLabel, sunStepper.node, T.sections.fineTune.sunHelp));

    var firstLossStepper = makeStepper({
      group: 'fineTune', ariaLabel: T.sections.fineTune.firstLossLabel, unit: '%', tone: 'metric-percent',
      get: function () { return state.inputs.firstYearLossPct; },
      set: function (v) { state.inputs.firstYearLossPct = v; },
      step: 0.5, min: 0, max: 99.9, decimals: 1
    });
    firstLossStepper.input.id = 'firstLossInput';
    body.appendChild(labeledField('firstLossInput', T.sections.fineTune.firstLossLabel, firstLossStepper.node, T.sections.fineTune.firstLossHelp));

    var afterLossStepper = makeStepper({
      group: 'fineTune', ariaLabel: T.sections.fineTune.afterLossLabel, unit: '%', tone: 'metric-percent',
      get: function () { return state.inputs.yearlyLossPct; },
      set: function (v) { state.inputs.yearlyLossPct = v; },
      step: 0.1, min: 0, max: 99.9, decimals: 2
    });
    afterLossStepper.input.id = 'afterLossInput';
    body.appendChild(labeledField('afterLossInput', T.sections.fineTune.afterLossLabel, afterLossStepper.node, T.sections.fineTune.afterLossHelp));

    var planYearStepper = makeStepper({
      group: 'fineTune', ariaLabel: T.sections.fineTune.planYearLabel, unit: T.units.year, tone: 'metric-time',
      get: function () { return state.inputs.planYear; },
      set: function (v) { state.inputs.planYear = Math.round(v); },
      step: 1, min: 1, max: 30, decimals: 0
    });
    planYearStepper.input.id = 'planYearInput';
    body.appendChild(labeledField('planYearInput', T.sections.fineTune.planYearLabel, planYearStepper.node, T.sections.fineTune.planYearHelp));
  };

  function refreshFineTune() {
    if (els.careCheckbox) els.careCheckbox.checked = !!result.inputs.careCostEnabled;
  }

  /* ------------------------------------------------------------------ */
  /* 30 years: headline, chart, picked year, key years, sliders, table   */
  /* ------------------------------------------------------------------ */

  function selectedYearValue() {
    if (selectedYear !== null) return selectedYear;
    var p = result.payback;
    if (result.size.panels === 0 || p.years === null || p.year === null || p.year === 0) return 1;
    return Math.max(1, Math.min(30, p.year));
  }

  // How many years the chart shows side by side right now (30 = all years).
  function chartVisibleCount() { return ZOOM_WINDOWS[chartZoomIndex]; }

  function chartYearAt(plot, clientX) {
    var rect = plot.getBoundingClientRect();
    if (!(rect.width > 0)) return selectedYearValue();
    var frac = (clientX - rect.left) / rect.width;
    var count = chartVisibleCount();
    var year = chartWindowStart + Math.floor(frac * count);
    return Math.max(chartWindowStart, Math.min(chartWindowStart + count - 1, year));
  }

  // Keep the chosen year inside the zoomed window, moving the window as
  // little as possible.
  function panChartTo(year) {
    var count = chartVisibleCount();
    if (count >= 30) return false;
    var start = chartWindowStart;
    if (year < start) start = year;
    else if (year > start + count - 1) start = year - count + 1;
    start = Math.max(1, Math.min(30 - count + 1, start));
    if (start === chartWindowStart) return false;
    chartWindowStart = start;
    return true;
  }

  // Zoom in (+1), zoom out (-1) or show all 30 years (0), keeping the
  // chosen year in the middle of the window where it fits.
  function setChartZoom(index) {
    index = Math.max(0, Math.min(ZOOM_WINDOWS.length - 1, index));
    if (index === chartZoomIndex) return;
    chartZoomIndex = index;
    var count = ZOOM_WINDOWS[index];
    if (count >= 30) {
      chartWindowStart = 1;
    } else {
      var start = selectedYearValue() - Math.floor((count - 1) / 2);
      chartWindowStart = Math.max(1, Math.min(30 - count + 1, start));
    }
    refreshChartWindow();
  }

  // Year labels under the chart: 1, 10, 20, 30 at full view, four evenly
  // spaced years in a zoomed view (three when only three years show).
  function chartTicks(start, end) {
    var count = end - start + 1;
    if (start === 1 && end === 30) return [1, 10, 20, 30];
    if (count <= 3) return [start, start + 1, end];
    var ticks = [
      start,
      Math.round(start + (count - 1) / 3),
      Math.round(start + 2 * (count - 1) / 3),
      end
    ];
    var unique = [];
    ticks.forEach(function (tick) {
      if (unique.indexOf(tick) < 0) unique.push(tick);
    });
    return unique;
  }

  function selectYear(year) {
    year = Math.max(1, Math.min(30, Math.round(year)));
    if (year === selectedYearValue()) {
      // Once the person picks a year, keep that choice when the numbers change.
      selectedYear = year;
      return;
    }
    selectedYear = year;
    refreshThirtySelection();
  }

  function stepYear(dir) {
    var next = selectedYearValue() + dir;
    if (next < 1 || next > 30) return;
    selectedYear = next;
    refreshThirtySelection();
  }

  BUILDERS.thirty = function (body) {
    var sec = T.sections.thirty;
    var i;

    /* Headline: money back in year X, then ahead after 30 years */
    els.thirtyBack = h('span', { className: 'thirty-back' });
    els.thirtyAhead = h('span', { className: 'thirty-ahead' });
    els.thirtyHeadline = h('p', { className: 'thirty-headline' },
      els.thirtyBack, els.thirtyAhead);
    els.thirtyPaybackNote = h('p', { className: 'thirty-sub' });
    body.appendChild(els.thirtyHeadline);
    body.appendChild(els.thirtyPaybackNote);

    /* One chart of total money, below zero to above zero */
    var plot = h('div', {
      className: 'chart-plot', id: 'thirtyChartPlot', role: 'img',
      'aria-label': sec.chartTitle
    });
    els.thirtyChartBars = [];
    for (i = 1; i <= 30; i++) {
      var bar = h('span', { className: 'chart-bar' });
      var col = h('span', { className: 'chart-col' }, bar);
      plot.appendChild(col);
      els.thirtyChartBars.push({ col: col, bar: bar });
    }
    plot.appendChild(h('span', { className: 'chart-zero-line', 'aria-hidden': 'true' }));
    plot.appendChild(h('span', { className: 'chart-zero metric-money', 'aria-hidden': 'true', text: '\u20B90' }));
    els.thirtyChartPlot = plot;

    plot.addEventListener('pointerdown', function (ev) {
      if (ev.button !== undefined && ev.button !== 0) return;
      plot.__chartDrag = true;
      try { plot.setPointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
      selectYear(chartYearAt(plot, ev.clientX));
    });
    plot.addEventListener('pointermove', function (ev) {
      if (!plot.__chartDrag) return;
      selectYear(chartYearAt(plot, ev.clientX));
    });
    function stopChartDrag(ev) {
      if (!plot.__chartDrag) return;
      plot.__chartDrag = false;
      try { plot.releasePointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
    }
    plot.addEventListener('pointerup', stopChartDrag);
    plot.addEventListener('pointercancel', stopChartDrag);
    plot.addEventListener('lostpointercapture', function () { plot.__chartDrag = false; });

    var legend = h('div', { className: 'chart-legend' },
      h('span', null,
        h('i', { className: 'chart-swatch is-behind', 'aria-hidden': 'true' }),
        sec.chartLegendBehind),
      h('span', null,
        h('i', { className: 'chart-swatch is-ahead', 'aria-hidden': 'true' }),
        sec.chartLegendAhead)
    );
    // Year labels under the plot; refreshChartWindow fills them for the
    // years that are showing.
    els.thirtyChartX = h('div', { className: 'chart-x', id: 'thirtyChartX', 'aria-hidden': 'true' });

    // Zoom controls: minus (closer), plus (closer still) and back to all 30 years.
    var zoomOutBtn = h('button', {
      type: 'button', className: 'zoom-btn', id: 'thirtyZoomOut',
      'aria-label': sec.zoomOut, text: '\u2212'
    });
    var zoomInBtn = h('button', {
      type: 'button', className: 'zoom-btn', id: 'thirtyZoomIn',
      'aria-label': sec.zoomIn, text: '+'
    });
    var zoomAllBtn = h('button', {
      type: 'button', className: 'zoom-all', id: 'thirtyZoomAll',
      'aria-label': sec.zoomResetAria, text: sec.zoomReset
    });
    zoomOutBtn.addEventListener('click', function () { setChartZoom(chartZoomIndex - 1); });
    zoomInBtn.addEventListener('click', function () { setChartZoom(chartZoomIndex + 1); });
    zoomAllBtn.addEventListener('click', function () { setChartZoom(0); });
    els.thirtyZoomOut = zoomOutBtn;
    els.thirtyZoomIn = zoomInBtn;
    els.thirtyZoomAll = zoomAllBtn;
    els.thirtyZoomRange = h('span', { className: 'chart-zoom-range', id: 'thirtyZoomRange', 'aria-live': 'polite' });
    var zoomBar = h('div', { className: 'chart-zoom', role: 'group', 'aria-label': sec.zoomLabel },
      els.thirtyZoomRange,
      h('div', { className: 'chart-zoom-btns' }, zoomOutBtn, zoomInBtn, zoomAllBtn)
    );

    var chartBlock = h('div', { className: 'chart-block' },
      h('div', { className: 'chart-head' },
        h('span', { className: 'chart-title', text: sec.chartTitle }),
        legend),
      plot,
      els.thirtyChartX,
      zoomBar,
      h('p', { className: 'chart-hint', text: sec.chartHint })
    );

    /* Picked year: its numbers right under the chart */
    els.thirtyCard = {};
    var cardDl = h('dl', { className: 'kv year-kv' });
    [
      ['rate', sec.cardRows.rate, 'metric-money'],
      ['unitsYear', sec.cardRows.unitsYear, 'unit-made'],
      ['unitsMonth', sec.cardRows.unitsMonth, 'unit-made'],
      ['billWithout', sec.cardRows.billWithout, 'metric-money'],
      ['billWith', sec.cardRows.billWith, 'metric-money'],
      ['saved', sec.cardRows.saved, 'metric-money'],
      ['totalSaved', sec.cardRows.totalSaved, 'metric-money'],
      ['moneySoFar', sec.cardRows.moneySoFar, 'metric-money']
    ].forEach(function (def) {
      var val = h('span', { className: 'year-val' });
      var hint = h('small', { hidden: true });
      var dd = h('dd', { className: def[2] }, val, hint);
      els.thirtyCard[def[0]] = { dd: dd, val: val, hint: hint };
      cardDl.appendChild(h('div', null, h('dt', { text: def[1] }), dd));
    });

    els.thirtyYearTitle = h('strong', { className: 'year-title metric-time', id: 'thirtyYearTitle' });
    els.thirtyPrevYear = h('button', {
      type: 'button', className: 'year-step', id: 'thirtyPrevYear', 'aria-label': sec.prevYear
    }, h('span', { 'aria-hidden': 'true', text: '\u2039' }));
    els.thirtyNextYear = h('button', {
      type: 'button', className: 'year-step', id: 'thirtyNextYear', 'aria-label': sec.nextYear
    }, h('span', { 'aria-hidden': 'true', text: '\u203A' }));
    els.thirtyPrevYear.addEventListener('click', function () { stepYear(-1); });
    els.thirtyNextYear.addEventListener('click', function () { stepYear(1); });

    var yearCard = h('div', { className: 'year-card', id: 'thirtyYearCard' },
      h('div', { className: 'year-card-head' },
        els.thirtyPrevYear,
        h('span', { className: 'year-card-title' },
          els.thirtyYearTitle, ' ',
          h('span', { className: 'year-of', text: sec.yearOf })),
        els.thirtyNextYear),
      cardDl
    );
    els.thirtyNotes = h('div', { className: 'thirty-notes', id: 'thirtyNotes' });

    body.appendChild(h('div', { className: 'thirty-explorer' }, chartBlock, yearCard, els.thirtyNotes));

    /* Key years: 1, 5, 10, 20 and 30 */
    els.thirtyMilestones = {};
    var msBody = h('tbody');
    [1, 5, 10, 20, 30].forEach(function (year) {
      var btn = h('button', {
        type: 'button', className: 'year-link', 'aria-label': sec.yearAria(year),
        'aria-pressed': 'false', text: sec.milestoneYear(year)
      });
      btn.addEventListener('click', function () { selectYear(year); });
      var savedTd = h('td', { className: 'metric-money' });
      var totalTd = h('td', { className: 'metric-money' });
      var tr = h('tr', { 'data-year': String(year) },
        h('td', null, btn), savedTd, totalTd);
      msBody.appendChild(tr);
      els.thirtyMilestones[year] = { tr: tr, btn: btn, saved: savedTd, total: totalTd };
    });
    var msTable = h('table', { className: 'thirty-table milestone-table' },
      h('thead', null,
        h('tr', null,
          h('th', { scope: 'col', text: sec.milestoneCols.year }),
          h('th', { scope: 'col', className: 'metric-money', text: sec.milestoneCols.saved }),
          h('th', { scope: 'col', className: 'metric-money', text: sec.milestoneCols.total })
        )
      ),
      msBody
    );
    body.appendChild(h('div', { className: 'thirty-block', id: 'thirtyKeyYears' },
      h('h3', { className: 'block-title', text: sec.milestoneTitle }),
      msTable
    ));

    /* Two sliders: price rise and panel ageing (the only sliders in the app) */
    function makeSlider(id, label, baseMax, step, get, set) {
      var range = h('input', {
        type: 'range', className: 'slider-range', id: id,
        min: '0', max: String(baseMax), step: String(step), value: String(get())
      });
      var valueOut = h('output', { className: 'slider-value metric-percent', for: id, id: id + 'Value' });
      var helpNode = h('p', { className: 'field-help', id: id + 'Help' });
      var maxLabel = h('span', { id: id + 'Max' });
      range.setAttribute('aria-describedby', id + 'Help');
      var wrapSlider = h('div', { className: 'slider-field' },
        h('div', { className: 'slider-head' },
          h('label', { className: 'slider-label', for: id, text: label }),
          valueOut),
        range,
        h('div', { className: 'slider-ends', 'aria-hidden': 'true' },
          h('span', { text: sec.rangeLow }), maxLabel),
        helpNode
      );
      range.addEventListener('input', function () {
        var v = Number(range.value);
        if (!isFinite(v)) return;
        set(v);
        changed({ skipEl: range });
      });
      return { wrap: wrapSlider, range: range, value: valueOut, help: helpNode, maxLabel: maxLabel };
    }

    els.priceRiseSlider = makeSlider('thirtyPriceSlider', sec.priceRiseLabel, 20, 0.1,
      function () { return state.inputs.priceRisePct; },
      function (v) { state.inputs.priceRisePct = v; });
    els.ageingSlider = makeSlider('thirtyAgeingSlider', sec.ageingLabel, 3, 0.05,
      function () { return state.inputs.yearlyLossPct; },
      function (v) { state.inputs.yearlyLossPct = v; });

    body.appendChild(h('div', { className: 'thirty-sliders', id: 'thirtySliders' },
      h('h3', { className: 'block-title', text: sec.slidersTitle }),
      h('p', { className: 'sliders-hint', text: sec.slidersHint }),
      els.priceRiseSlider.wrap,
      els.ageingSlider.wrap
    ));

    /* See all 30 years: closed until opened, year column stays fixed */
    var cols = sec.tableCols;
    var allBody = h('tbody');
    els.thirtyTableRows = [];
    for (i = 1; i <= 30; i++) {
      var tbtn = h('button', {
        type: 'button', className: 'year-link', 'aria-label': sec.yearAria(i),
        'aria-pressed': 'false', text: String(i)
      });
      (function (year, button) {
        button.addEventListener('click', function () { selectYear(year); });
      })(i, tbtn);
      var cells = {};
      var row = h('tr', { 'data-year': String(i) }, h('td', null, tbtn));
      ['rate', 'unitsYear', 'unitsMonth', 'billWithout', 'billWith', 'saved', 'total'].forEach(function (key) {
        var tone = (key === 'unitsYear' || key === 'unitsMonth') ? 'unit-made' : 'metric-money';
        var td = h('td', { className: tone });
        cells[key] = td;
        row.appendChild(td);
      });
      allBody.appendChild(row);
      els.thirtyTableRows.push({ tr: row, btn: tbtn, cells: cells });
    }
    var allTable = h('table', { className: 'year-table' },
      h('thead', null,
        h('tr', null,
          h('th', { scope: 'col', text: cols.year }),
          h('th', { scope: 'col', className: 'metric-money', text: cols.rate }),
          h('th', { scope: 'col', className: 'unit-made', text: cols.unitsYear }),
          h('th', { scope: 'col', className: 'unit-made', text: cols.unitsMonth }),
          h('th', { scope: 'col', className: 'metric-money', text: cols.billWithout }),
          h('th', { scope: 'col', className: 'metric-money', text: cols.billWith }),
          h('th', { scope: 'col', className: 'metric-money', text: cols.saved }),
          h('th', { scope: 'col', className: 'metric-money', text: cols.total })
        )
      ),
      allBody
    );
    var allWrap = h('div', {
      className: 'year-table-wrap', tabindex: '0', role: 'region',
      'aria-label': sec.tableAriaLabel
    }, allTable);
    body.appendChild(h('details', { className: 'sub-fold thirty-all', id: 'thirtyAll' },
      h('summary', { text: sec.allTitle + ' \u00B7 ' + sec.allHint }),
      h('div', { className: 'sub-fold-body' },
        h('p', { className: 'table-hint', text: sec.tableHint }),
        allWrap
      )
    ));
  };

  function refreshThirtyCard(year) {
    var sec = T.sections.thirty;
    var row = result.years[year - 1];
    setText(els.thirtyYearTitle, sec.yearTitle(year));
    els.thirtyPrevYear.disabled = year <= 1;
    els.thirtyNextYear.disabled = year >= 30;

    setText(els.thirtyCard.rate.val, F.money(row.rate, 2) + ' a unit');
    setText(els.thirtyCard.unitsYear.val, F.num(row.unitsMade, 0) + ' units');
    setText(els.thirtyCard.unitsMonth.val, F.num(row.unitsPerMonth, 0) + ' units');
    setText(els.thirtyCard.billWithout.val, F.money(row.billWithoutSolar));
    setText(els.thirtyCard.billWith.val, F.money(row.billWithSolar));
    var negativeBill = row.billWithSolar <= -0.5;
    els.thirtyCard.billWith.dd.classList.toggle('is-credit', negativeBill);
    setText(els.thirtyCard.billWith.hint, sec.negativeBillHint);
    setHidden(els.thirtyCard.billWith.hint, !negativeBill);
    setText(els.thirtyCard.saved.val, F.money(row.saving));
    setText(els.thirtyCard.totalSaved.val, F.money(row.cumulativeSaving));
    var net = row.cumulativeNet;
    setText(els.thirtyCard.moneySoFar.val, sec.moneySoFar(net, F));
    els.thirtyCard.moneySoFar.dd.classList.toggle('is-credit', net >= 0.5);
    els.thirtyCard.moneySoFar.dd.classList.toggle('is-warn', net <= -0.5);
  }

  // Redraw the chart for the visible years: which columns show, their bar
  // heights, the year labels, the zero line, the spoken summary and the zoom
  // buttons. The picked year itself is handled by refreshThirtySelection.
  function refreshChartWindow() {
    if (!els.thirtyChartPlot) return;
    var r = result;
    var sec = T.sections.thirty;
    var years = r.years;
    var count = chartVisibleCount();
    var start = chartWindowStart;
    var end = start + count - 1;
    var i;

    for (i = 0; i < els.thirtyChartBars.length; i++) {
      var yearNo = i + 1;
      els.thirtyChartBars[i].col.hidden = !(yearNo >= start && yearNo <= end);
    }
    els.thirtyChartPlot.classList.toggle('is-zoomed', count < 30);

    /* Scale bars to the visible years only, so a zoomed view uses the full
       height. Zero stays inside the chart; money below zero is amber and
       money above zero is green. */
    var lo = 0;
    var hi = 0;
    for (i = start - 1; i < end; i++) {
      var net = years[i].cumulativeNet;
      if (net < lo) lo = net;
      if (net > hi) hi = net;
    }
    var span = hi - lo;
    if (!(span > 0)) span = 1;
    var zeroPct = (0 - lo) / span * 100;
    els.thirtyChartPlot.style.setProperty('--zero-bottom', zeroPct + '%');
    els.thirtyChartPlot.setAttribute('aria-label', sec.chartAria(r, F, start, end));

    for (i = 0; i < years.length; i++) {
      var value = years[i].cumulativeNet;
      var hPct = Math.abs(value) / span * 100;
      var entry = els.thirtyChartBars[i];
      entry.bar.style.height = hPct + '%';
      if (value >= 0) {
        entry.bar.style.bottom = zeroPct + '%';
        entry.bar.className = 'chart-bar' + (Math.abs(value) < 0.5 ? ' is-flat' : ' is-ahead');
      } else {
        entry.bar.style.bottom = (zeroPct - hPct) + '%';
        entry.bar.className = 'chart-bar is-behind';
      }
    }

    if (els.thirtyChartX) {
      clear(els.thirtyChartX);
      chartTicks(start, end).forEach(function (tick) {
        els.thirtyChartX.appendChild(h('span', { className: 'metric-time', text: sec.yearTitle(tick) }));
      });
    }

    var full = count >= 30;
    setText(els.thirtyZoomRange, full ? sec.zoomAll : sec.zoomRange(start, end));
    if (els.thirtyZoomOut) els.thirtyZoomOut.disabled = chartZoomIndex <= 0;
    if (els.thirtyZoomIn) els.thirtyZoomIn.disabled = chartZoomIndex >= ZOOM_WINDOWS.length - 1;
    if (els.thirtyZoomAll) els.thirtyZoomAll.disabled = full;
  }

  // Only the picked year changes here, so dragging across the chart stays light.
  function refreshThirtySelection() {
    if (!els.thirtyChartBars || !els.thirtyYearTitle) return;
    var year = selectedYearValue();
    var i;
    // A year picked from the key years or the table may sit outside a zoomed
    // window, so slide the window just enough to show it.
    if (panChartTo(year)) refreshChartWindow();
    for (i = 0; i < els.thirtyChartBars.length; i++) {
      els.thirtyChartBars[i].col.classList.toggle('is-selected', i === year - 1);
    }
    refreshThirtyCard(year);
    [1, 5, 10, 20, 30].forEach(function (y) {
      var m = els.thirtyMilestones[y];
      var on = y === year;
      m.tr.classList.toggle('is-selected', on);
      m.btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    for (i = 0; i < els.thirtyTableRows.length; i++) {
      var rowEntry = els.thirtyTableRows[i];
      var sel = (i + 1) === year;
      rowEntry.tr.classList.toggle('is-selected', sel);
      rowEntry.btn.setAttribute('aria-pressed', sel ? 'true' : 'false');
    }
  }

  function syncThirtySlider(slider, value, baseMax, helpText) {
    var sec = T.sections.thirty;
    var range = slider.range;
    var max = Math.max(baseMax, Math.ceil(value));
    if (document.activeElement !== range) {
      if (Number(range.max) !== max) range.max = String(max);
      var next = String(value);
      if (range.value !== next) range.value = next;
    }
    setText(slider.value, sec.percentAYear(value, F));
    setText(slider.help, helpText);
    setText(slider.maxLabel, sec.rangeHigh(max, F));
  }

  function refreshThirty() {
    if (!els.thirtyHeadline) return;
    var r = result;
    var sec = T.sections.thirty;
    var i;

    var aheadText = sec.aheadLine(r, F);
    renderToneParts(els.thirtyBack, sec.backParts(r, F));
    renderToneParts(els.thirtyAhead, sec.aheadParts(r, F));
    // The gap before the second sentence lives inside the ahead span, so it
    // reads "year 4. After 30 years..." with the gap and disappears cleanly
    // when there is no second sentence (no panels yet).
    if (aheadText) els.thirtyAhead.insertBefore(document.createTextNode(' '), els.thirtyAhead.firstChild);
    els.thirtyAhead.className = 'thirty-ahead ' + (r.totals.aheadAfter30 >= 0 ? 'ahead' : 'behind');
    setHidden(els.thirtyAhead, !aheadText);
    renderToneParts(els.thirtyPaybackNote, sec.paybackNoteParts(r, F));
    setHidden(els.thirtyPaybackNote, !els.thirtyPaybackNote.textContent);

    var years = r.years;

    /* Notes that only show when they apply */
    clear(els.thirtyNotes);
    var anyNegativeBill = false;
    for (i = 0; i < years.length; i++) {
      if (years[i].billWithSolar <= -0.5) { anyNegativeBill = true; break; }
    }
    if (anyNegativeBill) {
      els.thirtyNotes.appendChild(h('p', { className: 'thirty-note', text: sec.negativeNote }));
    }
    if (r.inputs.careCostEnabled && r.inputs.careCostPerYear > 0) {
      var careNote = h('p', { className: 'thirty-note' });
      renderToneParts(careNote, sec.careOnNoteParts(r.inputs.careCostPerYear, F));
      els.thirtyNotes.appendChild(careNote);
    }
    if (r.inputs.connection === 'offgrid') {
      els.thirtyNotes.appendChild(h('p', { className: 'thirty-note', text: sec.offgridNote }));
    }

    /* Key years */
    [1, 5, 10, 20, 30].forEach(function (y) {
      var row = years[y - 1];
      var m = els.thirtyMilestones[y];
      setText(m.saved, F.money(row.saving));
      setText(m.total, F.money(row.cumulativeSaving));
    });

    /* Full table: 30 rows, built once and updated in place */
    for (i = 0; i < els.thirtyTableRows.length; i++) {
      var yrRow = years[i];
      var cells = els.thirtyTableRows[i].cells;
      setText(cells.rate, F.money(yrRow.rate, 2));
      setText(cells.unitsYear, F.num(yrRow.unitsMade, 0));
      setText(cells.unitsMonth, F.num(yrRow.unitsPerMonth, 0));
      setText(cells.billWithout, F.money(yrRow.billWithoutSolar));
      setText(cells.billWith, F.money(yrRow.billWithSolar));
      cells.billWith.classList.toggle('is-credit', yrRow.billWithSolar <= -0.5);
      setText(cells.saved, F.money(yrRow.saving));
      setText(cells.total, F.money(yrRow.cumulativeSaving));
    }

    /* Sliders stay in step with the typed boxes in Money and Fine-tune */
    syncThirtySlider(els.priceRiseSlider, r.inputs.priceRisePct, 20, sec.priceRiseHelp);
    syncThirtySlider(els.ageingSlider, r.inputs.yearlyLossPct, 3,
      sec.ageingHelp(r.inputs.firstYearLossPct, F));

    refreshChartWindow();
    refreshThirtySelection();
  }

  /* ------------------------------------------------------------------ */
  /* Plain row data shared by All details, the summary and the PDF        */
  /* ------------------------------------------------------------------ */

  function systemPairs() {
    var r = result;
    var s = r.size;
    var y1 = r.years[0];
    var rows = T.details.systemRows;
    return [
      { label: rows.sizeNeeded, value: F.trim(s.neededKw, 2) + ' kW', tone: 'metric-power' },
      {
        label: rows.panels,
        value: s.isPanelCountAuto ? rows.panelsAuto(s.panels) : rows.panelsManual(s.panels, s.panelsNeeded),
        tone: 'metric-count'
      },
      { label: rows.systemSize, value: F.kw(s.systemKw), tone: 'metric-power' },
      { label: rows.roofArea, value: F.trim(s.roofAreaM2, 1) + ' m\u00B2', tone: 'metric-area' },
      {
        label: rows.roofFree,
        value: r.inputs.roofAreaM2 === null ? T.details.common.notEntered : F.trim(r.inputs.roofAreaM2, 1) + ' m\u00B2',
        tone: r.inputs.roofAreaM2 === null ? null : 'metric-area'
      },
      { label: rows.unitsDay, value: T.details.common.unitsValue(y1.unitsMade / 360, F), className: 'unit-made' },
      { label: rows.unitsMonth, value: T.details.common.unitsValue(y1.unitsPerMonth, F), className: 'unit-made' },
      { label: rows.cover, value: T.details.common.percentValue(s.shareOfUseCovered), tone: 'metric-percent' },
      {
        label: rows.inverter,
        value: F.kw(r.inverter.suggestedKw),
        tone: 'metric-power',
        hint: r.inverter.threePhaseNote ? T.details.common.threePhaseShort : ''
      },
      {
        label: rows.approvedLoad,
        value: r.inputs.approvedLoadKw === null ? T.details.common.notEntered : F.kw(r.inputs.approvedLoadKw),
        tone: r.inputs.approvedLoadKw === null ? null : 'metric-power'
      }
    ];
  }

  function monthlyPairs() {
    var m = result.monthly;
    var rows = T.details.monthlyRows;
    return [
      { label: rows.without, value: F.money(m.billWithoutSolar), hint: T.details.common.perMonth, tone: 'metric-money' },
      {
        label: rows.with,
        value: F.money(m.billWithSolar, m.billWithSolar < 0 ? 2 : 0),
        hint: T.details.common.perMonth,
        tone: 'metric-money',
        className: m.billWithSolar < 0 ? 'is-credit' : ''
      },
      { label: rows.saving, value: F.money(m.saving), hint: T.details.common.perMonth, tone: 'metric-money' },
      { label: rows.unitsBought, value: T.details.common.unitsValue(m.unitsBought, F), className: 'unit-used' },
      { label: rows.unitsSent, value: T.details.common.unitsValue(m.unitsExported, F), className: 'unit-made' }
    ];
  }

  function moneyPairs() {
    var r = result;
    var c = r.cost;
    var rows = T.details.moneyRows;
    var list = [
      {
        label: rows.total,
        value: F.money(c.systemPrice),
        tone: 'metric-money',
        tag: c.isEstimate && r.size.panels > 0 ? T.app.estimateTag : '',
        tagClass: 'tag-estimate'
      }
    ];
    if (r.battery) {
      list.push(c.batteryPriceMissing
        ? { label: rows.battery, value: rows.batteryMissing, className: 'is-warn' }
        : { label: rows.battery, value: F.money(c.batteryPrice), tone: 'metric-money' });
    }
    list.push({
      label: rows.subsidy,
      value: F.money(c.subsidy),
      tone: 'metric-money',
      tag: c.isSubsidyOverride ? rows.subsidyOverrideTag : '',
      tagClass: 'tag-check'
    });
    list.push({ label: rows.netCost, value: F.money(c.netCost), tone: 'metric-money' });
    list.push({ label: rows.saved30, value: F.money(r.totals.totalSaved30), tone: 'metric-money' });
    list.push({
      label: rows.ahead30, value: F.money(r.totals.aheadAfter30),
      tone: 'metric-money',
      className: r.totals.aheadAfter30 >= 0 ? 'is-credit' : 'is-warn'
    });
    list.push({ label: rows.payback, value: paybackShort(r.payback), tone: 'metric-time' });
    list.push({
      label: rows.irr,
      value: r.irr === null ? rows.irrNone : T.details.common.returnValue(r.irr, F),
      tone: r.irr === null ? null : 'metric-percent'
    });
    return list;
  }

  function batteryPairs() {
    var b = result.battery;
    if (!b) return [];
    var rows = T.details.batteryRows;
    return [
      { label: rows.type, value: b.type === 'leadAcid' ? T.sections.connection.typeLead : T.sections.connection.typeLithium },
      { label: rows.backup, value: T.details.common.backupValue(b.backupWatts, b.hours, F), parts: T.details.common.backupParts(b.backupWatts, b.hours, F) },
      { label: rows.capacity, value: S.formatKwh(b.capacityKwh), tone: 'metric-power' },
      { label: rows.ah, value: T.details.common.ahValue(b.ah48v), tone: 'metric-power' },
      b.priceMissing
        ? { label: rows.price, value: rows.missing, className: 'is-warn' }
        : { label: rows.price, value: F.money(b.price), tone: 'metric-money' }
    ];
  }

  function pairPlainText(pair) {
    if (pair.tag) return pair.value + ' (' + pair.tag + ')';
    if (pair.hint) return pair.value + ' ' + pair.hint;
    return pair.value;
  }

  function renderKV(dl, pairs) {
    clear(dl);
    pairs.forEach(function (pair) {
      var dd = h('dd', { className: pair.className || null });
      // A status colour (credit green, warning amber) wins over the metric
      // colour when both apply, so "ahead" and "credit" amounts stay clear.
      var hasStatus = !!pair.className && /is-(credit|warn)/.test(pair.className);
      if (pair.parts) renderToneParts(dd, pair.parts);
      else if (pair.tone && !hasStatus) dd.appendChild(h('span', { className: pair.tone, text: pair.value }));
      else dd.appendChild(document.createTextNode(pair.value));
      if (pair.tag) dd.appendChild(h('span', { className: 'tag ' + pair.tagClass, text: pair.tag }));
      if (pair.hint) dd.appendChild(h('small', { text: pair.hint }));
      dl.appendChild(h('div', null, h('dt', { text: pair.label }), dd));
    });
  }

  /* ------------------------------------------------------------------ */
  /* All details                                                         */
  /* ------------------------------------------------------------------ */

  BUILDERS.details = function (body) {
    var explainedBody = h('div');
    var compareWrap = h('div', { className: 'compare-wrap' });
    var compareNote = h('p', { className: 'compare-note' });
    var systemRows = h('dl', { className: 'kv' });
    var monthlyRows = h('dl', { className: 'kv' });
    var monthlyNote = h('p', { className: 'detail-text muted', text: T.details.monthlyRows.noteNegative, hidden: true });
    var moneyRows = h('dl', { className: 'kv' });
    var irrHelp = h('p', { className: 'detail-text muted', text: T.details.moneyRows.irrHelp });
    var batteryRows = h('dl', { className: 'kv' });
    var batteryNote = h('p', { className: 'detail-text muted', text: T.details.batteryRows.note });
    var batteryBlock = h('div', { className: 'detail-block' },
      h('h3', { className: 'detail-title', text: T.details.batteryTitle }),
      batteryRows, batteryNote
    );

    body.appendChild(h('div', { className: 'detail-block' },
      h('h3', { className: 'detail-title', text: T.details.explainedTitle }),
      explainedBody
    ));
    body.appendChild(h('div', { className: 'detail-block' },
      h('h3', { className: 'detail-title', text: T.details.compareTitle }),
      h('p', { className: 'detail-text', text: T.details.compareIntro }),
      h('p', { className: 'compare-hint', text: T.details.compareHint }),
      compareWrap, compareNote
    ));
    body.appendChild(h('div', { className: 'detail-block' },
      h('h3', { className: 'detail-title', text: T.details.systemTitle }),
      systemRows
    ));
    body.appendChild(h('div', { className: 'detail-block' },
      h('h3', { className: 'detail-title', text: T.details.monthlyTitle }),
      monthlyRows, monthlyNote
    ));
    body.appendChild(h('div', { className: 'detail-block' },
      h('h3', { className: 'detail-title', text: T.details.moneyTitle }),
      moneyRows, irrHelp
    ));
    body.appendChild(batteryBlock);

    els.explainedBody = explainedBody;
    els.compareWrap = compareWrap;
    els.compareNote = compareNote;
    els.systemRows = systemRows;
    els.monthlyRows = monthlyRows;
    els.monthlyNote = monthlyNote;
    els.moneyRows = moneyRows;
    els.batteryRows = batteryRows;
    els.batteryBlock = batteryBlock;
  };

  function compareScenarios() {
    var list = [{ label: T.details.compareCols.plan, res: result }];
    var panels = result.size.panels;
    function withChanges(changes) {
      return Calc.calculate(Object.assign({}, state.inputs, changes));
    }
    if (panels > 0) {
      list.push({
        label: T.details.compareCols.fewer(panels - 1),
        res: withChanges({ panelsManual: panels - 1 })
      });
    }
    list.push({
      label: T.details.compareCols.more(panels + 1),
      res: withChanges({ panelsManual: panels + 1 })
    });
    var conn = result.inputs.connection;
    if (conn === 'grid') {
      list.push({
        label: T.details.compareCols.withBattery,
        res: withChanges({ connection: 'hybrid' })
      });
    } else {
      list.push({
        label: T.details.compareCols.withoutBattery,
        res: withChanges({ connection: 'grid' })
      });
    }
    return list;
  }

  function refreshCompare() {
    var wrap = els.compareWrap;
    if (!wrap) return;
    var list = compareScenarios();
    var table = h('table', { className: 'compare-table' });
    var headRow = h('tr', null, h('th', { scope: 'col', 'aria-label': T.details.compareTitle }));
    list.forEach(function (scenario, index) {
      headRow.appendChild(h('th', {
        scope: 'col', className: index === 0 ? 'is-current' : null,
        text: scenario.label
      }));
    });
    var thead = h('thead', null, headRow);
    var tbody = h('tbody');
    var rowDefs = [
      ['size', function (r) { return F.kw(r.size.systemKw); }, 'metric-power'],
      ['pay', function (r) { return F.money(r.cost.netCost); }, 'metric-money'],
      ['saving', function (r) { return F.money(r.years[0].saving); }, 'metric-money'],
      ['payback', function (r) { return paybackShort(r.payback); }, 'metric-time'],
      ['subsidy', function (r) { return F.money(r.cost.subsidy); }, 'metric-money']
    ];
    rowDefs.forEach(function (def) {
      var tr = h('tr', null, h('th', { scope: 'row', text: T.details.compareRows[def[0]] }));
      list.forEach(function (scenario, index) {
        tr.appendChild(h('td', {
          className: (index === 0 ? 'is-current ' : '') + def[2],
          text: def[1](scenario.res)
        }));
      });
      tbody.appendChild(tr);
    });
    table.appendChild(thead);
    table.appendChild(tbody);
    clear(wrap);
    wrap.appendChild(table);

    var conn = result.inputs.connection;
    var note = '';
    if (conn === 'grid') note = T.details.compareBatteryNote(result, F);
    else if (conn === 'hybrid') note = T.details.compareNoBatteryCurrent;
    else note = T.details.compareOffgridNote;
    setText(els.compareNote, note);
  }

  function refreshDetails() {
    if (!els.systemRows) return;
    var r = result;

    clear(els.explainedBody);
    var paragraphs = T.details.explained(r, F, ctx);
    paragraphs.forEach(function (text) {
      els.explainedBody.appendChild(h('p', { className: 'detail-text', text: text }));
    });

    refreshCompare();
    renderKV(els.systemRows, systemPairs());
    renderKV(els.monthlyRows, monthlyPairs());
    setHidden(els.monthlyNote, !(r.monthly.billWithSolar < 0));
    renderKV(els.moneyRows, moneyPairs());
    setHidden(els.batteryBlock, !r.battery);
    if (r.battery) renderKV(els.batteryRows, batteryPairs());
  }

  /* ------------------------------------------------------------------ */
  /* Save and share                                                      */
  /* ------------------------------------------------------------------ */

  function getShareLink() {
    var base = window.location.href.split('#')[0];
    return S.buildShareUrl(base, state);
  }

  function buildSummaryText() {
    var r = result;
    var lines = [];
    lines.push(T.pinned.headline(r, F));
    lines.push(T.pinned.savingLabel + ': ' + F.money(r.years[0].saving));
    lines.push(T.pinned.payLabel + ': ' + F.money(r.cost.netCost) +
      (r.cost.isEstimate && r.size.panels > 0 ? ' (' + T.app.estimateTag + ')' : ''));
    lines.push(T.pinned.paybackLabel + ': ' + paybackShort(r.payback));
    if (r.size.panels > 0) lines.push(T.sections.thirty.headline(r, F));

    function addSection(title, pairs) {
      if (!pairs.length) return;
      lines.push('');
      lines.push(title + ':');
      pairs.forEach(function (pair) {
        lines.push('\u2022 ' + pair.label + ': ' + pairPlainText(pair));
      });
    }
    addSection(T.share.summarySections.system, systemPairs());
    addSection(T.share.summarySections.monthly, monthlyPairs());
    addSection(T.share.summarySections.money, moneyPairs());
    if (r.battery) addSection(T.share.summarySections.battery, batteryPairs());

    var warningLines = r.warnings.map(warningText).filter(Boolean);
    if (warningLines.length) {
      lines.push('');
      lines.push(T.warnings.title + ':');
      warningLines.forEach(function (text) { lines.push('\u2022 ' + text); });
    }
    lines.push('');
    lines.push(T.share.summaryFooter);
    lines.push(T.app.rulesLine(F.date(CFG.meta.rulesLastChecked)));
    return lines.join('\n');
  }

  function showToast(message) {
    var toast = byId('toast');
    if (!toast) return;
    setText(toast, message);
    setHidden(toast, false);
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { setHidden(toast, true); }, 2600);
  }

  function copyText(text, done) {
    function fallback() {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      area.style.left = '0';
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      document.body.removeChild(area);
      done(ok);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
    } else {
      fallback();
    }
  }

  function copyWithToast(text) {
    copyText(text, function (ok) {
      showToast(ok ? T.share.copied : T.share.copyFailed);
    });
  }

  function openWhatsApp() {
    var text = buildSummaryText() + '\n\n' + getShareLink();
    var url = 'https://wa.me/?text=' + encodeURIComponent(text);
    var win = window.open(url, '_blank', 'noopener');
    if (!win) window.location.href = url;
  }

  function shareNative() {
    var text = buildSummaryText();
    var link = getShareLink();
    if (!navigator.share) return;
    navigator.share({ title: T.share.shareTitle, text: text, url: link }).catch(function () { /* person closed the share sheet */ });
  }

  function resetAll() {
    if (!window.confirm(T.app.resetConfirm)) return;
    var keepTheme = state.ui.theme;
    try { window.localStorage.removeItem(S.STORE_KEY); } catch (err) { /* ignore */ }
    state = S.createInitialState();
    state.ui.theme = keepTheme;
    restoreNote = false;
    activeExplain = null;
    lastAnswers = {};
    firstRefresh = true;
    customDraft = { count: 1, watts: 100, hours: 1 };
    try { window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch (err) { /* ignore */ }
    writeStorage();
    buildAll();
    showToast(T.app.resetDone);
    window.scrollTo(0, 0);
  }

  BUILDERS.share = function (body) {
    body.appendChild(h('p', { className: 'intro-text', text: T.share.intro }));
    var pdfBtn = h('button', { type: 'button', className: 'btn btn-primary btn-wide', id: 'sharePdfBtn', text: T.share.pdf });
    pdfBtn.addEventListener('click', function () {
      refreshPrintSummary();
      window.print();
    });
    var waBtn = h('button', { type: 'button', className: 'btn', id: 'shareWhatsAppBtn', text: T.share.whatsapp });
    waBtn.addEventListener('click', openWhatsApp);
    var shareBtn = h('button', { type: 'button', className: 'btn', id: 'shareNativeBtn', text: T.share.nativeShare, hidden: !nativeShareAvailable });
    shareBtn.addEventListener('click', shareNative);
    var copySummaryBtn = h('button', { type: 'button', className: 'btn', id: 'copySummaryBtn', text: T.share.copySummary });
    copySummaryBtn.addEventListener('click', function () { copyWithToast(buildSummaryText()); });
    var copyLinkBtn = h('button', { type: 'button', className: 'btn', id: 'copyLinkBtn', text: T.share.copyLink });
    copyLinkBtn.addEventListener('click', function () { copyWithToast(getShareLink()); });
    var resetBtn = h('button', { type: 'button', className: 'btn btn-ghost btn-sm', id: 'resetAllBtn', text: T.app.resetAll });
    resetBtn.addEventListener('click', resetAll);

    body.appendChild(h('div', { className: 'share-grid' },
      pdfBtn, waBtn, shareBtn, copySummaryBtn, copyLinkBtn
    ));
    body.appendChild(h('p', { className: 'link-hint', text: T.share.linkHint }));
    body.appendChild(h('div', { className: 'btn-row' }, resetBtn));
    els.shareNativeBtn = shareBtn;
  };

  function refreshShare() {
    if (els.shareNativeBtn) setHidden(els.shareNativeBtn, !nativeShareAvailable);
  }

  /* ------------------------------------------------------------------ */
  /* Warnings (only those that apply)                                    */
  /* ------------------------------------------------------------------ */

  function warningText(w) {
    switch (w.code) {
      case 'roofTooSmall':
        return w.fitCount === 0 ? T.warnings.roofTooSmallZero : T.warnings.roofTooSmall(w);
      case 'tooFewPanels':
        return T.warnings.tooFewPanels(w);
      case 'aboveApprovedLoad':
        return T.warnings.aboveApprovedLoad(w, F);
      case 'careCostAboveSavings':
        return T.warnings.careCostAboveSavings(w, F);
      default:
        return '';
    }
  }

  function refreshWarnings() {
    var box = byId('warnings');
    if (!box) return;
    clear(box);
    if (!result.warnings.length) {
      setHidden(box, true);
      return;
    }
    result.warnings.forEach(function (w) {
      box.appendChild(h('div', { className: 'warning' },
        h('span', { className: 'warning-mark', 'aria-hidden': 'true', text: '!' }),
        h('span', { text: warningText(w) })
      ));
    });
    setHidden(box, false);
  }

  /* ------------------------------------------------------------------ */
  /* Print summary (clean PDF through the browser print dialog)           */
  /* ------------------------------------------------------------------ */

  function appendPrintSection(root, title, pairs) {
    if (!pairs.length) return;
    var dl = h('dl', { className: 'kv' });
    renderKV(dl, pairs);
    root.appendChild(h('section', { className: 'print-section' },
      h('h2', { text: title }), dl
    ));
  }

  function refreshPrintSummary() {
    var root = byId('printSummary');
    if (!root || !result) return;
    clear(root);
    root.appendChild(h('div', { className: 'print-head' },
      h('h1', { text: T.print.heading }),
      h('p', { text: T.pinned.headline(result, F) }),
      h('p', { text: T.print.inputsLine(result, F) })
    ));

    var answerItems = [
      [T.pinned.savingLabel, F.money(result.years[0].saving)],
      [T.pinned.payLabel, F.money(result.cost.netCost) + (result.cost.isEstimate && result.size.panels > 0 ? ' (' + T.app.estimateTag + ')' : '')],
      [T.pinned.paybackLabel, paybackShort(result.payback)]
    ];
    root.appendChild(h('div', { className: 'print-answers' },
      answerItems.map(function (item) {
        return h('div', { className: 'print-answer' }, h('span', { text: item[0] }), h('strong', { text: item[1] }));
      })
    ));
    if (result.size.panels > 0) {
      root.appendChild(h('p', { className: 'print-lead', text: T.sections.thirty.headline(result, F) }));
    }
    if (result.cost.isEstimate && result.size.panels > 0) {
      root.appendChild(h('p', { className: 'print-note', text: T.print.estimateNote }));
    }

    appendPrintSection(root, T.share.summarySections.system, systemPairs());
    appendPrintSection(root, T.share.summarySections.monthly, monthlyPairs());
    appendPrintSection(root, T.share.summarySections.money, moneyPairs());
    if (result.battery) appendPrintSection(root, T.share.summarySections.battery, batteryPairs());

    var warningLines = result.warnings.map(warningText).filter(Boolean);
    if (warningLines.length) {
      var warnSection = h('section', { className: 'print-section' }, h('h2', { text: T.warnings.title }));
      warningLines.forEach(function (text) { warnSection.appendChild(h('p', { className: 'print-warning', text: text })); });
      root.appendChild(warnSection);
    }
    root.appendChild(h('p', { className: 'print-note', text: T.print.rulesLine(F.date(CFG.meta.rulesLastChecked), ctx) }));
    root.appendChild(h('p', { className: 'print-note', text: T.share.summaryFooter }));
  }

  /* ------------------------------------------------------------------ */
  /* Refresh everything                                                  */
  /* ------------------------------------------------------------------ */

  function refresh(opts) {
    opts = opts || {};
    for (var i = 0; i < steppers.length; i++) steppers[i].refresh(opts.skipEl);
    refreshUse();
    refreshPanels();
    refreshConnection();
    refreshMoney();
    refreshFineTune();
    refreshThirty();
    refreshDetails();
    refreshShare();
    refreshWarnings();
    refreshPinned();

    setHidden(byId('restoreNote'), !restoreNote);
    setText(byId('savedNote'), storageOk ? T.app.savedOnDevice : T.app.notSaved);
    setText(byId('rulesLine'), T.app.rulesLine(F.date(CFG.meta.rulesLastChecked)));
    setText(byId('themeLabel'), effectiveTheme() === 'dark' ? T.a11y.themeToLight : T.a11y.themeToDark);
    firstRefresh = false;
    updatePinnedHeight();
  }

  function applyStaticText() {
    document.documentElement.lang = 'en';
    document.title = T.meta.title;
    setText(byId('skipLink'), T.a11y.skip);
    setText(byId('brandText'), T.app.brand);
    setText(byId('ansSavingLabel'), T.pinned.savingLabel);
    setText(byId('ansPayLabel'), T.pinned.payLabel);
    setText(byId('ansPaybackLabel'), T.pinned.paybackLabel);
    setText(byId('restoreNote'), T.app.restoreNote);
    var close = byId('explainClose');
    if (close) close.setAttribute('aria-label', T.a11y.close);
    var jumps = { use: 'use', panels: 'panels', money: 'money', thirty: 'thirty' };
    var jumpButtons = document.querySelectorAll('.jump');
    for (var i = 0; i < jumpButtons.length; i++) {
      var key = jumpButtons[i].getAttribute('data-jump');
      if (jumps[key]) setText(jumpButtons[i], T.pinned.jump[key]);
    }
    var portal = byId('portalLink');
    if (portal) {
      portal.href = CFG.subsidy.portalUrl;
      setText(portal, T.app.rulesLink);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Start                                                               */
  /* ------------------------------------------------------------------ */

  function init() {
    resolveInitialState();
    applyStaticText();
    applyTheme();
    bindPinnedEvents();
    buildAll();
    updatePinnedHeight();

    var toggle = byId('themeToggle');
    if (toggle) toggle.addEventListener('click', toggleTheme);
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var onChange = function () { if (state.ui.theme === 'auto') applyTheme(); };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
    window.addEventListener('beforeprint', refreshPrintSummary);
    window.addEventListener('resize', updatePinnedHeight);
    if (typeof ResizeObserver !== 'undefined') {
      try { new ResizeObserver(updatePinnedHeight).observe(byId('pinned')); } catch (err) { /* ignore */ }
    }
  }

  function bindPinnedEvents() {
    var map = {
      answerHeadline: 'size',
      ansSavingBtn: 'saving',
      ansPayBtn: 'pay',
      ansPaybackBtn: 'payback'
    };
    Object.keys(map).forEach(function (id) {
      var node = byId(id);
      if (node) node.addEventListener('click', function () { setExplain(map[id]); });
    });
    var close = byId('explainClose');
    if (close) close.addEventListener('click', function () { activeExplain = null; refreshPinned(); updatePinnedHeight(); });
    var jumps = document.querySelectorAll('.jump');
    for (var i = 0; i < jumps.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () { jumpTo(btn.getAttribute('data-jump')); });
      })(jumps[i]);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
