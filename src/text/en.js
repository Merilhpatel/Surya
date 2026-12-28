/*
 * English wording. Every visible word lives in a text file like this one so
 * Hindi and Gujarati can be added without touching screen code.
 *
 * Functions receive the calculation result (r) and F, a small formatting
 * helper from state.js, so explanations always use the person's own numbers.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SolarText = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function s(value) { return String(value); }
  function plural(n, one, many) { return Number(n) === 1 ? one : (many || one + 's'); }
  function pctText(fraction) { return Math.round(fraction * 100) + '%'; }
  function paybackText(r, F) {
    var p = r.payback;
    if (p.years === null) return null;
    if (p.years === 0) return 'right away';
    return F.trim(p.years, 1) + ' ' + plural(p.years, 'year');
  }

  // 30-year headline and chart helpers. Kept here so every language can write
  // its own sentences around the same numbers.
  function thirtyBackLine(r, F) {
    var p = r.payback;
    if (r.size.panels === 0) return 'Add panels to see what 30 years looks like.';
    if (p.years === null || p.year === null) return 'Money is not fully back within 30 years.';
    if (p.years === 0) return 'You are paid back right away.';
    return 'Money back in year ' + p.year + '.';
  }

  function thirtyAheadLine(r, F) {
    if (r.size.panels === 0) return '';
    var ahead = r.totals.aheadAfter30;
    return 'After 30 years you are ' + (ahead >= 0 ? 'ahead by ' : 'behind by ') +
      F.money(Math.abs(ahead)) + '.';
  }

  function thirtyPaybackNoteParts(r, F) {
    var p = r.payback;
    if (r.size.panels === 0 || p.years === null || p.year === null || p.years === 0) return [];
    if (p.years === Math.round(p.years)) return [];
    return [
      { text: 'That is about ' },
      { text: F.trim(p.years, 1) + ' ' + plural(p.years, 'year'), tone: 'metric-time' },
      { text: ' after you pay.' }
    ];
  }
  function thirtyPaybackNote(r, F) { return textOfParts(thirtyPaybackNoteParts(r, F)); }

  function thirtyCareOnParts(amount, F) {
    return [
      { text: 'Each year\u2019s saving is after your care cost of ' },
      { text: F.money(amount), tone: 'metric-money' },
      { text: ' a year.' }
    ];
  }
  function thirtyCareOnNote(amount, F) { return textOfParts(thirtyCareOnParts(amount, F)); }

  function thirtyMoneySoFar(value, F) {
    if (Math.abs(value) < 0.5) return 'Back to even';
    return value > 0 ? 'Ahead by ' + F.money(value) : 'Behind by ' + F.money(-value);
  }

  // Numbers can carry a colour code for their kind: money, power (kW), area
  // (m2), percent, time (years/hours) or a plain count. Parts let the screen
  // colour each number in a sentence without the words changing.
  function textOfParts(parts) {
    return parts.map(function (part) { return part.text; }).join('');
  }

  function pinnedHeadlineParts(r) {
    if (r.size.panels === 0) {
      return [{
        text: r.inputs.monthlyUnits > 0 ? 'No panels in this plan yet' : 'Add your electricity use to start'
      }];
    }
    return [
      { text: r.size.panels + ' ' + plural(r.size.panels, 'panel', 'panels'), tone: 'metric-count' },
      { text: ' \u00B7 ' },
      { text: F_kw(r.size.systemKw), tone: 'metric-power' },
      { text: ' \u00B7 covers ' },
      { text: pctText(r.size.shareOfUseCovered), tone: 'metric-percent' },
      { text: ' of your use' }
    ];
  }

  // 30-year top line as coloured pieces. The year is a time figure and the
  // amount is a money figure; the words around them stay plain.
  function thirtyBackParts(r, F) {
    var p = r.payback;
    if (r.size.panels > 0 && p.years !== null && p.year !== null && p.years > 0) {
      return [
        { text: 'Money back in ' },
        { text: 'year ' + p.year, tone: 'metric-time' },
        { text: '.' }
      ];
    }
    return [{ text: thirtyBackLine(r, F) }];
  }

  function thirtyAheadParts(r, F) {
    if (r.size.panels === 0) return [];
    var ahead = r.totals.aheadAfter30;
    return [
      { text: 'After ' },
      { text: '30 years', tone: 'metric-time' },
      { text: ' you are ' + (ahead >= 0 ? 'ahead by ' : 'behind by ') },
      { text: F.money(Math.abs(ahead)), tone: 'metric-money' },
      { text: '.' }
    ];
  }

  // Small sentences that sit beside an input. Same words as the plain
  // versions below, with the figure coloured so it matches its kind.
  function useUnitsBillParts(amount, F) {
    return [
      { text: 'That is about ' },
      { text: F.money(amount), tone: 'metric-money' },
      { text: ' a month at your rate.' }
    ];
  }
  function useUnitsBillLine(amount, F) { return textOfParts(useUnitsBillParts(amount, F)); }

  function useBillHelpParts(units, rate, F) {
    return [
      { text: 'At ' },
      { text: F.money(rate, 2), tone: 'metric-money' },
      { text: ' a unit, this bill is about ' },
      { text: F.trim(units, 0) + ' units', tone: 'unit-used' },
      { text: ' used a month.' }
    ];
  }
  function useBillHelp(units, rate, F) { return textOfParts(useBillHelpParts(units, rate, F)); }

  function panelsFitsRoofParts(fit) {
    return [
      { text: 'Your free roof space fits about ' },
      { text: fit + ' ' + plural(fit, 'panel', 'panels'), tone: 'metric-count' },
      { text: '.' }
    ];
  }
  function panelsFitsRoof(fit) { return textOfParts(panelsFitsRoofParts(fit)); }

  function moneyEstimateParts(amount, F) {
    return [
      { text: 'No quote typed yet, so this is an estimate: ' },
      { text: F.money(amount), tone: 'metric-money' },
      { text: '. Check this with an installer.' }
    ];
  }
  function moneyEstimateLine(amount, F) { return textOfParts(moneyEstimateParts(amount, F)); }

  function moneyTypedParts(amount, F) {
    return [
      { text: 'Using the price you typed: ' },
      { text: F.money(amount), tone: 'metric-money' },
      { text: '.' }
    ];
  }
  function moneyTypedLine(amount, F) { return textOfParts(moneyTypedParts(amount, F)); }

  function moneyTypedZeroParts() {
    return [
      { text: 'Using the price you typed: ' },
      { text: '\u20B90', tone: 'metric-money' },
      { text: '.' }
    ];
  }

  function subsidyAutomaticParts(amount, F) {
    return [
      { text: 'Automatic amount for this choice: ' },
      { text: F.money(amount), tone: 'metric-money' },
      { text: '.' }
    ];
  }
  function subsidyAutomaticLine(amount, F) { return textOfParts(subsidyAutomaticParts(amount, F)); }

  function inverterSuggestedParts(kw) {
    return [
      { text: 'Our suggestion for this system: ' },
      { text: F_kw(kw), tone: 'metric-power' },
      { text: '.' }
    ];
  }
  function inverterSuggestedLine(kw) { return textOfParts(inverterSuggestedParts(kw)); }

  function inverterOwnParts(kw) {
    return [
      { text: 'Your quote says ' },
      { text: F_kw(kw), tone: 'metric-power' },
      { text: '; the suggestion above is for this system.' }
    ];
  }
  function inverterOwnLine(kw) { return textOfParts(inverterOwnParts(kw)); }

  var en = {
    meta: {
      title: 'Home solar planner',
      languageName: 'English'
    },

    // Short unit words shown beside typed boxes and numbers.
    units: {
      units: 'units',
      panels: 'panels',
      year: 'year',
      yearShort: 'yr'
    },

    a11y: {
      skip: 'Skip to the plan',
      close: 'Close',
      open: 'Open',
      minus: 'One less',
      plus: 'One more',
      themeToDark: 'Switch to dark mode',
      themeToLight: 'Switch to light mode',
      sectionToggle: 'Show or hide this section'
    },

    app: {
      brand: 'Home solar planner',
      tagline: 'A calm way to see what rooftop solar means for your home.',
      savedOnDevice: 'Saved on this device only. Nothing is sent anywhere.',
      notSaved: 'This browser is not saving changes. Your plan still works on this page.',
      restoreNote: 'This plan was opened from a shared link. Change anything to make it your own.',
      rulesLine: function (date) { return 'Rates and rules last checked: ' + date; },
      rulesLink: 'Check the official portal',
      estimateTag: 'estimate',
      checkThis: 'check this',
      blankBattery: 'Battery price not added',
      resetAll: 'Start over',
      resetConfirm: 'Clear this plan and go back to the starting numbers?',
      resetDone: 'Plan cleared.'
    },

    pinned: {
      ariaLabel: 'Your answer',
      headlineParts: pinnedHeadlineParts,
      headline: function (r) {
        return textOfParts(pinnedHeadlineParts(r));
      },
      savingLabel: 'Saving a year',
      payLabel: 'You pay',
      paybackLabel: 'Money back in',
      paybackNone: 'Not in 30 yrs',
      paybackNow: 'Right away',
      seeWhy: 'Tap any answer to see why',
      jump: {
        use: 'Use',
        panels: 'Panels',
        money: 'Money',
        thirty: '30 years'
      },
      estimateNote: 'Includes estimate',
      creditNote: 'Includes settlement credit',
      batteryMissingNote: 'Battery price not added',
      estimateAndBatteryNote: 'Estimate \u00B7 battery not added',
      paybackValue: function (years, F) { return F.trim(years, 1) + ' ' + plural(years, 'year'); }
    },

    explain: {
      titles: {
        size: 'Why this size',
        saving: 'Why this yearly saving',
        pay: 'Why you pay this',
        payback: 'How payback works',
        bill: 'Bill now and with solar'
      },
      size: function (r, F) {
        if (r.size.panels === 0) {
          if (r.size.noRoofSpace) {
            return 'Your free roof space fits no full panel. A ' + r.inputs.panelWatts +
              ' W panel needs about ' + F.trim(r.inputs.panelWatts / 100, 1) +
              ' m\u00B2. Try a larger free roof area, or leave it blank if you are not sure.';
          }
          if (r.inputs.monthlyUnits > 0) {
            return 'This plan has 0 panels. Raise the panel count or tap "Suggest count for me".';
          }
          return 'Add how many units you use in a month, or pick your appliances, and a panel count will be suggested here.';
        }

        var panelKw = r.inputs.panelWatts / 1000;
        var perPanel = panelKw * r.inputs.sunHours * 30 * (r.inputs.efficiencyPct / 100) *
          ageingFactorOne(r);
        var perPanelRounded = perPanel >= 10 ? Math.round(perPanel) : Math.round(perPanel * 10) / 10;
        var today = r.inputs.monthlyUnits > 0 ? Math.ceil(r.inputs.monthlyUnits / perPanel - 1e-9) : 0;
        var text = 'You use ' + F.trim(r.inputs.monthlyUnits, 1) + ' units a month. One ' +
          r.inputs.panelWatts + ' W panel makes about ' + F.trim(perPanelRounded, 1) +
          ' units a month in its first year. ';

        if (r.inputs.monthlyUnits === 0) {
          text = 'With no electricity use entered, the suggested count is 0. Add your use to get a panel count. ';
        } else if (today === r.size.panelsNeeded) {
          text += today + ' ' + plural(today, 'panel', 'panels') + ' would just cover your use today. ';
        } else {
          text += today + ' ' + plural(today, 'panel', 'panels') + ' would just cover your use today. ' +
            r.size.panelsNeeded + ' keeps you covered as panels get older';
          text += r.inputs.planYear > 1
            ? ' (planning for year ' + r.inputs.planYear + '). '
            : ' (planning for year 1). ';
        }

        if (r.size.panels !== r.size.panelsNeeded) {
          text += 'You chose ' + r.size.panels + ' ' + plural(r.size.panels, 'panel', 'panels') +
            ' instead of the suggested ' + r.size.panelsNeeded + '. ';
        } else if (r.size.roofCapped && r.size.roofLimitPanels !== null) {
          text += 'That is as many as fit on your free roof. ';
        } else {
          text += 'Your plan uses ' + r.size.panels + ' ' + plural(r.size.panels, 'panel', 'panels') + '. ';
        }
        return text.trim();
      },
      saving: function (r, F) {
        var y1 = r.years[0];
        if (r.size.panels === 0) {
          return r.inputs.monthlyUnits > 0
            ? 'With no panels there is no solar saving yet. Raise the panel count to see a saving.'
            : 'Add your electricity use first, then your yearly saving will appear here.';
        }

        if (r.inputs.connection === 'offgrid') {
          var own = 'You use ' + F.num(y1.unitsUsed) + ' units a year. Your panels make ' +
            F.num(y1.unitsMade) + ' units in year 1, and your home uses ' +
            F.num(y1.unitsFromSolar) + ' of them. You save ' +
            F.trim(y1.unitsFromSolar, 0) + ' units \u00D7 ' + F.money(r.inputs.rate, 2) +
            ' = ' + F.money(y1.savingBeforeCare) + '.';
          if (y1.careCost > 0) {
            own += ' After ' + F.money(y1.careCost) + ' a year for care, you save ' + F.money(y1.saving) + '.';
          }
          if (y1.unitsMade > y1.unitsFromSolar) {
            own += ' Extra units are not paid for without a grid connection.';
          }
          return own;
        }

        var text = 'Your electricity bill is ' + F.money(y1.billWithoutSolar) + ' a year now. ';
        if (y1.billWithSolar < 0) {
          text += 'With solar it becomes ' + F.money(y1.billWithSolar) +
            ' a year: a credit you receive at the yearly settlement. ';
        } else if (y1.billWithSolar === 0) {
          text += 'With solar it becomes \u20B90 a year. ';
        } else {
          text += 'With solar it becomes ' + F.money(y1.billWithSolar) + ' a year. ';
        }
        if (y1.careCost > 0) {
          text += 'After ' + F.money(y1.careCost) + ' a year for care, ';
        }
        text += 'So you save ' + F.money(y1.saving) + ' in year 1.';
        if (y1.exportCreditAmount > 0) {
          text += ' Extra units sent to the grid are paid at ' + F.money(r.inputs.exportCredit, 2) +
            ' a unit at the yearly settlement.';
        }
        return text;
      },
      pay: function (r, F) {
        var c = r.cost;
        var text = '';
        if (c.isEstimate && r.size.panels > 0) {
          text += 'You have not typed a quote, so the installation price is an estimate of ' +
            F.money(c.systemPrice) + '. You can replace it with your own quote in Money. ';
        } else if (r.size.panels === 0 && c.isEstimate) {
          text += 'There are no panels, so there is no installation price yet. ';
        } else {
          text += 'The total installation price you typed is ' + F.money(c.systemPrice) + '. ';
        }

        if (r.battery) {
          if (c.batteryPriceMissing) {
            text += 'The battery price is not added yet, so it is left out of what you pay. ';
          } else {
            text += 'The battery adds ' + F.money(c.batteryPrice) + '. ';
          }
        }

        if (c.isSubsidyOverride) {
          text += c.subsidy > 0
            ? 'The subsidy you typed in yourself is ' + F.money(c.subsidy) + ', so '
            : 'You typed in no subsidy, so ';
        } else if (c.subsidy > 0) {
          text += 'The subsidy is ' + F.money(c.subsidy) + ', so ';
        } else if (r.inputs.connection === 'hybrid' && r.size.panels > 0) {
          text += 'Battery systems are not counted for the subsidy here, so ';
        } else if (r.inputs.connection === 'offgrid' && r.size.panels > 0) {
          text += 'There is no subsidy without a grid connection, so ';
        } else {
          text += 'With no subsidy, ';
        }
        text += 'you ' + (c.isEstimate ? 'pay about ' : 'pay ') + F.money(c.netCost) + '.';
        return text;
      },
      payback: function (r, F) {
        var p = r.payback;
        if (r.size.panels === 0) {
          return 'There are no panels in this plan yet, so there is no cost to get back.';
        }
        if (p.years === 0) {
          return 'Your price and subsidy leave nothing to pay back, so you are ahead from day one.';
        }
        if (p.years === null) {
          return 'You pay ' + F.money(r.cost.netCost) + '. With the yearly savings in this plan, that money is not fully back within 30 years.';
        }
        return 'You pay ' + F.money(r.cost.netCost) + '. Adding up each year\u2019s saving, you get that back in about ' +
          F.trim(p.years, 1) + ' ' + plural(p.years, 'year') + '. After that, the savings are ahead.';
      },
      bill: function (r, F) {
        var m = r.monthly;
        if (r.inputs.connection === 'offgrid') {
          return 'There is no power company bill without a grid connection. Your home uses about ' +
            F.trim(m.unitsUsed, 0) + ' units a month; your panels make about ' +
            F.trim(m.unitsMade, 0) + ' units a month in year 1.';
        }
        var text = 'Your bill now is ' + F.money(m.billWithoutSolar) + ' a month. ';
        if (m.billWithSolar < 0) {
          text += 'With solar it is ' + F.money(m.billWithSolar, 2) +
            ' a month: the average share of the credit you receive at the yearly settlement.';
        } else if (m.billWithSolar === 0) {
          text += 'With solar it is \u20B90 a month.';
        } else {
          text += 'With solar it is ' + F.money(m.billWithSolar) + ' a month.';
        }
        if (m.careCost > 0) {
          text += ' Yearly care cost of ' + F.money(m.careCost) + ' a month is already taken off the monthly saving.';
        }
        return text;
      }
    },

    picture: {
      title: 'A day of sun',
      made: 'Solar makes',
      used: 'Your home uses',
      toGrid: 'Goes to grid',
      fromGrid: 'From grid',
      caption: function (r, F) {
        var made = r.monthly.unitsMade / 30;
        var used = r.monthly.unitsUsed / 30;
        var sent = Math.max(made - used, 0);
        var bought = Math.max(used - made, 0);
        if (r.size.panels === 0) return 'Add panels to see a day of sunshine at work.';
        if (r.inputs.connection === 'offgrid') {
          return made >= used
            ? 'Each day your panels make about ' + F.trim(made, 1) + ' units and your home uses about ' +
              F.trim(used, 1) + '. The extra is not paid for without a grid connection.'
            : 'Each day your home uses about ' + F.trim(used, 1) + ' units and your panels make about ' +
              F.trim(made, 1) + '. The rest is not covered in this plan.';
        }
        if (sent > 0) {
          return 'Each day your panels make about ' + F.trim(made, 1) + ' units and your home uses about ' +
            F.trim(used, 1) + '. About ' + F.trim(sent, 1) +
            ' extra units go to the grid and earn credit at the yearly settlement.';
        }
        return 'Each day your panels make about ' + F.trim(made, 1) + ' units and your home uses about ' +
          F.trim(used, 1) + '. You still buy about ' + F.trim(bought, 1) + ' units a day from the grid.';
      }
    },

    sections: {
      use: {
        title: 'Electricity use',
        hint: 'How much power your home uses',
        modeLabel: 'How do you want to enter your use?',
        modes: { units: 'Units', rupees: 'Rupee bill', appliances: 'Appliances' },
        unitsLabel: 'Units used a month',
        unitsHelp: 'Find the units used on your electricity bill.',
        unitsBillLine: useUnitsBillLine,
        unitsBillLineParts: useUnitsBillParts,
        customFallback: 'Custom item',
        allAdded: 'All the extra items are in your list above.',
        billLabel: 'Monthly electricity bill (\u20B9)',
        billHelp: useBillHelp,
        billHelpParts: useBillHelpParts,
        billEmptyHelp: 'Type a bill amount. Units are worked out from your rate in Money.',
        appliancesIntro: 'Start from the list below. Change the count, watts or hours for anything that is not right for your home.',
        quickAddTitle: 'Add more',
        customTitle: 'Add something else',
        customName: 'Name',
        customNamePlaceholder: 'For example: water motor',
        addCustom: 'Add item',
        customNameMissing: 'Give the item a name first.',
        resetList: 'Reset list',
        remove: 'Remove',
        count: 'How many',
        watts: 'Watts (W)',
        hours: 'Hours a day',
        totalsTitle: 'Your appliances add up to',
        totalPower: 'Total power if all run together',
        totalDay: 'Units used a day',
        totalMonth: 'Units used a month',
        totalsHelp: 'Units used a month fill your electricity use. Totals sit here, after the inputs.',
        usagePower: 'Power',
        usageDay: 'Units used a day',
        usageMonth: 'Units used a month',
        usagePowerValue: function (kw, F) { return F.trim(kw, 2) + ' kW'; },
        usageDayValue: function (units, F) { return F.trim(units, 2) + ' units'; },
        usageMonthValue: function (units, F) { return F.trim(units, 2) + ' units'; },
        emptyList: 'No appliances in the list. Add one below or reset the list.'
      },

      panels: {
        title: 'Panels',
        hint: 'Count, watts and efficiency',
        countLabel: 'Number of panels',
        countHelpAuto: function (n) { return 'Suggested for you: ' + n + '. This count fills the box automatically.'; },
        countHelpManual: function (n) { return 'Your own count. The suggested count is ' + n + '.'; },
        suggest: 'Suggest count for me',
        usingSuggested: 'Using the suggested count',
        wattsLabel: 'Watts per panel (W)',
        wattsHelp: 'Most new home panels are 540 to 580 W. Leave it if you are not sure.',
        efficiencyLabel: 'Efficiency (%)',
        efficiencyHelp: 'How well the panels turn sunlight into power. If you are not sure, leave it as it is.',
        quickPickLabel: 'Quick picks',
        quickPickMore: '82% \u00B7 more output',
        quickPickLess: '70% \u00B7 less output',
        summaryTitle: 'These panels give you',
        systemSize: 'System size',
        roofNeeded: 'Roof space needed',
        yearOne: 'Units made a month in year 1',
        coverUse: 'Share of your use covered',
        fitsRoof: panelsFitsRoof,
        fitsRoofParts: panelsFitsRoofParts,
        yr: 'yr'
      },

      connection: {
        title: 'Grid connection and power cuts',
        hint: 'Roof space, approved load and battery choice',
        stateLabel: 'State (optional)',
        stateHelp: 'Kept for your summary only. It does not change the numbers here; power company rules can differ.',
        roofLabel: 'Free roof space (m\u00B2, optional)',
        roofHelp: function (m2) { return 'Leave blank if you are not sure. Each panel needs about ' + m2 + ' m\u00B2 of roof.'; },
        loadLabel: 'Approved load on your bill (kW, optional)',
        loadHelp: 'Find it on your electricity bill. Leave blank if you do not know it.',
        connectionLabel: 'How is your home connected?',
        choices: {
          grid: {
            label: 'Grid connected, no battery',
            short: 'Stops in a power cut',
            help: 'Your panels run your home in the day and send extra units to the grid. Nothing keeps running in a power cut.'
          },
          hybrid: {
            label: 'Grid connected, with battery',
            short: 'Chosen things keep running',
            help: 'Your home stays connected to the grid, and a battery keeps chosen lights, fans or a router running in a power cut.'
          },
          offgrid: {
            label: 'No grid connection, battery only',
            short: 'Runs on solar and battery',
            help: 'Your home runs only on solar and battery. There is no power company bill, and no subsidy for this choice.'
          }
        },
        batteryTitle: 'Battery for power cuts',
        backupWatts: 'Watts to run in a power cut',
        backupWattsHelp: 'Add up the things you want to keep running. For example, a few lights, fans and a router.',
        backupHours: 'Hours you want them to run',
        batteryType: 'Battery type',
        typeLithium: 'Lithium',
        typeLead: 'Lead-acid',
        typeHelp: 'Lithium costs more and lasts longer. Lead-acid costs less and needs more space.',
        batteryPrice: 'Battery price (\u20B9)',
        batteryPriceHelp: 'Type the battery price if you have one. It is added to what you pay, separate from the panels.',
        batteryPricePlaceholder: 'Not added yet',
        batteryMissing: 'Battery price not added, so it is left out of what you pay.',
        totalsTitle: 'This battery needs about',
        capacity: 'Battery size',
        ah: 'At 48 V, about',
        backupSummary: 'Backup for',
        backupSummaryValue: function (watts, hours) { return watts + ' W for ' + F_hours(hours); },
        backupSummaryParts: function (watts, hours, F) {
          return [
            { text: F.trim(watts, 0) + ' W', tone: 'metric-power' },
            { text: ' for ' },
            { text: F.trim(hours, 1) + ' ' + plural(hours, 'hour'), tone: 'metric-time' }
          ];
        },
        savingNote: 'For now this battery only keeps chosen things running in a power cut. It does not change your yearly saving.'
      },

      money: {
        title: 'Money',
        hint: 'Rate, price, subsidy, export credit and price rise',
        rateLabel: 'Electricity rate (\u20B9 per unit)',
        rateHelp: 'Find it on your bill: total bill \u00F7 units used.',
        priceLabel: 'Total installation price (\u20B9)',
        priceHelp: 'Type the total price from your quote. Leave it blank to see an estimate.',
        pricePlaceholder: 'Type your quote',
        estimateLine: moneyEstimateLine,
        estimateLineParts: moneyEstimateParts,
        estimateShort: 'Estimate',
        typedLine: moneyTypedLine,
        typedLineParts: moneyTypedParts,
        typedZero: 'Using the price you typed: \u20B90.',
        typedZeroParts: moneyTypedZeroParts,
        subsidyTitle: 'Subsidy',
        subsidyValue: function (amount, F) { return F.money(amount) + ' off your price'; },
        subsidyNone: '\u20B90 for this choice',
        subsidyHelpGeneral: function (kw, F) {
          return 'For a grid-connected home without a battery, the subsidy is ' +
            F.money(30000) + ' for each of the first 2 kW and ' + F.money(18000) +
            ' for the third kW, in proportion to the size. The most it can be is ' + F.money(78000) + '.';
        },
        subsidyHelpSpecial: function (F) {
          return 'In a notified special-category area, the subsidy is ' + F.money(33000) +
            ' for each of the first 2 kW and ' + F.money(19800) +
            ' for the third kW. The most it can be is ' + F.money(85800) + '.';
        },
        subsidyHelpHybrid: 'This planner does not count the subsidy for a grid-connected home with a battery.',
        subsidyHelpOffgrid: 'A home with no grid connection does not get this subsidy.',
        subsidyAmountLabel: 'Your own subsidy amount (\u20B9)',
        subsidyAmountOptional: 'optional',
        subsidyAmountPlaceholder: 'Automatic',
        subsidyAmountHelp: 'Leave blank to use the automatic central subsidy. If your state or another scheme adds more, add both and type the total here.',
        subsidyAmountTyped: 'You typed this subsidy amount yourself. It replaces the automatic amount.',
        subsidyAutomaticLine: subsidyAutomaticLine,
        subsidyAutomaticLineParts: subsidyAutomaticParts,
        subsidyUseAutomatic: 'Use the automatic amount',
        specialLabel: 'My home is in a special-category area',
        specialHelp: 'Check this on the official list before relying on the higher amount.',
        notices: {
          conditions: 'Needs made-in-India (DCR) panels and a registered installer. The subsidy is paid after installation.',
          paused: 'New applications may be paused. Check the official portal before paying anyone.',
          hybrid: 'Battery systems: ask your power company to confirm what subsidy applies to you. New applications may be paused, so check before paying anyone.',
          specialList: 'Special-category areas are listed on the official portal. Confirm your area there.',
          override: 'You typed this amount yourself. Check it with your installer or power company before relying on it.'
        },
        exportLabel: 'Export credit (\u20B9 per unit)',
        exportHelp: 'What the power company pays for extra units you send to the grid, at the yearly settlement. It is much lower than the rate you pay, and it varies by state and power company. Find it on your bill or ask your installer.',
        priceRiseLabel: 'Electricity price rise a year (%)',
        priceRiseHelp: 'How much you expect the power company rate to rise each year. The main slider for this is in 30 years.',
        quoteTitle: 'Quote details (optional)',
        quoteHint: 'Kept for your summary; these do not change the answers',
        panelMake: 'Panel make',
        panelMakePlaceholder: 'For example: Waaree',
        inverterMake: 'Inverter make',
        inverterMakePlaceholder: 'For example: Growatt',
        inverterKw: 'Inverter size on the quote (kW)',
        inverterSuggested: inverterSuggestedLine,
        inverterSuggestedParts: inverterSuggestedParts,
        inverterThreePhase: 'Above 5 kW, ask your installer about a three-phase connection.',
        warrantyYears: 'Warranty (years)',
        warrantyHelp: 'Ask what the warranty covers: panels, inverter, battery and installation work.'
      },

      fineTune: {
        title: 'Fine-tune',
        hint: 'Care cost and expert settings',
        careTitle: 'Yearly care cost',
        careToggle: 'Set money aside for yearly care',
        careAmount: 'Care cost a year (\u20B9)',
        careHelp: 'Cleaning, checking and small repairs. It is taken off each year\u2019s saving.',
        sunLabel: 'Strong sun hours a day',
        sunHelp: 'The number of hours the sun is strong enough to make good power. Five is a common starting point.',
        firstLossLabel: 'First-year loss (%)',
        firstLossHelp: 'Output is a little lower in the first year as panels settle in.',
        afterLossLabel: 'Loss after the first year (% a year)',
        afterLossHelp: 'How much output drops each year as panels get older. The panel ageing slider in 30 years changes this same number.',
        planYearLabel: 'Plan for use in year',
        planYearHelp: 'The panel count is sized to cover your use in this year. Planning ahead adds panels for future use.',
        expertTitle: 'Expert settings'
      },

      thirty: {
        title: '30 years',
        hint: 'Money back, what you are ahead by, and the full table',
        backLine: thirtyBackLine,
        aheadLine: thirtyAheadLine,
        backParts: thirtyBackParts,
        aheadParts: thirtyAheadParts,
        paybackNote: thirtyPaybackNote,
        paybackNoteParts: thirtyPaybackNoteParts,
        headline: function (r, F) {
          var ahead = thirtyAheadLine(r, F);
          return thirtyBackLine(r, F) + (ahead ? ' ' + ahead : '');
        },
        chartTitle: 'Money so far',
        chartLegendBehind: 'Still to get back',
        chartLegendAhead: 'Ahead',
        chartHint: 'Tap a year, or drag across the chart, to see its numbers. Use zoom in to look closely at a few years.',
        chartAria: function (r, F, from, to) {
          var start = from || 1;
          var end = to || 30;
          var first = r.years[start - 1] || r.years[0];
          var last = r.years[end - 1] || r.years[r.years.length - 1];
          if (start === 1 && end === 30) {
            return 'Money so far over 30 years. Year 1: ' +
              thirtyMoneySoFar(first.cumulativeNet, F).toLowerCase() + '. Year 30: ' +
              thirtyMoneySoFar(last.cumulativeNet, F).toLowerCase() + '.';
          }
          return 'Money so far, years ' + start + ' to ' + end + '. Year ' + start + ': ' +
            thirtyMoneySoFar(first.cumulativeNet, F).toLowerCase() + '. Year ' + end + ': ' +
            thirtyMoneySoFar(last.cumulativeNet, F).toLowerCase() + '.';
        },
        zoomLabel: 'Chart zoom',
        zoomIn: 'Zoom in',
        zoomOut: 'Zoom out',
        zoomReset: 'Show all',
        zoomResetAria: 'Show all 30 years',
        zoomAll: 'All 30 years',
        zoomRange: function (from, to) { return 'Years ' + from + '\u2013' + to; },
        yearTitle: function (year) { return 'Year ' + year; },
        yearOf: 'of 30',
        prevYear: 'Show the year before',
        nextYear: 'Show the year after',
        yearAria: function (year) { return 'Show year ' + year + ' in the chart and year box'; },
        cardRows: {
          rate: 'Electricity rate',
          unitsYear: 'Units made in the year',
          unitsMonth: 'Units made a month',
          billWithout: 'Bill without solar',
          billWith: 'Bill with solar',
          saved: 'Saved that year',
          totalSaved: 'Total saved so far',
          moneySoFar: 'Money so far'
        },
        moneySoFar: thirtyMoneySoFar,
        negativeBillHint: 'credit at the yearly settlement',
        negativeNote: 'A bill with solar below zero is credit you receive at the yearly settlement.',
        careOnNote: thirtyCareOnNote,
        careOnNoteParts: thirtyCareOnParts,
        offgridNote: 'With no grid connection there is no power company bill. Bill without solar shows what those units would have cost at your rate.',
        milestoneTitle: 'Key years',
        milestoneYear: function (year) { return 'Year ' + year; },
        milestoneCols: {
          year: 'Year',
          saved: 'Saved that year',
          total: 'Total so far'
        },
        slidersTitle: 'Price rise and panel ageing',
        slidersHint: 'Drag a slider and the whole 30 years updates. The same numbers can also be typed in Money and Fine-tune.',
        priceRiseLabel: 'Electricity price rise a year',
        percentAYear: function (value, F) { return F.trim(value, 2) + '% a year'; },
        priceRiseHelp: 'How much you expect the power company rate to rise each year. Typing a number in Money changes this slider too.',
        rangeLow: '0%',
        rangeHigh: function (value, F) { return 'Up to ' + F.trim(value, 2) + '% a year'; },
        ageingLabel: 'Panel ageing a year',
        ageingHelp: function (firstLossPct, F) {
          return 'How much output drops each year after the first. The first-year loss of ' +
            F.trim(firstLossPct, 1) + '% is separate and stays as set in Fine-tune.';
        },
        allTitle: 'See all 30 years',
        allHint: 'Every year, one row',
        tableHint: 'Swipe the table sideways to see all columns. The year column stays fixed.',
        tableAriaLabel: 'All 30 years, one row for each year',
        tableCols: {
          year: 'Year',
          rate: 'Rate a unit',
          unitsYear: 'Units made a year',
          unitsMonth: 'Units made a month',
          billWithout: 'Bill without solar',
          billWith: 'Bill with solar',
          saved: 'Saved that year',
          total: 'Total so far'
        }
      }
    },

    details: {
        title: 'All details',
        hint: 'System, monthly bill, money and compare choices',
        explainedTitle: 'Your system explained',
        explained: function (r, F, ctx) {
          var parts = [];
          if (r.size.panels === 0) {
            parts.push('No panels are planned yet, so there is nothing to explain about size, price or subsidy.');
          } else {
            parts.push('Size: ' + r.size.panels + ' ' + plural(r.size.panels, 'panel', 'panels') +
              ' of ' + r.inputs.panelWatts + ' W make ' + F.trim(r.size.systemKw, 2) +
              ' kW. That is enough to cover about ' + pctText(r.size.shareOfUseCovered) +
              ' of your use in year 1. It needs about ' + F.trim(r.size.roofAreaM2, 1) + ' m\u00B2 of roof.');
            if (!r.size.isPanelCountAuto && r.size.panels !== r.size.panelsNeeded) {
              if (r.size.panels > r.size.panelsNeeded) {
                parts.push('You chose ' + r.size.panels + ' panels, while ' + r.size.panelsNeeded +
                  ' would cover the use you entered. More panels can make sense if you plan to use more power later, or if sending extra units to the grid suits you.');
              } else {
                parts.push('You chose ' + r.size.panels + ' panels, while ' + r.size.panelsNeeded +
                  ' would cover the use you entered. With fewer panels, some units still come from the grid.');
              }
            }
            parts.push(r.cost.isEstimate
              ? 'Price: the installation price of ' + F.money(r.cost.systemPrice) +
                ' is an estimate because no quote is typed in. Check this with an installer.'
              : 'Price: the installation price you typed is ' + F.money(r.cost.systemPrice) + '.');
            if (r.battery) {
              parts.push(r.cost.batteryPriceMissing
                ? 'Battery: the battery price is not added yet, so it is left out of what you pay.'
                : 'Battery: the battery price of ' + F.money(r.cost.batteryPrice) + ' is added to what you pay.');
            }
            if (r.cost.isSubsidyOverride) {
              parts.push(r.cost.subsidy > 0
                ? 'Subsidy: ' + F.money(r.cost.subsidy) + ' comes off the price. You typed this amount yourself, so check it with your installer or power company.'
                : 'Subsidy: you typed in no subsidy, so the full price is yours to pay.');
            } else if (r.cost.subsidy > 0) {
              parts.push('Subsidy: ' + F.money(r.cost.subsidy) + ' comes off the price. ' +
                ctx.subsidyNotices.conditions + ' ' + ctx.subsidyNotices.paused);
            } else if (r.inputs.connection === 'hybrid') {
              parts.push('Subsidy: none is counted for a battery system here. Ask your power company to confirm.');
            } else if (r.inputs.connection === 'offgrid') {
              parts.push('Subsidy: none for a home with no grid connection.');
            }
          }
          parts.push('Warranty: ' + (r.inputs.warrantyYears !== null && r.inputs.warrantyYears > 0
            ? 'your quote says ' + F.trim(r.inputs.warrantyYears, 1) + ' ' + plural(r.inputs.warrantyYears, 'year') +
              '. Ask what it covers: panels, inverter, battery and installation work.'
            : 'not known yet. Check this. Ask your installer what is covered and for how many years.'));
          return parts;
        },
        common: {
          notEntered: 'Not entered',
          perMonth: 'a month',
          perYear: 'a year',
          threePhaseShort: 'Ask about three-phase.',
          unitsValue: function (value, F) { return F.trim(value, 1) + ' units'; },
          backupValue: function (watts, hours, F) {
            return textOfParts(en.details.common.backupParts(watts, hours, F));
          },
          backupParts: function (watts, hours, F) {
            return [
              { text: F.trim(watts, 0) + ' W', tone: 'metric-power' },
              { text: ' for ' },
              { text: F.trim(hours, 1) + ' ' + plural(hours, 'hour'), tone: 'metric-time' }
            ];
          },
          ahValue: function (ah) { return Math.round(ah) + ' Ah'; },
          percentValue: function (fraction) { return pctText(fraction); },
          returnValue: function (fraction, F) { return F.trim(fraction * 100, 1) + '% a year'; }
        },
        compareTitle: 'Compare choices',
        compareIntro: 'See what changes if you add or remove a panel, or add or remove a battery. The figures are for the whole plan; your own numbers above stay as they are.',
        compareHint: 'Swipe the table sideways to see all the choices.',
        compareCols: {
          plan: 'Your plan',
          fewer: function (n) { return n + ' ' + plural(n, 'panel', 'panels') + ' (one fewer)'; },
          more: function (n) { return n + ' ' + plural(n, 'panel', 'panels') + ' (one more)'; },
          withBattery: 'With battery',
          withoutBattery: 'Grid, no battery',
          noPanels: 'No panels'
        },
        compareRows: {
          size: 'System size',
          pay: 'You pay',
          saving: 'Saving in year 1',
          payback: 'Money back in',
          subsidy: 'Subsidy'
        },
        compareBatteryNote: function (r, F) {
          if (r.inputs.battery.price === null) {
            return 'With battery: the battery price is not added yet, so that column leaves the battery price out.';
          }
          return 'With battery: it adds ' + F.money(r.cost.batteryPrice) + ' and no subsidy is counted for it here. It is treated as backup only, so the yearly saving does not change.';
        },
        compareNoBatteryCurrent: 'Your plan already has a battery.',
        compareOffgridNote: 'Your plan has no grid connection. The comparison switches to the grid to show what changes with and without a battery.',
        systemTitle: 'System',
        systemRows: {
          sizeNeeded: 'Size needed for your use',
          panels: 'Panels',
          panelsAuto: function (n) { return n + ' (suggested automatically)'; },
          panelsManual: function (n, need) { return n + ' (your count; ' + need + ' suggested)'; },
          systemSize: 'System size',
          roofArea: 'Roof area needed',
          roofFree: 'Free roof space entered',
          unitsDay: 'Units made a day in year 1',
          unitsMonth: 'Units made a month in year 1',
          cover: 'Share of your use covered in year 1',
          inverter: 'Inverter size to ask for',
          approvedLoad: 'Approved load on your bill',
          inverterOwn: inverterOwnLine,
          inverterOwnParts: inverterOwnParts
        },
        monthlyTitle: 'Monthly bill (year 1 average)',
        monthlyRows: {
          without: 'Bill without solar',
          with: 'Bill with solar',
          saving: 'Saving a month',
          unitsBought: 'Units used from the grid',
          unitsSent: 'Units made and sent to the grid',
          noteNegative: 'A negative bill is the average share of the credit you receive at the yearly settlement.'
        },
        moneyTitle: 'Money',
        moneyRows: {
          total: 'Total installation price',
          battery: 'Battery price',
          batteryMissing: 'Not added yet',
          subsidy: 'Subsidy',
          subsidyOverrideTag: 'your figure',
          netCost: 'You pay',
          saved30: 'Total saved over 30 years',
          ahead30: 'Ahead after 30 years',
          payback: 'Money back in',
          irr: 'Yearly return on your money',
          irrNone: 'Not meaningful for this plan',
          irrHelp: 'This compares what you pay now with each year\u2019s saving, allowing for the fact that money later is worth less than money today.'
        },
        batteryTitle: 'Battery',
        batteryRows: {
          type: 'Type',
          backup: 'Backup for',
          capacity: 'Battery size',
          ah: 'At 48 V, about',
          price: 'Battery price',
          missing: 'Not added yet',
          note: 'Treated as backup only for now. It does not change your yearly saving.'
        }
      },

      share: {
        title: 'Save and share',
        hint: 'PDF, WhatsApp or a link that reopens this plan',
        intro: 'Your inputs save on this device as you change them. Nothing is sent anywhere unless you choose to share it.',
        pdf: 'Save as PDF',
        whatsapp: 'Send on WhatsApp',
        nativeShare: 'Share',
        copySummary: 'Copy summary',
        copyLink: 'Copy plan link',
        copied: 'Copied.',
        copyFailed: 'Could not copy. Please try again.',
        shareTitle: 'My home solar plan',
        summaryFooter: 'Made with Home solar planner. Figures are estimates unless a quote is typed.',
        linkHint: 'The link keeps your inputs. It does not send them anywhere until you share it.',
        summaryHeading: 'Your solar plan',
        summaryAnswers: {
          saving: 'Saving a year',
          pay: 'You pay',
          payback: 'Money back in'
        },
        summarySections: {
          system: 'System',
          monthly: 'Monthly bill (year 1 average)',
          money: 'Money',
          battery: 'Battery'
        },
        whatsappUnavailable: 'WhatsApp could not open. Use Copy summary instead.'
      },

      warnings: {
        title: 'Worth checking',
        roofTooSmallZero: 'No full panel fits in the free roof space you typed. Try a larger roof area, or leave it blank if you are not sure.',
        roofTooSmall: function (w) {
          return 'Your free roof space fits only ' + w.fitCount + ' ' + plural(w.fitCount, 'panel', 'panels') +
            ', but ' + (w.panels > w.fitCount ? 'your plan has ' + w.panels : 'you need ' + w.panelsNeeded) +
            '. Ask an installer to check your roof, or use fewer panels.';
        },
        tooFewPanels: function (w) {
          return 'Your plan has ' + w.panels + ' ' + plural(w.panels, 'panel', 'panels') + ', but ' +
            w.panelsNeeded + ' would cover your use. You will still buy some units from the grid.';
        },
        aboveApprovedLoad: function (w, F) {
          return 'The system is ' + F.trim(w.systemKw, 2) + ' kW, which is more than the ' +
            F.trim(w.approvedLoadKw, 2) + ' kW approved load on your bill. Ask your power company before installing.';
        },
        careCostAboveSavings: function (w, F) {
          return 'Your yearly care cost of ' + F.money(w.careCost) + ' is more than the ' +
            F.money(w.savingBeforeCare) + ' your panels save in year 1. Check the care cost amount.';
        }
      },

      print: {
        heading: 'Home solar plan',
        dateLabel: 'Prepared from',
        estimateNote: 'Figures include an estimated installation price.',
        inputsLine: function (r, F) {
          return 'Electricity used: ' + F.trim(r.inputs.monthlyUnits, 1) + ' units a month \u00B7 Rate: ' +
            F.money(r.inputs.rate, 2) + ' a unit \u00B7 Connection: ' + connectionShort(r.inputs.connection) + '.';
        },
        rulesLine: function (date, ctx) { return 'Rates and rules last checked: ' + date + ' \u00B7 ' + ctx.subsidyNotices.paused; }
    },

    applianceNames: {
      ledBulb: 'LED bulb',
      ceilingFan: 'Ceiling fan',
      fridge: 'Fridge',
      ac15Ton: 'AC 1.5 ton',
      geyser: 'Geyser',
      washingMachine: 'Washing machine',
      waterPump: 'Water pump',
      inductionCooktop: 'Induction cooktop',
      tv: 'TV',
      laptop: 'Laptop',
      mixerGrinder: 'Mixer grinder',
      phoneCharging: 'Phone charging',
      wifiRouter: 'Wi-Fi router',
      airCooler: 'Air cooler',
      microwave: 'Microwave',
      iron: 'Iron',
      roomHeater: 'Room heater',
      desktopPc: 'Desktop PC'
    },

    states: [
      'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
      'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
      'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
      'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
      'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
      'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh',
      'Lakshadweep', 'Puducherry'
    ]
  };

  // Small local helpers used only while building sentences above.
  function F_kw(value) {
    var rounded = Math.round(value * 100) / 100;
    return String(rounded) + ' kW';
  }
  function F_hours(value) {
    var rounded = Math.round(value * 10) / 10;
    return String(rounded) + ' ' + (rounded === 1 ? 'hour' : 'hours');
  }
  function ageingFactorOne(r) {
    var first = r.inputs.firstYearLossPct / 100;
    return Math.max(0, 1 - first);
  }
  function connectionShort(connection) {
    if (connection === 'hybrid') return 'Grid connected, with battery';
    if (connection === 'offgrid') return 'No grid connection, battery only';
    return 'Grid connected, no battery';
  }

  return Object.freeze({ en: en });
});
