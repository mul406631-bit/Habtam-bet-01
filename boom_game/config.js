/* Boom (Tolo Birr) - configuration. REAL BETTING: window.BoomAdapter (adapter.js, loaded first) talks to the server live engine through the
   parent page (/api/live/boomcrash/crash-state | crash-bet | crash-cancel | cashout). Crash points, cash-outs, balances and bet acceptance are
   decided ONLY by the server; stake limits come from the server state (admin cabinet). Nothing here can create money. */
window.BOOM_CONFIG = {
  gameName: 'Boom', brand: 'Tolo Birr', currency: 'ETB',
  bets: [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000],
  defaultBet: 10, minBet: 1, maxBet: 10000, maxAuto: 100,
  autoOptions: [1.2, 1.5, 2, 3, 5, 10, 20, 50], defaultAuto: 2
};
