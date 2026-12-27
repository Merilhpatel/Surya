/*
 * Home Solar Planner — appliance starting list.
 *
 * Counts, watts and hours are the brief's starting values. People can change
 * any of them, add custom items, and reset. Labels for each id live in the
 * translation files so the same list works in English, Hindi and Gujarati.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SolarAppliances = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function freezeItem(item) {
    return Object.freeze(item);
  }

  // The 13 starting appliances shown in the picker.
  var DEFAULT_ITEMS = Object.freeze([
    freezeItem({ id: 'ledBulb', count: 6, watts: 9, hours: 5 }),
    freezeItem({ id: 'ceilingFan', count: 4, watts: 75, hours: 10 }),
    freezeItem({ id: 'fridge', count: 1, watts: 120, hours: 24 }),
    freezeItem({ id: 'ac15Ton', count: 1, watts: 1500, hours: 6 }),
    freezeItem({ id: 'geyser', count: 1, watts: 2000, hours: 1 }),
    freezeItem({ id: 'washingMachine', count: 1, watts: 500, hours: 1 }),
    freezeItem({ id: 'waterPump', count: 1, watts: 750, hours: 0.5 }),
    freezeItem({ id: 'inductionCooktop', count: 1, watts: 1200, hours: 1 }),
    freezeItem({ id: 'tv', count: 1, watts: 100, hours: 5 }),
    freezeItem({ id: 'laptop', count: 1, watts: 65, hours: 5 }),
    freezeItem({ id: 'mixerGrinder', count: 1, watts: 750, hours: 0.5 }),
    freezeItem({ id: 'phoneCharging', count: 3, watts: 20, hours: 2 }),
    freezeItem({ id: 'wifiRouter', count: 1, watts: 12, hours: 24 })
  ]);

  // Extra items offered as quick-add chips; one tap adds one of each.
  var QUICK_ADD_ITEMS = Object.freeze([
    freezeItem({ id: 'airCooler', count: 1, watts: 200, hours: 8 }),
    freezeItem({ id: 'microwave', count: 1, watts: 1200, hours: 0.5 }),
    freezeItem({ id: 'iron', count: 1, watts: 1000, hours: 0.5 }),
    freezeItem({ id: 'roomHeater', count: 1, watts: 2000, hours: 4 }),
    freezeItem({ id: 'desktopPc', count: 1, watts: 200, hours: 4 })
  ]);

  return Object.freeze({
    DEFAULT_ITEMS: DEFAULT_ITEMS,
    QUICK_ADD_ITEMS: QUICK_ADD_ITEMS
  });
});
