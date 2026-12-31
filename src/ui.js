/*
 * Home Solar Planner — screen code (Theme B · Warm editorial, Stage A).
 *
 * All maths lives in calc.js. State, formatting and share links live in
 * state.js. Every word comes from src/text/en.js. This file only builds the
 * page, listens to the person and shows the result.
 *
 * ES5 style on purpose: no template literals, no arrow functions, so the
 * app still runs on cheap phones and old browsers, including from file://.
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
    date: S.formatDate,
    grouped: function (v, dec) {
      var places = dec === undefined ? 2 : dec;
      var r = Calc.roundTo(v, places);
      if (r === 0) r = 0;
      try {
        return r.toLocaleString('en-IN', { maximumFractionDigits: places });
      } catch (err) {
        return S.formatTrim(r, places);
      }
    },
    rate: function (v) { return '\u20B9' + S.formatTrim(v, 2); },
    pct: function (v) { return S.formatTrim(v, 1) + '%'; }
  };

  /* ------------------------------------------------------------------ */
  /* Field table                                                         */
  /* ------------------------------------------------------------------ */

  var NON_NULLABLE = {
    rate: true, exportCredit: true, panelWatts: true, sunHours: true,
    efficiencyPct: true, priceRisePct: true, firstYearLossPct: true,
    yearlyLossPct: true, planYear: true, careCostPerYear: true
  };

  var FIELDS = {
    rate: { min: 0.1, max: 100, step: 0.5, dec: 2, integer: false, money: true },
    exportCredit: { min: 0, max: 100, step: 0.25, dec: 2, integer: false, money: true },
    panelWatts: { min: 50, max: 2000, step: 5, dec: 0, integer: true },
    totalPrice: { min: 0, max: 99999999, step: 5000, dec: 0, integer: true, money: true, nullable: true },
    subsidy: { min: 0, max: 99999999, step: 5000, dec: 0, integer: true, money: true, nullable: true },
    roofAreaM2: { min: 0, max: 100000, step: 1, dec: 1, integer: false, nullable: true },
    approvedLoadKw: { min: 0, max: 10000, step: 0.5, dec: 2, integer: false, nullable: true },
    inverterKw: { min: 0.5, max: 100, step: 0.5, dec: 2, integer: false },
    sunHours: { min: 0.5, max: 12, step: 0.5, dec: 1, integer: false },
    efficiencyPct: { min: 10, max: 100, step: 1, dec: 1, integer: false },
    priceRisePct: { min: 0, max: 30, step: 0.5, dec: 1, integer: false },
    firstYearLossPct: { min: 0, max: 20, step: 0.5, dec: 1, integer: false },
    yearlyLossPct: { min: 0, max: 10, step: 0.1, dec: 2, integer: false },
    planYear: { min: 1, max: 30, step: 1, dec: 0, integer: true },
    careCostPerYear: { min: 0, max: 1000000, step: 500, dec: 0, integer: true, money: true }
  };

  var FINE_KEYS = ['roofAreaM2', 'approvedLoadKw', 'inverterKw', 'sunHours', 'efficiencyPct',
    'priceRisePct', 'planYear', 'firstYearLossPct', 'yearlyLossPct', 'careCostPerYear'];

  // How long a warning stays on screen before hiding by itself (ms).
  var WARN_SHOW_MS = 5000;

  var WARN_TARGET = {
    roofTooSmall: 'panels',
    tooFewPanels: 'panels',
    aboveApprovedLoad: 'panels',
    careCostAboveSavings: 'careCostPerYear',
    subsidyAboveCost: 'subsidy'
  };

  // Appliance calculator limits for the three fields on each row.
  var AP_LIMITS = {
    count: { min: 0, max: 999, step: 1, dec: 0 },
    watts: { min: 0, max: 100000, step: 10, dec: 0 },
    hours: { min: 0, max: 24, step: 0.5, dec: 2 }
  };

  var AP_ICON = {
    ledBulb: 'bulb', fanNormal: 'fan', fanBldc: 'fan', fridge: 'fridge', acInverter: 'ac',
    geyser: 'geyser', washingMachine: 'washer', waterPump: 'drop', inductionCooktop: 'cooktop',
    tv: 'tv', laptop: 'laptop', mixerGrinder: 'mixer', phoneCharger: 'phone', wifiRouter: 'router'
  };

  var AP_FAN_NAME = /\bfan\b/i;
  var AP_BULB_NAME = /bulb|lamp|\blight\b/i;

  // Simple line drawings for the appliance rows.
  var AP_SVG = {
    bulb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 17.5h6M10 20.5h4M12 3.2a5.8 5.8 0 0 0-3.5 10.4c.7.6 1.1 1.4 1.1 2.2v1.7h4.8v-1.7c0-.8.4-1.6 1.1-2.2A5.8 5.8 0 0 0 12 3.2Z"/><path d="M12 6.5v3M8.6 7.6l1.4 1.4M15.4 7.6 14 9"/></svg>',
    fan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g><path d="M12 9.8c0-4 1.4-6.8 3.4-6.8 1.8 0 2.5 1.8 1.5 3.5-.9 1.6-2.8 2.8-4.9 3.3Z"/><path d="M12 9.8c0-4 1.4-6.8 3.4-6.8 1.8 0 2.5 1.8 1.5 3.5-.9 1.6-2.8 2.8-4.9 3.3Z" transform="rotate(120 12 12)"/><path d="M12 9.8c0-4 1.4-6.8 3.4-6.8 1.8 0 2.5 1.8 1.5 3.5-.9 1.6-2.8 2.8-4.9 3.3Z" transform="rotate(240 12 12)"/></g><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/></svg>',
    fridge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6.5" y="2.8" width="11" height="18.4" rx="2"/><path d="M6.5 10h11M9.5 6v2M9.5 12.5v2.5"/></svg>',
    ac: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5.5" width="18" height="7" rx="2"/><path d="M5.5 9h13M7 15.5v2M11 15.5v3M15 15.5v2M18.5 15.5v2"/></svg>',
    geyser: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="3.5" width="10" height="17" rx="3.2"/><path d="M12 7.5v2.2M10 16.5h4"/></svg>',
    washer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="3" width="15" height="18" rx="2"/><circle cx="12" cy="13.5" r="4"/><path d="M7.5 6.6h.01M10.5 6.6h4.5"/></svg>',
    drop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.2c3.4 4.2 5.8 7.2 5.8 10a5.8 5.8 0 0 1-11.6 0c0-2.8 2.4-5.8 5.8-10Z"/><path d="M9.2 14.2a2.9 2.9 0 0 0 2.5 2.7"/></svg>',
    cooktop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="7.5" width="17" height="11.5" rx="2"/><circle cx="8" cy="13.2" r="2.3"/><circle cx="15.5" cy="13.2" r="2.3"/><path d="M7 4.8h10"/></svg>',
    tv: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="11.5" rx="2"/><path d="M9 20h6M12 16.5V20"/></svg>',
    laptop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="5" width="14" height="10" rx="1.6"/><path d="M2.8 18.5h18.4l-1.4-3H4.2l-1.4 3Z"/></svg>',
    mixer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 3h7l-.8 6.5h-5.4L8.5 3ZM9.7 9.5 8 15h8l-1.7-5.5"/><rect x="5.5" y="15" width="12" height="5.6" rx="2"/><path d="M17.5 17.8h1.8"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7.5" y="3" width="9" height="18" rx="2"/><path d="M10.5 17.6h3M10.5 6.3h3"/></svg>',
    router: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="12.5" width="16" height="7" rx="2"/><path d="M7.5 16h.01M10.5 16h.01M12 9.6c0-2.6 1.8-4.6 4.3-4.6M12 6.6c0-1 .8-1.8 1.8-1.8"/></svg>',
    plug: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3.2v4M15 3.2v4M6.5 7.2h11v3.3a5.5 5.5 0 0 1-11 0V7.2ZM12 16v4.8"/></svg>'
  };

  var state;
  var result;
  var els = {};
  var inputs = {};
  var noRoll = true;
  var reducedMotion = false;
  var currentView = 'system';
  var saveTimer = null;
  var toastTimer = null;
  var pulseTimer = null;
  var warnTimer = null;
  var warnSig = '';
  var warnHover = false;
  var warnFocus = false;
  var activeSheet = null;
  var lastFocus = null;
  var topbarH = 62;
  var fitQueued = false;
  var apRows = [];
  var apCustomDraft = { count: 1, watts: 0, hours: 1 };
  var apCustomSeq = 0;
  var apAnimTimer = null;
  var apAnimRow = null;
  var yrAnimRaf = 0;
  var yrAnimToken = 0;
  var yrTableRows = [];
  var yrXLabelsBuilt = false;
  var yrBurstBuilt = false;
  var yrGeom = null;
  var yrInspectYear = null;
  var yrTapActive = false;
  var yrTapId = null;
  var yrTapStartYear = null;
  var yrTapWasSame = false;
  var yrTapMoved = false;
  var cmpList = null;
  var cmpMode = 'all';
  var cmpSlots = null;
  var cmpGeom = null;
  var cmpInspectYear = null;
  var cmpTapActive = false;
  var cmpTapId = null;
  var cmpTapStartYear = null;
  var cmpTapWasSame = false;
  var cmpTapMoved = false;
  var cmpXLabelsBuilt = false;
  var cmpRaceLanes = [];
  var cmpRaceRaf = 0;
  var cmpRaceToken = 0;
  var cmpChartRaf = 0;
  var cmpChartToken = 0;

  /* ------------------------------------------------------------------ */
  /* Tiny helpers                                                        */
  /* ------------------------------------------------------------------ */

  function $(id) { return document.getElementById(id); }

  function on(el, type, fn, opts) {
    if (el) el.addEventListener(type, fn, opts || false);
  }

  function getPath(obj, path) {
    var parts = String(path || '').split('.');
    var cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur === null || cur === undefined) return '';
      cur = cur[parts[i]];
    }
    return cur === undefined || cur === null ? '' : cur;
  }

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  function isFiniteNum(v) { return typeof v === 'number' && isFinite(v); }

  function inputId(key) {
    return 'in' + key.charAt(0).toUpperCase() + key.slice(1);
  }

  /* ------------------------------------------------------------------ */
  /* Rolling numbers                                                     */
  /* ------------------------------------------------------------------ */

  function cancelRoll(el) {
    if (el && el.__rollRaf) { cancelAnimationFrame(el.__rollRaf); el.__rollRaf = 0; }
  }

  function roll(el, value, formatter, className) {
    if (!el) return;
    if (className !== undefined) el.className = className;
    if (!isFiniteNum(value)) {
      cancelRoll(el); el.__rollValue = null; el.textContent = '';
      return;
    }
    var prev = el.__rollValue;
    if (noRoll || reducedMotion || typeof prev !== 'number' || prev === value) {
      cancelRoll(el);
      el.__rollValue = value;
      el.__rollNow = value;
      el.__rollToken = (el.__rollToken || 0) + 1;
      el.textContent = formatter(value);
      return;
    }
    if (el.__rollRaf) {
      cancelAnimationFrame(el.__rollRaf);
      el.__rollRaf = 0;
      if (typeof el.__rollNow === 'number') prev = el.__rollNow;
    }
    var from = prev;
    var to = value;
    var start = null;
    var duration = 340;
    var token = (el.__rollToken || 0) + 1;
    el.__rollToken = token;

    function frame(ts) {
      if (el.__rollToken !== token) return;
      if (start === null) start = ts;
      var p = Math.min(1, (ts - start) / duration);
      var eased = 1 - Math.pow(1 - p, 3);
      var cur = from + (to - from) * eased;
      el.__rollNow = cur;
      el.textContent = formatter(cur);
      if (p < 1) {
        el.__rollRaf = requestAnimationFrame(frame);
      } else {
        el.__rollRaf = 0;
        el.__rollNow = to;
        el.__rollValue = to;
        el.textContent = formatter(to);
      }
    }
    el.__rollRaf = requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------ */
  /* Text that never changes                                            */
  /* ------------------------------------------------------------------ */

  function applyStaticText() {
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var text = getPath(T, nodes[i].getAttribute('data-i18n'));
      if (typeof text === 'string') nodes[i].textContent = text;
    }
    var aria = document.querySelectorAll('[data-i18n-aria]');
    for (var j = 0; j < aria.length; j++) {
      var label = getPath(T, aria[j].getAttribute('data-i18n-aria'));
      if (typeof label === 'string') aria[j].setAttribute('aria-label', label);
    }
    var ph = document.querySelectorAll('[data-i18n-placeholder]');
    for (var k = 0; k < ph.length; k++) {
      var hint = getPath(T, ph[k].getAttribute('data-i18n-placeholder'));
      if (typeof hint === 'string') ph[k].setAttribute('placeholder', hint);
    }
    // Placeholder view (Learn is the last one waiting for its stage)
    els.phLearnTitle.textContent = T.placeholders.learn.title;
    els.phLearnText.textContent = T.placeholders.learn.text;
  }

  /* ------------------------------------------------------------------ */
  /* Theme                                                               */
  /* ------------------------------------------------------------------ */

  function prefersDark() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); }
    catch (err) { return false; }
  }

  function resolvedTheme() {
    if (state.ui.theme === 'dark') return 'dark';
    if (state.ui.theme === 'light') return 'light';
    return prefersDark() ? 'dark' : 'light';
  }

  function applyTheme() {
    var theme = resolvedTheme();
    document.documentElement.setAttribute('data-theme', theme);
    if (els.themeBtn) {
      els.themeBtn.setAttribute('aria-label', theme === 'dark' ? T.topbar.toLight : T.topbar.toDark);
    }
  }

  function toggleTheme() {
    state.ui.theme = resolvedTheme() === 'dark' ? 'light' : 'dark';
    applyTheme();
    scheduleSave();
  }

  /* ------------------------------------------------------------------ */
  /* Saving on this device                                               */
  /* ------------------------------------------------------------------ */

  function saveNow() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    try {
      window.localStorage.setItem(S.STORE_KEY, JSON.stringify({
        version: state.version, inputs: state.inputs, ui: state.ui
      }));
    } catch (err) { /* private mode or full storage: the app still works */ }
  }

  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 120);
  }

  function loadState() {
    var loaded = null;
    try {
      var raw = window.localStorage.getItem(S.STORE_KEY);
      if (raw) loaded = JSON.parse(raw);
    } catch (err) { loaded = null; }
    var next = S.sanitizeState(loaded);
    var fromHash = null;
    try { fromHash = S.readPlanFromHash(window.location.hash); } catch (err2) { fromHash = null; }
    if (fromHash) {
      next = fromHash;
      showToast(T.more.restoreNote, 3600);
      try {
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
        }
      } catch (err3) { /* file:// may not allow this */ }
    }
    return next;
  }

  /* ------------------------------------------------------------------ */
  /* Toast                                                               */
  /* ------------------------------------------------------------------ */

  function showToast(text, ms) {
    if (!els.toast) return;
    els.toast.textContent = text;
    els.toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.hidden = true; }, ms || 2200);
  }

  /* ------------------------------------------------------------------ */
  /* Value text for the boxes                                            */
  /* ------------------------------------------------------------------ */

  function cleanText(text, allowDot) {
    var out = '';
    var dot = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (ch >= '0' && ch <= '9') {
        out += ch;
      } else if (ch === '.' && allowDot && !dot) {
        out += ch;
        dot = true;
      }
      if (out.length >= 11) break;
    }
    return out;
  }

  function fieldAllowDot(key) {
    if (key === 'use') return state.ui.useMode !== 'rupees';
    if (key === 'panels') return false;
    var def = FIELDS[key];
    return def ? !def.integer : false;
  }

  function rawValue(key) {
    var i = state.inputs;
    if (key === 'use') {
      if (state.ui.useMode === 'rupees') {
        var bill = state.ui.billRupees === null ? i.monthlyUnits * i.rate : state.ui.billRupees;
        return String(Calc.roundTo(bill, 2));
      }
      return String(Calc.roundTo(i.monthlyUnits, 2));
    }
    if (key === 'panels') return String(result.size.panels);
    if (key === 'inverterKw') return String(result.inverter.kw);
    if (key === 'totalPrice') return i.totalPrice === null ? '' : String(i.totalPrice);
    if (key === 'subsidy') return i.subsidyAmount === null ? '' : String(i.subsidyAmount);
    if (key === 'roofAreaM2') return i.roofAreaM2 === null ? '' : String(i.roofAreaM2);
    if (key === 'approvedLoadKw') return i.approvedLoadKw === null ? '' : String(i.approvedLoadKw);
    if (key === 'careCostPerYear') return String(i.careCostPerYear);
    return String(i[key]);
  }

  function displayValue(key) {
    var i = state.inputs;
    if (key === 'use') {
      if (state.ui.useMode === 'rupees') {
        var bill = state.ui.billRupees === null ? i.monthlyUnits * i.rate : state.ui.billRupees;
        return F.grouped(bill, 2);
      }
      return F.grouped(i.monthlyUnits, 2);
    }
    if (key === 'panels') return F.num(result.size.panels);
    if (key === 'inverterKw') return F.trim(result.inverter.kw, 2);
    if (key === 'totalPrice') {
      if (i.totalPrice === null) return F.grouped(result.cost.systemPrice, 0);
      return F.grouped(i.totalPrice, 0);
    }
    if (key === 'subsidy') return i.subsidyAmount === null ? '' : F.grouped(i.subsidyAmount, 0);
    if (key === 'roofAreaM2') return i.roofAreaM2 === null ? '' : F.trim(i.roofAreaM2, 1);
    if (key === 'approvedLoadKw') return i.approvedLoadKw === null ? '' : F.trim(i.approvedLoadKw, 2);
    if (key === 'rate' || key === 'exportCredit') return F.trim(i[key], 2);
    if (key === 'careCostPerYear') return F.grouped(i.careCostPerYear, 0);
    if (key === 'planYear' || key === 'panelWatts' || key === 'efficiencyPct') return F.trim(i[key], 1);
    return F.trim(i[key], 2);
  }

  function fitInput(input) {
    if (!input) return;
    input.style.fontSize = '';
    if (input.offsetParent === null) return;
    var size = parseFloat(window.getComputedStyle(input).fontSize) || 18;
    var guard = 0;
    while (input.scrollWidth > input.clientWidth + 1 && size > 10.5 && guard < 24) {
      size -= 0.5;
      input.style.fontSize = size + 'px';
      guard++;
    }
  }

  function fitAllInputs() {
    fitQueued = false;
    for (var key in inputs) {
      if (Object.prototype.hasOwnProperty.call(inputs, key)) fitInput(inputs[key]);
    }
    apFitAll();
    cmpFitAll();
  }

  function queueFit() {
    if (fitQueued) return;
    fitQueued = true;
    window.requestAnimationFrame(fitAllInputs);
  }

  /* ------------------------------------------------------------------ */
  /* Changing values                                                     */
  /* ------------------------------------------------------------------ */

  function clampField(key, value) {
    var def = FIELDS[key];
    if (!def) return value;
    var v = clamp(value, def.min, def.max);
    if (def.integer) v = Math.round(v);
    return Calc.roundTo(v, def.dec);
  }

  function setNumberField(key, value) {
    if (key === 'inverterKw') { state.inputs.inverterKwManual = value; return; }
    if (key === 'totalPrice') { state.inputs.totalPrice = value; return; }
    if (key === 'subsidy') { state.inputs.subsidyAmount = value; return; }
    if (key === 'roofAreaM2') { state.inputs.roofAreaM2 = value; return; }
    if (key === 'approvedLoadKw') { state.inputs.approvedLoadKw = value; return; }
    state.inputs[key] = value;
  }

  function handleInput(key, input) {
    var def = FIELDS[key];
    var allowDot = key === 'use' ? state.ui.useMode !== 'rupees' : (def ? !def.integer : false);
    var clean = cleanText(input.value, allowDot);
    if (clean !== input.value) input.value = clean;

    if (clean === '') {
      if (key === 'totalPrice' || key === 'subsidy' || key === 'roofAreaM2' || key === 'approvedLoadKw' || key === 'inverterKw') {
        setNumberField(key, null);
        refresh();
      }
      return;
    }
    var n = Number(clean);
    if (!isFinite(n)) return;

    if (key === 'use') {
      if (state.ui.useMode === 'rupees') {
        state.ui.billRupees = clamp(n, 0, 10000000);
        S.syncUnits(state);
      } else {
        state.inputs.monthlyUnits = clamp(n, 0, 100000);
      }
    } else if (key === 'panels') {
      state.inputs.panelsManual = clamp(Math.floor(n), 0, 500);
    } else {
      setNumberField(key, clampField(key, n));
    }
    refresh();
    scheduleSave();
  }

  function handleBlur(key, input) {
    if (key === 'panels') {
      var typedPanels = input.value === '' ? null : Math.floor(Number(cleanText(input.value, false)));
      if (typedPanels === null || !isFinite(typedPanels)) {
        state.inputs.panelsManual = null;
      } else {
        var clamped = clamp(typedPanels, 0, 500);
        state.inputs.panelsManual = clamped === result.size.autoPanels ? null : clamped;
      }
    }
    if (key === 'inverterKw') {
      var typedInv = input.value === '' ? null : Number(cleanText(input.value, true));
      if (typedInv === null || !isFinite(typedInv) || typedInv <= 0) {
        state.inputs.inverterKwManual = null;
      } else {
        var clampedInv = Calc.roundTo(clamp(typedInv, FIELDS.inverterKw.min, FIELDS.inverterKw.max), FIELDS.inverterKw.dec);
        state.inputs.inverterKwManual = clampedInv === result.inverter.suggestedKw ? null : clampedInv;
      }
    }
    if (key === 'use' && state.ui.useMode === 'units' && input.value === '') {
      state.inputs.monthlyUnits = 0;
    }
    refresh({ formatActive: key });
    scheduleSave();
  }

  function stepField(key, dir) {
    var i = state.inputs;
    var value;
    if (key === 'use') {
      if (state.ui.useMode === 'rupees') {
        var bill = state.ui.billRupees === null ? i.monthlyUnits * i.rate : state.ui.billRupees;
        state.ui.billRupees = clamp(Calc.roundTo(bill + dir * 100, 2), 0, 10000000);
        S.syncUnits(state);
      } else {
        state.inputs.monthlyUnits = clamp(Math.round(i.monthlyUnits + dir * 10), 0, 100000);
      }
    } else if (key === 'panels') {
      var panels = clamp(Math.round(result.size.panels) + dir, 0, 500);
      state.inputs.panelsManual = panels;
    } else if (key === 'inverterKw') {
      var curInv = result.inverter.kw;
      if (curInv <= 0 && dir < 0) return;
      var nextInv = Calc.roundTo(curInv <= 0 ? 0.5 : curInv + dir * FIELDS.inverterKw.step, 2);
      nextInv = clamp(nextInv, FIELDS.inverterKw.min, FIELDS.inverterKw.max);
      state.inputs.inverterKwManual = Math.abs(nextInv - result.inverter.suggestedKw) < 1e-9 ? null : nextInv;
    } else if (key === 'totalPrice') {
      value = clamp(Math.round(result.cost.systemPrice + dir * 5000), 0, 99999999);
      state.inputs.totalPrice = value;
    } else if (key === 'subsidy') {
      if (i.subsidyAmount === null && dir < 0) return; // nothing typed yet: − does nothing
      value = (i.subsidyAmount === null ? 0 : i.subsidyAmount) + dir * 5000;
      state.inputs.subsidyAmount = clamp(Math.round(value), 0, 99999999);
    } else {
      var def = FIELDS[key];
      if (!def) return;
      var cur = i[key];
      if ((key === 'roofAreaM2' || key === 'approvedLoadKw') && cur === null) {
        if (dir < 0) return;
        cur = 0;
      }
      value = clamp(cur + dir * def.step, def.min, def.max);
      value = Calc.roundTo(def.integer ? Math.round(value) : value, def.dec);
      setNumberField(key, value);
    }
    refresh();
    scheduleSave();
  }

  function toggleUseMode() {
    S.setUseMode(state, state.ui.useMode === 'units' ? 'rupees' : 'units');
    refresh();
    scheduleSave();
  }

  /* ------------------------------------------------------------------ */
  /* Refresh the answer                                                  */
  /* ------------------------------------------------------------------ */

  function noteText(c) {
    var notes = [];
    if (c.isEstimate) notes.push(T.hero.noteEstimate);
    if (!c.isSubsidyTyped) notes.push(T.hero.noteBeforeSubsidy);
    if (c.isSubsidyTyped && c.subsidy > c.systemPrice + 1e-9) notes.push(T.hero.noteCovered);
    return notes.join(T.hero.noteSep);
  }

  function fmtInt(v) { return F.num(Math.round(v)); }
  function fmtGrouped1(v) {
    var r = Calc.roundTo(v, 1);
    return S.formatNumber(r, r % 1 === 0 ? 0 : 1);
  }
  function fmtRate(v) { return F.rate(v); }
  function fmtKw(v) { return F.kw(v); }

  function renderAnswer() {
    var c = result.cost;
    var s = result.size;
    var m = result.monthly;
    var pb = result.payback;
    var y1 = result.years[0];
    var i = result.inputs;
    var empty = s.panels === 0;

    if (empty) {
      els.payLead.textContent = T.hero.emptyBig;
      cancelRoll(els.payVal); els.payVal.__rollValue = null;
      els.payVal.hidden = true;
      els.payVal.textContent = '';
      els.payTail.textContent = '';
      els.payNote.textContent = T.hero.emptySmall;
      els.payNote.hidden = false;
      els.answerLines.hidden = true;
    } else {
      els.payVal.hidden = false;
      els.answerLines.hidden = false;
      els.payLead.textContent = T.hero.payBefore;
      roll(els.payVal, c.netCost, F.money, 'money');
      els.payTail.textContent = T.hero.payAfter;
      var note = noteText(c);
      els.payNote.textContent = note;
      els.payNote.hidden = note === '';
    }

    // Monthly saving line
    var monthSave = m.saving;
    if (empty) {
      els.saveLead.textContent = '';
      els.saveVal.hidden = true;
      els.saveTail.textContent = '';
    } else if (monthSave < -0.5) {
      els.saveLead.textContent = T.hero.loseBefore;
      els.saveVal.hidden = false;
      roll(els.saveVal, Math.abs(monthSave), F.money, 'danger');
      els.saveTail.textContent = T.hero.loseAfter;
    } else if (Math.abs(monthSave) <= 0.5) {
      els.saveLead.textContent = '';
      els.saveVal.hidden = true;
      els.saveTail.textContent = T.hero.saveNone;
    } else {
      els.saveLead.textContent = T.hero.saveBefore;
      els.saveVal.hidden = false;
      roll(els.saveVal, monthSave, F.money, 'money');
      els.saveTail.textContent = T.hero.saveAfter;
    }

    // Money back line
    if (empty) {
      els.backLead.textContent = '';
      els.backVal.hidden = true;
      els.backTail.textContent = '';
    } else if (pb.year === null) {
      els.backLead.textContent = '';
      els.backVal.hidden = true;
      els.backTail.textContent = T.hero.backNever;
    } else if (pb.year === 0 || pb.years === 0) {
      els.backLead.textContent = '';
      els.backVal.hidden = true;
      els.backTail.textContent = T.hero.backRightAway;
    } else {
      var whole = Math.max(1, Math.round(pb.years));
      els.backLead.textContent = T.hero.backBefore;
      els.backVal.hidden = false;
      roll(els.backVal, whole, function (v) {
        var n = Math.max(1, Math.round(v));
        return n + (n === 1 ? T.hero.backYearOne : T.hero.backYearMany);
      }, 'time');
      els.backTail.textContent = T.hero.backAfter;
    }

    els.specMade.textContent = empty
      ? '0' + T.hero.specTimes + F.num(i.panelWatts) + T.hero.specWatts
      : F.num(s.panels) + T.hero.specTimes + F.num(i.panelWatts) + T.hero.specWatts;
    els.specKw.textContent = F.kw(s.systemKw);
  }

  /* ------------------------------------------------------------------ */
  /* Refresh the boxes                                                   */
  /* ------------------------------------------------------------------ */

  function renderFields(opts) {
    var i = state.inputs;
    var active = document.activeElement;
    var formatActive = opts && opts.formatActive;
    var allowDotUse = state.ui.useMode !== 'rupees';

    for (var key in inputs) {
      if (!Object.prototype.hasOwnProperty.call(inputs, key)) continue;
      var input = inputs[key];
      // Never jump while the person is typing. On blur we do format the box
      // the person just left (even if the browser still reports it active).
      if (input === active && key !== formatActive) continue;
      input.value = displayValue(key);
    }

    // Monthly use: word, hint, aria, input shape
    var units = state.ui.useMode === 'units';
    els.unitWord.textContent = units ? T.home.unitsWord : T.home.rupeesWord;
    els.useHint.textContent = units ? T.home.switchHintUnits : T.home.switchHintRupees;
    els.unitToggle.setAttribute('aria-label', units ? T.home.switchAriaUnits : T.home.switchAriaRupees);
    els.useStepper.setAttribute('aria-label', T.info.unitsSwitch.title);
    if (inputs.use) {
      inputs.use.setAttribute('inputmode', units && allowDotUse ? 'decimal' : (units ? 'decimal' : 'numeric'));
    }

    // Panels: suggested tag / Use suggested link
    var auto = result.size.isPanelCountAuto;
    els.panelsTag.hidden = !auto;
    els.useSuggested.hidden = auto;

    // Inverter: suggested tag / Use suggested link
    var autoInv = !result.inverter.isManual;
    els.inverterTag.hidden = !autoInv;
    els.useSuggestedInverter.hidden = autoInv;

    // Cost tag: estimate when the box is empty
    els.costTag.hidden = !result.cost.isEstimate;
    if (inputs.totalPrice) {
      inputs.totalPrice.setAttribute('placeholder', T.home.costPlaceholder);
    }
    if (inputs.subsidy) {
      inputs.subsidy.setAttribute('placeholder', T.home.subsidyPlaceholder);
    }
    if (inputs.roofAreaM2) inputs.roofAreaM2.setAttribute('placeholder', T.home.roofPlaceholder);
    if (inputs.approvedLoadKw) inputs.approvedLoadKw.setAttribute('placeholder', T.home.loadPlaceholder);

    // Care cost switch
    var careOn = i.careCostEnabled === true;
    els.careSwitch.setAttribute('aria-checked', careOn ? 'true' : 'false');
    els.careTag.textContent = careOn ? T.home.careOn : T.home.careOff;
    els.careTag.className = 'tag ' + (careOn ? 'credit' : 'off-tag');
    els.careField.className = 'field care-field' + (careOn ? '' : ' is-off');
    els.careHint.textContent = careOn ? T.home.careHintOn : T.home.careHintOff;

    // Notes (not changed by refresh while typing)
    if (els.inQuoteNotes && els.inQuoteNotes !== active) {
      els.inQuoteNotes.value = i.quoteNotes || '';
    }

    queueFit();
  }

  /* ------------------------------------------------------------------ */
  /* Each month                                                          */
  /* ------------------------------------------------------------------ */

  function renderMonth() {
    var m = result.monthly;
    var i = result.inputs;
    var surplus = m.unitsExported > 1e-9;
    var rateUsed = surplus ? i.exportCredit : i.rate;
    var bill = m.billWithSolar;
    var billClass = bill < 0 ? 'p-credit' : 'p-money';

    roll(els.mNowUsed, m.unitsUsed, fmtGrouped1, 'p-used');
    roll(els.mNowRate, i.rate, fmtRate, 'p-money');
    roll(els.mNowBill, m.billWithoutSolar, F.money, 'p-money');
    roll(els.mSolUsed, m.unitsUsed, fmtGrouped1, 'p-used');
    roll(els.mSolMade, m.unitsMade, fmtInt, 'p-made');
    roll(els.mSolRate, rateUsed, fmtRate, 'p-money');
    roll(els.mSolBill, bill, F.money, billClass);
  }

  /* ------------------------------------------------------------------ */
  /* Each year                                                           */
  /* ------------------------------------------------------------------ */

  function renderYear() {
    var y1 = result.years[0];
    var s = result.size;
    var t30 = result.totals;
    var c = result.cost;

    roll(els.yUsed, y1.unitsUsed, fmtInt);
    roll(els.yMade, y1.unitsMade, fmtInt);

    var negative = y1.saving < 0;
    els.ySaveLabel.textContent = negative ? T.year.loseLabel : T.year.saveLabel;
    els.ySave.style.color = negative ? 'var(--danger)' : '';
    roll(els.ySave, Math.abs(y1.saving), F.money);

    if (result.irr === null) {
      els.retBtn.hidden = true;
      els.yRet.textContent = '';
      cancelRoll(els.yRet); els.yRet.__rollValue = null;
    } else {
      els.retBtn.hidden = false;
      roll(els.yRet, result.irr * 100, F.pct);
    }

    roll(els.ySize, s.systemKw, fmtKw);
    roll(els.yRoof, s.roofAreaM2, function (v) { return F.trim(v, 1) + ' ' + T.home.suffix.m2; });
    roll(els.yShare, s.shareOfUseCovered * 100, function (v) { return Math.round(v) + '%'; });
    roll(els.yInverter, result.inverter.kw, function (v) { return F.trim(v, 2) + ' kW'; });
    roll(els.yThirty, t30.aheadAfter30, F.money);
  }

  /* ------------------------------------------------------------------ */
  /* 30 years: headline, chart, sliders, year table                      */
  /* ------------------------------------------------------------------ */

  var YR_NS = 'http://www.w3.org/2000/svg';
  var YR_YEARS = (CFG.time && CFG.time.years) || 30;
  var YR_VB_W = 320;
  var YR_VB_H = 196;
  // The left pad holds the money scale: highest, ₹0 and lowest.
  var YR_PAD = { l: 54, r: 8, t: 26, b: 26 };
  var YR_Y_AXIS_X = 47;
  var YR_DRAW_MS = 1500;
  var YR_X_YEARS = [1, 5, 10, 15, 20, 25, 30];

  function yrX(year) {
    return YR_PAD.l + (year / YR_YEARS) * (YR_VB_W - YR_PAD.l - YR_PAD.r);
  }

  function yrY(value, minV, maxV) {
    var h = YR_VB_H - YR_PAD.t - YR_PAD.b;
    return YR_PAD.t + ((maxV - value) / (maxV - minV)) * h;
  }

  function yrRound2(v) { return Calc.roundTo(v, 2); }

  // Year numbers under the chart, and the small burst drawn around the
  // money-back dot. Built once and only moved when the numbers change.
  function ensureYearChartBits() {
    if (els.yrXLabels && !yrXLabelsBuilt) {
      for (var i = 0; i < YR_X_YEARS.length; i++) {
        var label = document.createElementNS(YR_NS, 'text');
        label.setAttribute('class', 'yr-x-label');
        label.setAttribute('x', String(yrRound2(yrX(YR_X_YEARS[i]))));
        label.setAttribute('y', String(YR_VB_H - 5));
        label.setAttribute('text-anchor', 'middle');
        label.textContent = String(YR_X_YEARS[i]);
        els.yrXLabels.appendChild(label);
      }
      yrXLabelsBuilt = true;
    }
    if (els.yrBurst && !yrBurstBuilt) {
      var dirs = [[-1, -1], [1, -1], [-1, 1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]];
      for (var j = 0; j < dirs.length; j++) {
        var dot = document.createElementNS(YR_NS, 'circle');
        dot.setAttribute('r', j % 2 === 0 ? '3' : '2.4');
        dot.setAttribute('class', 'bd' + (j % 4 + 1));
        var dist = 17 + (j % 3) * 5;
        dot.style.setProperty('--dx', (dirs[j][0] * dist) + 'px');
        dot.style.setProperty('--dy', (dirs[j][1] * dist) + 'px');
        dot.style.setProperty('--bd', (j * 0.03) + 's');
        els.yrBurst.appendChild(dot);
      }
      yrBurstBuilt = true;
    }
  }

  function computeYearsGeom() {
    var r = result;
    var years = r.years || [];
    var netCost = r.cost.netCost;
    // Year 0 is the day the panels are paid for: you stand at minus what you paid.
    var pts = [{ year: 0, value: -netCost }];
    var i;
    for (i = 0; i < years.length; i++) {
      pts.push({ year: years[i].year, value: years[i].cumulativeNet });
    }
    var minV = 0;
    var maxV = 0;
    for (i = 0; i < pts.length; i++) {
      if (pts[i].value < minV) minV = pts[i].value;
      if (pts[i].value > maxV) maxV = pts[i].value;
    }
    // Keep the real highest and lowest amounts for the money scale on the left.
    var topVal = maxV;
    var bottomVal = minV;
    var hasTop = topVal >= 0.5;
    var hasBottom = bottomVal <= -0.5;
    if (maxV - minV < 1) maxV = minV + 1;
    var zeroY = yrY(0, minV, maxV);
    var lineD = '';
    for (i = 0; i < pts.length; i++) {
      pts[i].x = yrX(pts[i].year);
      pts[i].y = yrY(pts[i].value, minV, maxV);
      lineD += (i === 0 ? 'M' : 'L') +
        yrRound2(pts[i].x) + ' ' + yrRound2(pts[i].y) + ' ';
    }
    // Shade the space between the line and the zero line.
    var areaD = 'M' + yrRound2(pts[0].x) + ' ' + yrRound2(zeroY) + ' ';
    for (i = 0; i < pts.length; i++) {
      areaD += 'L' + yrRound2(pts[i].x) + ' ' + yrRound2(pts[i].y) + ' ';
    }
    areaD += 'L' + yrRound2(pts[pts.length - 1].x) + ' ' + yrRound2(zeroY) + ' Z';

    var p = r.payback;
    var hasBack = r.size.panels > 0 && p.within30 === true &&
      p.year !== null && p.year !== undefined;
    var backYear = hasBack ? p.year : null;
    var frac = hasBack ? (isFiniteNum(p.exactYears) ? p.exactYears : backYear) : 0;
    if (frac < 0) frac = 0;
    if (frac > YR_YEARS) frac = YR_YEARS;

    return {
      pts: pts,
      zeroY: zeroY,
      lineD: lineD,
      areaD: areaD,
      labelY: zeroY < YR_PAD.t + 14 ? zeroY + 12 : zeroY - 5,
      topY: YR_PAD.t,
      bottomY: YR_VB_H - YR_PAD.b,
      maxVal: topVal,
      minVal: bottomVal,
      hasTop: hasTop,
      hasBottom: hasBottom,
      first: pts[0],
      last: pts[pts.length - 1],
      hasBack: hasBack,
      backYear: backYear,
      xBack: yrX(frac),
      celebrateText: hasBack ? T.years.celebrate(r, F) : ''
    };
  }

  function placeYearFlag(geom) {
    if (!els.yrFlag) return;
    if (els.yrFlagText) els.yrFlagText.textContent = T.years.flagText;
    var x = geom.xBack;
    var y = geom.zeroY;
    if (els.yrFlagDot) {
      els.yrFlagDot.setAttribute('cx', String(yrRound2(x)));
      els.yrFlagDot.setAttribute('cy', String(yrRound2(y)));
    }
    var lineTop = 22;
    var lineBottom = Math.max(lineTop, y - 6);
    if (els.yrFlagLine) {
      els.yrFlagLine.setAttribute('x1', String(yrRound2(x)));
      els.yrFlagLine.setAttribute('x2', String(yrRound2(x)));
      els.yrFlagLine.setAttribute('y1', String(lineTop));
      els.yrFlagLine.setAttribute('y2', String(yrRound2(lineBottom)));
    }
    var boxW = 72;
    var boxH = 19;
    var boxX = clamp(x - boxW / 2, 2, YR_VB_W - 2 - boxW);
    var boxY = 2;
    if (els.yrFlagBox) {
      els.yrFlagBox.setAttribute('x', String(yrRound2(boxX)));
      els.yrFlagBox.setAttribute('y', String(boxY));
      els.yrFlagBox.setAttribute('width', String(boxW));
      els.yrFlagBox.setAttribute('height', String(boxH));
    }
    if (els.yrFlagText) {
      els.yrFlagText.setAttribute('x', String(yrRound2(boxX + 6)));
      els.yrFlagText.setAttribute('y', String(boxY + 13.4));
    }
  }

  function placeYearBurst(x, y) {
    if (!els.yrBurst) return;
    var kids = els.yrBurst.childNodes;
    for (var i = 0; i < kids.length; i++) {
      kids[i].setAttribute('cx', String(yrRound2(x)));
      kids[i].setAttribute('cy', String(yrRound2(y)));
    }
  }

  // Short money labels for the scale on the left of the chart.
  function yrAxisMoney(v) {
    var a = Math.abs(v);
    var text;
    if (a >= 9995000) text = F.trim(a / 10000000, 1) + ' Cr';
    else if (a >= 99950) text = F.trim(a / 100000, 1) + ' L';
    else text = F.num(Math.round(a), 0);
    return (v < 0 ? '\u2212' : '') + '\u20B9' + text;
  }

  function setYearTick(line, label, y, show, value) {
    if (line) line.style.display = show ? '' : 'none';
    if (!label) return;
    if (!show) {
      label.style.display = 'none';
      return;
    }
    label.style.display = '';
    label.setAttribute('x', String(YR_Y_AXIS_X));
    label.setAttribute('y', String(yrRound2(y + 3.2)));
    label.textContent = yrAxisMoney(value);
  }

  function applyYearChartGeometry(geom) {
    if (!els.yrLine || !els.yrArea) return;
    els.yrLine.setAttribute('d', geom.lineD);
    els.yrArea.setAttribute('d', geom.areaD);
    var right = YR_VB_W - YR_PAD.r;
    if (els.yrZero) {
      els.yrZero.setAttribute('x1', String(YR_PAD.l));
      els.yrZero.setAttribute('x2', String(right));
      els.yrZero.setAttribute('y1', String(yrRound2(geom.zeroY)));
      els.yrZero.setAttribute('y2', String(yrRound2(geom.zeroY)));
    }
    // The money scale: only show a top or bottom label when it has a real
    // amount and enough room next to ₹0 to read clearly.
    var showTop = geom.hasTop && (geom.zeroY - geom.topY) >= 10;
    var showBottom = geom.hasBottom && (geom.bottomY - geom.zeroY) >= 10;
    setYearTick(els.yrGridTop, els.yrMaxLabel, geom.topY, showTop, geom.maxVal);
    setYearTick(els.yrGridBottom, els.yrMinLabel, geom.bottomY, showBottom, geom.minVal);
    if (els.yrZeroLabel) {
      els.yrZeroLabel.style.display = '';
      els.yrZeroLabel.setAttribute('x', String(YR_Y_AXIS_X));
      els.yrZeroLabel.setAttribute('y', String(yrRound2(geom.zeroY + 3.2)));
      els.yrZeroLabel.textContent = '\u20B90';
    }
    if (els.yrEndDot) {
      els.yrEndDot.setAttribute('cx', String(yrRound2(geom.last.x)));
      els.yrEndDot.setAttribute('cy', String(yrRound2(geom.last.y)));
    }
    placeYearFlag(geom);
    placeYearBurst(geom.xBack, geom.zeroY);
  }

  // ---- Tap or arrow keys on the chart to read a year and its money ----

  function hideYearInspect(silent) {
    yrInspectYear = null;
    if (els.yrInspect) els.yrInspect.classList.remove('is-on');
    if (els.yrInspectLive) els.yrInspectLive.textContent = '';
  }

  function placeYearInspect(geom, year, announce) {
    if (!geom || !els.yrInspect || !els.yrInspectText) return;
    var pt = geom.pts[year];
    if (!pt) return;
    var label = T.years.inspectLine(year, pt.value, F);
    els.yrInspect.classList.add('is-on');
    els.yrInspectText.textContent = label;
    var len = 0;
    try { len = els.yrInspectText.getComputedTextLength(); } catch (err) { len = 0; }
    if (!(len > 0)) len = label.length * 5.2;
    var w = Math.ceil(len) + 14;
    var h = 20;
    var boxX = clamp(pt.x - w / 2, 4, YR_VB_W - 4 - w);
    var boxY = pt.y - 27;
    if (boxY < 2) boxY = pt.y + 9;
    if (boxY > YR_VB_H - h - 2) boxY = YR_VB_H - h - 2;
    if (els.yrInspectLine) {
      els.yrInspectLine.setAttribute('x1', String(yrRound2(pt.x)));
      els.yrInspectLine.setAttribute('x2', String(yrRound2(pt.x)));
      els.yrInspectLine.setAttribute('y1', String(yrRound2(geom.topY)));
      els.yrInspectLine.setAttribute('y2', String(yrRound2(geom.bottomY)));
    }
    if (els.yrInspectDot) {
      els.yrInspectDot.setAttribute('cx', String(yrRound2(pt.x)));
      els.yrInspectDot.setAttribute('cy', String(yrRound2(pt.y)));
    }
    if (els.yrInspectBox) {
      els.yrInspectBox.setAttribute('x', String(yrRound2(boxX)));
      els.yrInspectBox.setAttribute('y', String(yrRound2(boxY)));
      els.yrInspectBox.setAttribute('width', String(w));
      els.yrInspectBox.setAttribute('height', String(h));
    }
    els.yrInspectText.setAttribute('x', String(yrRound2(boxX + w / 2)));
    els.yrInspectText.setAttribute('y', String(yrRound2(boxY + 13.6)));
    if (announce && els.yrInspectLive) {
      els.yrInspectLive.textContent = T.years.inspectSay(year, pt.value, F);
    }
  }

  function showYearInspect(year, geom, silent) {
    if (!geom) geom = yrGeom;
    if (!geom) return;
    year = clamp(year, 0, YR_YEARS);
    yrInspectYear = year;
    placeYearInspect(geom, year, !silent);
  }

  function yrYearAtPointer(e) {
    if (!els.yrChart) return 0;
    var rect = els.yrChart.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    var vx = (e.clientX - rect.left) / rect.width * YR_VB_W;
    var plotW = YR_VB_W - YR_PAD.l - YR_PAD.r;
    var frac = (vx - YR_PAD.l) / plotW;
    return clamp(Math.round(frac * YR_YEARS), 0, YR_YEARS);
  }

  function onYearChartDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (!yrGeom) return;
    yrTapActive = true;
    yrTapId = e.pointerId;
    yrTapMoved = false;
    var year = yrYearAtPointer(e);
    yrTapStartYear = year;
    yrTapWasSame = yrInspectYear !== null && yrInspectYear === year;
    try { if (els.yrChart.setPointerCapture) els.yrChart.setPointerCapture(e.pointerId); } catch (err) { /* synthetic taps */ }
    showYearInspect(year, yrGeom, false);
  }

  function onYearChartMove(e) {
    if (!yrTapActive || e.pointerId !== yrTapId) return;
    var year = yrYearAtPointer(e);
    if (year !== yrTapStartYear) yrTapMoved = true;
    if (year !== yrInspectYear) showYearInspect(year, yrGeom, false);
  }

  function onYearChartUp(e) {
    if (!yrTapActive || e.pointerId !== yrTapId) return;
    yrTapActive = false;
    yrTapId = null;
    try { if (els.yrChart.releasePointerCapture) els.yrChart.releasePointerCapture(e.pointerId); } catch (err) { /* synthetic taps */ }
    if (!yrTapMoved && yrTapWasSame) hideYearInspect(false);
  }

  function onYearChartCancel(e) {
    if (!yrTapActive || e.pointerId !== yrTapId) return;
    yrTapActive = false;
    yrTapId = null;
  }

  function onYearChartKey(e) {
    var key = e.key;
    var cur = yrInspectYear;
    if (key === 'Escape' || key === 'Esc') {
      if (cur !== null) {
        hideYearInspect(false);
        e.preventDefault();
      }
      return;
    }
    var next = cur;
    if (key === 'ArrowRight' || key === 'ArrowUp' || key === 'Right' || key === 'Up') {
      next = cur === null ? 1 : Math.min(YR_YEARS, cur + 1);
    } else if (key === 'ArrowLeft' || key === 'ArrowDown' || key === 'Left' || key === 'Down') {
      next = cur === null ? 0 : Math.max(0, cur - 1);
    } else if (key === 'Home') {
      next = 0;
    } else if (key === 'End') {
      next = YR_YEARS;
    } else if (key === 'Enter' || key === ' ' || key === 'Spacebar') {
      if (cur !== null) {
        hideYearInspect(false);
        e.preventDefault();
        return;
      }
      next = 1;
    } else {
      return;
    }
    e.preventDefault();
    if (next !== cur) showYearInspect(next, yrGeom, false);
  }

  function onDocPointerForYears(e) {
    if (yrInspectYear === null) return;
    if (els.yrChart && e.target && (e.target === els.yrChart ||
      (els.yrChart.contains && els.yrChart.contains(e.target)))) return;
    hideYearInspect(false);
  }

  // The clip tells the line and the area how much of the 30 years to show.
  function setYearClip(width) {
    if (!els.yrClipRect) return;
    var w = clamp(width, 0, YR_VB_W);
    els.yrClipRect.setAttribute('width', String(yrRound2(w)));
  }

  function stopYearAnim() {
    yrAnimToken++;
    if (yrAnimRaf) { cancelAnimationFrame(yrAnimRaf); yrAnimRaf = 0; }
  }

  // The badge under the chart. It only pops again when it was hidden before
  // or when the drawing explicitly asks for it.
  function updateYearCelebrate(geom, replay) {
    var hasBack = !!(geom && geom.hasBack);
    // The green "money back year" key only belongs on a chart that has the dot.
    if (els.yrLegendBack) els.yrLegendBack.hidden = !hasBack;
    var badge = els.yrCelebrate;
    if (!badge) return;
    var text = geom && geom.hasBack ? geom.celebrateText : '';
    if (!text) {
      badge.hidden = true;
      badge.textContent = '';
      badge.classList.remove('is-on');
      return;
    }
    var wasHidden = badge.hidden;
    badge.textContent = text;
    badge.hidden = false;
    if (replay || wasHidden) {
      badge.classList.remove('is-on');
      void badge.offsetWidth;
      badge.classList.add('is-on');
    }
  }

  // Draw the chart from year 0 to year 30. When the line reaches the
  // money-back point the flag and the cheer appear; the dot at the end shows
  // when the whole line is drawn.
  function playYearDraw(geom) {
    var wrap = els.yrChartWrap;
    if (!wrap || !geom) return;
    setYearClip(0);
    wrap.classList.remove('is-done');
    wrap.classList.remove('is-back');
    var badge = els.yrCelebrate;
    if (badge) { badge.hidden = true; badge.classList.remove('is-on'); }

    var token = yrAnimToken;
    var startTs = null;
    var backShown = false;

    function showBack() {
      if (backShown) return;
      backShown = true;
      wrap.classList.add('is-back');
      updateYearCelebrate(geom, true);
    }

    // Paid back right away: cheer from the start, before the line moves.
    if (geom.hasBack && (geom.backYear === 0 || geom.xBack <= YR_PAD.l + 0.5)) showBack();

    function frame(ts) {
      if (token !== yrAnimToken) return;
      if (startTs === null) startTs = ts;
      var p = (ts - startTs) / YR_DRAW_MS;
      if (p < 0) p = 0;
      if (p > 1) p = 1;
      // Ease in and out, so the early years (where the money usually comes
      // back) do not fly past before the eye can follow them.
      var eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      var w = YR_VB_W * eased;
      setYearClip(w);
      if (geom.hasBack && !backShown && w >= geom.xBack) showBack();
      if (p < 1) {
        yrAnimRaf = requestAnimationFrame(frame);
      } else {
        yrAnimRaf = 0;
        setYearClip(YR_VB_W);
        if (geom.hasBack && !backShown) showBack();
        wrap.classList.add('is-done');
      }
    }
    yrAnimRaf = requestAnimationFrame(frame);
  }

  function renderYearsSliders() {
    var i = result.inputs;
    var y = T.years;
    if (els.yrPriceRise) {
      var rise = i.priceRisePct;
      var riseMax = Math.max(20, Math.ceil(rise * 2) / 2);
      els.yrPriceRise.max = String(riseMax);
      if (Math.abs(Number(els.yrPriceRise.value) - rise) > 1e-9) {
        els.yrPriceRise.value = String(rise);
      }
      els.yrPriceRise.setAttribute('aria-valuetext', F.trim(rise, 1) + '%');
      if (els.yrPriceRiseOut) els.yrPriceRiseOut.textContent = F.trim(rise, 1) + '%';
      if (els.yrPriceRiseMax) els.yrPriceRiseMax.textContent = F.trim(riseMax, 1) + '%';
      if (els.yrPriceRiseHelp) els.yrPriceRiseHelp.textContent = y.priceRiseHelp;
    }
    if (els.yrAgeing) {
      var age = i.yearlyLossPct;
      var ageMax = Math.max(3, Math.ceil(age * 10) / 10);
      els.yrAgeing.max = String(ageMax);
      if (Math.abs(Number(els.yrAgeing.value) - age) > 1e-9) {
        els.yrAgeing.value = String(age);
      }
      els.yrAgeing.setAttribute('aria-valuetext', F.trim(age, 2) + '%');
      if (els.yrAgeingOut) els.yrAgeingOut.textContent = F.trim(age, 2) + '%';
      if (els.yrAgeingMax) els.yrAgeingMax.textContent = F.trim(ageMax, 1) + '%';
      if (els.yrAgeingHelp) els.yrAgeingHelp.textContent = y.ageingHelp(result, F);
    }
  }

  function onYearSlider(key, input) {
    var v = Number(input.value);
    if (!isFiniteNum(v)) return;
    var def = FIELDS[key];
    if (def) v = clamp(v, def.min, def.max);
    if (state.inputs[key] === v) return;
    state.inputs[key] = v;
    refresh();
    scheduleSave();
  }

  function bindYearEvents() {
    on(els.yrPriceRise, 'input', function () {
      onYearSlider('priceRisePct', els.yrPriceRise);
    });
    on(els.yrAgeing, 'input', function () {
      onYearSlider('yearlyLossPct', els.yrAgeing);
    });
    if (els.yrChart) {
      on(els.yrChart, 'pointerdown', onYearChartDown);
      on(els.yrChart, 'pointermove', onYearChartMove);
      on(els.yrChart, 'pointerup', onYearChartUp);
      on(els.yrChart, 'pointercancel', onYearChartCancel);
      on(els.yrChart, 'keydown', onYearChartKey);
    }
    on(document, 'pointerdown', onDocPointerForYears);
  }

  function yrTd(className) {
    var td = document.createElement('td');
    td.className = className;
    return td;
  }

  function yrSpan(className) {
    var span = document.createElement('span');
    span.className = className;
    return span;
  }

  // Build the 30 table rows once; later redraws only change their words.
  function ensureYearTable() {
    if (yrTableRows.length || !els.yrTableBody) return;
    while (els.yrTableBody.firstChild) els.yrTableBody.removeChild(els.yrTableBody.firstChild);
    for (var n = 1; n <= YR_YEARS; n++) {
      var tr = document.createElement('tr');
      tr.className = 'yr-tr';
      tr.setAttribute('data-year', String(n));

      var yearTd = yrTd('yr-td-year');
      var yearVal = yrSpan('yr-cell-val');
      var tag = yrSpan('yr-row-tag');
      tag.hidden = true;
      yearTd.appendChild(yearVal);
      yearTd.appendChild(tag);
      tr.appendChild(yearTd);

      var bwTd = yrTd('yr-td-billwithout');
      var bwVal = yrSpan('yr-cell-val');
      var bwSum = yrSpan('yr-cell-sum');
      bwTd.appendChild(bwVal);
      bwTd.appendChild(bwSum);
      tr.appendChild(bwTd);

      var bsTd = yrTd('yr-td-billwith');
      var bsVal = yrSpan('yr-cell-val');
      var bsSum = yrSpan('yr-cell-sum');
      bsTd.appendChild(bsVal);
      bsTd.appendChild(bsSum);
      tr.appendChild(bsTd);

      var saveTd = yrTd('yr-td-save');
      var saveVal = yrSpan('yr-cell-val');
      var saveSum = yrSpan('yr-cell-sum');
      var saveCum = yrSpan('yr-cell-cum');
      saveTd.appendChild(saveVal);
      saveTd.appendChild(saveSum);
      saveTd.appendChild(saveCum);
      tr.appendChild(saveTd);

      var standTd = yrTd('yr-td-stand');
      var standVal = yrSpan('yr-cell-val');
      var standSum = yrSpan('yr-cell-sum');
      standTd.appendChild(standVal);
      standTd.appendChild(standSum);
      tr.appendChild(standTd);

      els.yrTableBody.appendChild(tr);
      yrTableRows.push({
        tr: tr, yearVal: yearVal, tag: tag,
        bwTd: bwTd, bwVal: bwVal, bwSum: bwSum,
        bsTd: bsTd, bsVal: bsVal, bsSum: bsSum,
        saveVal: saveVal, saveSum: saveSum, saveCum: saveCum,
        standTd: standTd, standVal: standVal, standSum: standSum
      });
    }
  }

  function renderYearsTable() {
    ensureYearTable();
    if (!yrTableRows.length) return;
    var data = T.years.tableRows(result, F);
    var payYear = result.payback.year;
    for (var i = 0; i < yrTableRows.length && i < data.length; i++) {
      var ref = yrTableRows[i];
      var d = data[i];
      var back = payYear !== null && payYear !== undefined && payYear > 0 && d.year === payYear;
      ref.yearVal.textContent = d.yearLabel;
      ref.tr.className = 'yr-tr' + (back ? ' is-back' : '');
      ref.tag.hidden = !back;
      ref.tag.textContent = back ? T.years.rowTag : '';
      ref.bwVal.textContent = d.billWithout;
      ref.bwSum.textContent = d.billWithoutSum;
      ref.bsTd.className = 'yr-td-billwith' + (d.billWithNeg ? ' is-neg' : '');
      ref.bsVal.textContent = d.billWith;
      ref.bsSum.textContent = d.billWithSum;
      ref.saveVal.textContent = d.save;
      ref.saveSum.textContent = d.saveSum;
      ref.saveCum.textContent = d.saveCum;
      ref.standTd.className = 'yr-td-stand' + (d.standNeg ? ' is-neg' : '');
      ref.standVal.textContent = d.stand;
      ref.standSum.textContent = d.standSum;
    }
  }

  // Show everything finished (used on refresh and under reduced motion),
  // then, when asked from the tab, start the drawing from the beginning.
  function renderYears(animate) {
    if (!els.yrAhead || !els.yrChart || !els.yrChartWrap) return;
    stopYearAnim();
    // Opening the tab starts fresh: any earlier chart reading is put away.
    if (animate === true) hideYearInspect(true);
    var r = result;
    var ahead = r.totals.aheadAfter30;
    els.yrAhead.textContent = F.money(ahead);
    els.yrAhead.className = 'yrs-big ' + (ahead < -0.5 ? 'danger' : 'money');
    if (els.yrSub) els.yrSub.textContent = T.years.subLine(r, F);
    if (els.yrBackNote) els.yrBackNote.textContent = T.years.backNote(r, F);
    els.yrChart.setAttribute('aria-label', T.years.chartAria(r, F));

    ensureYearChartBits();
    renderYearsSliders();
    renderYearsTable();

    var geom = computeYearsGeom();
    yrGeom = geom;
    applyYearChartGeometry(geom);
    setYearClip(YR_VB_W);
    els.yrChartWrap.classList.add('is-done');
    els.yrChartWrap.classList.toggle('is-back', geom.hasBack);
    updateYearCelebrate(geom, false);
    // If a year was open on the chart, keep it on the same year with new numbers.
    // Announce the new amount only while the 30 years screen is on show.
    if (yrInspectYear !== null) placeYearInspect(geom, yrInspectYear, currentView === 'years');

    if (animate === true && !reducedMotion) playYearDraw(geom);
  }

  /* ------------------------------------------------------------------ */
  /* Compare: short cards, race, one chart for all, table, quotes        */
  /* ------------------------------------------------------------------ */

  // Only four numbers belong to a new system. Everything else comes from A.
  var CMP_FIELDS = {
    watts: { prop: 'panelWatts', min: 50, max: 2000, step: 5, nullable: false },
    panels: { prop: 'panels', min: 0, max: 500, step: 1, nullable: false },
    cost: { prop: 'totalPrice', min: 0, max: 99999999, step: 5000, nullable: true },
    subsidy: { prop: 'subsidyAmount', min: 0, max: 99999999, step: 5000, nullable: true }
  };
  var CMP_ORDER = ['watts', 'panels', 'cost', 'subsidy'];
  var CMP_RACE_MS = 1900;

  function cmpMake(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function cmpButton(className, text) {
    var b = cmpMake('button', className, text);
    b.type = 'button';
    return b;
  }

  function cmpClear(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function cmpKey(key) { return String(key).toLowerCase(); }
  function cmpKeyEl(key) { return cmpMake('span', 'cmp-key cmp-key-' + cmpKey(key), key); }
  function cmpSystemKey() { return typeof CFG.compare === 'object' && CFG.compare.keys ? CFG.compare.keys : ['B', 'C', 'D']; }
  function cmpName(slot) { return slot.isMain ? T.compare.mySystem : T.compare.systemName(slot.key); }
  function cmpSub(slot) { return slot.isMain ? T.compare.systemName(slot.key) : T.compare.newSystem; }

  // Walk up from the tapped node until a data attribute is found.
  function cmpClosestAttr(el, attr, root) {
    while (el && el !== root) {
      if (el.getAttribute && el.getAttribute(attr) !== null) return el;
      el = el.parentNode;
    }
    return null;
  }

  function cmpPropValue(slot, field) {
    var def = CMP_FIELDS[field];
    if (!def) return null;
    var v = slot[def.prop];
    return v === undefined ? null : v;
  }

  function cmpRaw(slot, field) {
    var v = cmpPropValue(slot, field);
    if (v === null) return '';
    return String(v);
  }

  function cmpDisplay(slot, field) {
    var v = cmpPropValue(slot, field);
    if (v === null) return '';
    return F.grouped(v, 0);
  }

  /* ---- Change a quote: the three new systems (built once, kept alive) -- */

  function cmpFieldAria(key, field) {
    if (field === 'watts') return T.compare.aria.watts(key);
    if (field === 'panels') return T.compare.aria.panels(key);
    if (field === 'cost') return T.compare.aria.cost(key);
    return T.compare.aria.subsidy(key);
  }

  function cmpStepAria(key, field, dir) {
    if (field === 'watts') return dir < 0 ? T.compare.aria.lessWatts(key) : T.compare.aria.moreWatts(key);
    if (field === 'panels') return dir < 0 ? T.compare.aria.lessPanels(key) : T.compare.aria.morePanels(key);
    if (field === 'cost') return dir < 0 ? T.compare.aria.lessCost(key) : T.compare.aria.moreCost(key);
    return dir < 0 ? T.compare.aria.lessSubsidy(key) : T.compare.aria.moreSubsidy(key);
  }

  function cmpBuildField(key, field) {
    var wrap = cmpMake('div', 'field');
    var labelRow = cmpMake('div', 'field-label');
    var id = 'cmp' + key + field.charAt(0).toUpperCase() + field.slice(1);
    var label = cmpMake('label', null, T.compare.fieldWatts);
    if (field === 'panels') label.textContent = T.compare.fieldPanels;
    else if (field === 'cost') label.textContent = T.compare.fieldCost;
    else if (field === 'subsidy') label.textContent = T.compare.fieldSubsidy;
    label.setAttribute('for', id);
    labelRow.appendChild(label);
    var estTag = null;
    if (field === 'cost') {
      estTag = cmpMake('span', 'tag est', T.compare.estimateTag);
      estTag.hidden = true;
      labelRow.appendChild(estTag);
    }
    wrap.appendChild(labelRow);

    var stepper = cmpMake('div', 'stepper compact');
    var less = cmpButton(null, '\u2212');
    less.setAttribute('data-cmpstep', field);
    less.setAttribute('data-cmpkey', key);
    less.setAttribute('data-dir', '-1');
    less.setAttribute('aria-label', cmpStepAria(key, field, -1));

    var val = cmpMake('div', 'val' + (field === 'cost' || field === 'subsidy' ? ' money' : ''));
    if (field === 'cost' || field === 'subsidy') val.appendChild(cmpMake('span', 'cur', '\u20B9'));
    var input = cmpMake('input', 'val-input');
    input.type = 'text';
    input.id = id;
    input.setAttribute('inputmode', field === 'watts' || field === 'panels' ? 'numeric' : 'decimal');
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('spellcheck', 'false');
    input.setAttribute('enterkeyhint', 'done');
    input.setAttribute('data-cmpfield', field);
    input.setAttribute('data-cmpkey', key);
    input.setAttribute('aria-label', cmpFieldAria(key, field));
    if (field === 'cost') input.setAttribute('placeholder', T.compare.costPlaceholder);
    else if (field === 'subsidy') input.setAttribute('placeholder', T.compare.subsidyPlaceholder);
    val.appendChild(input);
    if (field === 'watts') val.appendChild(cmpMake('small', null, T.compare.unitW));

    var more = cmpButton(null, '+');
    more.setAttribute('data-cmpstep', field);
    more.setAttribute('data-cmpkey', key);
    more.setAttribute('data-dir', '1');
    more.setAttribute('aria-label', cmpStepAria(key, field, 1));

    stepper.appendChild(less);
    stepper.appendChild(val);
    stepper.appendChild(more);
    wrap.appendChild(stepper);
    return { wrap: wrap, input: input, estTag: estTag };
  }

  function ensureCompareQuotes() {
    if (cmpSlots || !els.cmpQuotesList) return;
    cmpSlots = {};
    var keys = cmpSystemKey();
    for (var k = 0; k < keys.length; k++) {
      var key = keys[k];
      var root = cmpMake('div', 'cmp-quote');
      root.setAttribute('data-cmp-quote', key);

      var onBox = cmpMake('div', 'cmp-quote-on');
      var head = cmpMake('div', 'cmp-quote-head');
      head.appendChild(cmpKeyEl(key));
      var who = cmpMake('div', 'cmp-quote-who');
      who.appendChild(cmpMake('span', 'cmp-quote-name', T.compare.systemName(key)));
      who.appendChild(cmpMake('span', 'cmp-quote-sub', T.compare.newSystem));
      head.appendChild(who);
      var removeBtn = cmpButton('cmp-quote-remove', T.compare.remove);
      removeBtn.setAttribute('data-cmp-act', 'remove');
      removeBtn.setAttribute('data-cmp-key', key);
      removeBtn.setAttribute('aria-label', T.compare.removeAria(key));
      head.appendChild(removeBtn);
      onBox.appendChild(head);

      var body = cmpMake('div', 'cmp-quote-body');
      var pair1 = cmpMake('div', 'two');
      var pair2 = cmpMake('div', 'two');
      var fields = {};
      for (var f = 0; f < CMP_ORDER.length; f++) {
        var field = CMP_ORDER[f];
        var built = cmpBuildField(key, field);
        fields[field] = built.input;
        if (field === 'watts' || field === 'panels') pair1.appendChild(built.wrap);
        else pair2.appendChild(built.wrap);
        if (field === 'cost') {
          onBox.__estTag = built.estTag;
        }
      }
      body.appendChild(pair1);
      body.appendChild(pair2);
      body.appendChild(cmpMake('p', 'hint cmp-quote-hint', T.compare.costHint));
      onBox.appendChild(body);

      var offBox = cmpMake('div', 'cmp-quote-off');
      offBox.hidden = true;
      offBox.appendChild(cmpMake('p', null, T.compare.removedNote(key)));
      var addBtn = cmpButton('btn primary', T.compare.addSystem(key));
      addBtn.setAttribute('data-cmp-act', 'add');
      addBtn.setAttribute('data-cmp-key', key);
      addBtn.setAttribute('aria-label', T.compare.addAria(key));
      offBox.appendChild(addBtn);

      root.appendChild(onBox);
      root.appendChild(offBox);
      els.cmpQuotesList.appendChild(root);
      cmpSlots[key] = {
        root: root, onBox: onBox, offBox: offBox, inputs: fields, estTag: onBox.__estTag
      };
    }
  }

  function cmpFitAll() {
    if (!cmpSlots) return;
    var keys = cmpSystemKey();
    for (var k = 0; k < keys.length; k++) {
      var ref = cmpSlots[keys[k]];
      if (!ref) continue;
      for (var f = 0; f < CMP_ORDER.length; f++) fitInput(ref.inputs[CMP_ORDER[f]]);
    }
  }

  function renderCompareQuotes(list) {
    ensureCompareQuotes();
    if (!cmpSlots) return;
    var activeEl = document.activeElement;
    for (var i = 0; i < list.length; i++) {
      var slot = list[i];
      if (slot.isMain) continue;
      var ref = cmpSlots[slot.key];
      if (!ref) continue;
      ref.root.className = 'cmp-quote' + (slot.active ? '' : ' is-off');
      ref.onBox.hidden = !slot.active;
      ref.offBox.hidden = slot.active;
      if (!slot.active) continue;
      var data = state.ui.compare[slot.key];
      for (var f = 0; f < CMP_ORDER.length; f++) {
        var field = CMP_ORDER[f];
        var input = ref.inputs[field];
        if (input !== activeEl) {
          input.value = cmpDisplay(data, field);
          fitInput(input);
        }
      }
      if (ref.estTag) ref.estTag.hidden = !slot.result.cost.isEstimate;
    }
  }

  /* ---- Short view cards ---------------------------------------------- */

  function renderCompareCards(list) {
    var root = els.cmpCards;
    if (!root) return;
    cmpClear(root);
    for (var i = 0; i < list.length; i++) {
      var slot = list[i];
      var k = cmpKey(slot.key);
      if (!slot.active || !slot.result) {
        var off = cmpMake('article', 'cmp-card cmp-card-off');
        off.appendChild(cmpKeyEl(slot.key));
        off.appendChild(cmpMake('p', null, T.compare.removedCard(slot.key)));
        var addBack = cmpButton('btn primary', T.compare.addSystem(slot.key));
        addBack.setAttribute('data-cmp-act', 'add');
        addBack.setAttribute('data-cmp-key', slot.key);
        addBack.setAttribute('aria-label', T.compare.addSystemAria(slot.key));
        off.appendChild(addBack);
        root.appendChild(off);
        continue;
      }
      var r = slot.result;
      var ahead = r.totals.aheadAfter30;
      var card = cmpMake('article', 'cmp-card cmp-card-' + k);
      var head = cmpMake('div', 'cmp-card-head');
      head.appendChild(cmpKeyEl(slot.key));
      var who = cmpMake('div', 'cmp-card-who');
      who.appendChild(cmpMake('span', 'cmp-card-name', cmpName(slot)));
      who.appendChild(cmpMake('span', 'cmp-card-sub', cmpSub(slot)));
      head.appendChild(who);
      card.appendChild(head);

      card.appendChild(cmpMake('p', 'cmp-card-big ' + (ahead < -0.5 ? 'danger' : 'money'), F.money(ahead)));
      card.appendChild(cmpMake('p', 'cmp-card-label', T.compare.left30));
      card.appendChild(cmpMake('p', 'cmp-card-line', T.compare.backLine(r, F)));
      card.appendChild(cmpMake('p', 'cmp-card-line cmp-card-pay', T.compare.payLine(r, F)));
      card.appendChild(cmpMake('p', 'cmp-card-line cmp-card-spec', T.compare.specLine(r, F)));

      if (slot.isMain) {
        var go = cmpButton('text-link tiny cmp-card-btn', T.compare.changeMain);
        go.setAttribute('data-cmp-act', 'edit-main');
        go.setAttribute('aria-label', T.compare.changeMainAria);
        card.appendChild(go);
      } else {
        var edit = cmpButton('text-link tiny cmp-card-btn', T.compare.changeNumbers);
        edit.setAttribute('data-cmp-act', 'edit');
        edit.setAttribute('data-cmp-key', slot.key);
        edit.setAttribute('aria-label', T.compare.changeNumbersAria(slot.key));
        card.appendChild(edit);
      }
      root.appendChild(card);
    }
  }

  /* ---- Side by side table -------------------------------------------- */

  function cmpActive(list) {
    var out = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].active && list[i].result) out.push(list[i]);
    }
    return out;
  }

  function renderCompareTable(list) {
    var active = cmpActive(list);
    if (els.cmpShowAll) {
      var onAll = cmpMode === 'all';
      els.cmpShowAll.className = 'cmp-toggle-btn' + (onAll ? ' is-on' : '');
      els.cmpShowAll.setAttribute('aria-pressed', onAll ? 'true' : 'false');
      els.cmpShowDiff.className = 'cmp-toggle-btn' + (onAll ? '' : ' is-on');
      els.cmpShowDiff.setAttribute('aria-pressed', onAll ? 'false' : 'true');
    }
    if (els.cmpTableHint) {
      els.cmpTableHint.textContent = cmpMode === 'diff' ? T.compare.tableHintDiff : T.compare.tableHintAll;
    }
    if (!els.cmpTableHeadRow || !els.cmpTableBody) return;

    // Header: What, then one column for each active system.
    cmpClear(els.cmpTableHeadRow);
    var whatTh = document.createElement('th');
    whatTh.scope = 'col';
    whatTh.className = 'cmp-col-what';
    whatTh.textContent = T.compare.colWhat;
    els.cmpTableHeadRow.appendChild(whatTh);
    for (var a = 0; a < active.length; a++) {
      var slot = active[a];
      var th = document.createElement('th');
      th.scope = 'col';
      var inHead = cmpMake('div', 'cmp-th-in');
      inHead.appendChild(cmpKeyEl(slot.key));
      inHead.appendChild(cmpMake('span', 'cmp-th-main', cmpName(slot)));
      th.appendChild(inHead);
      th.appendChild(cmpMake('span', 'cmp-th-sub', cmpSub(slot)));
      els.cmpTableHeadRow.appendChild(th);
    }

    if (active.length <= 1) {
      cmpClear(els.cmpTableBody);
      if (els.cmpTableWrap) els.cmpTableWrap.hidden = true;
      if (els.cmpTableEmpty) {
        els.cmpTableEmpty.hidden = false;
        els.cmpTableEmpty.textContent = T.compare.onlyOne;
      }
      return;
    }

    var rows = T.compare.rows(list, F);
    var show = [];
    for (var i = 0; i < rows.length; i++) {
      if (cmpMode === 'all' || rows[i].differs) show.push(rows[i]);
    }
    cmpClear(els.cmpTableBody);
    if (!show.length) {
      if (els.cmpTableWrap) els.cmpTableWrap.hidden = true;
      if (els.cmpTableEmpty) {
        els.cmpTableEmpty.hidden = false;
        els.cmpTableEmpty.textContent = T.compare.noDiff;
      }
      return;
    }
    if (els.cmpTableWrap) els.cmpTableWrap.hidden = false;
    if (els.cmpTableEmpty) els.cmpTableEmpty.hidden = true;

    for (var rIdx = 0; rIdx < show.length; rIdx++) {
      var row = show[rIdx];
      var tr = document.createElement('tr');
      var rowTh = document.createElement('th');
      rowTh.scope = 'row';
      rowTh.textContent = row.label;
      tr.appendChild(rowTh);
      for (var c = 0; c < row.cells.length; c++) {
        var cell = row.cells[c];
        var td = document.createElement('td');
        td.appendChild(cmpMake('span', 'cmp-cell-val' + (cell.tone ? ' ' + cell.tone : ''), cell.text));
        if (cell.sub) td.appendChild(cmpMake('span', 'cmp-cell-sub', cell.sub));
        tr.appendChild(td);
      }
      els.cmpTableBody.appendChild(tr);
    }
  }

  function cmpSetMode(mode) {
    if (mode !== 'all' && mode !== 'diff') return;
    if (cmpMode === mode) return;
    cmpMode = mode;
    if (cmpList) renderCompareTable(cmpList);
  }

  /* ---- Money-back race ------------------------------------------------ */

  function cmpRaceStop(r) {
    var p = r.payback;
    if (r.size.panels === 0) return { year: 0, kind: 'none' };
    if (p.year === null || p.year === undefined || p.within30 !== true) return { year: YR_YEARS, kind: 'never' };
    if (p.year === 0 || p.years === 0) return { year: 0, kind: 'now' };
    var frac = isFiniteNum(p.exactYears) ? p.exactYears : p.year;
    return { year: clamp(frac, 0, YR_YEARS), kind: 'back' };
  }

  function cmpSetRunner(lane, pos, stopped) {
    var pct = (clamp(pos, 0, YR_YEARS) / YR_YEARS) * 100;
    var text = pct + '%';
    if (lane.fill) lane.fill.style.width = text;
    if (lane.runner) lane.runner.style.left = text;
    if (stopped) {
      if (!/(^|\s)is-stopped(\s|$)/.test(lane.root.className)) lane.root.className += ' is-stopped';
    } else {
      lane.root.className = lane.root.className.replace(/\s*is-stopped/g, '');
    }
  }

  function stopCompareRace() {
    cmpRaceToken++;
    if (cmpRaceRaf) { cancelAnimationFrame(cmpRaceRaf); cmpRaceRaf = 0; }
  }

  function playCompareRace(lanes) {
    stopCompareRace();
    if (!lanes.length) return;
    var token = cmpRaceToken;
    for (var i = 0; i < lanes.length; i++) cmpSetRunner(lanes[i], 0, lanes[i].stopYear <= 0);
    var startTs = null;
    function frame(ts) {
      if (token !== cmpRaceToken) return;
      if (startTs === null) startTs = ts;
      var p = (ts - startTs) / CMP_RACE_MS;
      if (p < 0) p = 0;
      if (p > 1) p = 1;
      var atYear = p * YR_YEARS;
      for (var j = 0; j < lanes.length; j++) {
        var lane = lanes[j];
        var pos = Math.min(lane.stopYear, atYear);
        cmpSetRunner(lane, pos, pos >= lane.stopYear - 1e-9);
      }
      if (p < 1) {
        cmpRaceRaf = requestAnimationFrame(frame);
      } else {
        cmpRaceRaf = 0;
        for (var k = 0; k < lanes.length; k++) cmpSetRunner(lanes[k], lanes[k].stopYear, true);
      }
    }
    cmpRaceRaf = requestAnimationFrame(frame);
  }

  function renderCompareRace(list, animate) {
    var root = els.cmpRaceLanes;
    if (!root) return;
    stopCompareRace();
    cmpClear(root);
    cmpRaceLanes = [];
    for (var i = 0; i < list.length; i++) {
      var slot = list[i];
      if (!slot.active || !slot.result) continue;
      var k = cmpKey(slot.key);
      var stop = cmpRaceStop(slot.result);
      var laneEl = cmpMake('div', 'cmp-lane cmp-lane-' + k + (stop.kind === 'never' ? ' is-never' : '') + (stop.kind === 'none' ? ' is-none' : ''));
      laneEl.setAttribute('aria-hidden', 'true');
      var head = cmpMake('div', 'cmp-lane-head');
      head.appendChild(cmpKeyEl(slot.key));
      head.appendChild(cmpMake('span', 'cmp-lane-name', cmpName(slot)));
      head.appendChild(cmpMake('span', 'cmp-lane-stamp', T.compare.stamp(slot.result)));
      laneEl.appendChild(head);
      var track = cmpMake('div', 'cmp-track');
      track.appendChild(cmpMake('span', 'cmp-track-line'));
      var fill = cmpMake('span', 'cmp-track-fill');
      var runner = cmpMake('span', 'cmp-runner', slot.key);
      track.appendChild(fill);
      track.appendChild(runner);
      laneEl.appendChild(track);
      root.appendChild(laneEl);
      var lane = { root: laneEl, fill: fill, runner: runner, stopYear: stop.year, kind: stop.kind };
      cmpRaceLanes.push(lane);
      cmpSetRunner(lane, stop.year, true);
    }
    if (els.cmpRace) els.cmpRace.setAttribute('aria-label', T.compare.raceAria(list, F));
    if (animate === true && !reducedMotion) playCompareRace(cmpRaceLanes);
  }

  /* ---- One 30-year chart with a line for each system ------------------ */

  function cmpSeriesPoint(r, idx) {
    if (idx === 0) return { year: 0, value: -r.cost.netCost };
    var y = r.years[idx - 1];
    return { year: y.year, value: y.cumulativeNet };
  }

  function computeCompareGeom(list) {
    var series = [];
    var minV = 0;
    var maxV = 0;
    var i, j;
    for (i = 0; i < list.length; i++) {
      var slot = list[i];
      if (!slot.active || !slot.result) continue;
      var r = slot.result;
      var pts = [];
      for (j = 0; j <= YR_YEARS; j++) {
        var pt = cmpSeriesPoint(r, j);
        pts.push(pt);
        if (pt.value < minV) minV = pt.value;
        if (pt.value > maxV) maxV = pt.value;
      }
      series.push({ key: slot.key, isMain: slot.isMain, slot: slot, r: r, pts: pts });
    }
    var topVal = maxV;
    var bottomVal = minV;
    var hasTop = topVal >= 0.5;
    var hasBottom = bottomVal <= -0.5;
    if (maxV - minV < 1) maxV = minV + 1;
    for (i = 0; i < series.length; i++) {
      var s = series[i];
      var lineD = '';
      for (j = 0; j < s.pts.length; j++) {
        s.pts[j].x = yrX(s.pts[j].year);
        s.pts[j].y = yrY(s.pts[j].value, minV, maxV);
        lineD += (j === 0 ? 'M' : 'L') + yrRound2(s.pts[j].x) + ' ' + yrRound2(s.pts[j].y) + ' ';
      }
      s.lineD = lineD;
      s.last = s.pts[s.pts.length - 1];
    }
    return {
      series: series,
      zeroY: yrY(0, minV, maxV),
      topY: YR_PAD.t,
      bottomY: YR_VB_H - YR_PAD.b,
      maxVal: topVal,
      minVal: bottomVal,
      hasTop: hasTop,
      hasBottom: hasBottom
    };
  }

  function ensureCompareChartBits() {
    if (!els.cmpXLabels || cmpXLabelsBuilt) return;
    cmpClear(els.cmpXLabels);
    for (var i = 0; i < YR_X_YEARS.length; i++) {
      var label = document.createElementNS(YR_NS, 'text');
      label.setAttribute('class', 'yr-x-label');
      label.setAttribute('x', String(yrRound2(yrX(YR_X_YEARS[i]))));
      label.setAttribute('y', String(YR_VB_H - 5));
      label.setAttribute('text-anchor', 'middle');
      label.textContent = String(YR_X_YEARS[i]);
      els.cmpXLabels.appendChild(label);
    }
    cmpXLabelsBuilt = true;
  }

  function applyCompareChartGeometry(geom, list) {
    if (!els.cmpLines) return;
    cmpClear(els.cmpLines);
    cmpClear(els.cmpInspectDots);
    var right = YR_VB_W - YR_PAD.r;
    if (els.cmpZero) {
      els.cmpZero.setAttribute('x1', String(YR_PAD.l));
      els.cmpZero.setAttribute('x2', String(right));
      els.cmpZero.setAttribute('y1', String(yrRound2(geom.zeroY)));
      els.cmpZero.setAttribute('y2', String(yrRound2(geom.zeroY)));
    }
    var showTop = geom.hasTop && (geom.zeroY - geom.topY) >= 10;
    var showBottom = geom.hasBottom && (geom.bottomY - geom.zeroY) >= 10;
    setYearTick(els.cmpGridTop, els.cmpMaxLabel, geom.topY, showTop, geom.maxVal);
    setYearTick(els.cmpGridBottom, els.cmpMinLabel, geom.bottomY, showBottom, geom.minVal);
    if (els.cmpZeroLabel) {
      els.cmpZeroLabel.style.display = '';
      els.cmpZeroLabel.setAttribute('x', String(YR_Y_AXIS_X));
      els.cmpZeroLabel.setAttribute('y', String(yrRound2(geom.zeroY + 3.2)));
      els.cmpZeroLabel.textContent = '\u20B90';
    }
    for (var i = 0; i < geom.series.length; i++) {
      var s = geom.series[i];
      var line = document.createElementNS(YR_NS, 'path');
      line.setAttribute('class', 'cmp-line cmp-line-' + cmpKey(s.key));
      line.setAttribute('d', s.lineD);
      line.setAttribute('data-cmp-line', s.key);
      els.cmpLines.appendChild(line);
      var dot = document.createElementNS(YR_NS, 'circle');
      dot.setAttribute('class', 'cmp-line-dot cmp-dot-' + cmpKey(s.key));
      dot.setAttribute('cx', String(yrRound2(s.last.x)));
      dot.setAttribute('cy', String(yrRound2(s.last.y)));
      dot.setAttribute('r', '3.2');
      els.cmpLines.appendChild(dot);
    }
    // Legend under the chart: one coloured key for each active system.
    if (els.cmpLegend) {
      cmpClear(els.cmpLegend);
      for (var j = 0; j < geom.series.length; j++) {
        var gs = geom.series[j];
        var item = cmpMake('span', 'cmp-legend-item');
        item.appendChild(cmpKeyEl(gs.key));
        item.appendChild(cmpMake('span', null, cmpName(gs.slot)));
        els.cmpLegend.appendChild(item);
      }
    }
    if (els.cmpChart && list) els.cmpChart.setAttribute('aria-label', T.compare.chartAria(list, F));
  }

  function setCompareClip(width) {
    if (!els.cmpClipRect) return;
    var w = clamp(width, 0, YR_VB_W);
    els.cmpClipRect.setAttribute('width', String(yrRound2(w)));
  }

  function stopCompareChartAnim() {
    cmpChartToken++;
    if (cmpChartRaf) { cancelAnimationFrame(cmpChartRaf); cmpChartRaf = 0; }
  }

  function playCompareDraw(geom) {
    if (!els.cmpChart || !geom) return;
    stopCompareChartAnim();
    var token = cmpChartToken;
    setCompareClip(0);
    var startTs = null;
    function frame(ts) {
      if (token !== cmpChartToken) return;
      if (startTs === null) startTs = ts;
      var p = (ts - startTs) / YR_DRAW_MS;
      if (p < 0) p = 0;
      if (p > 1) p = 1;
      var eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      setCompareClip(YR_VB_W * eased);
      if (p < 1) cmpChartRaf = requestAnimationFrame(frame);
      else { cmpChartRaf = 0; setCompareClip(YR_VB_W); }
    }
    cmpChartRaf = requestAnimationFrame(frame);
  }

  // ---- Tap or arrow keys on the shared chart to read one year ----

  function hideCompareInspect() {
    cmpInspectYear = null;
    if (els.cmpChartWrap) els.cmpChartWrap.classList.remove('is-inspecting');
    if (els.cmpReadout) els.cmpReadout.hidden = true;
    if (els.cmpInspectLive) els.cmpInspectLive.textContent = '';
    if (els.cmpInspectLine) els.cmpInspectLine.style.display = 'none';
    cmpClear(els.cmpInspectDots);
  }

  function placeCompareInspect(geom, year, announce) {
    if (!geom || !els.cmpReadout || !els.cmpReadoutList) return;
    var x = yrX(year);
    if (els.cmpInspectLine) {
      els.cmpInspectLine.style.display = '';
      els.cmpInspectLine.setAttribute('x1', String(yrRound2(x)));
      els.cmpInspectLine.setAttribute('x2', String(yrRound2(x)));
      els.cmpInspectLine.setAttribute('y1', String(yrRound2(geom.topY)));
      els.cmpInspectLine.setAttribute('y2', String(yrRound2(geom.bottomY)));
    }
    cmpClear(els.cmpInspectDots);
    cmpClear(els.cmpReadoutList);
    if (els.cmpReadoutYear) els.cmpReadoutYear.textContent = T.compare.readoutYear(year);
    var items = [];
    for (var i = 0; i < geom.series.length; i++) {
      var s = geom.series[i];
      var pt = s.pts[year];
      if (!pt) continue;
      var dot = document.createElementNS(YR_NS, 'circle');
      dot.setAttribute('class', 'cmp-inspect-dot cmp-dot-' + cmpKey(s.key));
      dot.setAttribute('cx', String(yrRound2(pt.x)));
      dot.setAttribute('cy', String(yrRound2(pt.y)));
      dot.setAttribute('r', '3.6');
      els.cmpInspectDots.appendChild(dot);

      var li = cmpMake('li');
      li.appendChild(cmpKeyEl(s.key));
      li.appendChild(cmpMake('span', 'cmp-readout-name', cmpName(s.slot)));
      li.appendChild(cmpMake('span', 'cmp-readout-val ' + (pt.value < -0.5 ? 'is-neg' : 'money'), F.money(pt.value)));
      els.cmpReadoutList.appendChild(li);
      items.push({ key: s.key, value: pt.value });
    }
    els.cmpReadout.hidden = false;
    if (els.cmpChartWrap) els.cmpChartWrap.classList.add('is-inspecting');
    if (announce && els.cmpInspectLive) {
      els.cmpInspectLive.textContent = T.compare.readoutSay(year, items, F);
    }
  }

  function showCompareInspect(year, geom, silent) {
    if (!geom) geom = cmpGeom;
    if (!geom) return;
    year = clamp(Math.round(year), 0, YR_YEARS);
    cmpInspectYear = year;
    placeCompareInspect(geom, year, !silent);
  }

  function cmpYearAtPointer(e) {
    if (!els.cmpChart) return 0;
    var rect = els.cmpChart.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    var vx = (e.clientX - rect.left) / rect.width * YR_VB_W;
    var plotW = YR_VB_W - YR_PAD.l - YR_PAD.r;
    var frac = (vx - YR_PAD.l) / plotW;
    return clamp(Math.round(frac * YR_YEARS), 0, YR_YEARS);
  }

  function onCompareChartDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (!cmpGeom) return;
    cmpTapActive = true;
    cmpTapId = e.pointerId;
    cmpTapMoved = false;
    var year = cmpYearAtPointer(e);
    cmpTapStartYear = year;
    cmpTapWasSame = cmpInspectYear !== null && cmpInspectYear === year;
    try { if (els.cmpChart.setPointerCapture) els.cmpChart.setPointerCapture(e.pointerId); } catch (err) { /* synthetic taps */ }
    showCompareInspect(year, cmpGeom, false);
  }

  function onCompareChartMove(e) {
    if (!cmpTapActive || e.pointerId !== cmpTapId) return;
    var year = cmpYearAtPointer(e);
    if (year !== cmpTapStartYear) cmpTapMoved = true;
    if (year !== cmpInspectYear) showCompareInspect(year, cmpGeom, false);
  }

  function onCompareChartUp(e) {
    if (!cmpTapActive || e.pointerId !== cmpTapId) return;
    cmpTapActive = false;
    cmpTapId = null;
    try { if (els.cmpChart.releasePointerCapture) els.cmpChart.releasePointerCapture(e.pointerId); } catch (err) { /* synthetic taps */ }
    if (!cmpTapMoved && cmpTapWasSame) hideCompareInspect();
  }

  function onCompareChartCancel(e) {
    if (!cmpTapActive || e.pointerId !== cmpTapId) return;
    cmpTapActive = false;
    cmpTapId = null;
  }

  function onCompareChartKey(e) {
    var key = e.key;
    var cur = cmpInspectYear;
    if (key === 'Escape' || key === 'Esc') {
      if (cur !== null) { hideCompareInspect(); e.preventDefault(); }
      return;
    }
    var next = cur;
    if (key === 'ArrowRight' || key === 'ArrowUp' || key === 'Right' || key === 'Up') {
      next = cur === null ? 1 : Math.min(YR_YEARS, cur + 1);
    } else if (key === 'ArrowLeft' || key === 'ArrowDown' || key === 'Left' || key === 'Down') {
      next = cur === null ? 0 : Math.max(0, cur - 1);
    } else if (key === 'Home') {
      next = 0;
    } else if (key === 'End') {
      next = YR_YEARS;
    } else if (key === 'Enter' || key === ' ' || key === 'Spacebar') {
      if (cur !== null) { hideCompareInspect(); e.preventDefault(); return; }
      next = 1;
    } else {
      return;
    }
    e.preventDefault();
    if (next !== cur) showCompareInspect(next, cmpGeom, false);
  }

  function onDocPointerForCompare(e) {
    if (cmpInspectYear === null) return;
    if (els.cmpChart && e.target && (e.target === els.cmpChart ||
      (els.cmpChart.contains && els.cmpChart.contains(e.target)))) return;
    hideCompareInspect();
  }

  function renderCompareChart(list, animate) {
    if (!els.cmpChart) return;
    stopCompareChartAnim();
    if (animate === true) hideCompareInspect();
    ensureCompareChartBits();
    var geom = computeCompareGeom(list);
    cmpGeom = geom;
    applyCompareChartGeometry(geom, list);
    setCompareClip(YR_VB_W);
    if (cmpInspectYear !== null) placeCompareInspect(geom, cmpInspectYear, false);
    if (animate === true && !reducedMotion) playCompareDraw(geom);
  }

  /* ---- Whole Compare tab --------------------------------------------- */

  function renderCompare(animate) {
    if (!els.cmpCards) return;
    if (animate === true) hideCompareInspect();
    var list = Calc.calculateCompare(state.inputs, state.ui.compare);
    cmpList = list;
    renderCompareCards(list);
    renderCompareQuotes(list);
    renderCompareTable(list);
    renderCompareRace(list, animate);
    renderCompareChart(list, animate);
  }

  /* ---- Changing a new system's four numbers -------------------------- */

  function cmpSlotFor(key) {
    if (!state.ui.compare || !state.ui.compare[key]) return null;
    return state.ui.compare[key];
  }

  function cmpApplyField(key, field, value) {
    var def = CMP_FIELDS[field];
    var slot = cmpSlotFor(key);
    if (!def || !slot) return false;
    var v;
    if (value === null) {
      if (!def.nullable) return false;
      v = null;
    } else {
      v = clamp(value, def.min, def.max);
      v = Math.round(v);
      if (v === 0) v = 0;
    }
    if (slot[def.prop] === v) return false;
    slot[def.prop] = v;
    return true;
  }

  function cmpHandleInput(key, field, input) {
    var def = CMP_FIELDS[field];
    if (!def) return;
    var clean = cleanText(input.value, false);
    if (clean !== input.value) input.value = clean;
    var changed = false;
    if (clean === '') {
      if (def.nullable) changed = cmpApplyField(key, field, null);
    } else {
      var n = Number(clean);
      if (isFinite(n)) changed = cmpApplyField(key, field, n);
    }
    if (changed) {
      refresh();
      scheduleSave();
    }
  }

  function cmpHandleBlur(key, field, input) {
    var slot = cmpSlotFor(key);
    if (!slot) return;
    input.value = cmpDisplay(slot, field);
    fitInput(input);
  }

  function cmpStep(key, field, dir) {
    var def = CMP_FIELDS[field];
    var slot = cmpSlotFor(key);
    if (!def || !slot) return;
    var cur = slot[def.prop];
    if (cur === null || cur === undefined) cur = 0;
    var v = clamp(cur + dir * def.step, def.min, def.max);
    v = Math.round(v);
    if (v === 0) v = 0;
    slot[def.prop] = v;
    refresh();
    scheduleSave();
  }

  function cmpSetOn(key, on) {
    var slot = cmpSlotFor(key);
    if (!slot) return;
    var next = on === true;
    if ((slot.on !== false) === next) return;
    slot.on = next;
    if (!next) showToast(T.compare.removedNote(key));
    refresh();
    scheduleSave();
  }

  function cmpEditQuote(key) {
    var ref = cmpSlots && cmpSlots[key];
    if (!ref) return;
    try { ref.root.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' }); }
    catch (err) { try { ref.root.scrollIntoView(); } catch (err2) { /* ignore */ } }
    window.setTimeout(function () {
      var input = ref.inputs.watts;
      if (!input) return;
      try { input.focus({ preventScroll: true }); } catch (err) { /* older browsers */ }
    }, reducedMotion ? 0 : 220);
  }

  function cmpQuoteFit(key) {
    var ref = cmpSlots && cmpSlots[key];
    if (!ref) return;
    for (var f = 0; f < CMP_ORDER.length; f++) fitInput(ref.inputs[CMP_ORDER[f]]);
  }

  function bindCompareEvents() {
    ensureCompareQuotes();
    if (cmpSlots) {
      var keys = cmpSystemKey();
      for (var k = 0; k < keys.length; k++) {
        (function (key) {
          var ref = cmpSlots[key];
          if (!ref) return;
          for (var f = 0; f < CMP_ORDER.length; f++) {
            (function (field, input) {
              if (!input) return;
              on(input, 'focus', function () {
                var slot = cmpSlotFor(key);
                if (!slot) return;
                input.value = cmpRaw(slot, field);
                fitInput(input);
                try { input.select(); } catch (err) { /* ignore */ }
              });
              on(input, 'input', function () { cmpHandleInput(key, field, input); });
              on(input, 'blur', function () { cmpHandleBlur(key, field, input); });
              on(input, 'keydown', function (e) {
                if (e.key === 'Enter' || e.keyCode === 13) {
                  e.preventDefault();
                  input.blur();
                }
              });
            })(CMP_ORDER[f], ref.inputs[CMP_ORDER[f]]);
          }
        })(keys[k]);
      }
    }
    if (els.cmpQuotesList) {
      on(els.cmpQuotesList, 'click', function (e) {
        var stepBtn = cmpClosestAttr(e.target, 'data-cmpstep', els.cmpQuotesList);
        if (stepBtn) {
          cmpStep(stepBtn.getAttribute('data-cmpkey'), stepBtn.getAttribute('data-cmpstep'), Number(stepBtn.getAttribute('data-dir')));
          return;
        }
        var actBtn = cmpClosestAttr(e.target, 'data-cmp-act', els.cmpQuotesList);
        if (!actBtn) return;
        var act = actBtn.getAttribute('data-cmp-act');
        var key = actBtn.getAttribute('data-cmp-key');
        if (act === 'remove') cmpSetOn(key, false);
        else if (act === 'add') {
          cmpSetOn(key, true);
          cmpQuoteFit(key);
        }
      });
    }
    if (els.cmpCards) {
      on(els.cmpCards, 'click', function (e) {
        var btn = cmpClosestAttr(e.target, 'data-cmp-act', els.cmpCards);
        if (!btn) return;
        var act = btn.getAttribute('data-cmp-act');
        if (act === 'edit-main') showView('system');
        else if (act === 'edit') cmpEditQuote(btn.getAttribute('data-cmp-key'));
        else if (act === 'add') cmpSetOn(btn.getAttribute('data-cmp-key'), true);
      });
    }
    on(els.cmpShowAll, 'click', function () { cmpSetMode('all'); });
    on(els.cmpShowDiff, 'click', function () { cmpSetMode('diff'); });
    if (els.cmpChart) {
      on(els.cmpChart, 'pointerdown', onCompareChartDown);
      on(els.cmpChart, 'pointermove', onCompareChartMove);
      on(els.cmpChart, 'pointerup', onCompareChartUp);
      on(els.cmpChart, 'pointercancel', onCompareChartCancel);
      on(els.cmpChart, 'keydown', onCompareChartKey);
    }
    on(document, 'pointerdown', onDocPointerForCompare);
  }

  /* ------------------------------------------------------------------ */
  /* Warning pop-up                                                      */
  /* ------------------------------------------------------------------ */

  function warnPaused() {
    return warnHover || warnFocus;
  }

  function clearWarnTimer() {
    if (warnTimer) { clearTimeout(warnTimer); warnTimer = null; }
  }

  function hideWarning() {
    clearWarnTimer();
    warnHover = false;
    warnFocus = false;
    if (els.warnBar) els.warnBar.hidden = true;
  }

  // Hides the pop-up by itself after a few seconds so it never sits over the
  // page for long. The timer waits while the pop-up is hovered or focused.
  function scheduleWarnHide() {
    clearWarnTimer();
    if (warnPaused() || !els.warnBar || els.warnBar.hidden) return;
    warnTimer = setTimeout(function () {
      warnTimer = null;
      if (!warnPaused()) els.warnBar.hidden = true;
    }, WARN_SHOW_MS);
  }

  function resumeWarnTimer() {
    if (!warnPaused() && els.warnBar && !els.warnBar.hidden) scheduleWarnHide();
  }

  function renderWarnings() {
    var list = result.warnings || [];
    if (!list.length) {
      warnSig = '';
      hideWarning();
      return;
    }
    // Same warning as the one already shown: keep the bar as it is (waiting
    // on its timer, or already gone after its few seconds or a tap). A new or
    // changed warning pops up again for a few seconds.
    var sig = JSON.stringify(list);
    if (sig === warnSig) return;
    warnSig = sig;
    var first = list[0];
    var text = T.warnings[first.code] || first.code;
    els.warnText.textContent = text;
    if (list.length > 1) {
      els.warnCount.hidden = false;
      els.warnCount.textContent = '+' + (list.length - 1);
    } else {
      els.warnCount.hidden = true;
      els.warnCount.textContent = '';
    }
    els.warnBtn.setAttribute('aria-label', text + (list.length > 1 ? ' (+' + (list.length - 1) + ')' : '') + '. ' + T.warnings.fixAria);
    warnHover = false;
    warnFocus = false;
    els.warnBar.hidden = false;
    scheduleWarnHide();
  }

  function goToWarning() {
    var list = result.warnings || [];
    if (!list.length) return;
    hideWarning();
    if (currentView !== 'system') showView('system');
    var key = WARN_TARGET[list[0].code] || 'panels';
    if (FINE_KEYS.indexOf(key) >= 0 && !state.ui.fineTuneOpen) openFine(true);
    var field = document.querySelector('[data-field="' + key + '"]');
    if (!field) return;
    window.setTimeout(function () {
      try { field.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' }); }
      catch (err) { field.scrollIntoView(); }
      field.classList.remove('pulse');
      // restart the pulse animation
      void field.offsetWidth;
      field.classList.add('pulse');
      if (pulseTimer) clearTimeout(pulseTimer);
      pulseTimer = setTimeout(function () { field.classList.remove('pulse'); }, 1300);
      var input = field.querySelector('input, textarea');
      if (input) { try { input.focus({ preventScroll: true }); } catch (err2) { /* older browsers */ } }
    }, 40);
  }

  /* ------------------------------------------------------------------ */
  /* Small copy that stays on screen                                     */
  /* ------------------------------------------------------------------ */

  function renderMini() {
    var c = result.cost;
    var s = result.size;
    var i = result.inputs;
    var m = result.monthly;
    els.miniSpec.textContent = F.num(s.panels) + T.hero.specTimes + F.num(i.panelWatts) + T.hero.specWatts +
      T.hero.specDot + F.kw(s.systemKw);
    if (s.panels === 0) {
      els.miniCopy.textContent = T.hero.emptyBig;
    } else {
      var text = T.hero.payBefore + F.money(c.netCost) + T.mini.once;
      if (m.saving > 0.5) text += T.hero.specDot + T.mini.saveShort + F.money(m.saving) + T.mini.perMonth;
      if (result.payback.year !== null && result.payback.years > 0) {
        var whole = Math.max(1, Math.round(result.payback.years));
        text += T.hero.specDot + T.mini.backIn + whole + T.mini.yearsShort;
      }
      els.miniCopy.textContent = text;
    }
    updateMiniBar();
  }

  function updateMiniBar() {
    if (!els.miniBar) return;
    var show = currentView === 'system' && els.answer &&
      els.answer.getBoundingClientRect().bottom < topbarH + 4;
    if (show) els.miniBar.classList.add('is-on');
    else els.miniBar.classList.remove('is-on');
  }

  /* ------------------------------------------------------------------ */
  /* Summary text (copy, WhatsApp, print)                                */
  /* ------------------------------------------------------------------ */

  function nowLineText() {
    var m = result.monthly;
    return F.num(m.unitsUsed) + ' ' + T.home.unitsWord + ' ' + T.month.used + ' \u00D7 ' + F.rate(result.inputs.rate) +
      ' ' + T.month.eqMid + ' ' + F.money(m.billWithoutSolar) + ' ' + T.month.billWord;
  }

  function solarLineText() {
    var m = result.monthly;
    var surplus = m.unitsExported > 1e-9;
    var rateUsed = surplus ? result.inputs.exportCredit : result.inputs.rate;
    var minus = ' \u2212 ';
    return '(' + F.num(m.unitsUsed) + ' ' + T.month.used + minus + fmtInt(m.unitsMade) + ' ' + T.month.made + ') \u00D7 ' +
      F.rate(rateUsed) + ' ' + T.month.eqMid + ' ' + F.money(m.billWithSolar) + ' ' + T.month.billWord;
  }

  function summaryBlocks() {
    var c = result.cost;
    var s = result.size;
    var m = result.monthly;
    var y1 = result.years[0];
    var pb = result.payback;
    var t30 = result.totals;
    var blocks = [];
    var note = noteText(c);

    blocks.push({ type: 'h', text: T.summary.heading });

    var payLine = T.hero.payBefore + F.money(c.netCost) + T.hero.payAfter;
    if (s.panels === 0) payLine = T.hero.emptyBig;
    else if (note) payLine += ' (' + note + ')';
    blocks.push({ type: 'big', text: payLine });

    if (s.panels > 0) {
      if (m.saving < -0.5) blocks.push({ type: 'p', text: T.hero.loseBefore + F.money(Math.abs(m.saving)) + T.hero.loseAfter });
      else if (Math.abs(m.saving) <= 0.5) blocks.push({ type: 'p', text: T.hero.saveNone });
      else blocks.push({ type: 'p', text: T.hero.saveBefore + F.money(m.saving) + T.hero.saveAfter });

      if (pb.year === null) blocks.push({ type: 'p', text: T.hero.backNever });
      else if (pb.year === 0 || pb.years === 0) blocks.push({ type: 'p', text: T.hero.backRightAway });
      else blocks.push({
        type: 'p',
        text: T.hero.backBefore + Math.max(1, Math.round(pb.years)) + T.hero.backAfter
      });
    }

    blocks.push({
      type: 'p',
      text: T.summary.panels + F.num(s.panels) + T.hero.specTimes + F.num(result.inputs.panelWatts) + T.hero.specWatts +
        T.hero.specDot + F.kw(s.systemKw)
    });

    blocks.push({ type: 'h2', text: T.summary.monthTitle });
    blocks.push({ type: 'p', text: T.summary.nowLine + nowLineText() });
    blocks.push({ type: 'p', text: T.summary.fromSolar + solarLineText() });

    blocks.push({ type: 'h2', text: T.summary.yearTitle });
    blocks.push({ type: 'p', text: T.summary.used + fmtInt(y1.unitsUsed) + ' ' + T.year.unitWord });
    blocks.push({ type: 'p', text: T.summary.made + fmtInt(y1.unitsMade) + ' ' + T.year.unitWord });
    var saveLine = T.summary.save + F.money(y1.saving);
    if (result.irr !== null) saveLine += ' (' + F.pct(result.irr * 100) + T.summary.yearBack + ')';
    blocks.push({ type: 'p', text: saveLine });
    blocks.push({ type: 'p', text: T.summary.size + F.kw(s.systemKw) });
    blocks.push({ type: 'p', text: T.summary.roof + F.trim(s.roofAreaM2, 1) + ' ' + T.home.suffix.m2 });
    blocks.push({ type: 'p', text: T.summary.share + Math.round(s.shareOfUseCovered * 100) + '%' });
    blocks.push({ type: 'p', text: T.summary.inverter + F.trim(result.inverter.kw, 2) + ' kW' });
    blocks.push({ type: 'p', text: T.summary.thirty + F.money(t30.aheadAfter30) + T.summary.afterPaying + F.money(c.netCost) });
    blocks.push({ type: 'note', text: T.summary.smallNote });
    return blocks;
  }

  function summaryText() {
    var blocks = summaryBlocks();
    var lines = [];
    for (var i = 0; i < blocks.length; i++) lines.push(blocks[i].text);
    return lines.join('\n');
  }

  function fillPrint() {
    var host = els.printSummary;
    if (!host) return;
    while (host.firstChild) host.removeChild(host.firstChild);
    var blocks = summaryBlocks();
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      var node;
      if (b.type === 'h') node = document.createElement('h1');
      else if (b.type === 'h2') node = document.createElement('h2');
      else node = document.createElement('p');
      node.textContent = b.text;
      if (b.type === 'big') node.className = 'p-big';
      if (b.type === 'note') node.className = 'p-note';
      host.appendChild(node);
      if (b.type === 'h') {
        var sub = document.createElement('p');
        sub.className = 'p-sub';
        sub.textContent = T.print.sub;
        host.appendChild(sub);
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Appliance calculator (Stage B)                                      */
  /* ------------------------------------------------------------------ */

  var apFieldSeq = 0;

  function apRaw(value) {
    var n = Number(value);
    if (!isFinite(n) || n === 0) return '0';
    return String(Calc.roundTo(n, 3));
  }

  // Small units on a row: tiny amounts keep a third decimal so they never
  // read as a flat zero; big amounts drop needless decimals.
  function apNum(value) {
    if (!isFiniteNum(value) || Math.abs(value) < 0.0005) return '0';
    if (Math.abs(value) < 0.1) return F.trim(value, 3);
    if (Math.abs(value) < 100) return F.trim(value, 2);
    return F.trim(value, 1);
  }

  function apItemName(item) {
    if (item.custom !== true && T.applianceNames[item.id]) return T.applianceNames[item.id];
    var name = String(item.name || '').replace(/\s+/g, ' ').trim();
    if (name) return name.slice(0, 60);
    if (T.applianceNames[item.id]) return T.applianceNames[item.id];
    return T.appliances.customFallback;
  }

  function apIconKey(item) {
    if (item.custom !== true && AP_ICON[item.id]) return AP_ICON[item.id];
    var name = String(item.name || '');
    if (AP_FAN_NAME.test(name)) return 'fan';
    if (AP_BULB_NAME.test(name)) return 'bulb';
    return 'plug';
  }

  function apMake(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function apSetTotals() {
    if (!state || !state.ui) return;
    var totals = S.applianceTotalsFor(state);
    roll(els.apTotalKw, totals.totalPowerKw, function (v) { return F.trim(v, 2) + ' kW'; });
    roll(els.apTotalDay, totals.unitsPerDay, function (v) { return F.trim(v, 2); });
    roll(els.apTotalMonth, totals.unitsPerMonth, function (v) { return F.trim(v, 1); });
    if (els.apBarValue) els.apBarValue.textContent = F.trim(totals.unitsPerMonth, 1) + ' ' + T.appliances.unitsWord;
  }

  function apUpdateRow(row) {
    var usage = Calc.applianceUsage(row.item);
    row.outKw.textContent = F.trim(usage.powerKw, 3);
    row.outDay.textContent = apNum(usage.unitsPerDay);
    row.outMonth.textContent = apNum(usage.unitsPerMonth);
  }

  // Keep the small row boxes from cutting numbers off on narrow phones.
  function apFitRow(row) {
    fitInput(row.inputs.count);
    fitInput(row.inputs.watts);
    fitInput(row.inputs.hours);
  }

  function apFitAll() {
    for (var i = 0; i < apRows.length; i++) apFitRow(apRows[i]);
    fitInput(els.apCustomCount);
    fitInput(els.apCustomWatts);
    fitInput(els.apCustomHours);
  }

  function apApply(row, field, value, syncInput) {
    var def = AP_LIMITS[field];
    var n = Number(value);
    if (!isFinite(n)) n = 0;
    var v = clamp(n, def.min, def.max);
    v = Calc.roundTo(v, def.dec);
    if (v === 0) v = 0;
    row.item[field] = v;
    if (syncInput) row.inputs[field].value = apRaw(v);
    fitInput(row.inputs[field]);
    apUpdateRow(row);
    apSetTotals();
    scheduleSave();
  }

  function apStep(row, field, dir) {
    var def = AP_LIMITS[field];
    var cur = Number(row.item[field]) || 0;
    apApply(row, field, cur + dir * def.step, true);
  }

  function apRemoveAt(index) {
    if (!S.removeAppliance(state, index)) return;
    renderAppliances();
    scheduleSave();
  }

  function apAddStarter(def) {
    var ok = S.addAppliance(state, {
      id: def.id, count: def.count, watts: def.watts, hours: def.hours, custom: false
    });
    if (!ok) return;
    var name = T.applianceNames[def.id] || T.appliances.customFallback;
    renderAppliances(def.id);
    scheduleSave();
    showToast(T.appliances.addedToast + name + '.');
  }

  function apClearMark() {
    if (apAnimTimer) { clearTimeout(apAnimTimer); apAnimTimer = null; }
    if (apAnimRow) {
      if (apAnimRow.className.indexOf('just-added') >= 0) {
        apAnimRow.className = apAnimRow.className.replace(/\s*just-added/g, '');
      }
      apAnimRow = null;
    }
  }

  // A newly added row is easy to spot without any motion: the page jumps it
  // to the middle of the screen and it carries a still warm tint, an orange
  // edge and an “Added” tag for about three seconds. No animation runs here.
  function apMarkNew(id) {
    apClearMark();
    var target = null;
    for (var i = 0; i < apRows.length; i++) {
      if (apRows[i].item.id === id) { target = apRows[i]; break; }
    }
    if (!target) return;
    var rowEl = target.row;
    try { rowEl.scrollIntoView({ block: 'center', behavior: 'auto' }); }
    catch (err) { try { rowEl.scrollIntoView(); } catch (err2) { /* ignore */ } }
    rowEl.className += ' just-added';
    apAnimRow = rowEl;
    apAnimTimer = setTimeout(apClearMark, 3000);
  }

  function apBuildRow(item, index) {
    var nameText = apItemName(item);
    var li = apMake('li', 'aprow');
    var head = apMake('div', 'aprow-head');
    var iconKey = apIconKey(item);
    var ico = apMake('span', 'ap-ico');
    if (iconKey === 'fan') ico.className += ' is-fan';
    else if (iconKey === 'bulb') ico.className += ' is-bulb';
    ico.setAttribute('aria-hidden', 'true');
    ico.innerHTML = AP_SVG[iconKey] || AP_SVG.plug;
    var nameEl = apMake('h3', 'ap-name', nameText);
    var rm = apMake('button', 'ap-remove');
    rm.type = 'button';
    rm.setAttribute('aria-label', T.appliances.removeAria + nameText);
    rm.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    on(rm, 'click', function () { apRemoveAt(index); });
    head.appendChild(ico);
    head.appendChild(nameEl);
    head.appendChild(apMake('span', 'ap-new', T.appliances.newTag));
    head.appendChild(rm);
    li.appendChild(head);

    var row = { item: item, index: index, inputs: {}, name: nameText, row: li };
    var fields = apMake('div', 'aprow-fields');
    var defs = [
      { key: 'count', label: T.appliances.count, mode: 'numeric', less: T.appliances.oneFewer, more: T.appliances.oneMore },
      { key: 'watts', label: T.appliances.watts, mode: 'numeric', less: T.appliances.lessWatts, more: T.appliances.moreWatts },
      { key: 'hours', label: T.appliances.hours, mode: 'decimal', less: T.appliances.lessHours, more: T.appliances.moreHours }
    ];
    for (var f = 0; f < defs.length; f++) {
      (function (def) {
        var key = def.key;
        var mini = apMake('div', 'ap-mini');
        var id = 'apF' + (++apFieldSeq);
        var label = apMake('label', 'ap-mini-label', def.label);
        label.setAttribute('for', id);
        var step = apMake('div', 'stepper compact ap-step');
        var less = apMake('button', null, '\u2212');
        less.type = 'button';
        less.setAttribute('aria-label', def.less + nameText);
        var val = apMake('div', 'val');
        var input = apMake('input', 'val-input');
        input.type = 'text';
        input.id = id;
        input.setAttribute('inputmode', def.mode);
        input.setAttribute('autocomplete', 'off');
        input.setAttribute('spellcheck', 'false');
        input.setAttribute('enterkeyhint', 'done');
        input.value = apRaw(item[key]);
        val.appendChild(input);
        var more = apMake('button', null, '+');
        more.type = 'button';
        more.setAttribute('aria-label', def.more + nameText);
        step.appendChild(less);
        step.appendChild(val);
        step.appendChild(more);
        mini.appendChild(label);
        mini.appendChild(step);
        fields.appendChild(mini);
        row.inputs[key] = input;

        on(less, 'click', function () { apStep(row, key, -1); });
        on(more, 'click', function () { apStep(row, key, 1); });
        on(input, 'focus', function () {
          input.value = apRaw(row.item[key]);
          fitInput(input);
          try { input.select(); } catch (err) { /* ignore */ }
        });
        on(input, 'input', function () {
          var allowDot = AP_LIMITS[key].dec > 0;
          var clean = cleanText(input.value, allowDot);
          if (clean !== input.value) input.value = clean;
          var n = clean === '' ? 0 : Number(clean);
          if (!isFinite(n)) n = 0;
          apApply(row, key, n, false);
        });
        on(input, 'blur', function () {
          apApply(row, key, row.item[key], true);
        });
        on(input, 'keydown', function (e) {
          if (e.key === 'Enter' || e.keyCode === 13) {
            e.preventDefault();
            input.blur();
          }
        });
      })(defs[f]);
    }
    li.appendChild(fields);

    var outs = apMake('div', 'aprow-out');
    var outDefs = [
      { label: T.appliances.power, el: apMake('strong', 'ap-out-val ap-out-kw') },
      { label: T.appliances.perDay, el: apMake('strong', 'ap-out-val ap-out-used') },
      { label: T.appliances.perMonth, el: apMake('strong', 'ap-out-val ap-out-used') }
    ];
    row.outKw = outDefs[0].el;
    row.outDay = outDefs[1].el;
    row.outMonth = outDefs[2].el;
    for (var o = 0; o < outDefs.length; o++) {
      var box = apMake('div', 'ap-out-item');
      box.appendChild(apMake('span', 'ap-out-label', outDefs[o].label));
      box.appendChild(outDefs[o].el);
      outs.appendChild(box);
    }
    li.appendChild(outs);
    apUpdateRow(row);
    return row;
  }

  function renderApChips() {
    if (!els.apChips || !els.apPutBack) return;
    var present = {};
    var list = state.ui.appliances;
    for (var i = 0; i < list.length; i++) {
      if (list[i].custom !== true && list[i].id) present[list[i].id] = true;
    }
    var missing = [];
    for (var j = 0; j < A.DEFAULT_ITEMS.length; j++) {
      if (!present[A.DEFAULT_ITEMS[j].id]) missing.push(A.DEFAULT_ITEMS[j]);
    }
    while (els.apChips.firstChild) els.apChips.removeChild(els.apChips.firstChild);
    els.apPutBack.hidden = missing.length === 0;
    for (var k = 0; k < missing.length; k++) {
      (function (def) {
        var name = T.applianceNames[def.id] || T.appliances.customFallback;
        var chip = apMake('button', 'ap-chip', name);
        chip.type = 'button';
        chip.setAttribute('aria-label', T.appliances.addBackAria + name);
        on(chip, 'click', function () { apAddStarter(def); });
        els.apChips.appendChild(chip);
      })(missing[k]);
    }
  }

  function renderAppliances(justAddedId) {
    if (!els.apList || !state || !state.ui) return;
    apClearMark();
    var list = state.ui.appliances;
    while (els.apList.firstChild) els.apList.removeChild(els.apList.firstChild);
    apRows = [];
    for (var i = 0; i < list.length; i++) {
      var row = apBuildRow(list[i], i);
      apRows.push(row);
      els.apList.appendChild(row.row);
      apFitRow(row);
    }
    if (els.apEmpty) els.apEmpty.hidden = list.length > 0;
    renderApChips();
    apSetTotals();
    if (justAddedId) apMarkNew(justAddedId);
  }

  function showApError(text) {
    if (!els.apCustomError) return;
    els.apCustomError.textContent = text;
    els.apCustomError.hidden = false;
  }

  function hideApError() {
    if (!els.apCustomError) return;
    els.apCustomError.hidden = true;
    els.apCustomError.textContent = '';
  }

  function apCustomInput(field) {
    if (field === 'count') return els.apCustomCount;
    if (field === 'watts') return els.apCustomWatts;
    return els.apCustomHours;
  }

  function apCustomDisplay(field, v) {
    if (field === 'watts' && !(v > 0)) return '';
    return apRaw(v);
  }

  function apCustomSet(field, value, syncInput) {
    var def = AP_LIMITS[field];
    var n = Number(value);
    if (!isFinite(n)) n = 0;
    var v = clamp(n, def.min, def.max);
    v = Calc.roundTo(v, def.dec);
    if (v === 0) v = 0;
    apCustomDraft[field] = v;
    if (syncInput) {
      var input = apCustomInput(field);
      if (input) {
        input.value = apCustomDisplay(field, v);
        fitInput(input);
      }
    }
  }

  function apCustomStep(field, dir) {
    var def = AP_LIMITS[field];
    var cur = Number(apCustomDraft[field]) || 0;
    apCustomSet(field, cur + dir * def.step, true);
    hideApError();
  }

  function apSyncCustomInputs() {
    var fields = ['count', 'watts', 'hours'];
    for (var i = 0; i < fields.length; i++) {
      var input = apCustomInput(fields[i]);
      if (input) {
        input.value = apCustomDisplay(fields[i], apCustomDraft[fields[i]]);
        fitInput(input);
      }
    }
  }

  function apAddCustom() {
    var nameInput = els.apCustomName;
    var name = String(nameInput ? nameInput.value : '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!name) {
      showApError(T.appliances.nameMissing);
      if (nameInput) { try { nameInput.focus(); } catch (err) { /* ignore */ } }
      return;
    }
    if (!(apCustomDraft.watts > 0)) {
      showApError(T.appliances.wattsMissing);
      if (els.apCustomWatts) { try { els.apCustomWatts.focus(); } catch (err2) { /* ignore */ } }
      return;
    }
    hideApError();
    var id = 'custom-' + Date.now() + '-' + (++apCustomSeq);
    S.addAppliance(state, {
      id: id,
      name: name,
      count: apCustomDraft.count > 0 ? apCustomDraft.count : 1,
      watts: apCustomDraft.watts,
      hours: apCustomDraft.hours,
      custom: true
    });
    apCustomDraft = { count: 1, watts: 0, hours: 1 };
    if (nameInput) nameInput.value = '';
    apSyncCustomInputs();
    renderAppliances(id);
    scheduleSave();
    showToast(T.appliances.addedToast + name + '.');
  }

  function apResetList() {
    S.resetAppliances(state);
    hideApError();
    renderAppliances();
    scheduleSave();
    showToast(T.appliances.resetToast);
  }

  function apUseUnits() {
    var units = S.useApplianceUnits(state);
    refresh();
    saveNow();
    showView('system');
    showToast(T.appliances.usedToast + F.trim(units, 1) + T.appliances.usedToastEnd);
  }

  function apCancel() {
    showView('system');
  }

  function bindApplianceEvents() {
    on(els.apUse, 'click', apUseUnits);
    on(els.apBarUse, 'click', apUseUnits);
    on(els.apCancel, 'click', apCancel);
    on(els.apCancelTop, 'click', apCancel);
    on(els.apReset, 'click', apResetList);
    on(els.apAddBtn, 'click', apAddCustom);
    on(els.apCustomName, 'input', hideApError);
    on(els.apCustomName, 'keydown', function (e) {
      if (e.key === 'Enter' || e.keyCode === 13) {
        e.preventDefault();
        apAddCustom();
      }
    });
    var customFields = { count: els.apCustomCount, watts: els.apCustomWatts, hours: els.apCustomHours };
    for (var field in customFields) {
      if (!Object.prototype.hasOwnProperty.call(customFields, field)) continue;
      (function (k, input) {
        if (!input) return;
        on(input, 'focus', function () {
          input.value = apCustomDisplay(k, apCustomDraft[k]);
          fitInput(input);
          try { input.select(); } catch (err) { /* ignore */ }
        });
        on(input, 'input', function () {
          var allowDot = AP_LIMITS[k].dec > 0;
          var clean = cleanText(input.value, allowDot);
          if (clean !== input.value) input.value = clean;
          var n = clean === '' ? 0 : Number(clean);
          if (!isFinite(n)) n = 0;
          apCustomSet(k, n, false);
          fitInput(input);
          hideApError();
        });
        on(input, 'blur', function () {
          apCustomSet(k, apCustomDraft[k], true);
        });
        on(input, 'keydown', function (e) {
          if (e.key === 'Enter' || e.keyCode === 13) {
            e.preventDefault();
            input.blur();
          }
        });
      })(field, customFields[field]);
    }
    var customSteps = document.querySelectorAll('[data-apcustom]');
    for (var i = 0; i < customSteps.length; i++) {
      (function (btn) {
        on(btn, 'click', function () {
          apCustomStep(btn.getAttribute('data-apcustom'), Number(btn.getAttribute('data-dir')));
        });
      })(customSteps[i]);
    }
    apSyncCustomInputs();
  }

  /* ------------------------------------------------------------------ */
  /* Main refresh                                                        */
  /* ------------------------------------------------------------------ */

  function refresh(opts) {
    opts = opts || {};
    result = Calc.calculate(state.inputs);
    noRoll = opts.initial === true;
    renderAnswer();
    renderFields(opts);
    renderMonth();
    renderYear();
    renderYears();
    renderCompare();
    renderWarnings();
    renderMini();
    fillPrint();
    noRoll = false;
  }

  /* ------------------------------------------------------------------ */
  /* Fine-tune                                                           */
  /* ------------------------------------------------------------------ */

  function openFine(open) {
    state.ui.fineTuneOpen = open === true;
    els.finePanel.hidden = !state.ui.fineTuneOpen;
    els.fineToggle.setAttribute('aria-expanded', state.ui.fineTuneOpen ? 'true' : 'false');
    if (state.ui.fineTuneOpen) queueFit();
  }

  /* ------------------------------------------------------------------ */
  /* Views and tabs                                                      */
  /* ------------------------------------------------------------------ */

  var VIEWS = ['system', 'compare', 'years', 'learn', 'appliances'];
  var TAB_VIEWS = ['system', 'compare', 'years', 'learn'];

  function showView(name) {
    if (VIEWS.indexOf(name) < 0) name = 'system';
    currentView = name;
    for (var i = 0; i < VIEWS.length; i++) {
      var v = VIEWS[i];
      var id = 'view' + v.charAt(0).toUpperCase() + v.slice(1);
      var node = $(id);
      if (node) node.hidden = v !== name;
    }
    if (document.body) {
      if (name === 'appliances') document.body.classList.add('ap-active');
      else document.body.classList.remove('ap-active');
    }
    var tabFor = TAB_VIEWS.indexOf(name) >= 0 ? name : 'system';
    var tabs = els.tabbar.querySelectorAll('.tab');
    for (var j = 0; j < tabs.length; j++) {
      var active = tabs[j].getAttribute('data-tab') === tabFor;
      tabs[j].classList.toggle('active', active);
      if (active) tabs[j].setAttribute('aria-current', 'page');
      else tabs[j].removeAttribute('aria-current');
    }
    updateMiniBar();
    if (name === 'appliances') renderAppliances();
    try { window.scrollTo(0, 0); } catch (err) { /* ignore */ }
    if (name === 'system' || name === 'compare') queueFit();
    // The 30 years chart and the Compare race draw themselves each time the
    // tab is opened. Under reduced motion they are simply shown finished.
    if (name === 'years' && result) renderYears(true);
    if (name === 'compare' && result) renderCompare(true);
  }

  /* ------------------------------------------------------------------ */
  /* Sheets                                                              */
  /* ------------------------------------------------------------------ */

  function openSheet(id, opener) {
    lastFocus = opener || document.activeElement;
    activeSheet = id;
    els.backdrop.hidden = false;
    var sheets = els.backdrop.querySelectorAll('.sheet');
    for (var i = 0; i < sheets.length; i++) sheets[i].hidden = sheets[i].id !== id;
    document.body.style.overflow = 'hidden';
    var sheet = $(id);
    if (sheet) {
      var focusable = sheet.querySelector('.sheet-close');
      if (focusable) { try { focusable.focus(); } catch (err) { /* ignore */ } }
    }
  }

  function closeSheet() {
    if (!activeSheet) return;
    activeSheet = null;
    els.backdrop.hidden = true;
    var sheets = els.backdrop.querySelectorAll('.sheet');
    for (var i = 0; i < sheets.length; i++) sheets[i].hidden = true;
    document.body.style.overflow = '';
    els.moreConfirm.hidden = true;
    els.moreList.hidden = false;
    els.moreToast.hidden = true;
    if (lastFocus && typeof lastFocus.focus === 'function') {
      try { lastFocus.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    }
    lastFocus = null;
  }

  function openWhy(key, opener) {
    var fn = T.why[key];
    if (typeof fn !== 'function') return;
    var data = fn(result, F);
    els.explainTitle.textContent = data.title;
    var body = els.explainBody;
    while (body.firstChild) body.removeChild(body.firstChild);
    var p = document.createElement('p');
    p.className = 'why-parts';
    for (var i = 0; i < data.parts.length; i++) {
      var part = data.parts[i];
      var span = document.createElement('span');
      span.textContent = part.text;
      if (part.tone) span.className = part.tone;
      p.appendChild(span);
    }
    body.appendChild(p);
    openSheet('explainSheet', opener);
  }

  function openInfo(key, opener) {
    var data = T.info[key];
    if (!data) return;
    els.explainTitle.textContent = data.title;
    var body = els.explainBody;
    while (body.firstChild) body.removeChild(body.firstChild);
    var p = document.createElement('p');
    p.className = 'why-parts';
    p.textContent = data.text;
    body.appendChild(p);
    openSheet('explainSheet', opener);
  }

  /* ------------------------------------------------------------------ */
  /* Share / save actions                                                */
  /* ------------------------------------------------------------------ */

  function copyText(text, okMessage) {
    function done(ok) { showToast(ok ? okMessage : T.more.copyFailed); }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', 'readonly');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        ta.style.top = '0';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        done(!!ok);
      } catch (err) { done(false); }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
      } else {
        fallback();
      }
    } catch (err2) { fallback(); }
  }

  function handleMore(action) {
    if (action === 'copySummary') {
      copyText(summaryText(), T.more.copied);
    } else if (action === 'copyLink') {
      copyText(S.buildShareUrl(window.location.href, state), T.more.linkCopied);
    } else if (action === 'pdf') {
      closeSheet();
      window.setTimeout(function () { try { window.print(); } catch (err) { /* ignore */ } }, 60);
    } else if (action === 'whatsapp') {
      var url = 'https://wa.me/?text=' + encodeURIComponent(summaryText());
      try { window.open(url, '_blank', 'noopener'); } catch (err2) { /* ignore */ }
    } else if (action === 'startOver') {
      els.moreList.hidden = true;
      els.moreConfirm.hidden = false;
      els.moreToast.hidden = true;
    }
  }

  function startOver() {
    var theme = state.ui.theme;
    var lang = state.ui.lang;
    var next = S.createInitialState();
    next.ui.theme = theme;
    next.ui.lang = lang;
    state = next;
    saveNow();
    closeSheet();
    refresh();
    showToast(T.more.startedOver);
  }

  /* ------------------------------------------------------------------ */
  /* Events                                                              */
  /* ------------------------------------------------------------------ */

  function bindToggleSwipe() {
    var toggle = els.unitToggle;
    if (!toggle) return;
    var startX = 0;
    var startY = 0;
    var tracking = false;
    var swiped = false;
    var pid = null;

    on(toggle, 'pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      tracking = true;
      swiped = false;
      pid = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
    });
    on(toggle, 'pointermove', function (e) {
      if (!tracking || e.pointerId !== pid) return;
      var dx = e.clientX - startX;
      var dy = e.clientY - startY;
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        toggle.classList.add('swiping');
      }
    });
    function finish(e) {
      if (!tracking || (pid !== null && e.pointerId !== pid)) return;
      tracking = false;
      toggle.classList.remove('swiping');
      var dx = e.clientX - startX;
      var dy = e.clientY - startY;
      if (Math.abs(dx) >= 26 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        swiped = true;
        toggleUseMode();
      }
    }
    on(toggle, 'pointerup', finish);
    on(toggle, 'pointercancel', function () {
      tracking = false;
      toggle.classList.remove('swiping');
    });
    on(toggle, 'click', function (e) {
      if (swiped) {
        swiped = false;
        e.preventDefault();
        return;
      }
      toggleUseMode();
    });
  }

  function bindEvents() {
    // Numeric inputs
    for (var key in inputs) {
      if (!Object.prototype.hasOwnProperty.call(inputs, key)) continue;
      (function (k, input) {
        on(input, 'focus', function () {
          input.value = rawValue(k);
          try { input.select(); } catch (err) { /* ignore */ }
        });
        on(input, 'input', function () { handleInput(k, input); });
        on(input, 'blur', function () { handleBlur(k, input); });
        on(input, 'keydown', function (e) {
          if (e.key === 'Enter' || e.keyCode === 13) {
            e.preventDefault();
            input.blur();
          }
        });
      })(key, inputs[key]);
    }
    // Steppers
    var stepBtns = document.querySelectorAll('[data-step]');
    for (var i = 0; i < stepBtns.length; i++) {
      (function (btn) {
        on(btn, 'click', function () {
          stepField(btn.getAttribute('data-step'), Number(btn.getAttribute('data-dir')));
        });
      })(stepBtns[i]);
    }

    bindToggleSwipe();
    on(els.useSuggested, 'click', function () {
      state.inputs.panelsManual = null;
      refresh();
      scheduleSave();
    });
    on(els.useSuggestedInverter, 'click', function () {
      state.inputs.inverterKwManual = null;
      refresh();
      scheduleSave();
    });
    on(els.careSwitch, 'click', function () {
      state.inputs.careCostEnabled = !state.inputs.careCostEnabled;
      refresh();
      scheduleSave();
    });
    on(els.inQuoteNotes, 'input', function () {
      state.inputs.quoteNotes = els.inQuoteNotes.value.slice(0, 600);
      scheduleSave();
    });
    on(els.fineToggle, 'click', function () {
      openFine(!state.ui.fineTuneOpen);
      scheduleSave();
    });

    // Top bar
    on(els.themeBtn, 'click', toggleTheme);
    on(els.langBtn, 'click', function () { openSheet('langSheet', els.langBtn); });
    on(els.brandLink, 'click', function (e) {
      if (currentView === 'system') {
        e.preventDefault();
        try { window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' }); }
        catch (err) { window.scrollTo(0, 0); }
      }
    });

    // Tabs and placeholder jumps
    var tabs = els.tabbar.querySelectorAll('.tab');
    for (var t = 0; t < tabs.length; t++) {
      (function (tab) {
        on(tab, 'click', function () { showView(tab.getAttribute('data-tab')); });
      })(tabs[t]);
    }
    var goBtns = document.querySelectorAll('[data-goto]');
    for (var g = 0; g < goBtns.length; g++) {
      (function (btn) {
        on(btn, 'click', function () { showView(btn.getAttribute('data-goto')); });
      })(goBtns[g]);
    }
    on(els.applianceLink, 'click', function () { showView('appliances'); });
    bindApplianceEvents();
    bindYearEvents();
    bindCompareEvents();

    // Warnings: tap to jump to the fixing box; the pop-up also hides on its
    // own after a few seconds, pausing while it is hovered with a mouse or
    // has keyboard focus.
    on(els.warnBtn, 'click', goToWarning);
    on(els.warnBar, 'pointerenter', function (e) {
      if (e.pointerType === 'mouse') { warnHover = true; clearWarnTimer(); }
    });
    on(els.warnBar, 'pointerleave', function (e) {
      if (e.pointerType === 'mouse') { warnHover = false; resumeWarnTimer(); }
    });
    on(els.warnBtn, 'focus', function () { warnFocus = true; clearWarnTimer(); });
    on(els.warnBtn, 'blur', function () { warnFocus = false; resumeWarnTimer(); });

    // Why / info buttons
    var whyBtns = document.querySelectorAll('[data-explain]');
    for (var w = 0; w < whyBtns.length; w++) {
      (function (btn) {
        on(btn, 'click', function () { openWhy(btn.getAttribute('data-explain'), btn); });
      })(whyBtns[w]);
    }
    var infoBtns = document.querySelectorAll('[data-info]');
    for (var n = 0; n < infoBtns.length; n++) {
      (function (btn) {
        on(btn, 'click', function () { openInfo(btn.getAttribute('data-info'), btn); });
      })(infoBtns[n]);
    }

    // Sheets
    on(els.moreBtn, 'click', function () { openSheet('moreSheet', els.moreBtn); });
    var closeBtns = els.backdrop.querySelectorAll('[data-close]');
    for (var cIdx = 0; cIdx < closeBtns.length; cIdx++) {
      on(closeBtns[cIdx], 'click', closeSheet);
    }
    on(els.backdrop, 'click', function (e) {
      if (e.target === els.backdrop) closeSheet();
    });
    var moreBtns = els.backdrop.querySelectorAll('[data-more]');
    for (var mb = 0; mb < moreBtns.length; mb++) {
      (function (btn) {
        on(btn, 'click', function () { handleMore(btn.getAttribute('data-more')); });
      })(moreBtns[mb]);
    }
    on(els.confirmYes, 'click', startOver);
    on(els.confirmNo, 'click', function () {
      els.moreConfirm.hidden = true;
      els.moreList.hidden = false;
    });
    on(document, 'keydown', function (e) {
      if ((e.key === 'Escape' || e.keyCode === 27) && activeSheet) closeSheet();
    });

    // A plan link opened while the page is already open (same-tab paste)
    on(window, 'hashchange', function () {
      var fromHash = null;
      try { fromHash = S.readPlanFromHash(window.location.hash); } catch (err) { fromHash = null; }
      if (!fromHash) return;
      state = fromHash;
      applyTheme();
      openFine(false);
      refresh();
      showView('system');
      showToast(T.more.restoreNote, 3600);
      try {
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
        }
      } catch (err2) { /* ignore */ }
    });

    // Scroll / resize
    on(window, 'scroll', updateMiniBar, { passive: true });
    on(window, 'resize', function () {
      measureTopbar();
      updateMiniBar();
      queueFit();
    });
    on(window, 'pagehide', saveNow);
    on(document, 'visibilitychange', function () {
      if (document.visibilityState === 'hidden') saveNow();
    });

    // Follow the system light / dark setting while the theme is on auto
    try {
      var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
      if (mq) {
        var onScheme = function () { if (state.ui.theme === 'auto') applyTheme(); };
        if (mq.addEventListener) mq.addEventListener('change', onScheme);
        else if (mq.addListener) mq.addListener(onScheme);
      }
      var mqMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
      if (mqMotion) {
        var onMotion = function (e) { reducedMotion = !!e.matches; };
        if (mqMotion.addEventListener) mqMotion.addEventListener('change', onMotion);
        else if (mqMotion.addListener) mqMotion.addListener(onMotion);
      }
    } catch (err) { /* matchMedia is optional */ }
  }

  function measureTopbar() {
    if (!els.topbar) return;
    topbarH = els.topbar.offsetHeight || 62;
    document.documentElement.style.setProperty('--topbar-h', topbarH + 'px');
  }

  function cacheEls() {
    var ids = ['topbar', 'langBtn', 'langShort', 'themeBtn', 'miniBar', 'miniSpec', 'miniCopy',
      'answer', 'answerBig', 'payLead', 'payVal', 'payTail', 'payNote', 'answerLines',
      'saveLead', 'saveVal', 'saveTail', 'backLead', 'backVal', 'backTail', 'specMade', 'specKw',
      'inUse', 'useStepper', 'unitToggle', 'unitWord', 'useHint', 'applianceLink', 'useSuggested',
      'panelsTag', 'inverterTag', 'useSuggestedInverter', 'costTag', 'fineToggle', 'finePanel', 'finePlus', 'careSwitch', 'careTag', 'careField', 'careHint',
      'inQuoteNotes', 'monthPanel', 'mNowUsed', 'mNowRate', 'mNowBill', 'mSolUsed', 'mSolMade', 'mSolRate', 'mSolBill',
      'yUsed', 'yMade', 'ySaveLabel', 'ySave', 'retBtn', 'yRet', 'ySize', 'yRoof', 'yShare', 'yInverter', 'yThirty',
      'moreBtn', 'portalLink', 'rulesLine', 'warnBar', 'warnBtn', 'warnText', 'warnCount',
      'viewSystem', 'viewCompare', 'viewYears', 'viewLearn', 'viewAppliances',
      'phLearnTitle', 'phLearnText',
      'cmpCards', 'cmpRace', 'cmpRaceLanes', 'cmpChartWrap', 'cmpChart', 'cmpClipRect',
      'cmpGridTop', 'cmpGridBottom', 'cmpZero', 'cmpMaxLabel', 'cmpMinLabel', 'cmpZeroLabel',
      'cmpLines', 'cmpInspectLine', 'cmpInspectDots', 'cmpXLabels', 'cmpLegend', 'cmpReadout',
      'cmpReadoutYear', 'cmpReadoutList', 'cmpInspectLive', 'cmpTable', 'cmpTableHeadRow',
      'cmpTableBody', 'cmpTableWrap', 'cmpTableEmpty', 'cmpTableHint', 'cmpShowAll', 'cmpShowDiff',
      'cmpQuotesList', 'cmpGoMain',
      'yrAhead', 'yrSub', 'yrBackNote', 'yrInspectHint', 'yrChartWrap', 'yrChart', 'yrClipRect',
      'yrGridTop', 'yrGridBottom', 'yrZero', 'yrMaxLabel', 'yrMinLabel', 'yrZeroLabel', 'yrArea', 'yrLine',
      'yrFlag', 'yrFlagLine', 'yrFlagDot', 'yrFlagBox', 'yrFlagText', 'yrBurst', 'yrEndDot',
      'yrInspect', 'yrInspectLine', 'yrInspectDot', 'yrInspectBox', 'yrInspectText', 'yrInspectLive',
      'yrXLabels', 'yrCelebrate', 'yrLegendBack',
      'yrPriceRise', 'yrPriceRiseOut', 'yrPriceRiseHelp', 'yrPriceRiseMax',
      'yrAgeing', 'yrAgeingOut', 'yrAgeingHelp', 'yrAgeingMax',
      'yrTableWrap', 'yrTableBody',
      'apCancelTop', 'apReset', 'apList', 'apEmpty', 'apCustomName', 'apCustomCount', 'apCustomWatts',
      'apCustomHours', 'apCustomError', 'apAddBtn', 'apPutBack', 'apChips', 'apTotalKw', 'apTotalDay',
      'apTotalMonth', 'apUse', 'apCancel', 'apBarValue', 'apBarUse',
      'tabbar', 'backdrop', 'explainSheet', 'explainTitle', 'explainBody', 'moreSheet', 'moreList',
      'moreConfirm', 'moreToast', 'confirmYes', 'confirmNo', 'langSheet', 'toast', 'printSummary', 'brandLink'
    ];
    for (var i = 0; i < ids.length; i++) {
      if (ids[i] === 'inUse') { els.inUse = $(ids[i]); continue; }
      els[ids[i]] = $(ids[i]);
    }
    for (var key in FIELDS) {
      if (Object.prototype.hasOwnProperty.call(FIELDS, key)) {
        var input = $(inputId(key));
        if (input) inputs[key] = input;
      }
    }
    inputs.use = $('inUse');
    inputs.panels = $('inPanels');
    els.careField = $('careField');
  }

  /* ------------------------------------------------------------------ */
  /* Start                                                               */
  /* ------------------------------------------------------------------ */

  function init() {
    cacheEls();
    applyStaticText();

    try { reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    catch (err) { reducedMotion = false; }

    state = loadState();
    applyTheme();
    if (els.portalLink) els.portalLink.setAttribute('href', CFG.portalUrl);
    if (els.rulesLine) els.rulesLine.textContent = T.footer.rules + ' ' + F.date(CFG.meta.rulesLastChecked);
    if (els.langShort) els.langShort.textContent = T.meta.short;

    bindEvents();
    measureTopbar();
    // Keep --topbar-h right if the masthead changes height (wider text, longer
    // language, mobile font scaling) so the mini bar and warning never overlap it.
    if (typeof window.ResizeObserver === 'function' && els.topbar) {
      try {
        new window.ResizeObserver(function () {
          measureTopbar();
          updateMiniBar();
        }).observe(els.topbar);
      } catch (err) { /* older browsers: the window resize listener still runs */ }
    }
    openFine(state.ui.fineTuneOpen === true);
    refresh({ initial: true });
    showView('system');
    window.requestAnimationFrame(function () {
      measureTopbar();
      updateMiniBar();
      fitAllInputs();
    });
  }

  // Node (tests) has no document. The screen code only runs in a browser.
  if (typeof document === 'undefined') return;

  if (document.readyState === 'loading') on(document, 'DOMContentLoaded', init);
  else init();
})();
