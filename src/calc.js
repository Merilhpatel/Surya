/*
 * Home Solar Planner — all calculations.
 *
 * This file has no HTML, CSS or screen code. It runs in the browser and in
 * Node so every formula can be tested on its own.
 *
 * Percentage inputs use the suffix Pct (77 means 77%). Internal fractions
 * such as ageingFactor are decimals (0.98 means 98%).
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

  function normalizeConnection(value) {
    var key = String(value === undefined || value === null ? '' : value)
      .toLowerCase()
      .replace(/[^a-z]/g, '');
    if (key === 'hybrid') return 'hybrid';
    if (key === 'offgrid') return 'offgrid';
    return 'grid';
  }

  function normalizeBatteryType(value) {
    var key = String(value === undefined || value === null ? '' : value)
      .toLowerCase()
      .replace(/[^a-z]/g, '');
    return key === 'leadacid' ? 'leadAcid' : 'lithium';
  }

  /* ------------------------------------------------------------------ */
  /* Inputs                                                              */
  /* ------------------------------------------------------------------ */

  function resolveInputs(overrides) {
    var o = overrides && typeof overrides === 'object' ? overrides : {};
    var rawBattery = o.battery && typeof o.battery === 'object' ? o.battery : {};

    function pick(key) {
      return o[key] === undefined ? D[key] : o[key];
    }

    var manualRaw = pick('panelsManual');
    var panelsManual = null;
    if (manualRaw !== null && manualRaw !== '') {
      var manualNumber = toNumber(manualRaw);
      if (manualNumber !== null) panelsManual = Math.max(0, Math.floor(manualNumber));
    }

    var batteryBackupWatts = rawBattery.backupWatts === undefined
      ? D.battery.backupWatts : rawBattery.backupWatts;
    var batteryHours = rawBattery.hours === undefined
      ? D.battery.hours : rawBattery.hours;
    var batteryType = rawBattery.type === undefined
      ? D.battery.type : rawBattery.type;
    var batteryPrice = rawBattery.price === undefined
      ? D.battery.price : rawBattery.price;
    var planYearRaw = toNumber(pick('planYear'));
    // A negative typed subsidy is treated as "not typed", so the automatic
    // slabs apply instead of silently turning the subsidy into zero.
    var subsidyOverrideRaw = pick('subsidyOverride');
    var subsidyOverride = (subsidyOverrideRaw === null || subsidyOverrideRaw === undefined || subsidyOverrideRaw === '')
      ? null : toNumber(subsidyOverrideRaw);
    if (subsidyOverride !== null && subsidyOverride < 0) subsidyOverride = null;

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
      roofAreaM2: optionalNonNegative(pick('roofAreaM2')),
      approvedLoadKw: optionalNonNegative(pick('approvedLoadKw')),
      state: typeof pick('state') === 'string' ? pick('state') : D.state,
      specialCategory: toBool(pick('specialCategory')),
      // null = use the subsidy slabs in config. A number = the person's own
      // total subsidy (for example central subsidy plus a state top-up).
      subsidyOverride: subsidyOverride,
      connection: normalizeConnection(pick('connection')),
      totalPrice: optionalNonNegative(pick('totalPrice')),
      battery: {
        backupWatts: nonNegativeOr(batteryBackupWatts, D.battery.backupWatts),
        hours: nonNegativeOr(batteryHours, D.battery.hours),
        type: normalizeBatteryType(batteryType),
        price: optionalNonNegative(batteryPrice)
      },
      // Optional quote details. They do not change the calculations.
      panelMake: typeof pick('panelMake') === 'string' ? pick('panelMake') : D.panelMake,
      inverterMake: typeof pick('inverterMake') === 'string' ? pick('inverterMake') : D.inverterMake,
      inverterKw: optionalNonNegative(pick('inverterKw')),
      warrantyYears: optionalNonNegative(pick('warrantyYears'))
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
 /* Ageing, sizing, roof, subsidy, battery, inverter                     */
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

  // Subsidy table lookup. Only grid-connected homes without a battery qualify
  // in these calculations. Hybrid and off-grid return 0.
  function computeSubsidy(systemKw, options) {
    var opts = typeof options === 'string' ? { connection: options } : (options || {});
    var connection = normalizeConnection(
      opts.connection === undefined ? CONFIG.subsidy.eligibleConnection : opts.connection
    );
    if (connection !== CONFIG.subsidy.eligibleConnection) return 0;

    var kw = toNumber(systemKw);
    if (kw === null || kw <= 0) return 0;

    var table = toBool(opts.specialCategory)
      ? CONFIG.subsidy.special
      : CONFIG.subsidy.general;
    var amount = 0;
    var previousTop = 0;

    for (var i = 0; i < table.slabs.length; i++) {
      var slab = table.slabs[i];
      var top = Math.min(kw, slab.upToKw);
      if (top > previousTop) {
        amount += (top - previousTop) * slab.ratePerKw;
      }
      previousTop = Math.max(previousTop, slab.upToKw);
      if (kw <= slab.upToKw) break;
    }

    return Math.min(amount, table.maxAmount);
  }

  // Battery capacity from the hours of backup wanted.
  function batteryFor(battery) {
    var b = battery && typeof battery === 'object' ? battery : {};
    var type = normalizeBatteryType(b.type === undefined ? D.battery.type : b.type);
    var watts = nonNegativeOr(b.backupWatts, 0);
    var hours = nonNegativeOr(b.hours, 0);
    var usableShare = CONFIG.battery.usableShare[type];
    var capacityKwh = (watts * hours) /
      (usableShare * CONFIG.battery.depthOfDischarge) / 1000;
    var ah48v = (capacityKwh * 1000) / CONFIG.battery.nominalVolts;

    return {
      type: type,
      backupWatts: watts,
      hours: hours,
      usableShare: usableShare,
      capacityKwh: capacityKwh,
      ah48v: ah48v
    };
  }

  // First step in 1, 2, 3, 4, 5, 6, 8, 10 that is at least 0.85 x system kW.
  // Above 10 kW, round up to the next whole kW.
  function inverterSizeFor(systemKw) {
    var kw = nonNegativeOr(systemKw, 0);
    var required = CONFIG.inverter.oversizeFactor * kw;
    var steps = CONFIG.inverter.stepsKw;

    for (var i = 0; i < steps.length; i++) {
      if (steps[i] >= required - 1e-9) return steps[i];
    }
    return Math.ceil(required - 1e-9);
  }

  // Grid bill with solar: units bought x rate - units exported x export credit.
  // It can be negative: a negative bill is the credit received for leftover
  // surplus at the annual true-up.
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

  // Month-by-month is not modelled. This is the point where total savings
  // (sum of yearly savings) reach net cost, rounded to one decimal.
  // `year` is the calendar year in which that happens: the first year whose
  // end-of-year total is at or above zero. 0 means paid back right away,
  // null means not paid back within 30 years (or no panels).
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
  // (0.241 means 24.1%). Returns null when there is no meaningful rate:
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
    var usesBattery = input.connection === 'hybrid' || input.connection === 'offgrid';
    var isOffGrid = input.connection === 'offgrid';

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
    var threePhaseNote = suggestedInverterKw > CONFIG.inverter.threePhaseAboveKw;

    /* Subsidy, price and cost --------------------------------------- */

    // The slab table gives the automatic central subsidy. If the person typed
    // their own total (for example central subsidy plus a state top-up), that
    // amount replaces it. The automatic figure is still returned for reference.
    var automaticSubsidy = computeSubsidy(systemKw, {
      connection: input.connection,
      specialCategory: input.specialCategory
    });
    var isSubsidyOverride = input.subsidyOverride !== null;
    var subsidy = isSubsidyOverride ? input.subsidyOverride : automaticSubsidy;

    var isEstimate = input.totalPrice === null;
    var systemPrice = isEstimate
      ? systemKw * 1000 * CONFIG.estimate.pricePerWatt
      : input.totalPrice;

    var battery = null;
    var batteryPrice = 0;
    var batteryPriceMissing = false;

    if (usesBattery) {
      batteryPriceMissing = input.battery.price === null;
      batteryPrice = batteryPriceMissing ? 0 : input.battery.price;
      var batteryMath = batteryFor(input.battery);
      battery = {
        type: batteryMath.type,
        backupWatts: batteryMath.backupWatts,
        hours: batteryMath.hours,
        usableShare: batteryMath.usableShare,
        capacityKwh: batteryMath.capacityKwh,
        ah48v: batteryMath.ah48v,
        price: input.battery.price,
        priceMissing: batteryPriceMissing
      };
    }

    var totalBeforeSubsidy = systemPrice + batteryPrice;
    var netCost = Math.max(0, totalBeforeSubsidy - subsidy);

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
      var unitsBought = 0;
      var unitsExported = 0;
      var billWith = 0;
      var exportCreditAmount = 0;
      var savingBeforeCare = 0;

      if (isOffGrid) {
        // No grid connection: only the solar units the home actually uses count.
        // Anything extra is not credited.
        savingBeforeCare = unitsFromSolar * rate;
        billWith = 0;
      } else {
        unitsBought = Math.max(annualUse - unitsMade, 0);
        unitsExported = Math.max(unitsMade - annualUse, 0);

        // Export credit is the annual true-up value of leftover surplus.
        // The bill with solar is the grid bill minus that credit and may be
        // negative; the negative bill is money coming back, so it is already
        // part of the saving below.
        exportCreditAmount = unitsExported * input.exportCredit;
        billWith = gridBillWithSolar(
          unitsBought, unitsExported, rate, input.exportCredit
        );
        savingBeforeCare = billWithout - billWith;
      }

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
        billWithSolar: billWith, // may be negative: a credit at annual true-up
        exportCreditAmount: exportCreditAmount, // surplus units x export credit (already inside billWithSolar)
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
    var monthlyBillWith;
    if (isOffGrid) {
      monthlyBillWith = 0;
    } else {
      monthlyBillWith = gridBillWithSolar(
        Math.max(input.monthlyUnits - firstYearUnitsMonthly, 0),
        Math.max(firstYearUnitsMonthly - input.monthlyUnits, 0),
        input.rate,
        input.exportCredit
      );
    }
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

      inverter: {
        suggestedKw: suggestedInverterKw,
        threePhaseNote: threePhaseNote
      },

      cost: {
        systemPrice: systemPrice,
        isEstimate: isEstimate,
        subsidy: subsidy,
        automaticSubsidy: automaticSubsidy,
        isSubsidyOverride: isSubsidyOverride,
        batteryPrice: batteryPrice,
        batteryPriceMissing: batteryPriceMissing,
        totalBeforeSubsidy: totalBeforeSubsidy,
        netCost: netCost
      },

      battery: battery,

      // Year 1 monthly picture, for the bill-now / bill-with-solar line.
      // billWithSolar can be negative. billSaving already includes that credit;
      // exportCreditAmount is just its monthly share for explanations. saving
      // is the average monthly share of the full year-1 saving, after care cost.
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

      // Decimal fraction (0.241 = 24.1%), or null when not meaningful.
      irr: irr,

      years: years,
      warnings: warnings
    };
  }

  return Object.freeze({
    calculate: calculate,
    resolveInputs: resolveInputs,
    unitsFromBill: unitsFromBill,
    applianceUsage: applianceUsage,
    applianceTotals: applianceTotals,
    ageingFactor: ageingFactor,
    maxPanelsForRoof: maxPanelsForRoof,
    computeSubsidy: computeSubsidy,
    batteryFor: batteryFor,
    inverterSizeFor: inverterSizeFor,
    gridBillWithSolar: gridBillWithSolar,
    roundTo: roundTo
  });
});
