/*
 * Home Solar Planner — plan state, device storage shape, formatting and
 * share-link helpers. No screen code lives here, so it can be tested in Node.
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
  var USE_MODES = ['units', 'rupees', 'appliances'];
  var THEMES = ['auto', 'light', 'dark'];

  var DEFAULT_OPEN = {
    use: true,
    panels: true,
    connection: false,
    money: true,
    fineTune: false,
    details: false,
    thirty: true,
    share: true
  };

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

  function defaultOpen() {
    return Object.assign({}, DEFAULT_OPEN);
  }

  /* ------------------------------------------------------------------ */
  /* State shape                                                         */
  /* ------------------------------------------------------------------ */

  function createInitialState() {
    return {
      version: 1,
      inputs: Calc.resolveInputs({}),
      ui: {
        useMode: 'units',
        billRupees: null,
        appliancesUsed: false,
        appliances: defaultAppliances(),
        open: defaultOpen(),
        theme: 'auto'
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

  function sanitizeOpen(raw) {
    var open = defaultOpen();
    if (raw && typeof raw === 'object') {
      for (var key in open) {
        if (Object.prototype.hasOwnProperty.call(open, key) && typeof raw[key] === 'boolean') {
          open[key] = raw[key];
        }
      }
    }
    return open;
  }

  // Takes saved or shared data and returns a complete, safe state.
  // Unknown keys are dropped. Missing inputs fall back to config defaults.
  function sanitizeState(raw) {
    var base = createInitialState();
    if (!raw || typeof raw !== 'object') return base;

    var rawUi = raw.ui && typeof raw.ui === 'object' ? raw.ui : {};
    var rawInputs = raw.inputs && typeof raw.inputs === 'object' ? raw.inputs : {};
    var inputs = Calc.resolveInputs(rawInputs);

    var useMode = USE_MODES.indexOf(rawUi.useMode) >= 0 ? rawUi.useMode : 'units';
    var bill = Number(rawUi.billRupees);
    var billRupees = isFinite(bill) && bill >= 0 && rawUi.billRupees !== null &&
      rawUi.billRupees !== undefined && rawUi.billRupees !== '' ? bill : null;
    var appliances = cleanAppliances(rawUi.appliances);
    var appliancesUsed = rawUi.appliancesUsed === true || useMode === 'appliances';

    var ui = {
      useMode: useMode,
      billRupees: billRupees,
      appliancesUsed: appliancesUsed,
      appliances: appliances,
      open: sanitizeOpen(rawUi.open),
      theme: THEMES.indexOf(rawUi.theme) >= 0 ? rawUi.theme : 'auto'
    };

    if (useMode === 'rupees' && ui.billRupees === null) {
      ui.billRupees = inputs.monthlyUnits * inputs.rate;
    }

    var state = { version: 1, inputs: inputs, ui: ui };
    return syncUnits(state);
  }

  // Makes inputs.monthlyUnits agree with the chosen way of entering use.
  // Units mode keeps the typed number as it is.
  function syncUnits(state) {
    if (state.ui.useMode === 'appliances') {
      state.ui.appliancesUsed = true;
      state.inputs.monthlyUnits = Calc.applianceTotals(state.ui.appliances).unitsPerMonth;
    } else if (state.ui.useMode === 'rupees') {
      state.inputs.monthlyUnits = Calc.unitsFromBill(state.ui.billRupees, state.inputs.rate);
    }
    return state;
  }

  function setUseMode(state, mode) {
    if (USE_MODES.indexOf(mode) < 0 || state.ui.useMode === mode) return state;
    var currentUnits = state.inputs.monthlyUnits;
    if (mode === 'rupees') {
      state.ui.billRupees = currentUnits * state.inputs.rate;
    }
    if (mode === 'appliances') {
      state.ui.appliancesUsed = true;
    }
    state.ui.useMode = mode;
    return syncUnits(state);
  }

  function applianceTotalsFor(state) {
    return Calc.applianceTotals(state.ui.appliances);
  }

  // Removes the appliance at index entirely. Appliances can be put back from
  // the quick-add row or by resetting the list.
  function removeAppliance(state, index) {
    if (!state || !state.ui || !Array.isArray(state.ui.appliances)) return false;
    if (index < 0 || index >= state.ui.appliances.length) return false;
    state.ui.appliances.splice(index, 1);
    return true;
  }

  // Quick-add one of the extras, or put back a starter item that was removed.
  // Adds a new row with a count of 1, or adds one to the count when that
  // appliance is already in the list.
  function addQuickAppliance(state, id) {
    var source = null;
    var lists = [APPLIANCES.QUICK_ADD_ITEMS, APPLIANCES.DEFAULT_ITEMS];
    for (var l = 0; l < lists.length && !source; l++) {
      for (var i = 0; i < lists[l].length; i++) {
        if (lists[l][i].id === id) source = lists[l][i];
      }
    }
    if (!source) return false;
    for (var j = 0; j < state.ui.appliances.length; j++) {
      if (state.ui.appliances[j].id === id) {
        state.ui.appliances[j].count += 1;
        return true;
      }
    }
    var row = cloneAppliance(source);
    row.count = 1;
    state.ui.appliances.push(row);
    return true;
  }

  function resetAppliances(state) {
    state.ui.appliances = defaultAppliances();
    state.ui.appliancesUsed = true;
    return syncUnits(state);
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

  function formatKwh(value) {
    return formatTrim(value, 2) + ' kWh';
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

  // ------------------------------------------------------------------
  // Share links
  // ------------------------------------------------------------------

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
    if (ui.appliancesUsed || ui.useMode === 'appliances') {
      payloadUi.appliancesUsed = true;
      payloadUi.appliances = ui.appliances.map(cloneAppliance);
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
      // The receiver's own open sections and theme stay in charge.
      state.ui.open = defaultOpen();
      state.ui.theme = 'auto';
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
    DEFAULT_OPEN: DEFAULT_OPEN,
    createInitialState: createInitialState,
    sanitizeState: sanitizeState,
    cleanAppliances: cleanAppliances,
    defaultAppliances: defaultAppliances,
    syncUnits: syncUnits,
    setUseMode: setUseMode,
    applianceTotalsFor: applianceTotalsFor,
    addQuickAppliance: addQuickAppliance,
    removeAppliance: removeAppliance,
    resetAppliances: resetAppliances,
    formatNumber: formatNumber,
    formatMoney: formatMoney,
    formatTrim: formatTrim,
    formatKw: formatKw,
    formatUnits: formatUnits,
    formatKwh: formatKwh,
    formatDate: formatDate,
    encodePlan: encodePlan,
    decodePlan: decodePlan,
    buildShareUrl: buildShareUrl,
    readPlanFromHash: readPlanFromHash
  });
});
