/* Jet (Tolo Birr) - configuration.
   REAL BETTING: there is no demo adapter here. window.JetAdapter is defined by adapter.js (loaded first), which talks to the
   server live engine through the parent page (/api/live/jet/crash-state | crash-bet | crash-cancel | cashout).
   Crash points, cash-outs, balances and bet acceptance are decided ONLY by the server. Stake limits come from the server state
   (admin cabinet) and are applied to this object by adapter.js. */
window.JET_CONFIG = {
  gameName: 'Jet', brand: 'Tolo Birr', currency: 'Birr',
  startBalance: 0,
  chips: [10, 50, 100, 500],
  ladder: [10, 20, 30, 40, 50, 100, 150, 200, 300, 500, 1000, 2000, 5000, 10000],
  defaultBet: 100, minBet: 10, maxBet: 10000, maxAuto: 100,
  autoOptions: [1.2, 1.5, 2, 3, 5, 10, 20, 50]
};
