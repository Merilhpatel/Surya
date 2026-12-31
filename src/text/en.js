/*
 * Home Solar Planner — all English words on screen (redesign, draft 2).
 *
 * Screen code reads window.SolarText.en. Other languages (Stage F) add their
 * own block with the same keys. "Why" helpers take the calculation result
 * and a small formatting helper f = { money, rate, num, trim, kw, date } and
 * return { title, parts } where each part is { text, tone }.
 *
 * No sentence in this file may ever use the word "agent".
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SolarText = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function t(text, tone) {
    return { text: text, tone: tone || '' };
  }

  // Plain words for when a compare system gets its money back. Used by the
  // race description and the chart description.
  function compareBackPhrase(r) {
    var p = r.payback;
    if (r.size.panels === 0) return 'no panels yet';
    if (p.year === null) return 'money not back by year 30';
    if (p.year === 0 || p.years === 0) return 'money back right away';
    return 'money back in year ' + p.year;
  }

  var en = {
    meta: {
      lang: 'en',
      name: 'English',
      short: 'EN',
      appName: 'Solar Planner',
      direction: 'ltr'
    },

    a11y: {
      less: 'Less',
      more: 'More',
      close: 'Close',
      skip: 'Skip to the plan',
      lessUse: 'Less monthly use',
      moreUse: 'More monthly use',
      lessRate: 'Less rate per unit',
      moreRate: 'More rate per unit',
      lessExport: 'Less rate for units sent to grid',
      moreExport: 'More rate for units sent to grid',
      lessPanels: 'Fewer panels',
      morePanels: 'More panels',
      lessWatts: 'Lower watts for each panel',
      moreWatts: 'Higher watts for each panel',
      lessCost: 'Lower total cost',
      moreCost: 'Higher total cost',
      lessSubsidy: 'Lower subsidy',
      moreSubsidy: 'Higher subsidy',
      lessRoof: 'Less roof space',
      moreRoof: 'More roof space',
      lessLoad: 'Less approved load',
      moreLoad: 'More approved load',
      lessInverter: 'Smaller inverter',
      moreInverter: 'Bigger inverter',
      lessSun: 'Fewer sun hours',
      moreSun: 'More sun hours',
      lessEff: 'Lower efficiency',
      moreEff: 'Higher efficiency',
      lessRise: 'Less price rise',
      moreRise: 'More price rise',
      lessPlanYear: 'Earlier plan year',
      morePlanYear: 'Later plan year',
      lessFirstLoss: 'Less ageing in the first year',
      moreFirstLoss: 'More ageing in the first year',
      lessYearlyLoss: 'Less ageing after the first year',
      moreYearlyLoss: 'More ageing after the first year',
      lessCare: 'Less yearly care cost',
      moreCare: 'More yearly care cost'
    },

    mini: {
      once: ' once',
      saveShort: 'save ',
      perMonth: '/mo',
      backIn: 'back in ',
      yearsShort: ' yrs'
    },

    info: {
      exportCredit: {
        title: 'Rate for units you send to the grid',
        text: 'When your panels make more units than you use, the extra units go to the grid. You get this rate for each extra unit. It is often lower than the rate you pay.'
      },
      subsidy: {
        title: 'Your subsidy',
        text: 'A subsidy is money the government gives towards the cost, so you pay less. Type the amount written on your quote or on the portal. We do not guess it. Leave the box empty and we show the price before subsidy.'
      },
      roofSpace: {
        title: 'Roof space you can use',
        text: 'The free roof area where panels can go, in square metres. Each panel needs its watts ÷ 100 square metres. Leave it empty if you are not sure. We then do not check the roof size.'
      },
      approvedLoad: {
        title: 'Approved load',
        text: 'The electricity load your meter is approved for, in kW. It is written on your electricity bill as sanctioned load. A solar system bigger than this needs approval. Leave it empty if you are not sure.'
      },
      inverter: {
        title: 'Inverter size',
        text: 'The inverter changes the power from the panels into the power your home uses. It is usually sized a little under the panels. We show the usual size for your panels. If your quote names a different size, type it here to keep it with your plan. It does not change your bill or saving in this rough plan.'
      },
      sunHours: {
        title: 'Sun hours a day',
        text: 'The number of hours in a day when the sun is strong enough to make good power. Five is a common average for most of India. Shade or a cloudy place means fewer hours.'
      },
      efficiencyPct: {
        title: 'Panel efficiency',
        text: 'How much of the sun’s energy a panel turns into electricity. Better panels are a little more efficient. 77% here is a real-world working value, not the label on the box.'
      },
      priceRisePct: {
        title: 'Price rise a year',
        text: 'How much your electricity rate goes up each year. 3% means a ₹6 rate becomes about ₹6.18 in year 2. This changes how much you save in later years.'
      },
      planYear: {
        title: 'Plan year',
        text: 'The year whose use we aim to cover with the panels. Panels make a little less each year, and people often use a little more. Year 10 is a safe choice.'
      },
      ageing: {
        title: 'Panel ageing',
        text: 'Panels make a little less power as they get older. In year 1 they often drop about 2%. After that they drop about 0.5% a year. So a panel that made 100 units makes about 98 in year 1 and about 97.5 in year 2.'
      },
      careCost: {
        title: 'Yearly care cost',
        text: 'Cleaning, safety checks and small repairs. It is off at first. Turn it on to take this amount off your saving every year.'
      },
      unitsSwitch: {
        title: 'Units or rupees',
        text: 'Type your monthly use as units, or as the rupee amount of your bill. Swipe the word next to the box sideways to switch, or tap it. Both ways show the same plan. Nothing you typed is lost.'
      },
      totalCost: {
        title: 'Total cost',
        text: 'The full price of the system before subsidy, as written on your quote. Leave the box empty and we show a rough estimate. The estimate is marked “estimate”. Type the real price to make it exact.'
      }
    },

    topbar: {
      language: 'Language',
      toDark: 'Switch to dark mode',
      toLight: 'Switch to light mode',
      home: 'Solar Planner — back to the top'
    },

    langMenu: {
      title: 'Language',
      english: 'English',
      hindi: 'हिंदी',
      gujarati: 'ગુજરાતી',
      soon: 'Soon',
      current: 'Showing',
      note: 'Hindi and Gujarati are coming in a later update.'
    },

    tabs: {
      label: 'Main menu',
      system: 'My system',
      compare: 'Compare',
      years: '30 years',
      learn: 'Learn'
    },

    hero: {
      kicker: 'Your plan',
      payBefore: 'You pay ',
      payAfter: ' once.',
      noteBeforeSubsidy: 'before subsidy',
      noteEstimate: 'estimate',
      noteCovered: 'your subsidy covers the cost',
      noteSep: ' · ',
      saveBefore: 'You save about ',
      saveAfter: ' a month.',
      loseBefore: 'You lose about ',
      loseAfter: ' a month.',
      saveNone: 'You save nothing a month.',
      backBefore: 'You get your money back in about ',
      backYearOne: ' year',
      backYearMany: ' years',
      backAfter: '.',
      backRightAway: 'You get your money back right away.',
      backNever: 'You do not get your money back in 30 years.',
      emptyBig: 'Add panels to see your plan.',
      emptySmall: 'Use + in Number of panels to start.',
      specTimes: ' × ',
      specWatts: ' W',
      specDot: ' · ',
      whyAria: {
        pay: 'Why you pay this',
        save: 'Why you save this a month',
        back: 'Why your money comes back then',
        spec: 'Why this size'
      },
      pinnedAria: 'Back to your plan at the top'
    },

    home: {
      title: 'Your home',
      kicker: 'Updates live',
      monthlyUse: 'Monthly use',
      unitsWord: 'units',
      rupeesWord: '₹',
      switchAriaUnits: 'Showing units. Switch to rupees',
      switchAriaRupees: 'Showing rupees. Switch to units',
      switchHintUnits: 'Swipe the word “units” sideways to switch to ₹ — or tap it.',
      switchHintRupees: 'Swipe the word “₹” sideways to switch to units — or tap it.',
      dontKnow: 'Don’t know your units?',
      applianceLink: 'Work it out from your appliances',
      rate: 'You pay per unit',
      exportRate: 'You get per unit sent to grid',
      panels: 'Number of panels',
      suggested: 'suggested',
      useSuggested: 'Use suggested',
      watts: 'Watts of each panel',
      totalCost: 'Total cost',
      estimateTag: 'estimate',
      costPlaceholder: 'Cost?',
      subsidy: 'Your subsidy',
      subsidyPlaceholder: 'None',
      costHint: 'Leave the cost empty for a rough estimate. Leave the subsidy empty to see the price before subsidy.',
      fineTitle: 'Fine-tune',
      fineSub: 'Roof space, sun hours, price rise, care cost and more',
      fineToggleAria: 'Show or hide fine-tune numbers',
      roof: 'Roof space you can use',
      roofPlaceholder: 'No limit',
      load: 'Approved load',
      loadPlaceholder: 'Not sure',
      inverter: 'Inverter size',
      sun: 'Sun hours a day',
      efficiency: 'Panel efficiency',
      priceRise: 'Price rise a year',
      planYear: 'Plan year',
      firstLoss: 'Panel ageing in year 1',
      yearlyLoss: 'Panel ageing after year 1',
      ageingHint: 'How much the panels slow down each year. ',
      careTitle: 'Yearly care cost',
      careSub: 'Cleaning, checks and small repairs',
      careSwitchAria: 'Add a yearly care cost',
      notesTitle: 'Notes from the quote',
      notesPlaceholder: 'For example: 25-year panel warranty, 5-year inverter warranty',
      notesHint: 'Notes never change any number.',
      costPlaceholder: 'Cost?',
      subsidyPlaceholder: 'None',
      roofPlaceholder: 'No limit',
      loadPlaceholder: 'Not sure',
      careOff: 'off',
      careOn: 'on',
      careHintOff: 'Off — no care cost is taken off your saving.',
      careHintOn: 'On — this amount is taken off your saving every year.',
      suffix: {
        rupees: '₹',
        m2: 'm²',
        kw: 'kW',
        hours: 'h',
        pct: '%',
        watts: 'W'
      }
    },

    month: {
      title: 'Each month',
      kicker: 'Year 1',
      nowTag: 'Now',
      solarTag: 'With solar',
      nowUnits: ' units used × ',
      equals: ' = ',
      bill: ' bill',
      openParen: '(',
      usedWord: ' used ',
      minusOp: ' − ',
      madeWord: ' made) × ',
      noteNormal: 'If you use more than you make, your normal rate is used.',
      noteMinus: 'A minus bill means money comes back to you.',
      whyAria: 'See why the bills are like this',
      nowMid: 'units used ×',
      eqMid: '=',
      billWord: 'bill',
      used: 'used',
      made: 'made'
    },

    year: {
      title: 'Each year',
      kicker: '(first year)',
      retText: 'a year back on your money',
      tapHint: 'Every figure uses your own numbers.',
      usedLabel: 'Units used',
      madeLabel: 'Units made',
      unitWord: 'units',
      saveLabel: 'You save',
      loseLabel: 'You lose',
      returnSub: 'a year back on your money',
      seeMore: 'See more',
      seeHint: 'Tap any answer to see why',
      size: 'Size',
      roof: 'Roof space',
      share: 'Solar covers',
      inverter: 'Inverter size',
      thirty: '30-year saving',
      whyAria: {
        used: 'Why this many units used',
        made: 'Why this many units made',
        save: 'Why you save this much',
        size: 'Why this size',
        roof: 'Why this roof space',
        share: 'Why solar covers this much',
        inverter: 'Why this inverter size',
        thirty: 'Why this 30-year saving'
      }
    },

    years: {
      kicker: '30 years',
      title: 'Money left after paying',
      subLine: function (r, f) {
        return f.money(r.totals.totalSaved30) + ' total savings \u2212 ' +
          f.money(r.cost.netCost) + ' you paid = ' + f.money(r.totals.aheadAfter30);
      },
      backNote: function (r, f) {
        var p = r.payback;
        if (r.size.panels === 0) return 'Add panels to see your 30 years.';
        if (p.year === null) return 'You do not get your money back in 30 years.';
        if (p.year === 0 || p.years === 0) return 'You get your money back right away.';
        var whole = Math.max(1, Math.round(p.years));
        return 'You get your money back in year ' + p.year + ' (about ' + whole +
          (whole === 1 ? ' year' : ' years') + ').';
      },
      chartTitle: 'Your money, year by year',
      chartKicker: 'You stand',
      chartCap: 'The line shows the money you stand at after paying for your panels. Below \u20B90 means your money is not back yet.',
      inspectHint: 'Tap a point on the chart or use the arrow keys to see the year and the money.',
      inspectLine: function (year, value, f) {
        if (!f || typeof f.money !== 'function') return '';
        var name = year === 0 ? 'Start' : 'Year ' + year;
        return name + ' \u00B7 ' + f.money(value);
      },
      inspectSay: function (year, value, f) {
        if (!f || typeof f.money !== 'function') return '';
        if (year === 0) return 'Start: you stand at ' + f.money(value) + ' after paying for your panels.';
        return 'Year ' + year + ': you stand at ' + f.money(value) + '.';
      },
      legendMoney: 'Money you stand with',
      legendBack: 'Money back year',
      flagText: 'Money back',
      chartAria: function (r, f) {
        var p = r.payback;
        var tail;
        if (r.size.panels === 0) tail = 'Add panels to see your 30 years.';
        else if (p.year === null) tail = 'You do not get your money back in 30 years.';
        else if (p.year === 0 || p.years === 0) tail = 'You get your money back right away.';
        else tail = 'Your money comes back in year ' + p.year + '.';
        return 'Chart of your money over 30 years. ' + tail +
          ' After 30 years you stand at ' + f.money(r.totals.aheadAfter30) + '.' +
          ' Tap a point on the chart or use the arrow keys to read any year.';
      },
      celebrate: function (r, f) {
        var p = r.payback;
        if (r.size.panels === 0 || p.year === null) return '';
        if (p.year === 0 || p.years === 0) return 'Money back right away!';
        return 'Money back in year ' + p.year + '!';
      },
      slidersTitle: 'What if?',
      slidersKicker: 'Drag to see',
      slidersHint: 'These two numbers change over the 30 years. Drag a slider or use the arrow keys to see what happens.',
      rangeLow: '0%',
      priceRise: 'Electricity price rise a year',
      ageing: 'Panel ageing each year',
      priceRiseHelp: 'This is how fast the rate you pay goes up each year in the plan.',
      ageingHelp: function (r, f) {
        return 'Panels make a little less each year. Year 1 loses ' +
          f.trim(r.inputs.firstYearLossPct, 1) + '%, then ' +
          f.trim(r.inputs.yearlyLossPct, 2) + '% a year after that.';
      },
      tableTitle: 'Year by year',
      tableKicker: 'Swipe sideways',
      tableHint: 'Swipe the table sideways. The year stays on the left.',
      tableHow: 'The two bills make You save. Saved so far adds up your savings year after year. You stand is last year\'s You stand plus this year\'s You save.',
      tableAria: 'All 30 years with the sums',
      tableFoot: 'Each small line is the sum behind the number. Numbers are rounded to the nearest rupee, so a sum can be off by \u20B91.',
      rowTag: 'Money back',
      cols: {
        year: 'Year',
        billWithout: 'Bill without solar',
        billWith: 'Bill with solar',
        save: 'You save',
        stand: 'You stand'
      },
      tableRows: function (r, f) {
        var rows = [];
        var netCost = r.cost.netCost;
        var exportRate = f.rate(r.inputs.exportCredit);
        for (var i = 0; i < r.years.length; i++) {
          var row = r.years[i];
          var sumWithout = f.num(row.unitsUsed, 0) + ' \u00D7 ' + f.rate(row.rate);
          var sumWith;
          if (row.unitsBought > 0 && row.unitsExported > 0) {
            sumWith = f.num(row.unitsBought, 0) + ' \u00D7 ' + f.rate(row.rate) +
              ' \u2212 ' + f.num(row.unitsExported, 0) + ' \u00D7 ' + exportRate;
          } else if (row.unitsBought > 0) {
            sumWith = f.num(row.unitsBought, 0) + ' \u00D7 ' + f.rate(row.rate);
          } else if (row.unitsExported > 0) {
            sumWith = f.num(row.unitsExported, 0) + ' \u00D7 ' + exportRate + ' back';
          } else {
            sumWith = '0 \u00D7 ' + f.rate(row.rate);
          }
          var sumSave = f.money(row.billWithoutSolar);
          if (row.billWithSolar >= 0) sumSave += ' \u2212 ' + f.money(row.billWithSolar);
          else sumSave += ' + ' + f.money(Math.abs(row.billWithSolar));
          if (row.careCost > 0) sumSave += ' \u2212 ' + f.money(row.careCost);
          var sumStand = f.money(i === 0 ? -netCost : r.years[i - 1].cumulativeNet);
          if (row.saving >= 0) sumStand += ' + ' + f.money(row.saving);
          else sumStand += ' \u2212 ' + f.money(Math.abs(row.saving));
          rows.push({
            year: row.year,
            yearLabel: 'Year ' + row.year,
            billWithout: f.money(row.billWithoutSolar),
            billWithoutSum: sumWithout,
            billWith: f.money(row.billWithSolar),
            billWithSum: sumWith,
            billWithNeg: row.billWithSolar < -0.005,
            save: f.money(row.saving),
            saveSum: sumSave,
            saveCum: 'Saved so far ' + f.money(row.cumulativeSaving),
            stand: f.money(row.cumulativeNet),
            standSum: sumStand,
            standNeg: row.cumulativeNet < -0.005
          });
        }
        return rows;
      }
    },

    /* Compare (Stage D). System A is My system. B, C and D are new systems
       that carry only panel watts, number of panels, cost and subsidy.
       Nothing here ever calls a system a winner. */
    compare: {
      kicker: 'Compare',
      title: 'Compare four systems',
      intro: 'System A is My system. Systems B, C and D are new systems you can change. All four use your monthly use, rates and sun hours from My system.',
      editMain: 'Change use and rates in My system',
      editMainAria: 'Go to My system to change monthly use and rates',

      cardsTitle: 'Short view',
      cardsKicker: 'Up to 4 systems',
      cardsHint: 'The big number is what is left after paying for the panels over 30 years.',
      mySystem: 'My system',
      newSystem: 'New system',
      systemName: function (key) { return 'System ' + key; },
      left30: 'Left after 30 years',
      backLine: function (r, f) {
        var p = r.payback;
        if (r.size.panels === 0) return 'No panels yet.';
        if (p.year === null) return 'Money does not come back in 30 years.';
        if (p.year === 0 || p.years === 0) return 'Money back right away.';
        var whole = Math.max(1, Math.round(p.years));
        return 'Money back in year ' + p.year + ' (about ' + whole + (whole === 1 ? ' year' : ' years') + ').';
      },
      payLine: function (r, f) {
        var c = r.cost;
        if (c.isSubsidyTyped && c.netCost <= 0.005) return 'Your subsidy covers the cost.';
        var text = 'You pay ' + f.money(c.netCost) + ' once';
        if (c.isEstimate) text += ' (cost is an estimate)';
        else if (!c.isSubsidyTyped) text += ' (before subsidy)';
        return text + '.';
      },
      specLine: function (r, f) {
        return f.num(r.size.panels) + ' \u00D7 ' + f.num(r.inputs.panelWatts) + ' W \u00B7 ' + f.trim(r.size.systemKw, 2) + ' kW';
      },
      changeNumbers: 'Change these numbers',
      changeNumbersAria: function (key) { return 'Change the numbers for system ' + key; },
      changeMain: 'Change in My system',
      changeMainAria: 'Change the numbers in My system',
      removedCard: function (key) { return 'System ' + key + ' is not added.'; },
      addSystem: function (key) { return 'Add system ' + key; },
      addSystemAria: function (key) { return 'Add system ' + key + ' to the comparison'; },

      raceTitle: 'The money-back race',
      raceKicker: 'All start together',
      raceHint: 'Each dot runs along the years and stops at the year its money comes back. All start together at 0.',
      raceFoot: 'The numbers along the line are years. A dot stops where that system\u2019s money comes back.',
      stampRightAway: 'Right away',
      stampNever: 'Not back by year 30',
      stampNoPanels: 'No panels yet',
      stamp: function (r) {
        var p = r.payback;
        if (r.size.panels === 0) return 'No panels yet';
        if (p.year === null) return 'Not back by year 30';
        if (p.year === 0 || p.years === 0) return 'Right away';
        return 'Year ' + p.year;
      },
      raceAria: function (list) {
        var parts = [];
        for (var i = 0; i < list.length; i++) {
          if (!list[i].active || !list[i].result) continue;
          parts.push('System ' + list[i].key + ': ' + compareBackPhrase(list[i].result));
        }
        return 'Money-back race along 30 years. ' + parts.join('. ') + '.';
      },

      chartTitle: 'Money left after paying, over 30 years',
      chartKicker: 'One line for each',
      chartHint: 'Tap the chart or use the arrow keys to read every system in a year.',
      chartCap: 'Each line shows the money a system stands at after paying for its panels. Below \u20B90 means the money is not back yet. Year 0 is the day you pay.',
      chartAria: function (list, f) {
        var parts = [];
        for (var i = 0; i < list.length; i++) {
          if (!list[i].active || !list[i].result) continue;
          var r = list[i].result;
          parts.push('System ' + list[i].key + ': ' + f.money(r.totals.aheadAfter30) + ' left after 30 years, ' + compareBackPhrase(r));
        }
        return 'One 30-year chart with a line for each system. ' + parts.join('. ') + '. Tap the chart or use the arrow keys to read any year.';
      },
      readoutYear: function (year) { return year === 0 ? 'Start (year 0)' : 'Year ' + year; },
      readoutSay: function (year, items, f) {
        var parts = [];
        for (var i = 0; i < items.length; i++) parts.push('System ' + items[i].key + ' ' + f.money(items[i].value));
        return (year === 0 ? 'Start' : 'Year ' + year) + ': ' + parts.join(', ') + '.';
      },

      tableTitle: 'Compare everything',
      tableKicker: 'Side by side',
      toggleAria: 'Choose what the table shows',
      tabAll: 'Compare everything',
      tabDiff: 'Only differences',
      tableHintAll: 'All the numbers side by side. Swipe the table sideways to see every system.',
      tableHintDiff: 'Only the numbers that are different are shown.',
      tableAria: 'All systems side by side',
      colWhat: 'What',
      thSubMain: 'My system',
      thSubNew: 'New system',
      onlyOne: 'Add a system B, C or D to compare.',
      noDiff: 'These systems have the same numbers so far. Change a quote or add another system to see a difference.',
      rows: function (list, f) {
        function round0(v) { return Math.round(v || 0); }
        function round2(v) { return Math.round((v || 0) * 100) / 100; }
        function cell(text, sub, tone, value) {
          return { text: text, sub: sub || '', tone: tone || '', value: value };
        }
        var defs = [
          {
            id: 'size', label: 'Size',
            make: function (r) {
              return cell(f.trim(r.size.systemKw, 2) + ' kW', f.num(r.size.panels) + ' \u00D7 ' + f.num(r.inputs.panelWatts) + ' W', 'used', round2(r.size.systemKw));
            }
          },
          {
            id: 'pay', label: 'You pay once',
            make: function (r) {
              var c = r.cost;
              var sub = c.isEstimate ? 'estimate, check this' : (c.isSubsidyTyped ? 'after subsidy' : 'before subsidy');
              return cell(f.money(c.netCost), sub, '', round0(c.netCost));
            }
          },
          {
            id: 'made', label: 'Units made a year',
            make: function (r) {
              return cell(f.num(round0(r.years[0].unitsMade)), 'units', 'made', round0(r.years[0].unitsMade));
            }
          },
          {
            id: 'covers', label: 'Solar covers',
            make: function (r) {
              var pct = round0(r.size.shareOfUseCovered * 100);
              return cell(pct + '%', 'of your use', 'used', pct);
            }
          },
          {
            id: 'bill', label: 'Bill with solar',
            make: function (r) {
              var m = r.monthly.billWithSolar;
              return cell(f.money(m), 'a month, year 1', m < -0.5 ? 'credit' : '', round0(m));
            }
          },
          {
            id: 'save1', label: 'You save in year 1',
            make: function (r) {
              var y1 = r.years[0].saving;
              return cell(f.money(y1), 'in year 1', y1 < -0.5 ? 'danger' : 'money', round0(y1));
            }
          },
          {
            id: 'back', label: 'Money back',
            make: function (r) {
              var p = r.payback;
              if (r.size.panels === 0) return cell('No panels yet', 'add panels to see', '', 'none');
              if (p.year === null) return cell('Not in 30 years', 'money does not come back', '', 'never');
              if (p.year === 0 || p.years === 0) return cell('Right away', 'money back at once', '', 'now');
              var whole = Math.max(1, Math.round(p.years));
              return cell('Year ' + p.year, 'about ' + whole + (whole === 1 ? ' year' : ' years'), 'time', 'y' + round2(p.exactYears));
            }
          },
          {
            id: 'saved30', label: '30-year saving',
            make: function (r) {
              return cell(f.money(r.totals.totalSaved30), 'over 30 years', 'money', round0(r.totals.totalSaved30));
            }
          },
          {
            id: 'left30', label: 'Left after 30 years',
            make: function (r) {
              var a = r.totals.aheadAfter30;
              return cell(f.money(a), 'after paying', a < -0.5 ? 'danger' : 'money', round0(a));
            }
          }
        ];
        var active = [];
        for (var i = 0; i < list.length; i++) {
          if (list[i].active && list[i].result) active.push(list[i]);
        }
        var out = [];
        for (var d = 0; d < defs.length; d++) {
          var cells = [];
          for (var j = 0; j < active.length; j++) cells.push(defs[d].make(active[j].result));
          var differs = false;
          for (var k = 1; k < cells.length; k++) {
            if (cells[k].value !== cells[0].value) differs = true;
          }
          out.push({ id: defs[d].id, label: defs[d].label, cells: cells, differs: differs });
        }
        return out;
      },

      quotesTitle: 'Change a quote',
      quotesKicker: 'Only four numbers',
      quotesHint: 'A new system uses only these four numbers. Monthly use, rates, sun hours, ageing, price rise and care cost always come from My system.',
      fieldWatts: 'Watts of each panel',
      fieldPanels: 'Number of panels',
      fieldCost: 'Total cost',
      fieldSubsidy: 'Your subsidy',
      unitW: 'W',
      costPlaceholder: 'Cost?',
      subsidyPlaceholder: 'None',
      estimateTag: 'estimate',
      costHint: 'Leave the cost empty for a rough estimate. Leave the subsidy empty to see the price before subsidy.',
      remove: 'Remove',
      removeAria: function (key) { return 'Remove system ' + key + ' from the comparison'; },
      removedNote: function (key) { return 'System ' + key + ' is removed.'; },
      addAria: function (key) { return 'Add system ' + key + ' back to the comparison'; },
      maxNote: 'Up to 3 new systems. System A is always My system.',
      aria: {
        watts: function (key) { return 'Watts of each panel for system ' + key; },
        panels: function (key) { return 'Number of panels for system ' + key; },
        cost: function (key) { return 'Total cost for system ' + key; },
        subsidy: function (key) { return 'Your subsidy for system ' + key; },
        lessWatts: function (key) { return 'Lower watts for system ' + key; },
        moreWatts: function (key) { return 'Higher watts for system ' + key; },
        lessPanels: function (key) { return 'One fewer panel for system ' + key; },
        morePanels: function (key) { return 'One more panel for system ' + key; },
        lessCost: function (key) { return 'Lower total cost for system ' + key; },
        moreCost: function (key) { return 'Higher total cost for system ' + key; },
        lessSubsidy: function (key) { return 'Lower subsidy for system ' + key; },
        moreSubsidy: function (key) { return 'Higher subsidy for system ' + key; }
      }
    },

    warnings: {
      label: 'Warning',
      fixAria: 'Show where to fix this',
      roofTooSmall: 'These panels do not fit your roof',
      tooFewPanels: 'Too few panels for your use',
      aboveApprovedLoad: 'Bigger than your approved load',
      careCostAboveSavings: 'Yearly care costs more than you save',
      subsidyAboveCost: 'Subsidy is more than the cost'
    },

    why: {
      pay: function (r, f) {
        var c = r.cost;
        var parts = [];
        parts.push(t('Total cost ' + f.money(c.systemPrice) + (c.isEstimate ? ' (rough estimate)' : '') + ' minus subsidy ' + f.money(c.subsidy) + ' = '));
        parts.push(t(f.money(c.netCost), 'money'));
        parts.push(t('. That is what you pay once.'));
        if (c.isEstimate) parts.push(t('The cost is a rough estimate because the cost box is empty. Type the cost from your quote to make it exact.'));
        if (!c.isSubsidyTyped) parts.push(t('You have not typed a subsidy, so this is the price before subsidy.'));
        if (c.isSubsidyTyped && c.subsidy > c.systemPrice + 1e-9) {
          parts.push(t('Your subsidy is more than the cost, so you pay '));
          parts.push(t(f.money(0), 'money'));
          parts.push(t('. Pay is never below ₹0.'));
        }
        return { title: 'Why you pay this', parts: parts };
      },

      month: function (r, f) {
        var y1 = r.years[0];
        var parts = [];
        parts.push(t('In the first year you save '));
        parts.push(t(f.money(y1.saving), 'money'));
        parts.push(t('. Spread over 12 months, that is about '));
        parts.push(t(f.money(r.monthly.saving), 'money'));
        parts.push(t(' a month.'));
        parts.push(t('Bill without solar: '));
        parts.push(t(f.money(y1.billWithoutSolar), 'money'));
        parts.push(t(' a year. Bill with solar: '));
        if (y1.billWithSolar < 0) {
          parts.push(t(f.money(Math.abs(y1.billWithSolar)), 'credit'));
          parts.push(t(' comes back to you'));
        } else {
          parts.push(t(f.money(y1.billWithSolar), 'money'));
        }
        parts.push(t(' a year.'));
        if (y1.careCost > 0) {
          parts.push(t('Yearly care cost '));
          parts.push(t(f.money(y1.careCost), 'money'));
          parts.push(t(' is taken off.'));
        }
        return { title: 'Why you save this in a month', parts: parts };
      },

      back: function (r, f) {
        var p = r.payback;
        var parts = [];
        if (r.size.panels === 0) {
          parts.push(t('Add panels first. Then we can see when your money comes back.'));
        } else if (p.year === null) {
          parts.push(t('You pay '));
          parts.push(t(f.money(r.cost.netCost), 'money'));
          parts.push(t(' once. Even after 30 years, the money you save on bills does not add up to that much.'));
        } else if (p.year === 0) {
          parts.push(t('There is nothing to get back: your subsidy covers the whole cost.'));
        } else {
          parts.push(t('You pay '));
          parts.push(t(f.money(r.cost.netCost), 'money'));
          parts.push(t(' once. Each year your bills cost less. Your savings pass that amount in year '));
          parts.push(t(String(p.year), 'time'));
          parts.push(t('. That is about '));
          parts.push(t(f.trim(p.years, 1), 'time'));
          parts.push(t(' years after you pay.'));
        }
        return { title: 'Why your money comes back then', parts: parts };
      },

      size: function (r, f) {
        var s = r.size;
        var i = r.inputs;
        var parts = [];
        parts.push(t('Each panel makes up to '));
        parts.push(t(f.num(i.panelWatts), 'made'));
        parts.push(t(' W in full sun. '));
        parts.push(t(f.num(s.panels), 'used'));
        parts.push(t(' panels × '));
        parts.push(t(f.num(i.panelWatts), 'made'));
        parts.push(t(' W = '));
        parts.push(t(f.trim(s.systemKw, 2) + ' kW', 'used'));
        parts.push(t('.'));
        if (s.panels === 0) {
          parts.push(t('Add panels in Number of panels to see your system size.'));
        } else if (s.isPanelCountAuto) {
          parts.push(t('We suggest this many panels to cover your use in year '));
          parts.push(t(f.num(i.planYear), 'time'));
          parts.push(t('. You can change it.'));
        } else {
          parts.push(t('You chose this many panels. For your use we would suggest ' + f.num(s.autoPanels) + '.'));
        }
        return { title: 'Why this size', parts: parts };
      },

      monthly: function (r, f) {
        var m = r.monthly;
        var i = r.inputs;
        var parts = [];
        parts.push(t('Now: '));
        parts.push(t(f.num(m.unitsUsed), 'used'));
        parts.push(t(' units used × '));
        parts.push(t(f.rate(i.rate), 'money'));
        parts.push(t(' = '));
        parts.push(t(f.money(m.billWithoutSolar), 'money'));
        parts.push(t(' a month.'));
        if (r.size.panels === 0) {
          parts.push(t('With no panels you still buy all your units at your normal rate.'));
        } else if (m.billWithSolar < 0) {
          parts.push(t('With solar you make '));
          parts.push(t(f.num(m.unitsMade), 'made'));
          parts.push(t(' units and use '));
          parts.push(t(f.num(m.unitsUsed), 'used'));
          parts.push(t('. You make more than you use. The extra '));
          parts.push(t(f.num(m.unitsExported), 'made'));
          parts.push(t(' units go to the grid at '));
          parts.push(t(f.rate(i.exportCredit), 'money'));
          parts.push(t(' a unit. So your bill is '));
          parts.push(t(f.money(m.billWithSolar), 'credit'));
          parts.push(t(' a month: money comes back to you at the yearly settlement.'));
        } else {
          parts.push(t('With solar you make '));
          parts.push(t(f.num(m.unitsMade), 'made'));
          parts.push(t(' units and use '));
          parts.push(t(f.num(m.unitsUsed), 'used'));
          parts.push(t('. You still buy '));
          parts.push(t(f.num(m.unitsBought), 'used'));
          parts.push(t(' units at your normal rate '));
          parts.push(t(f.rate(i.rate), 'money'));
          parts.push(t('. Bill with solar: '));
          parts.push(t(f.money(m.billWithSolar), 'money'));
          parts.push(t(' a month.'));
        }
        return { title: 'Why the bills look like this', parts: parts };
      },

      used: function (r, f) {
        var y1 = r.years[0];
        var parts = [];
        parts.push(t('This is how much electricity your home uses. '));
        parts.push(t(f.num(r.inputs.monthlyUnits), 'used'));
        parts.push(t(' units a month × 12 = '));
        parts.push(t(f.num(y1.unitsUsed), 'used'));
        parts.push(t(' units in the first year.'));
        parts.push(t('Your bill without solar comes from this: '));
        parts.push(t(f.num(y1.unitsUsed), 'used'));
        parts.push(t(' × '));
        parts.push(t(f.rate(y1.rate), 'money'));
        parts.push(t(' = '));
        parts.push(t(f.money(y1.billWithoutSolar), 'money'));
        parts.push(t('.'));
        return { title: 'Why this many units used', parts: parts };
      },

      made: function (r, f) {
        var y1 = r.years[0];
        var i = r.inputs;
        var s = r.size;
        var parts = [];
        if (s.panels === 0) {
          parts.push(t('With no panels you make nothing. Use + in Number of panels to add panels.'));
          return { title: 'Why this many units made', parts: parts };
        }
        parts.push(t('This is how much electricity your panels make in the first year. '));
        parts.push(t(f.trim(s.systemKw, 2) + ' kW', 'used'));
        parts.push(t(' × '));
        parts.push(t(f.trim(i.sunHours, 1), 'time'));
        parts.push(t(' sun hours × 360 days × '));
        parts.push(t(f.trim(i.efficiencyPct, 1) + '%', 'time'));
        parts.push(t(' efficiency × '));
        parts.push(t(f.trim(Math.max(0, 100 - i.firstYearLossPct), 1) + '%', 'time'));
        parts.push(t(' first-year output = '));
        parts.push(t(f.num(y1.unitsMade), 'made'));
        parts.push(t(' units.'));
        if (y1.unitsMade >= y1.unitsUsed) {
          parts.push(t('That is more than the '));
          parts.push(t(f.num(y1.unitsUsed), 'used'));
          parts.push(t(' units you use. The extra goes to the grid at '));
          parts.push(t(f.rate(i.exportCredit), 'money'));
          parts.push(t(' a unit.'));
        } else {
          parts.push(t('That is '));
          parts.push(t(f.num(s.shareOfUseCovered * 100) + '%', 'time'));
          parts.push(t(' of the '));
          parts.push(t(f.num(y1.unitsUsed), 'used'));
          parts.push(t(' units you use.'));
        }
        return { title: 'Why this many units made', parts: parts };
      },

      roof: function (r, f) {
        var s = r.size;
        var i = r.inputs;
        var per = i.panelWatts / 100;
        var parts = [];
        parts.push(t('Each panel needs its watts ÷ 100 square metres of roof. ' + f.num(s.panels) + ' panels × ' + f.trim(per, 2) + ' m² = ' + f.trim(s.roofAreaM2, 1) + ' m².'));
        if (i.roofAreaM2 === null) {
          parts.push(t('Add your roof space under Fine-tune to check that your panels fit.'));
        } else {
          parts.push(t('You have ' + f.trim(i.roofAreaM2, 1) + ' m² of roof. '));
          if (s.roofLimitPanels !== null && s.roofLimitPanels >= s.panels) parts.push(t('Your panels fit.'));
          else parts.push(t('Only about ' + f.num(s.roofLimitPanels) + ' panels fit in that space.'));
        }
        return { title: 'Why this roof space', parts: parts };
      },

      share: function (r, f) {
        var s = r.size;
        var y1 = r.years[0];
        var i = r.inputs;
        var parts = [];
        if (y1.unitsUsed <= 0) {
          parts.push(t('Your use is 0 units, so there is nothing for solar to cover.'));
          return { title: 'Why solar covers this much', parts: parts };
        }
        parts.push(t('In the first year your panels make '));
        parts.push(t(f.num(y1.unitsMade), 'made'));
        parts.push(t(' units. Your home uses '));
        parts.push(t(f.num(y1.unitsUsed), 'used'));
        parts.push(t(' units.'));
        if (y1.unitsMade >= y1.unitsUsed) {
          parts.push(t(' That covers all of your use (' + f.num(s.shareOfUseCovered * 100) + '%). The extra goes to the grid at '));
          parts.push(t(f.rate(i.exportCredit), 'money'));
          parts.push(t(' a unit.'));
        } else {
          parts.push(t(' ' + f.num(y1.unitsMade) + ' ÷ ' + f.num(y1.unitsUsed) + ' = '));
          parts.push(t(f.num(s.shareOfUseCovered * 100) + '%', 'time'));
          parts.push(t(' of your use is covered by solar.'));
        }
        return { title: 'Why solar covers this much', parts: parts };
      },

      inverter: function (r, f) {
        var s = r.size;
        var inv = r.inverter;
        var parts = [];
        parts.push(t('An inverter turns the panels’ DC power into the AC power your home uses.'));
        if (s.panels === 0) {
          if (inv.isManual) {
            parts.push(t('You typed ' + f.trim(inv.kw, 2) + ' kW. With no panels there is no suggested size, so your plan shows what you typed. It does not change your bill or saving.'));
          } else {
            parts.push(t('Add panels to see the inverter size.'));
          }
          return { title: 'Why this inverter size', parts: parts };
        }
        parts.push(t('It is usually sized a little under the panels: about 0.85 × '));
        parts.push(t(f.trim(s.systemKw, 2) + ' kW', 'used'));
        parts.push(t(' = '));
        parts.push(t(f.trim(s.systemKw * 0.85, 2) + ' kW', 'used'));
        parts.push(t('. The next usual size is '));
        parts.push(t(f.num(inv.suggestedKw) + ' kW', 'used'));
        parts.push(t('.'));
        if (inv.isManual) {
          parts.push(t('You typed ' + f.trim(inv.kw, 2) + ' kW, so your plan shows that inverter. It does not change your bill or saving.'));
        } else {
          parts.push(t('You are using the suggested size. You can change it under Fine-tune.'));
        }
        if (inv.threePhaseNote) parts.push(t('An inverter this size usually needs a three-phase connection. Ask your installer.'));
        return { title: 'Why this inverter size', parts: parts };
      },

      thirty: function (r, f) {
        var t30 = r.totals;
        var i = r.inputs;
        var parts = [];
        if (r.size.panels === 0) {
          parts.push(t('Add panels to see what 30 years look like.'));
          return { title: 'Why this 30-year saving', parts: parts };
        }
        parts.push(t('Over 30 years you save '));
        parts.push(t(f.money(t30.totalSaved30), 'money'));
        parts.push(t(' on bills.'));
        if (i.careCostEnabled) {
          parts.push(t(' Care cost of '));
          parts.push(t(f.money(i.careCostPerYear), 'money'));
          parts.push(t(' a year is already taken off.'));
        }
        parts.push(t(' You paid '));
        parts.push(t(f.money(r.cost.netCost), 'money'));
        parts.push(t(' once.'));
        if (t30.aheadAfter30 >= 0) {
          parts.push(t(' ' + f.money(t30.totalSaved30) + ' − ' + f.money(r.cost.netCost) + ' = '));
          parts.push(t(f.money(t30.aheadAfter30), 'money'));
          parts.push(t(' left after paying.'));
        } else {
          parts.push(t(' Your savings do not reach what you paid. You are behind by '));
          parts.push(t(f.money(Math.abs(t30.aheadAfter30)), 'danger'));
          parts.push(t(' after 30 years.'));
        }
        parts.push(t(' This uses a price rise of ' + f.trim(i.priceRisePct, 1) + '% a year, and panel ageing of ' + f.trim(i.yearlyLossPct, 2) + '% a year after the first year (' + f.trim(i.firstYearLossPct, 1) + '% in year 1).'));
        return { title: 'Why this 30-year saving', parts: parts };
      },

      yearly: function (r, f) {
        var y1 = r.years[0];
        var s = r.size;
        var i = r.inputs;
        var parts = [];
        parts.push(t('Units used: '));
        parts.push(t(f.num(i.monthlyUnits), 'used'));
        parts.push(t(' units a month × 12 = '));
        parts.push(t(f.num(y1.unitsUsed), 'used'));
        parts.push(t(' units a year.'));
        parts.push(t('Units made: '));
        parts.push(t(f.trim(s.systemKw, 2) + ' kW', 'used'));
        parts.push(t(' × ' + f.trim(i.sunHours, 1) + ' sun hours × 360 days × ' + f.trim(i.efficiencyPct, 1) + '% efficiency × ' + f.trim(Math.max(0, 100 - i.firstYearLossPct), 1) + '% first-year output = '));
        parts.push(t(f.num(y1.unitsMade), 'made'));
        parts.push(t(' units a year.'));
        parts.push(t('You save: '));
        parts.push(t(f.money(y1.billWithoutSolar), 'money'));
        parts.push(t(' bill without solar − '));
        parts.push(t(y1.billWithSolar < 0 ? '(' + f.money(y1.billWithSolar) + ')' : f.money(y1.billWithSolar), 'money'));
        parts.push(t(' bill with solar'));
        if (y1.careCost > 0) {
          parts.push(t(' − '));
          parts.push(t(f.money(y1.careCost), 'money'));
          parts.push(t(' care cost'));
        }
        parts.push(t(' = '));
        parts.push(t(f.money(y1.saving), 'money'));
        parts.push(t(' in year 1.'));
        if (r.irr !== null) {
          parts.push(t('A year back on your money: ' + f.money(y1.saving) + ' ÷ ' + f.money(r.cost.netCost) + ' = '));
          parts.push(t(f.trim(r.irr * 100, 1) + '%', 'time'));
          parts.push(t('.'));
        }
        return { title: 'Why you save this a year', parts: parts };
      }
    },

    placeholders: {
      back: 'Back to My system',
      learn: {
        title: 'Learn about solar',
        text: 'How solar works, every part from panels to safety boxes, billing and subsidy, care, common questions and a word list. This tab is coming in the next stage.'
      }
    },

    appliances: {
      kicker: 'Appliance calculator',
      title: 'Work out your units',
      intro: 'Add the things you use at home and change how many, the watts and the hours a day. We add up your units a day and your units a month.',
      listHint: 'Type a number or use − and +. Change anything that is not right for your home.',
      reset: 'Reset list',
      resetAria: 'Reset to the 14 starting appliances',
      resetToast: 'Starter list restored.',
      count: 'How many',
      watts: 'Watts',
      hours: 'Hours a day',
      power: 'kW',
      perDay: 'Units a day',
      perMonth: 'Units a month',
      removeAria: 'Remove ',
      oneFewer: 'One fewer: ',
      oneMore: 'One more: ',
      lessWatts: 'Lower watts: ',
      moreWatts: 'Higher watts: ',
      lessHours: 'Fewer hours: ',
      moreHours: 'More hours: ',
      empty: 'No appliances in the list. Add one below, or tap Reset list to bring back the starting 14.',
      customFallback: 'Custom appliance',
      totalsTitle: 'Your appliances add up to',
      totalsKicker: 'All together',
      totalPower: 'Total kW',
      totalDay: 'Units a day',
      totalMonth: 'Units a month',
      formula: 'Units a month = how many × watts × hours a day × 30 ÷ 1000. Total kW = how many × watts ÷ 1000.',
      use: 'Use these units',
      cancel: 'Cancel',
      cancelAria: 'Cancel and go back to your plan',
      usedToast: 'Monthly use set to ',
      usedToastEnd: ' units.',
      addTitle: 'Add another appliance',
      addSub: 'Not in the list? Add it with its watts and hours.',
      customName: 'Name',
      customNamePlaceholder: 'For example: Air cooler',
      add: 'Add appliance',
      nameMissing: 'Give this appliance a name first.',
      wattsMissing: 'Type how many watts it uses.',
      addedToast: 'Added ',
      newTag: 'Added',
      putBack: 'Put a starter back',
      putBackHint: 'Removed one by mistake? Tap its name to add it back.',
      addBackAria: 'Add back: ',
      barTotal: 'Total a month',
      barAria: 'Use these units in your plan',
      unitsWord: 'units'
    },

    applianceNames: {
      ledBulb: 'LED bulb',
      fanNormal: 'Ceiling fan (normal)',
      fanBldc: 'Ceiling fan (BLDC)',
      fridge: 'Fridge 250 L',
      acInverter: 'AC 1.5 ton inverter',
      geyser: 'Geyser',
      washingMachine: 'Washing machine',
      waterPump: 'Water pump',
      inductionCooktop: 'Induction cooktop',
      tv: 'LED TV',
      laptop: 'Laptop',
      mixerGrinder: 'Mixer grinder',
      phoneCharger: 'Phone charger',
      wifiRouter: 'Wi-Fi router'
    },

    more: {
      button: 'Share · Save · More',
      sheetTitle: 'Share and save',
      sheetIntro: 'Your numbers save on this device by themselves.',
      close: 'Close',
      copySummary: 'Copy summary',
      copySummarySub: 'Plain text you can paste anywhere',
      copyLink: 'Copy plan link',
      copyLinkSub: 'Reopens this plan with the same numbers',
      pdf: 'Save as PDF',
      pdfSub: 'Print or save a one-page summary',
      whatsapp: 'Send on WhatsApp',
      whatsappSub: 'Opens WhatsApp with the summary',
      startOver: 'Start over',
      startOverSub: 'Clear the numbers on this device',
      confirmTitle: 'Start over?',
      confirmText: 'This clears the numbers on this device and puts the starting example back.',
      confirmYes: 'Yes, start over',
      confirmNo: 'Keep my numbers',
      copied: 'Copied.',
      linkCopied: 'Plan link copied.',
      copyFailed: 'Could not copy. Please try again.',
      startedOver: 'Started over.',
      restoreNote: 'Opened a shared plan. Check the numbers.',
      restoreClose: 'Close note',
      linkNote: 'Only people you send this link to can open your numbers. Nothing is sent anywhere until you share it.'
    },

    footer: {
      note: 'Estimates only. Check a real quote before you pay.',
      portal: 'Official PM Surya Ghar portal',
      saved: 'Saved on this device',
      rules: 'Rules last checked'
    },

    summary: {
      heading: 'Home solar plan (rough estimate)',
      plan: 'Plan',
      payBefore: 'You pay ',
      payOnce: ' once',
      beforeSubsidy: ' (before subsidy)',
      estimate: ' (cost is an estimate)',
      monthLine: 'You save about ',
      monthLineEnd: ' a month.',
      loseLine: 'You lose about ',
      backLine: 'You get your money back in about ',
      backYears: ' years.',
      backRightAway: 'You get your money back right away.',
      backNever: 'You do not get your money back in 30 years.',
      monthTitle: 'Each month (year 1)',
      nowLine: 'Now: ',
      solarLine: 'With solar: ',
      yearTitle: 'Each year (first year)',
      used: 'Units used: ',
      made: 'Units made: ',
      save: 'You save: ',
      panels: 'Panels: ',
      size: 'Size: ',
      share: 'Solar covers: ',
      roof: 'Roof space: ',
      inverter: 'Inverter size: ',
      thirty: '30-year saving: ',
      afterPaying: ' after paying ',
      yearBack: ' a year back on your money',
      fromSolar: 'With solar: ',
      smallNote: 'Estimates only. Check a real quote before you pay.'
    },

    print: {
      title: 'Home solar plan',
      sub: 'A rough plan from Solar Planner',
      note: 'Estimates only. Check a real quote before you pay.'
    }
  };

  // The big "You save" figure on Each year uses the same plain explanation
  // as the return stamp, with its own title.
  en.why.save = function (r, f) {
    var data = en.why.yearly(r, f);
    return { title: 'Why you save this a year', parts: data.parts };
  };

  return Object.freeze({ en: en });
});
