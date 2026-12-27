/*
 * Home Solar Planner — rates, rules and starting defaults.
 *
 * Keep every subsidy rate, scheme rule and default in this one file.
 * The app shows meta.rulesLastChecked on screen.
 *
 * Important: estimate.pricePerWatt is for internal arithmetic only.
 * Never render that figure or expose a per-watt input in the UI.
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
      version: 1,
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

    estimate: {
      pricePerWatt: 50, // INTERNAL ONLY — never shown to the person
      checkThis: true
    },

    battery: {
      depthOfDischarge: 0.9, // 90% of the usable share can be used
      nominalVolts: 48,
      usableShare: {
        lithium: 0.85,
        leadAcid: 0.5
      }
    },

    inverter: {
      stepsKw: [1, 2, 3, 4, 5, 6, 8, 10],
      oversizeFactor: 0.85,
      threePhaseAboveKw: 5
    },

    // PM Surya Ghar central subsidy for grid-connected homes without a battery.
    // Special-category areas use the second table. The list of areas is NOT
    // stored here; the person confirms it on the official portal.
    subsidy: {
      lastChecked: '2026-12-27',
      eligibleConnection: 'grid',
      general: {
        slabs: [
          { upToKw: 2, ratePerKw: 30000 },
          { upToKw: 3, ratePerKw: 18000 }
        ],
        maxAmount: 78000
      },
      special: {
        slabs: [
          { upToKw: 2, ratePerKw: 33000 },
          { upToKw: 3, ratePerKw: 19800 }
        ],
        maxAmount: 85800
      },
      portalUrl: 'https://pmsuryaghar.gov.in/',
      // Shown wherever subsidy is explained (wording lives in translation files).
      notices: {
        conditions: 'needsMadeInIndiaPanelsAndRegisteredInstaller',
        paidAfterInstallation: true,
        applicationsMayBePaused: true,
        hybridNeedsConfirmation: true,
        specialCategoryNeedsListCheck: true
      }
    },

    // Starting values for a new plan. Every value can be changed by the person.
    defaults: {
      monthlyUnits: 300, // starts in typed mode at 300 units, not appliance mode
      rate: 6, // rupees per unit
      exportCredit: 2.25, // rupees per unit sent to the grid
      panelWatts: 550,
      sunHours: 5, // strong sun hours in a day
      efficiencyPct: 77, // 10 to 100
      efficiencyQuickPicksPct: [82, 70],
      priceRisePct: 3, // yearly rise in the electricity rate
      firstYearLossPct: 2,
      yearlyLossPct: 0.5, // loss each year after the first (Fine-tune box; also the panel ageing slider in 30 Years)
      planYear: 10, // size the system to cover use in this year
      careCostPerYear: 3000,
      careCostEnabled: false,
      panelsManual: null, // null = automatic count; a number = person's own count
      roofAreaM2: null, // null = no roof limit
      approvedLoadKw: null,
      state: '', // stored for the plan summary only; does not change subsidy
      specialCategory: false, // separate switch; the person confirms their area
      subsidyOverride: null, // null = automatic central subsidy; a number = person's own total (e.g. central + state)
      connection: 'grid', // 'grid' | 'hybrid' | 'offgrid'
      totalPrice: null, // null = show an estimate; typed number = use it
      battery: {
        backupWatts: 500, // starting example; the person changes it to suit their home
        hours: 4,
        type: 'lithium', // 'lithium' | 'leadAcid'
        price: null // never invented; blank shows "Battery price not added"
      },
      // Optional quote details (do not change the calculations).
      panelMake: '',
      inverterMake: '',
      inverterKw: null, // a typed quote value; the app still shows its own suggestion
      warrantyYears: null
    }
  });
});
