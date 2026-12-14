/* Pinko (Tolo Birr) - REAL-MONEY bridge. This frame never decides a slot, a multiplier, a payout or the balance.
 * Every drop is ONE normal server round (kdm_pinko_live.js -> /api/games/plinko/round/start + /action, risk "pinko", rows 10, realtime_engine_v3.py).
 * The server flips 10 fair 50/50 pegs, takes the stake, applies the disclosed house edge and pays; this file only hands the server's result to the animation.
 * The frame is opened by the app (window.parent.__pkHost). Opened on its own it has no wallet and refuses to run - there is no demo money here. */
(function () {
  const H = (() => { try { return window.parent && window.parent !== window && window.parent.__pkHost || null; } catch (e) { return null; } })();
  const B = (H && H.boot) || {};
  const r2 = n => Math.round(n * 100) / 100;
  const min = Number(B.min) > 0 ? Number(B.min) : 1, max = Number(B.max) >= min ? Number(B.max) : 10000;
  const table = Array.isArray(B.table) && B.table.length === 11 && B.table.every(m => isFinite(Number(m))) ? B.table.map(Number) : null;
  /* bet steps for the - / + buttons: the smallest allowed stake, the round numbers in between, the largest allowed stake */
  const ladder = [min].concat([10, 20, 50, 100, 200, 500, 1000, 2000, 5000].filter(v => v > min && v < max), max).filter((v, i, a) => a.indexOf(v) === i);
  const CONFIG = {
    mults: table || [], rows: 10, ladder, minBet: min, maxBet: max, defaultBet: Math.min(max, Math.max(min, 10)), currency: 'ETB', autoOptions: [0, 10, 25, 50, 100],
    edge: B.edge != null && isFinite(Number(B.edge)) ? Number(B.edge) : 0.15, ready: !!(H && table)
  };
  window.PINKO_CONFIG = CONFIG;
  const need = () => { if (!H) throw new Error('no-host'); return H; };
  window.PinkoAdapter = {
    /* the live wallet from the server */
    async balance() { const b = await need().balance(); return Number(b.balance) || 0; },
    async getState() { const bal = await this.balance(); let rounds = []; try { rounds = (await need().history()).rounds || []; } catch (e) {} return { balance: bal, config: CONFIG, history: rounds.slice(0, 5).reverse() }; },
    /* -> { slot, mult, win, path:[0|1 x10] (1 = right; sum(path) === slot), bet, round_code, commit, seed } - all straight from the server */
    async drop(bet) {
      const r = await need().play({ stake: r2(bet) });
      return { slot: r.slot, mult: r.mult, win: r.payout, path: r.path, bet: r2(bet), round_code: r.round_code, commit: r.commit, seed: r.seed };
    },
    async getLeaderboard() { return (await need().history()).ranking || []; },
    async getRounds() { return (await need().history()).rounds || []; },
    openWallet() { need().openWallet(); },
    exit() { need().exit('lobby'); }
  };
})();
