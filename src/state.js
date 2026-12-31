/*
 * Home Solar Planner — plan state, device storage shape, formatting and
 * share-link helpers (redesign, draft 2). No screen code lives here, so it
 * can be tested in Node.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('./calc.js'),
      require('./config.js'),
      require('./appliances.js')
    );
  } else {
    root.SolarState = factory(root.SolarCalc, root.SolarConfig, root.SolarAppliances);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Calc, CONFIG, APPLIANCES) {
  'use strict';

  var STORE_KEY = 'homeSolarPlanner.v1';
  var SHARE_VERSION = 1;
  var USE_MODES = ['units', 'rupees'];
  var THEMES = ['auto', 'light', 'dark'];
  var LANGS = ['en'];

  function cloneAppliance(item) {
    return {
      id: item.id,
      count: item.count,
      watts: item.watts,
      hours: item.hours,
      custom: item.custom === true,
      name: typeof item.name === 'string' ? item.name : ''
    };
  }

  function defaultAppliances() {
    return APPLIANCES.DEFAULT_ITEMS.map(cloneAppliance);
  }

  function sameAppliances(list) {
    var base = defaultAppliances();
    if (!Array.isArray(list) || list.length !== base.length) return false;
    for (var i = 0; i < base.length; i++) {
      if (list[i].id !== base[i].id || list[i].count !== base[i].count ||
        list[i].watts !== base[i].watts || list[i].hours !== base[i].hours ||
        list[i].custom !== base[i].custom) return false;
    }
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* Compare systems (Stage D)                                           */
  /* ------------------------------------------------------------------ */

  function cloneCompareSlot(item) {
    return {
      on: item.on !== false,
      panelWatts: item.panelWatts,
      panels: item.panels,
      totalPrice: item.totalPrice,
      subsidyAmount: item.subsidyAmount
    };
  }

  // Fresh example quotes for B, C and D. System A is always My system.
  function defaultCompare() {
    var out = {};
    var keys = CONFIG.compare.keys;
    for (var i = 0; i < keys.length; i++) {
      out[keys[i]] = cloneCompareSlot(CONFIG.compare.defaults[keys[i]]);
    }
    return out;
  }

  function cleanOptionalMoney(value, fallback) {
    if (value === undefined) return fallback;
    if (value === null || value === '') return null;
    var n = Number(value);
    if (!isFinite(n) || n < 0) return fallback;
    return Math.round(Math.min(99999999, n));
  }

  // Takes saved or shared compare data and returns B, C and D in a safe
  // shape. Missing slots fall back to the example quotes. Unknown keys are
  // dropped. Blank cost or subsidy stays blank (null).
  function cleanCompare(raw) {
    var base = defaultCompare();
    if (!raw || typeof raw !== 'object') return base;
    var keys = CONFIG.compare.keys;
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var src = raw[key];
      if (!src || typeof src !== 'object') continue;
      var fallback = base[key];
      var watts = src.panelWatts;
      if (watts === undefined || watts === null || watts === '') watts = fallback.panelWatts;
      watts = Number(watts);
      if (!isFinite(watts) || watts <= 0) watts = fallback.panelWatts;
      watts = Math.round(Math.min(2000, Math.max(50, watts)));

      var panels = src.panels;
      if (panels === undefined || panels === null || panels === '') panels = fallback.panels;
      panels = Number(panels);
      if (!isFinite(panels)) panels = fallback.panels;
      panels = Math.floor(Math.min(500, Math.max(0, panels)));

      base[key] = {
        on: src.on !== false,
        panelWatts: watts,
        panels: panels,
        totalPrice: cleanOptionalMoney(src.totalPrice, fallback.totalPrice),
        subsidyAmount: cleanOptionalMoney(src.subsidyAmount, fallback.subsidyAmount)
      };
    }
    return base;
  }

  function sameCompare(a, b) {
    var x = cleanCompare(a);
    var y = cleanCompare(b);
    var keys = CONFIG.compare.keys;
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      if (x[key].on !== y[key].on || x[key].panelWatts !== y[key].panelWatts ||
        x[key].panels !== y[key].panels || x[key].totalPrice !== y[key].totalPrice ||
        x[key].subsidyAmount !== y[key].subsidyAmount) return false;
    }
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* State shape                                                         */
  /* ------------------------------------------------------------------ */

  function createInitialState() {
    return {
      version: 2,
      inputs: Calc.resolveInputs({}),
      ui: {
        useMode: 'units',
        billRupees: null,
        appliances: defaultAppliances(),
        compare: defaultCompare(),
        theme: 'auto',
        lang: 'en',
        fineTuneOpen: false
      }
    };
  }

  function cleanAppliances(list) {
    if (!Array.isArray(list)) return defaultAppliances();
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var item = list[i] && typeof list[i] === 'object' ? list[i] : {};
      var id = typeof item.id === 'string' && item.id ? item.id : 'custom-' + i;
      var custom = item.custom === true || id.indexOf('custom') === 0;
      var name = typeof item.name === 'string' ? item.name.slice(0, 60) : '';
      var count = Number(item.count);
      var watts = Number(item.watts);
      var hours = Number(item.hours);
      out.push({
        id: id,
        count: isFinite(count) && count > 0 ? count : 0,
        watts: isFinite(watts) && watts > 0 ? watts : 0,
        hours: isFinite(hours) && hours > 0 ? hours : 0,
        custom: custom,
        name: name
      });
    }
    return out;
  }

  // Takes saved or shared data and returns a complete, safe state.
  // Unknown keys are dropped. Missing inputs fall back to config defaults.
  // Old saved plans open as grid-connected; an old automatic subsidy is not
  // carried over unless the person had typed their own amount.
  function sanitizeState(raw) {
    var base = createInitialState();
    if (!raw || typeof raw !== 'object') return base;

    var rawUi = raw.ui && typeof raw.ui === 'object' ? raw.ui : {};
    var rawInputs = raw.inputs && typeof raw.inputs === 'object' ? raw.inputs : {};
    var inputs = Calc.resolveInputs(rawInputs);

    var useMode = rawUi.useMode === 'rupees' ? 'rupees' : 'units';
    var bill = Number(rawUi.billRupees);
    var billRupees = (rawUi.billRupees !== null && rawUi.billRupees !== undefined &&
      rawUi.billRupees !== '' && isFinite(bill) && bill >= 0) ? bill : null;

    var ui = {
      useMode: useMode,
      billRupees: billRupees,
      appliances: cleanAppliances(rawUi.appliances),
      compare: cleanCompare(rawUi.compare),
      theme: THEMES.indexOf(rawUi.theme) >= 0 ? rawUi.theme : 'auto',
      lang: LANGS.indexOf(rawUi.lang) >= 0 ? rawUi.lang : 'en',
      fineTuneOpen: rawUi.fineTuneOpen === true
    };

    if (useMode === 'rupees' && ui.billRupees === null) {
      ui.billRupees = inputs.monthlyUnits * inputs.rate;
    }

    var state = { version: 2, inputs: inputs, ui: ui };
    return syncUnits(state);
  }

  // Makes inputs.monthlyUnits agree with the chosen way of entering use.
  // Units mode keeps the typed units as they are.
  function syncUnits(state) {
    if (state.ui.useMode === 'rupees') {
      state.inputs.monthlyUnits = Calc.unitsFromBill(state.ui.billRupees, state.inputs.rate);
    }
    return state;
  }

  // Switching between units and rupees never loses what was typed: the other
  // side is worked out from the current numbers.
  function setUseMode(state, mode) {
    if (USE_MODES.indexOf(mode) < 0 || state.ui.useMode === mode) return state;
    if (mode === 'rupees') {
      state.ui.billRupees = state.inputs.monthlyUnits * state.inputs.rate;
    }
    state.ui.useMode = mode;
    return syncUnits(state);
  }

  function applianceTotalsFor(state) {
    return Calc.applianceTotals(state.ui.appliances);
  }

  function removeAppliance(state, index) {
    if (!state || !state.ui || !Array.isArray(state.ui.appliances)) return false;
    if (index < 0 || index >= state.ui.appliances.length) return false;
    state.ui.appliances.splice(index, 1);
    return true;
  }

  function addAppliance(state, item) {
    if (!state || !state.ui || !Array.isArray(state.ui.appliances)) return false;
    if (!item || typeof item !== 'object') return false;
    var row = {
      id: typeof item.id === 'string' && item.id ? item.id : 'custom-' + Date.now(),
      count: Number(item.count) > 0 ? Number(item.count) : 1,
      watts: Number(item.watts) > 0 ? Number(item.watts) : 0,
      hours: Number(item.hours) > 0 ? Number(item.hours) : 0,
      custom: item.custom === true,
      name: typeof item.name === 'string' ? item.name.slice(0, 60) : ''
    };
    state.ui.appliances.push(row);
    return true;
  }

  function resetAppliances(state) {
    state.ui.appliances = defaultAppliances();
    return state;
  }

  // "Use these units": copies the appliance total into monthly use and puts
  // the plan back in units mode, so the number shows in the Monthly use box.
  // Rounded to one decimal, the same as the total on the appliance screen.
  function useApplianceUnits(state) {
    if (!state || !state.inputs || !state.ui) return 0;
    var totals = applianceTotalsFor(state);
    var units = Calc.roundTo(totals.unitsPerMonth, 1);
    state.ui.useMode = 'units';
    state.inputs.monthlyUnits = units;
    return units;
  }

  /* ------------------------------------------------------------------ */
  /* Formatting (Indian digit grouping)                                  */
  /* ------------------------------------------------------------------ */

  function isNum(value) {
    return typeof value === 'number' && isFinite(value);
  }

  function trimZeros(text) {
    return text.indexOf('.') >= 0 ? text.replace(/\.?0+$/, '') : text;
  }

  // Indian grouping: 150000 -> "1,50,000". decimals fixed.
  function formatNumber(value, decimals) {
    if (!isNum(value)) return '';
    var places = decimals === undefined ? 0 : decimals;
    var rounded = Calc.roundTo(value, places);
    if (rounded === 0) rounded = 0; // avoid "-0"
    try {
      return rounded.toLocaleString('en-IN', {
        minimumFractionDigits: places,
        maximumFractionDigits: places
      });
    } catch (err) {
      return rounded.toFixed(places);
    }
  }

  // Money with the rupee sign. Negative amounts use a true minus sign:
  // -1985.229 -> "-₹1,985". decimals defaults to 0.
  function formatMoney(value, decimals) {
    if (!isNum(value)) return '';
    var places = decimals === undefined ? 0 : decimals;
    var rounded = Calc.roundTo(value, places);
    var sign = rounded < 0 ? '\u2212' : '';
    return sign + '\u20B9' + formatNumber(Math.abs(rounded), places);
  }

  // A number with up to maxDecimals places and no trailing zeros.
  function formatTrim(value, maxDecimals) {
    if (!isNum(value)) return '';
    var places = maxDecimals === undefined ? 1 : maxDecimals;
    return trimZeros(formatNumber(value, places));
  }

  function formatKw(value) {
    return formatTrim(value, 2) + ' kW';
  }

  function formatUnits(value, decimals) {
    return formatNumber(value, decimals === undefined ? 0 : decimals);
  }

  function formatDate(iso) {
    var parts = String(iso || '').split('-');
    if (parts.length !== 3) return String(iso || '');
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var month = months[Number(parts[1]) - 1];
    if (!month) return String(iso || '');
    return Number(parts[2]) + ' ' + month + ' ' + parts[0];
  }

  /* ------------------------------------------------------------------ */
  /* Share links                                                         */
  /* ------------------------------------------------------------------ */

  function utf8ToBase64(text) {
    if (typeof Buffer !== 'undefined') return Buffer.from(text, 'utf8').toString('base64');
    var bytes = new TextEncoder().encode(text);
    var binary = '';
    for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  function base64ToUtf8(text) {
    if (typeof Buffer !== 'undefined') return Buffer.from(text, 'base64').toString('utf8');
    var binary = atob(text);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function toBase64Url(text) {
    return utf8ToBase64(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(text) {
    var b64 = String(text).replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    return base64ToUtf8(b64);
  }

  function sharePayload(state) {
    var ui = state.ui;
    var payloadUi = { useMode: ui.useMode };
    if (ui.useMode === 'rupees') payloadUi.billRupees = ui.billRupees;
    if (!sameAppliances(ui.appliances)) {
      payloadUi.appliances = ui.appliances.map(cloneAppliance);
    }
    if (!sameCompare(ui.compare, defaultCompare())) {
      payloadUi.compare = cleanCompare(ui.compare);
    }
    return { v: SHARE_VERSION, inputs: Calc.resolveInputs(state.inputs), ui: payloadUi };
  }

  function encodePlan(state) {
    return toBase64Url(JSON.stringify(sharePayload(state)));
  }

  function decodePlan(code) {
    if (typeof code !== 'string' || !code) return null;
    try {
      var raw = JSON.parse(fromBase64Url(code));
      if (!raw || typeof raw !== 'object' || raw.v !== SHARE_VERSION) return null;
      var state = sanitizeState({ inputs: raw.inputs, ui: raw.ui });
      // The receiver's own theme, language and open sections stay in charge.
      state.ui.theme = 'auto';
      state.ui.lang = 'en';
      state.ui.fineTuneOpen = false;
      return state;
    } catch (err) {
      return null;
    }
  }

  function buildShareUrl(baseUrl, state) {
    var clean = String(baseUrl || '').split('#')[0];
    return clean + '#plan=' + encodePlan(state);
  }

  function readPlanFromHash(hash) {
    var text = String(hash || '');
    var match = /(?:^#|&)plan=([^&]+)/.exec(text);
    if (!match) return null;
    try {
      return decodePlan(decodeURIComponent(match[1]));
    } catch (err) {
      return null;
    }
  }

  return Object.freeze({
    STORE_KEY: STORE_KEY,
    SHARE_VERSION: SHARE_VERSION,
    USE_MODES: USE_MODES,
    createInitialState: createInitialState,
    sanitizeState: sanitizeState,
    cleanAppliances: cleanAppliances,
    defaultAppliances: defaultAppliances,
    sameAppliances: sameAppliances,
    cleanCompare: cleanCompare,
    defaultCompare: defaultCompare,
    sameCompare: sameCompare,
    syncUnits: syncUnits,
    setUseMode: setUseMode,
    applianceTotalsFor: applianceTotalsFor,
    addAppliance: addAppliance,
    removeAppliance: removeAppliance,
    resetAppliances: resetAppliances,
    useApplianceUnits: useApplianceUnits,
    formatNumber: formatNumber,
    formatMoney: formatMoney,
    formatTrim: formatTrim,
    formatKw: formatKw,
    formatUnits: formatUnits,
    formatDate: formatDate,
    encodePlan: encodePlan,
    decodePlan: decodePlan,
    buildShareUrl: buildShareUrl,
    readPlanFromHash: readPlanFromHash
  });
});
