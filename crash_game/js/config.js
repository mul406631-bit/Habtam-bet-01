/* Crash (Tolo Birr) - configuration.
   REAL BETTING: there is no demo adapter here. window.CrashAdapter is defined by adapter.js (loaded first), which talks to the
   server live engine through the parent page (/api/live/crash/crash-state | crash-bet | crash-cancel | cashout).
   Crash points, cash-outs, balances and bet acceptance are decided ONLY by the server. Stake limits come from the server state. */
window.CRASH_CONFIG = {
  gameName: 'Crash', brand: 'Tolo Birr', currency: 'ETB',
  startBalance: 0,
  bets: [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000],
  defaultBet: 10, minBet: 1, maxBet: 10000, maxAuto: 100,
  autoOptions: [1.2, 1.5, 2, 3, 5, 10, 20, 50, 100],
  defaultAuto: 2
};
