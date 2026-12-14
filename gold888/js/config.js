/* =====================================================================
   Gold 888 — configuration + backend adapter  (REAL betting)
   ---------------------------------------------------------------------
   Nothing here decides an outcome. The stage runs inside Tolo Birr (kdm_gold888.js) and every spin is a normal server round on
   /games/slot_03/round/start + /action (server RNG, house edge, wallet, history, provably fair). The host hands the stage:
     boot    { playerName, bets[], defaultBet, maxBet, table[], strip[], rtp, maxPayout }   (table/strip/rtp = what the server really pays)
     balance() -> { balance }
     spin(bet) -> { grid:[[sym],[sym],[sym]], wins:[{line,symbol,count,amount,cells}], win, balance }   (win = the server payout)
     openWallet(), exit(page)
   Opened outside Tolo Birr there is no host, so the stage shows a notice instead of any demo play.
   ===================================================================== */
(function () {
  'use strict';
  var H = null;
  try { H = window.parent && window.parent !== window && window.parent.__g8Host; } catch (e) {}
  if (!H || !H.boot) {
    document.addEventListener('DOMContentLoaded', function () {
      document.body.innerHTML = '<div style="color:#ffe9a0;font:700 20px/1.4 Montserrat,Arial,sans-serif;text-align:center;padding:40px">Gold 888 plays inside Tolo Birr.<br>Open it from the game lobby.</div>';
    });
    return;
  }
  var B = H.boot, IMG = {
    eight: 'assets/img/sym_eight.png', seven: 'assets/img/sym_seven.png', trophy: 'assets/img/sym_trophy.png', crown: 'assets/img/sym_crown.svg',
    gemR: 'assets/img/sym_gemR.png', gemB: 'assets/img/sym_gemB.png', ball: 'assets/img/sym_ball.png', coin: 'assets/img/sym_coin.svg'
  };
  var table = B.table || [], symbols = [], pairs = { two_eights: 0, two_coins: 0 };
  table.forEach(function (r) {
    if (r.kind === 'three') symbols.push({ id: r.symbol, name: r.label, img: IMG[r.symbol], mult: r.multiplier });
    else pairs[r.kind] = r.multiplier;
  });
  window.GOLD_CONFIG = {
    gameName: 'Gold 888',
    playerName: B.playerName || 'Player',
    currency: 'Br',
    bets: B.bets, defaultBet: B.defaultBet, maxBet: B.maxBet,
    cols: 3, rows: 1,
    symbols: symbols,                       // high -> low, mult = real 3-in-a-row multiplier (house edge already applied)
    pairs: pairs,                           // two Golden 8s from the left / exactly two Gold Coins
    strip: B.strip || [],                   // the server's reel strip (only used to fill the blur while the reels spin)
    rtp: B.rtp, maxPayout: B.maxPayout || 0
  };
  window.GoldAdapter = {
    getBalance: function () { return H.balance(); },
    spin: function (bet) { return H.spin(bet); },
    openWallet: function () { return H.openWallet(); },
    exit: function (page) { return H.exit(page); }
  };
})();
