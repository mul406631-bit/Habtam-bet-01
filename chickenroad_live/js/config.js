/* Tolo Birr - Chicken Road live config. Limits/RTP come from the host (server /games/chicken/settings). */
(function () {
  'use strict';
  var H = null; try { H = (window.parent && window.parent !== window) ? window.parent.__crHost || null : null; } catch (e) {}
  var L = (H && H.limits) || {};
  var min = Number(L.min) > 0 ? Number(L.min) : 1, max = Number(L.max) > 0 ? Number(L.max) : 10000;
  var rtp = Number(L.rtp) > 0 ? Number(L.rtp) : 0.95;
  var set = {}; [min, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, max].forEach(function (v) { if (v >= min && v <= max) set[v] = 1; });
  var ladder = Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
  var def = ladder.filter(function (v) { return v >= 10; })[0] || min;
  var mults = []; for (var i = 0; i < 15; i++) mults.push(1);
  window.CHICKEN_CONFIG = {
    mults: mults, minBet: min, maxBet: max, defaultBet: def, ladder: ladder, startBalance: 0,
    autoOptions: [0], defaultAuto: 5, currency: 'ETB', rtp: rtp, maxSteps: 15, defaultLevel: 'medium',
    levels: { easy: 0.90, medium: 0.82, hard: 0.75, hardcore: 0.735 }
  };
})();
