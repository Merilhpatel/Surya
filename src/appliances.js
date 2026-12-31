/*
 * Home Solar Planner — starting appliance list (redesign, draft 2).
 *
 * 14 everyday appliances. Count is 1 for each; the person changes the
 * count, watts or hours in the appliance screen (Stage B). Names live in
 * the text files, keyed by id, so they can be translated.
 *
 * watts = power while running, hours = hours used in a day.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SolarAppliances = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DEFAULT_ITEMS = Object.freeze([
    Object.freeze({ id: 'ledBulb', count: 1, watts: 9, hours: 5 }),
    Object.freeze({ id: 'fanNormal', count: 1, watts: 75, hours: 10 }),
    Object.freeze({ id: 'fanBldc', count: 1, watts: 32, hours: 10 }),
    Object.freeze({ id: 'fridge', count: 1, watts: 65, hours: 24 }),
    Object.freeze({ id: 'acInverter', count: 1, watts: 1200, hours: 6 }),
    Object.freeze({ id: 'geyser', count: 1, watts: 2000, hours: 1 }),
    Object.freeze({ id: 'washingMachine', count: 1, watts: 500, hours: 1 }),
    Object.freeze({ id: 'waterPump', count: 1, watts: 750, hours: 0.5 }),
    Object.freeze({ id: 'inductionCooktop', count: 1, watts: 1200, hours: 1 }),
    Object.freeze({ id: 'tv', count: 1, watts: 80, hours: 5 }),
    Object.freeze({ id: 'laptop', count: 1, watts: 50, hours: 5 }),
    Object.freeze({ id: 'mixerGrinder', count: 1, watts: 750, hours: 0.25 }),
    Object.freeze({ id: 'phoneCharger', count: 1, watts: 10, hours: 2 }),
    Object.freeze({ id: 'wifiRouter', count: 1, watts: 10, hours: 24 })
  ]);

  return Object.freeze({
    DEFAULT_ITEMS: DEFAULT_ITEMS
  });
});
