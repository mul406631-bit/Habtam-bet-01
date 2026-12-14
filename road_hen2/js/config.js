/* Tolo Birr - Road Hen 2 live config. Limits and lane multipliers come from the server. */
(function () {
  'use strict';
  var H = null; try { H = (window.parent && window.parent !== window) ? window.parent.__rh2Host || null : null; } catch (e) {}
  var L = (H && H.limits) || {};
  var min = Number(L.min) > 0 ? Number(L.min) : 10, max = Number(L.max) > 0 ? Number(L.max) : 5000;
  var set = {}; [min, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, max].forEach(function (v) { if (v >= min && v <= max) set[v] = 1; });
  var ladder = Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
  var mults = (L.mults && L.mults.length === 7) ? L.mults.map(Number) : [1.30, 1.70, 2.30, 3.40, 5.20, 9, 20];
  window.CHICKEN_CONFIG = { mults: mults, minBet: min, maxBet: max, defaultBet: ladder[0], ladder: ladder, startBalance: 0,
    autoOptions: [0].concat(mults.slice(1)), defaultAuto: 0, currency: 'ETB' };
})();
