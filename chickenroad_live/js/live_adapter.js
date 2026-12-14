/* Tolo Birr - Chicken Road LIVE adapter. The server owns the wallet, every hop roll and the payout (game key "chicken"). */
(function () {
  'use strict';
  var KEY = 'chicken', C = window.CHICKEN_CONFIG, M = C.mults;
  var H = null; try { H = (window.parent && window.parent !== window) ? window.parent.__crHost || null : null; } catch (e) {}
  var S = { balance: 0, level: C.defaultLevel, round: null, auto: 0, history: [] }, LS = {};
  function emit(e, d) { (LS[e] || []).forEach(function (f) { try { f(d); } catch (x) { console.error(x); } }); }
  function api(path, opt) { if (!H || !H.api) return Promise.reject(new Error('Open this game from the Tolo Birr app')); return H.api(path, opt); }
  function msg(e) { return (e && e.message) ? String(e.message) : String(e); }
  function seed() { var a = new Uint8Array(16); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.random() * 256; }); return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function top() { return M[M.length - 1]; }
  function autoOpts() { var o = [0]; [1.5, 2, 3, 5, 10, 20, 50, 100].forEach(function (v) { if (v <= top() + 1e-9) o.push(v); }); C.autoOptions.length = 0; o.forEach(function (v) { C.autoOptions.push(v); }); }
  function calc(lv) { var p = C.levels[lv] || C.levels.medium; for (var i = 0; i < M.length; i++) M[i] = Math.round(C.rtp / Math.pow(p, i + 1) * 100) / 100; autoOpts(); }
  function applyMults(a) { if (a && a.length === M.length) { for (var i = 0; i < M.length; i++) M[i] = Number(a[i]); autoOpts(); } }
  function balance() { return (H && H.balance ? H.balance() : Promise.resolve(S.balance)).then(function (b) { S.balance = Number(b) || 0; emit('balance', { balance: S.balance }); return S.balance; }); }
  function hist(bet, mult, win, step) { S.history.push({ t: Date.now(), bet: bet, mult: mult, win: win, step: step }); if (S.history.length > 50) S.history.shift(); emit('settled', {}); }
  function adopt(d) {
    var st = d.state || {}, inp = st.input || {};
    if (inp.difficulty && C.levels[inp.difficulty]) S.level = inp.difficulty;
    calc(S.level); applyMults(st.multipliers);
    S.round = { id: d.round_id || d.id, stake: Number(d.stake) || 0, step: Number(st.progress) || 0 };
  }
  function resync() {
    return api('/games/' + KEY + '/active').then(function (d) { if (d && d.round_id && d.status === 'ACTIVE') adopt(d); else S.round = null; }).catch(function () {});
  }
  var A = {
    host: H,
    on: function (e, f) { (LS[e] = LS[e] || []).push(f); },
    getLevel: function () { return S.level; },
    setLevel: function (lv) { if (!C.levels[lv] || S.round) return; S.level = lv; calc(lv); try { sessionStorage.setItem('cr_level', lv); } catch (e) {} },
    setAuto: function (v) { S.auto = Number(v) || 0; },
    getState: function () {
      try { var l = sessionStorage.getItem('cr_level'); if (l && C.levels[l]) S.level = l; } catch (e) {}
      calc(S.level);
      return balance().then(resync).then(function () { return { balance: S.balance, history: S.history.slice(), active: !!S.round, step: S.round ? S.round.step : 0, bet: S.round ? S.round.stake : 0 }; });
    },
    placeBet: function (amount, auto) {
      if (S.round) return Promise.reject(new Error('A round is already open'));
      return api('/games/' + KEY + '/round/start', { method: 'POST', json: { stake: amount, difficulty: S.level, client_seed: seed() } }).then(function (r) {
        S.round = { id: r.round_id, stake: Number(amount), step: 0 }; S.auto = Number(auto) || 0; applyMults(r.state && r.state.multipliers);
        return balance().then(function () { return { balance: S.balance }; });
      }, function (e) { throw new Error(/insufficient|balance/i.test(msg(e)) ? 'insufficient' : msg(e)); });
    },
    step: function () {
      var R = S.round; if (!R) return Promise.reject(new Error('closed'));
      return api('/games/' + KEY + '/round/' + R.id + '/action', { method: 'POST', json: { action: 'step' } }).then(function (a) {
        var prev = R.step;
        if (a.status === 'ACTIVE') {
          R.step = Number(a.progress) || prev + 1; var m = M[R.step - 1], res = { safe: true, step: R.step, multiplier: m, final: false };
          if (S.auto > 0 && m >= S.auto - 1e-9) return A.cashOut().then(function (c) { res.cashed = c; res.auto = true; return res; });
          return res;
        }
        if (a.status === 'LOST') { S.round = null; hist(R.stake, 0, 0, prev + 1); return balance().then(function () { return { safe: false, step: prev + 1, bet: R.stake, balance: S.balance }; }); }
        if (a.status === 'WON') {
          var step = Number(a.progress) || M.length, win = Number(a.payout) || 0, m2 = M[step - 1]; S.round = null; hist(R.stake, m2, win, step);
          return balance().then(function () { return { safe: true, step: step, multiplier: m2, final: true, cashed: { win: win, multiplier: m2, balance: S.balance, bet: R.stake } }; });
        }
        return resync().then(function () { throw new Error('closed'); });
      }, function (e) { return resync().then(function () { if (!S.round) throw new Error('closed'); throw e; }); });
    },
    cashOut: function () {
      var R = S.round; if (!R || R.step < 1) return Promise.reject(new Error('Hop at least once before cashing out'));
      return api('/games/' + KEY + '/round/' + R.id + '/action', { method: 'POST', json: { action: 'cashout' } }).then(function (a) {
        if (a.status !== 'WON') return resync().then(function () { throw new Error('Cash out failed'); });
        var win = Number(a.payout) || 0, m = (a.outcome && Number(a.outcome.multiplier)) || M[R.step - 1];
        S.round = null; hist(R.stake, m, win, R.step);
        return balance().then(function () { return { win: win, multiplier: m, balance: S.balance, bet: R.stake }; });
      });
    },
    getRecentWins: function () {
      return api('/wins/recent').then(function (d) { return (d.wins || []).map(function (x) { return { name: String(x.name || 'Player'), win: Number(x.amount) || 0, mult: Number(x.multiplier) || 0, game: x.game_name || '' }; }); });
    },
    getLeaderboard: function () { return A.getRecentWins(); },
    getHistory: function () { return S.history.slice().reverse(); }
  };
  window.ChickenAdapter = A;
})();
