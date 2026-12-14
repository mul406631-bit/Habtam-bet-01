/* Baccarat Live (new design) - REAL betting adapter. No demo wallet, no local dice: the server (realtime_engine_v3.py, game key "baccarat")
   shuffles 8 decks, deals, draws the third cards by Punto Banco rules, takes the stake and pays every side. This file only talks to the
   host bridge (window.parent.__bcHost, set by kdm_baccarat_live.js) and returns what the server decided. Same contract as the design adapter. */
(function () {
  'use strict';
  function host() { try { return window.parent && window.parent !== window ? window.parent.__bcHost || null : null; } catch (e) { return null; } }
  var H = host(), L = (H && H.limits) || {};
  var min = Number(L.min) > 0 ? Number(L.min) : 1, max = Number(L.max) > 0 ? Number(L.max) : 10000, edge = L.edge != null ? Number(L.edge) : 0.05;
  var r2 = function (n) { return Math.round(n * 100) / 100; };
  /* disclosed payouts: nominal return multiple x per-bet scale, so every side lands on exactly RTP = 1 - edge (same maths as casino_cards.bacc_scale) */
  var W = { player: 0.4462466093, banker: 0.4585974226, tie: 0.0951559680 }, M = { player: 2.0, banker: 1.95, tie: 9.0 };
  function scale(k) { var t = k === 'tie' ? 0 : W.tie; return Math.max(0, (1 - edge - t) / (W[k] * M[k])); }
  var base = [10, 25, 50, 100, 500].filter(function (v) { return v >= min && v <= max; });
  if (!base.length) base = [Math.max(min, 1)];
  var ladder = [10, 25, 50, 100, 200, 500, 1000, 2000, 5000, 10000].filter(function (v) { return v >= min && v <= max; });
  if (!ladder.length) ladder = [min];
  var CONFIG = { chips: [10, 25, 50, 100, 500], ladder: ladder, minBet: min, maxBet: max, defaultBet: Math.max(min, Math.min(50, max)), currency: 'ETB',
    payouts: { player: r2(M.player * scale('player')), banker: r2(M.banker * scale('banker')), tie: r2(M.tie * scale('tie')) } };
  window.BACCARAT_CONFIG = CONFIG;

  var L2 = {}, emit = function (n, d) { (L2[n] || []).forEach(function (f) { try { f(d); } catch (e) { console.error(e); } }); };
  var S = { balance: 0, rounds: [], hist: [] };
  var W2L = { player: 'P', banker: 'B', tie: 'T' };
  var card = function (c) { return { r: (c % 13) + 1, s: Math.floor(c / 13) % 4 }; };
  var seed = function () { var a = new Uint8Array(16); (window.crypto || window.parent.crypto).getRandomValues(a); return Array.prototype.map.call(a, function (b) { return b.toString(16).padStart(2, '0'); }).join(''); };
  function msg(e) { return (e && e.message) || String(e || 'error'); }
  async function refreshBalance() { try { var p = await H.profile(); S.balance = Number(p.balance) || 0; emit('balance', { balance: S.balance }); } catch (e) {} return S.balance; }
  function roundFrom(it) {
    var o = it.outcome || {}, w = W2L[o.winner] || 'T', st = Number(it.stake) || 0, pay = Number(it.payout) || 0;
    return { t: Date.parse(String(it.created_at || '').replace(' ', 'T') + 'Z') || Date.now(), w: w, pt: Number(o.player_total) || 0, bt: Number(o.banker_total) || 0, stake: st, ret: pay };
  }
  async function play(roundId) { return H.api('/games/baccarat/round/' + roundId + '/action', { method: 'POST', json: { action: 'play' } }); }

  window.BaccaratAdapter = {
    on: function (n, f) { (L2[n] = L2[n] || []).push(f); },
    getState: async function () {
      if (!H) throw new Error('NO_HOST');
      await refreshBalance();
      try { var r = await H.api('/games/baccarat/recent-results?limit=78'); S.hist = (r.results || []).map(function (w) { return W2L[w]; }); } catch (e) { S.hist = []; }
      try { var h = await H.api('/games/baccarat/history?limit=30'); S.rounds = (h.items || []).filter(function (i) { return i.outcome && i.outcome.winner; }).map(roundFrom).reverse(); } catch (e) { S.rounds = []; }
      setInterval(refreshBalance, 15000);
      return { balance: S.balance, history: S.hist.slice(), config: CONFIG };
    },
    /* bets = {player, banker, tie}; one server coup, every side paid on its own */
    deal: async function (bets) {
      var b = {}, stake = 0;
      ['player', 'banker', 'tie'].forEach(function (k) { var v = r2(+bets[k] || 0); if (v > 0) { b[k] = v; stake += v; } });
      stake = r2(stake); if (stake <= 0) throw new Error('no-bets');
      if (stake > S.balance + 0.001) throw new Error('insufficient');
      if (stake < min) throw new Error('min:' + min);
      if (stake > max) throw new Error('max:' + max);
      var st, act;
      try { st = await H.api('/games/baccarat/round/start', { method: 'POST', json: { stake: stake, bets: b, client_seed: seed() } }); }
      catch (e) {
        if (e && e.body && e.body.round_id && /active round/i.test(msg(e))) { try { await play(e.body.round_id); } catch (_) {} await refreshBalance(); throw new Error('recovered'); }
        if (/insufficient/i.test(msg(e))) throw new Error('insufficient'); throw e;
      }
      try { act = await play(st.round_id); }
      catch (e) { try { var s2 = await H.api('/games/baccarat/round/' + st.round_id + '/state'); if (s2 && s2.outcome && s2.outcome.winner) act = { payout: s2.outcome.payout, outcome: s2.outcome, status: s2.status }; } catch (_) {} if (!act) { await refreshBalance(); throw e; } }
      var o = act.outcome || {}, pay = r2(Number(act.payout != null ? act.payout : o.payout) || 0), w = W2L[o.winner];
      await refreshBalance();
      var res = { player: (o.player || []).map(card), banker: (o.banker || []).map(card), pt: Number(o.player_total), bt: Number(o.banker_total), winner: w, bets: b, stake: stake, payout: pay, net: r2(pay - stake), per: o.per || {}, balance: S.balance };
      S.hist.push(w); if (S.hist.length > 400) S.hist.shift();
      S.rounds.push({ t: Date.now(), w: w, pt: res.pt, bt: res.bt, stake: stake, ret: pay }); if (S.rounds.length > 60) S.rounds.shift();
      return res;
    },
    getLeaderboard: async function () { var r = await H.api('/leaderboard/weekly'); return (r.top || []).map(function (x) { return { name: x.is_me ? 'ME' : x.name, win: Number(x.won) || 0 }; }); },
    getRounds: function () { return S.rounds.slice(-30); },
    openWallet: function () { if (H) H.openWallet(); }, exit: function (p) { if (H) H.exit(p); }, host: H
  };
})();
