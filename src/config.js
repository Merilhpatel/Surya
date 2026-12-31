/*
 * Home Solar Planner — rates, rules and starting defaults (redesign, draft 2).
 *
 * Keep every rule and default in this one file. The app shows
 * meta.rulesLastChecked on screen (Learn, Stage E).
 *
 * Important: estimate.pricePerWatt is for internal arithmetic only.
 * Never render that figure or expose a per-watt input in the UI.
 *
 * Subsidy: there are no automatic slabs. A blank subsidy box means no
 * subsidy is counted; the person types the subsidy from their quote.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SolarConfig = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  return Object.freeze({
    meta: {
      version: 2,
      rulesLastChecked: '2026-12-27'
    },

    time: {
      daysPerMonth: 30,
      daysPerYear: 360,
      monthsPerYear: 12,
      years: 30
    },

    system: {
      roofM2PerKw: 10, // roof area = system kW x 10 m2
      panelWPerM2: 100 // a panel takes (panel watts / 100) m2 of roof
    },

    // INTERNAL ONLY — used when the total cost box is left empty.
    estimate: {
      pricePerWatt: 50,
      checkThis: true
    },

    inverter: {
      stepsKw: [1, 2, 3, 4, 5, 6, 8, 10],
      oversizeFactor: 0.85,
      threePhaseAboveKw: 5
    },

    // Compare: System A is My system. B, C and D are the three quote boxes.
    // They start with example quotes so the chart and race have something to
    // show. Each new system has only these four numbers: panel watts, number
    // of panels, total cost and subsidy. Use and rates always come from A.
    compare: {
      keys: ['B', 'C', 'D'],
      defaults: {
        B: { on: true, panelWatts: 550, panels: 4, totalPrice: 120000, subsidyAmount: 60000 },
        C: { on: true, panelWatts: 550, panels: 8, totalPrice: 210000, subsidyAmount: 94000 },
        D: { on: true, panelWatts: 550, panels: 6, totalPrice: 150000, subsidyAmount: 78000 }
      }
    },

    portalUrl: 'https://pmsuryaghar.gov.in/',

    // Starting values for a new plan. Every value can be changed by the person.
    defaults: {
      monthlyUnits: 300,
      rate: 6, // rupees per unit used
      exportCredit: 2.25, // rupees per unit sent to the grid
      panelWatts: 550,
      sunHours: 5, // strong sun hours in a day
      efficiencyPct: 77, // 10 to 100
      priceRisePct: 3, // yearly rise in the electricity rate
      firstYearLossPct: 2, // panel ageing in the first year
      yearlyLossPct: 0.5, // panel ageing each year after that
      planYear: 10, // size the system to cover use in this year
      careCostPerYear: 3000,
      careCostEnabled: false,
      panelsManual: null, // null = suggested count; a number = the person's own count
      inverterKwManual: null, // null = suggested size; a number = the person's own inverter size
      roofAreaM2: null, // null = no roof limit
      approvedLoadKw: null,
      totalPrice: null, // null = rough estimate; a typed number = use it
      subsidyAmount: null, // null = not typed, so no subsidy until typed
      quoteNotes: '' // notes from the quote; never change the numbers
    }
  });
});
