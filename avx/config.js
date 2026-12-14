/* =====================================================================
   Tolo Birr (Plane) — configuration + backend adapter
   ---------------------------------------------------------------------
   FRONTEND VISUAL LAYER ONLY.
   Crash points, cash-outs, balances and bet acceptance are decided by
   your backend. The built-in "demo" adapter below exists ONLY so the
   visuals can be previewed offline. Define window.LuckBirrAdapter BEFORE
   this script to plug in the real backend.

   Two independent bet slots (0 = "Bet 1", 1 = "Bet 2").

   Adapter contract
     on(event, fn)                 events:
        'phase'   { phase:'waiting', roundId, endsAt }
                  { phase:'flying',  roundId, startedAt, k }   // mult = exp(k * secondsSinceStartedAt)
                  { phase:'crashed', roundId, multiplier }
        'bet'     { slot, amount, auto, balance }   a queued bet became active this round
        'cashed'  { slot, amount, multiplier, win, balance, auto }
        'lost'    { slot, amount, multiplier }
        'balance' { balance }
        'recent'  { name, mult }                    other players' cash-outs
     getState()                         -> Promise<{ balance, history:[mult..], phase, roundId, startedAt, endsAt, k }>
     placeBet(amount, autoCashout, slot)-> Promise<{ status:'placed'|'queued', balance }>
     cancelBet(slot)                    -> Promise<{ balance }>
     cashOut(slot)                      -> Promise<{ multiplier, win, balance }>
     setAutoCashout(x|null, slot)       -> Promise
     getLeaderboard()                   -> Promise<[{ name, win, mult }]>
     claimBonus() / bonusReadyAt() / topUp(n) / reset()   (optional, demo)
   ===================================================================== */
window.LUCKBIRR_CONFIG = {
  gameName: 'Tolo Birr', currency: 'Birr',
  startBalance: 0,
  chips: [10, 50, 100, 500],
  ladder: [10, 20, 30, 40, 50, 100, 150, 200, 300, 500, 1000, 2000, 5000, 10000],
  defaultBet: 100, minBet: 10, maxBet: 10000,
  autoOptions: [1.2, 1.5, 2, 3, 5, 10, 20, 50]
};
