/* High Flyer (Balloon design) - configuration. REAL betting: no demo wallet, no demo adapter.
   Stake limits come from the server (cabinet limits) through the host bridge (window.parent.__hfbHost.limits). */
(function () {
  function host() { try { return window.parent && window.parent !== window ? window.parent.__hfbHost || null : null; } catch (e) { return null; } }
  var H = host(), L = (H && H.limits) || {};
  var min = Number(L.min) > 0 ? Number(L.min) : 10, max = Number(L.max) > 0 ? Number(L.max) : 10000;
  var inR = function (v) { return v >= min && v <= max; };
  var chips = [10, 50, 100, 500].filter(inR); if (chips.length < 2) chips = [min, Math.min(max, min * 5), Math.min(max, min * 10), max].filter(function (v, i, a) { return a.indexOf(v) === i; });
  var ladder = [10, 20, 30, 40, 50, 100, 150, 200, 300, 500, 1000, 2000, 5000, 10000].filter(inR);
  if (ladder.indexOf(min) < 0) ladder.unshift(min); if (ladder.indexOf(max) < 0) ladder.push(max);
  window.LUCKBIRR_CONFIG = {
    gameName: 'High Flyer', currency: 'Birr', startBalance: 0, chips: chips, ladder: ladder,
    defaultBet: Math.max(min, Math.min(max, 100)), minBet: min, maxBet: max,
    autoOptions: [1.2, 1.5, 2, 3, 5, 10, 20, 50]
  };
})();
