/*
 * Home Solar Planner — all calculations (redesign, draft 2).
 *
 * This file has no HTML, CSS or screen code. It runs in the browser and in
 * Node so every formula can be tested on its own.
 *
 * Percentage inputs use the suffix Pct (77 means 77%). Internal fractions
 * such as ageingFactor are decimals (0.98 means 98%).
 *
 * Grid-connected homes only. No battery sums here; batteries are explained
 * in Learn (Stage E), never calculated.
 *
 * Subsidy rule: no automatic slabs. subsidyAmount is null when nothing is
 * typed (counts as 0) or a number the person typed. Pay is never below 0.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./config.js'));
  } else {
    root.SolarCalc = factory(root.SolarConfig);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (CONFIG) {
  'use strict';

  var D = CONFIG.defaults;
  var T = CONFIG.time;

  /* ------------------------------------------------------------------ */
  /* Small helpers                                                       */
  /* ------------------------------------------------------------------ */

  function isFiniteNumber(value) {
    return typeof value === 'number' && isFinite(value);
  }

  function toNumber(value) {
    if (typeof value === 'string') {
      if (value.trim() === '') return null;
      value = Number(value);
    }
    return isFiniteNumber(value) ? value : null;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function nonNegativeOr(value, fallback) {
    var n = toNumber(value);
    return n === null ? fallback : Math.max(0, n);
  }

  function positiveOr(value, fallback) {
    var n = toNumber(value);
    return n !== null && n > 0 ? n : fallback;
  }

  function optionalNonNegative(value) {
    if (value === null || value === undefined || value === '') return null;
    var n = toNumber(value);
    return n === null ? null : Math.max(0, n);
  }

  function toBool(value) {
    return value === true || value === 'true' || value === 1;
  }

  function roundTo(value, decimals) {
    var factor = Math.pow(10, decimals || 0);
    return Math.round((value + Number.EPSILON) * factor) / factor;
  }

  /* ------------------------------------------------------------------ */
  /* Inputs                                                              */
  /* ------------------------------------------------------------------ */

  function resolveInputs(overrides) {
    var o = overrides && typeof overrides === 'object' ? overrides : {};

    function pick(key) {
      return o[key] === undefined ? D[key] : o[key];
    }

    var manualRaw = pick('panelsManual');
    var panelsManual = null;
    if (manualRaw !== null && manualRaw !== '') {
      var manualNumber = toNumber(manualRaw);
      if (manualNumber !== null) panelsManual = Math.max(0, Math.floor(manualNumber));
    }

    // Inverter size: null / blank / zero / negative / junk = use the
    // suggested size. Old saved plans used the name inverterKw for the same
    // typed value, so that name is accepted too.
    var inverterRaw = o.inverterKwManual !== undefined ? o.inverterKwManual : o.inverterKw;
    var inverterKwManual = optionalNonNegative(inverterRaw);
    if (inverterKwManual !== null && inverterKwManual <= 0) inverterKwManual = null;

    var planYearRaw = toNumber(pick('planYear'));

    // Subsidy: null / blank / negative / junk = "not typed" (no subsidy).
    // A typed 0 is a real zero and counts as typed. Very large values are
    // allowed (the screen warns when subsidy is more than the cost; pay is
    // never below 0).
    var subsidyRaw = o.subsidyAmount !== undefined ? o.subsidyAmount : o.subsidyOverride;
    var subsidyAmount = (subsidyRaw === null || subsidyRaw === undefined || subsidyRaw === '')
      ? null : toNumber(subsidyRaw);
    if (subsidyAmount !== null && subsidyAmount < 0) subsidyAmount = null;

    var notesRaw = pick('quoteNotes');
    var quoteNotes = typeof notesRaw === 'string' ? notesRaw.slice(0, 600) : '';

    return {
      monthlyUnits: nonNegativeOr(pick('monthlyUnits'), D.monthlyUnits),
      rate: positiveOr(pick('rate'), D.rate),
      exportCredit: nonNegativeOr(pick('exportCredit'), D.exportCredit),
      panelWatts: positiveOr(pick('panelWatts'), D.panelWatts),
      sunHours: clamp(positiveOr(pick('sunHours'), D.sunHours), 0.1, 24),
      efficiencyPct: clamp(nonNegativeOr(pick('efficiencyPct'), D.efficiencyPct), 10, 100),
      priceRisePct: clamp(nonNegativeOr(pick('priceRisePct'), D.priceRisePct), 0, 100),
      firstYearLossPct: clamp(
        nonNegativeOr(pick('firstYearLossPct'), D.firstYearLossPct), 0, 99.9
      ),
      yearlyLossPct: clamp(
        nonNegativeOr(pick('yearlyLossPct'), D.yearlyLossPct), 0, 99.9
      ),
      planYear: clamp(
        Math.round(planYearRaw === null ? D.planYear : planYearRaw), 1, T.years
      ),
      careCostPerYear: nonNegativeOr(pick('careCostPerYear'), D.careCostPerYear),
      careCostEnabled: toBool(pick('careCostEnabled')),
      panelsManual: panelsManual,
      inverterKwManual: inverterKwManual,
      roofAreaM2: optionalNonNegative(pick('roofAreaM2')),
      approvedLoadKw: optionalNonNegative(pick('approvedLoadKw')),
      totalPrice: optionalNonNegative(pick('totalPrice')),
      subsidyAmount: subsidyAmount,
      quoteNotes: quoteNotes
    };
  }

  /* ------------------------------------------------------------------ */
  /* Electricity use and appliances                                      */
  /* ------------------------------------------------------------------ */

  // If the person enters their monthly bill in rupees, units = rupees / rate.
  function unitsFromBill(billRupees, ratePerUnit) {
    var bill = toNumber(billRupees);
    var rate = toNumber(ratePerUnit);
    if (bill === null || rate === null || bill <= 0 || rate <= 0) return 0;
    return bill / rate;
  }

  // One appliance on its own: how much power it draws when running, and the
  // units it uses in a day and in a month (count x watts x hours / 1000).
  function applianceUsage(item, daysPerMonth) {
    var it = item || {};
    var days = positiveOr(daysPerMonth, T.daysPerMonth);
    var count = nonNegativeOr(it.count, 0);
    var watts = nonNegativeOr(it.watts, 0);
    var hours = nonNegativeOr(it.hours, 0);
    var dailyKwh = (count * watts * hours) / 1000;

    return {
      powerKw: (count * watts) / 1000,
      unitsPerDay: dailyKwh,
      unitsPerMonth: dailyKwh * days
    };
  }

  function applianceTotals(items, daysPerMonth) {
    var list = Array.isArray(items) ? items : [];
    var days = positiveOr(daysPerMonth, T.daysPerMonth);
    var totalPowerKw = 0;
    var dailyKwh = 0;

    for (var i = 0; i < list.length; i++) {
      var usage = applianceUsage(list[i], days);
      totalPowerKw += usage.powerKw;
      dailyKwh += usage.unitsPerDay;
    }

    return {
      totalPowerKw: totalPowerKw,
      unitsPerDay: dailyKwh,
      unitsPerMonth: dailyKwh * days
    };
  }

  /* ------------------------------------------------------------------ */
  /* Ageing, sizing, roof, inverter                                      */
  /* ------------------------------------------------------------------ */

  // Output factor for a year: (1 - first loss) x (1 - yearly loss)^(n - 1)
  function ageingFactor(year, firstYearLossPct, yearlyLossPct) {
    var y = Math.max(1, Math.round(positiveOr(year, 1)));
    var first = clamp(nonNegativeOr(firstYearLossPct, 0), 0, 99.9) / 100;
    var yearly = clamp(nonNegativeOr(yearlyLossPct, 0), 0, 99.9) / 100;
    return (1 - first) * Math.pow(1 - yearly, y - 1);
  }

  // Maximum panels that fit in a free roof area. null roof area = no limit.
  // A panel takes (panel watts / 100) square metres.
  function maxPanelsForRoof(roofAreaM2, panelWatts) {
    if (roofAreaM2 === null || roofAreaM2 === undefined || roofAreaM2 === '') return null;
    var roof = toNumber(roofAreaM2);
    if (roof === null) return null;
    if (roof <= 0) return 0;
    var watts = positiveOr(panelWatts, D.panelWatts);
    var areaPerPanel = watts / CONFIG.system.panelWPerM2;
    return Math.floor(roof / areaPerPanel + 1e-9);
  }

  // First step in 1, 2, 3, 4, 5, 6, 8, 10 that is at least 0.85 x system kW.
  // Above 10 kW, round up to the next whole kW. No panels = 0 kW.
  function inverterSizeFor(systemKw) {
    var kw = nonNegativeOr(systemKw, 0);
    if (kw <= 0) return 0;
    var required = CONFIG.inverter.oversizeFactor * kw;
    var steps = CONFIG.inverter.stepsKw;

    for (var i = 0; i < steps.length; i++) {
      if (steps[i] >= required - 1e-9) return steps[i];
    }
    return Math.ceil(required - 1e-9);
  }

  // Bill with solar for one period:
  //   units bought x normal rate  -  units sent to the grid x grid rate.
  // It can be negative: a negative bill is money coming back for the surplus.
  function gridBillWithSolar(unitsBought, unitsExported, ratePerUnit, exportCreditPerUnit) {
    var bought = nonNegativeOr(unitsBought, 0);
    var exported = nonNegativeOr(unitsExported, 0);
    var rate = nonNegativeOr(ratePerUnit, 0);
    var credit = nonNegativeOr(exportCreditPerUnit, 0);
    return bought * rate - exported * credit;
  }

  /* ------------------------------------------------------------------ */
  /* Payback and IRR                                                     */
  /* ------------------------------------------------------------------ */

  // The point where total savings (sum of yearly savings) reach net cost,
  // rounded to one decimal. `year` is the year in which that happens: the
  // first year whose end-of-year total is at or above zero. 0 means paid
  // back right away, null means not paid back within 30 years (or no panels).
  function computePayback(years, netCost) {
    if (!years.length || netCost === null || netCost === undefined) {
      return { years: null, exactYears: null, year: null, within30: false };
    }
    if (years[0].panels === 0) {
      return { years: null, exactYears: null, year: null, within30: false };
    }
    if (netCost <= 0) {
      return { years: 0, exactYears: 0, year: 0, within30: true };
    }

    var previousCumulative = 0;
    for (var i = 0; i < years.length; i++) {
      var row = years[i];
      if (row.cumulativeSaving >= netCost - 1e-9) {
        var remaining = netCost - previousCumulative;
        var fractionOfYear = row.saving > 0 ? remaining / row.saving : 0;
        var exact = (row.year - 1) + fractionOfYear;
        if (exact < 0) exact = 0;
        return {
          years: roundTo(exact, 1),
          exactYears: exact,
          year: Math.max(1, Math.min(T.years, Math.ceil(roundTo(exact, 6) - 1e-9))),
          within30: true
        };
      }
      previousCumulative = row.cumulativeSaving;
    }

    return { years: null, exactYears: null, year: null, within30: false };
  }

  function npv(rate, netCost, savings) {
    var total = -netCost;
    var base = 1 + rate;
    for (var i = 0; i < savings.length; i++) {
      total += savings[i] / Math.pow(base, i + 1);
    }
    return total;
  }

  // IRR of [-netCost, savingYear1, ..., savingYear30], returned as a decimal
  // (0.297 means 29.7%). Returns null when there is no meaningful rate:
  // no cost to recover, or no positive savings to discount.
  function computeIrr(netCost, savings) {
    if (!(netCost > 0)) return null;
    var hasPositive = false;
    for (var i = 0; i < savings.length; i++) {
      if (savings[i] > 0) {
        hasPositive = true;
        break;
      }
    }
    if (!hasPositive) return null;

    var low = -0.999999;
    var high = 10;
    var fLow = npv(low, netCost, savings);
    var fHigh = npv(high, netCost, savings);

    // Very large early savings can need a higher upper bound.
    var guard = 0;
    while (fHigh > 0 && high < 1e6 && guard < 60) {
      high *= 2;
      fHigh = npv(high, netCost, savings);
      guard++;
    }

    if (fLow === 0) return low;
    if (fHigh === 0) return high;
    if (fLow * fHigh > 0) return null; // no sign change, so no rate to find

    for (var step = 0; step < 200; step++) {
      var mid = (low + high) / 2;
      var fMid = npv(mid, netCost, savings);
      if (Math.abs(fMid) < 1e-10) return mid;
      if (fLow * fMid <= 0) {
        high = mid;
        fHigh = fMid;
      } else {
        low = mid;
        fLow = fMid;
      }
    }
    return (low + high) / 2;
  }

  /* ------------------------------------------------------------------ */
  /* Main calculation                                                    */
  /* ------------------------------------------------------------------ */

  function calculate(overrides) {
    var input = resolveInputs(overrides);
    var eff = input.efficiencyPct / 100;
    var rise = input.priceRisePct / 100;

    /* Size ----------------------------------------------------------- */

    var planFactor = ageingFactor(
      input.planYear, input.firstYearLossPct, input.yearlyLossPct
    );
    var neededKw = input.monthlyUnits /
      (input.sunHours * T.daysPerMonth * eff * planFactor);
    var neededWatts = neededKw * 1000;
    var panelsNeeded = Math.max(0, Math.ceil(neededWatts / input.panelWatts - 1e-9));

    var roofLimitPanels = maxPanelsForRoof(input.roofAreaM2, input.panelWatts);
    var autoPanels = roofLimitPanels === null
      ? panelsNeeded
      : Math.min(panelsNeeded, roofLimitPanels);
    var isPanelCountAuto = input.panelsManual === null;
    var panels = isPanelCountAuto ? autoPanels : input.panelsManual;
    var roofCapped = roofLimitPanels !== null && panelsNeeded > roofLimitPanels;

    var systemKw = (panels * input.panelWatts) / 1000;
    var roofAreaM2 = systemKw * CONFIG.system.roofM2PerKw;

    /* Inverter ------------------------------------------------------- */

    var suggestedInverterKw = inverterSizeFor(systemKw);
    var isInverterAuto = input.inverterKwManual === null;
    var inverterKw = isInverterAuto ? suggestedInverterKw : input.inverterKwManual;
    var threePhaseNote = inverterKw > CONFIG.inverter.threePhaseAboveKw;

    /* Cost and subsidy ----------------------------------------------- */

    var isEstimate = input.totalPrice === null;
    var systemPrice = isEstimate
      ? systemKw * 1000 * CONFIG.estimate.pricePerWatt
      : input.totalPrice;

    var isSubsidyTyped = input.subsidyAmount !== null;
    var subsidy = isSubsidyTyped ? input.subsidyAmount : 0;
    var netCost = Math.max(0, systemPrice - subsidy);

    /* The 30 years --------------------------------------------------- */

    var annualUse = input.monthlyUnits * T.monthsPerYear;
    var careCost = input.careCostEnabled ? input.careCostPerYear : 0;
    var years = [];
    var cumulativeSaving = 0;

    for (var year = 1; year <= T.years; year++) {
      var factor = ageingFactor(year, input.firstYearLossPct, input.yearlyLossPct);
      var rate = input.rate * Math.pow(1 + rise, year - 1);
      var unitsMade = systemKw * input.sunHours * T.daysPerYear * eff * factor;
      var unitsFromSolar = Math.min(unitsMade, annualUse);
      var billWithout = annualUse * rate;
      var unitsBought = Math.max(annualUse - unitsMade, 0);
      var unitsExported = Math.max(unitsMade - annualUse, 0);

      // The bill with solar can be negative: money back for the surplus at
      // the yearly settlement. It is already part of the saving below.
      var exportCreditAmount = unitsExported * input.exportCredit;
      var billWith = gridBillWithSolar(
        unitsBought, unitsExported, rate, input.exportCredit
      );
      var savingBeforeCare = billWithout - billWith;
      var saving = savingBeforeCare - careCost;
      cumulativeSaving += saving;

      years.push({
        year: year,
        panels: panels,
        ageingFactor: factor,
        rate: rate,
        unitsMade: unitsMade,
        unitsPerMonth: unitsMade / T.monthsPerYear,
        unitsUsed: annualUse,
        unitsFromSolar: unitsFromSolar,
        unitsBought: unitsBought,
        unitsExported: unitsExported,
        billWithoutSolar: billWithout,
        billWithSolar: billWith, // may be negative: money back for surplus
        exportCreditAmount: exportCreditAmount,
        savingBeforeCare: savingBeforeCare,
        careCost: careCost,
        saving: saving,
        cumulativeSaving: cumulativeSaving,
        cumulativeNet: cumulativeSaving - netCost // can start below zero
      });
    }

    var firstYear = years[0];

    /* Monthly picture in year 1 ------------------------------------- */

    var firstYearUnitsMonthly = firstYear.unitsMade / T.monthsPerYear;
    var monthlyBillWithout = input.monthlyUnits * input.rate;
    var monthlyBillWith = gridBillWithSolar(
      Math.max(input.monthlyUnits - firstYearUnitsMonthly, 0),
      Math.max(firstYearUnitsMonthly - input.monthlyUnits, 0),
      input.rate,
      input.exportCredit
    );

    /* Payback, IRR and totals ---------------------------------------- */

    var paybackBase = computePayback(years, netCost);
    if (panels === 0) {
      paybackBase = { years: null, exactYears: null, year: null, within30: false };
    }
    var savingsList = years.map(function (row) { return row.saving; });
    var irr = computeIrr(netCost, savingsList);

    var totalSaved30 = cumulativeSaving;

    /* Share of use covered ------------------------------------------- */

    var shareOfUseCovered = annualUse > 0
      ? Math.min(1, firstYear.unitsMade / annualUse)
      : 0;

    /* Warnings — only added when they actually apply ----------------- */

    var warnings = [];

    var roofTooSmall = roofLimitPanels !== null &&
      (panelsNeeded > roofLimitPanels || panels > roofLimitPanels);
    if (roofTooSmall) {
      warnings.push({
        code: 'roofTooSmall',
        fitCount: roofLimitPanels,
        panelsNeeded: panelsNeeded,
        panels: panels
      });
    }

    if (panels < panelsNeeded) {
      warnings.push({
        code: 'tooFewPanels',
        panels: panels,
        panelsNeeded: panelsNeeded
      });
    }

    if (input.approvedLoadKw !== null && systemKw > input.approvedLoadKw + 1e-9) {
      warnings.push({
        code: 'aboveApprovedLoad',
        systemKw: systemKw,
        approvedLoadKw: input.approvedLoadKw
      });
    }

    if (input.careCostEnabled && careCost > firstYear.savingBeforeCare + 1e-9) {
      warnings.push({
        code: 'careCostAboveSavings',
        careCost: careCost,
        savingBeforeCare: firstYear.savingBeforeCare
      });
    }

    if (isSubsidyTyped && subsidy > systemPrice + 1e-9) {
      warnings.push({
        code: 'subsidyAboveCost',
        subsidy: subsidy,
        systemPrice: systemPrice
      });
    }

    return {
      inputs: input,

      size: {
        ageingFactorPlanYear: planFactor,
        neededKw: neededKw,
        neededWatts: neededWatts,
        panelsNeeded: panelsNeeded,
        autoPanels: autoPanels,
        panels: panels,
        isPanelCountAuto: isPanelCountAuto,
        roofLimitPanels: roofLimitPanels,
        roofCapped: roofCapped,
        noRoofSpace: roofLimitPanels !== null && roofLimitPanels === 0,
        systemKw: systemKw,
        roofAreaM2: roofAreaM2,
        shareOfUseCovered: shareOfUseCovered
      },

      // kw is the size used in the plan: the person's typed size when given,
      // otherwise the suggested size. Inverter size does not change bills or
      // savings in this rough plan.
      inverter: {
        suggestedKw: suggestedInverterKw,
        kw: inverterKw,
        isManual: !isInverterAuto,
        threePhaseNote: threePhaseNote
      },

      cost: {
        systemPrice: systemPrice,
        isEstimate: isEstimate,
        subsidy: subsidy,
        isSubsidyTyped: isSubsidyTyped,
        totalBeforeSubsidy: systemPrice,
        netCost: netCost
      },

      // Year 1 monthly picture, for the bill-now / bill-with-solar line.
      // billWithSolar can be negative. billSaving already includes that
      // credit; saving is the average monthly share of the full year-1
      // saving, after care cost.
      monthly: {
        unitsUsed: input.monthlyUnits,
        unitsMade: firstYearUnitsMonthly,
        unitsBought: Math.max(input.monthlyUnits - firstYearUnitsMonthly, 0),
        unitsExported: Math.max(firstYearUnitsMonthly - input.monthlyUnits, 0),
        billWithoutSolar: monthlyBillWithout,
        billWithSolar: monthlyBillWith,
        billSaving: monthlyBillWithout - monthlyBillWith,
        exportCreditAmount: firstYear.exportCreditAmount / T.monthsPerYear,
        careCost: firstYear.careCost / T.monthsPerYear,
        saving: firstYear.saving / T.monthsPerYear
      },

      totals: {
        totalSaved30: totalSaved30,
        aheadAfter30: totalSaved30 - netCost,
        totalUnitsMade30: years.reduce(function (sum, row) { return sum + row.unitsMade; }, 0),
        totalUnitsUsed30: annualUse * T.years,
        totalExportCredit30: years.reduce(function (sum, row) { return sum + row.exportCreditAmount; }, 0)
      },

      payback: paybackBase,

      // Decimal fraction (0.297 = 29.7%), or null when not meaningful.
      irr: irr,

      years: years,
      warnings: warnings
    };
  }

  /* ------------------------------------------------------------------ */
  /* Compare (Stage D)                                                   */
  /* ------------------------------------------------------------------ */

  // One new system from Compare. Only its own four numbers are used; every
  // other input (monthly use, rates, sun hours, ageing, price rise, care)
  // comes from System A, which is My system. Missing fields fall back to the
  // example quote for that slot.
  function compareSlot(raw, fallback) {
    var d = fallback && typeof fallback === 'object' ? fallback : {};
    var item = raw && typeof raw === 'object' ? raw : {};
    var watts = positiveOr(item.panelWatts, positiveOr(d.panelWatts, D.panelWatts));
    var panels = nonNegativeOr(item.panels, nonNegativeOr(d.panels, 0));
    var hasPrice = item.totalPrice !== undefined;
    var hasSubsidy = item.subsidyAmount !== undefined;
    return {
      on: item.on !== false,
      panelWatts: watts,
      panels: Math.floor(panels),
      totalPrice: optionalNonNegative(hasPrice ? item.totalPrice : d.totalPrice),
      subsidyAmount: optionalNonNegative(hasSubsidy ? item.subsidyAmount : d.subsidyAmount)
    };
  }

  // Returns A plus B, C and D in order. A is always on and is exactly
  // calculate(mainInputs). A removed slot stays in the list with active:false
  // and result:null so the screen can offer to add it back.
  function calculateCompare(mainInputs, compare) {
    var base = resolveInputs(mainInputs);
    var out = [{ key: 'A', isMain: true, active: true, result: calculate(base) }];
    var keys = CONFIG.compare.keys;
    var rawCompare = compare && typeof compare === 'object' ? compare : {};

    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var rawSlot = rawCompare[key];
      if (rawSlot && typeof rawSlot === 'object' && rawSlot.on === false) {
        out.push({ key: key, isMain: false, active: false, result: null });
        continue;
      }
      var slot = compareSlot(rawSlot, CONFIG.compare.defaults[key]);
      var overrides = {};
      for (var name in base) {
        if (Object.prototype.hasOwnProperty.call(base, name)) overrides[name] = base[name];
      }
      overrides.panelWatts = slot.panelWatts;
      overrides.panelsManual = slot.panels;
      overrides.totalPrice = slot.totalPrice;
      overrides.subsidyAmount = slot.subsidyAmount;
      overrides.inverterKwManual = null; // an inverter size is not part of a new system
      out.push({ key: key, isMain: false, active: true, result: calculate(overrides) });
    }
    return out;
  }

  return Object.freeze({
    calculate: calculate,
    calculateCompare: calculateCompare,
    resolveInputs: resolveInputs,
    unitsFromBill: unitsFromBill,
    applianceUsage: applianceUsage,
    applianceTotals: applianceTotals,
    ageingFactor: ageingFactor,
    maxPanelsForRoof: maxPanelsForRoof,
    inverterSizeFor: inverterSizeFor,
    gridBillWithSolar: gridBillWithSolar,
    computePayback: computePayback,
    computeIrr: computeIrr,
    roundTo: roundTo
  });
});
