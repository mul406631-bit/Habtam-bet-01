/* Sky Masters (UFO) - LIVE adapter. The server (live_engine_v1.py, game key "skymasters") owns the shared round clock, the hidden crash
   point, stake debit, cash-out and settlement. This file only polls /live/skymasters/crash-state and sends bet / cancel / cash-out.
   Contract = the original balloon adapter (on, getState, placeBet, cancelBet, cashOut, setAutoCashout). */
(function () {
  'use strict';
  var GK = 'skymasters', SLOT = 'A';
  var H = (function () { try { return window.parent && window.parent !== window ? window.parent.__skmHost || null : null; } catch (e) { return null; } })();
  var ev = {}, emit = function (e, d) { (ev[e] || []).forEach(function (f) { try { f(d); } catch (x) { console.error(x); } }); };
  var S = { st: null, off: 0, at: 0, key: '', balance: 0, bet: null, queued: null, auto: null, done: {}, seen: {}, sig: '', cashing: false, fails: 0, inited: false };
  var AV = [0, 1, 2, 3, 4, 6, 7, 8, 9];
  var round2 = function (n) { return Math.round(n * 100) / 100; };
  function msg(e) { return (e && e.message) || String(e || 'error'); }
  function srvNow() { return (Date.now() + S.off) / 1000; }
  function curRaw() { var st = S.st; if (!st || st.phase !== 'FLYING') return 1; return Math.exp(st.k * Math.max(0, srvNow() - st.flight_start)); }

  async function refreshBalance() { try { var b = await H.balance(); S.balance = b; emit('balance', { balance: b }); } catch (e) {} return S.balance; }

  function phaseEvt(st) {
    var fs = st.flight_start * 1000 - S.off;
    if (st.phase === 'BETTING') return { phase: 'waiting', roundId: st.draw_no, endsAt: fs };
    if (st.phase === 'FLYING') return { phase: 'flying', roundId: st.draw_no, startedAt: fs, k: st.k };
    return { phase: 'crashed', roundId: st.draw_no, multiplier: st.crash || 1, nextAt: Date.now() + st.seconds_left * 1000 };
  }
  function avatarOf(name) { var h = 0, i; for (i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0; return AV[h % AV.length]; }

  function syncPlayers(st) {
    var wins = (st.round_wins || []).filter(function (r) { return !r.me; });
    var sig = st.draw_no + '|' + st.players + '|' + wins.map(function (r) { return r.name + r.mult; }).join(',');
    if (sig === S.sig) return; S.sig = sig;
    emit('players', { count: st.players, players: wins.map(function (r) { return { avatar: avatarOf(r.name), name: r.name, target: Number(r.mult) }; }) });
    wins.forEach(function (r) { var k = st.draw_no + ':' + r.name + ':' + r.mult; if (!S.seen[k]) { S.seen[k] = 1; if (S.inited) emit('recent', { name: r.name, mult: Number(r.mult) }); } });
  }

  function sync(st, silent) {
    var key = st.draw_no + ':' + st.phase, changed = key !== S.key; S.key = key;
    if (changed && !silent) emit('phase', phaseEvt(st));
    var my = st.my && st.my[SLOT], cur = my && my.round_no === st.draw_no;
    if (cur && my.status === 'PENDING') {
      var first = !S.bet || S.bet.round !== st.draw_no;
      S.bet = { amount: Number(my.stake), auto: my.auto ? Number(my.auto) : null, round: st.draw_no, fired: S.bet && S.bet.round === st.draw_no ? S.bet.fired : false };
      if (first && !silent) emit('bet', { amount: S.bet.amount, auto: !!S.bet.auto, balance: S.balance });
    } else if (cur && !S.done[st.draw_no]) {
      if (my.status === 'WON' && Number(my.payout) > 0) { S.done[st.draw_no] = 1; var b0 = S.bet; S.bet = null;
        if (!silent) { refreshBalance().then(function () { emit('cashed', { amount: Number(my.stake), multiplier: Number(my.mult), win: Number(my.payout), balance: S.balance, auto: !!(my.auto && Number(my.auto) === Number(my.mult)) }); }); } }
      else if (my.status === 'LOST') { S.done[st.draw_no] = 1; S.bet = null;
        if (!silent) { emit('lost', { amount: Number(my.stake), multiplier: Number(st.crash || 0) }); refreshBalance(); } }
    }
    if (changed && st.phase === 'BETTING' && S.queued && !silent) placeQueued(st);
    syncPlayers(st);
  }

  async function placeQueued(st) {
    var q = S.queued; S.queued = null; if (!q) return;
    try { await send(q.amount, q.auto); } catch (e) { emit('error', { message: msg(e) }); }
  }
  async function send(amount, auto) {
    var body = { slot: SLOT, stake: amount }; if (auto) body.auto = auto;
    try { await H.api('/live/' + GK + '/crash-bet', { method: 'POST', json: body }); }
    catch (e) { var m = msg(e); if (/insufficient/i.test(m)) { var x = new Error('insufficient'); throw x; } throw e; }
    S.bet = { amount: amount, auto: auto || null, round: S.st ? S.st.draw_no : 0, fired: false };
    await refreshBalance(); emit('bet', { amount: amount, auto: !!auto, balance: S.balance });
  }

  async function poll() {
    var t0 = Date.now(), st;
    try { st = await H.api('/live/' + GK + '/crash-state'); }
    catch (e) { if (++S.fails === 3) emit('conn', { ok: false }); return; }
    if (S.fails >= 3) emit('conn', { ok: true }); S.fails = 0;
    S.off = st.server_time * 1000 - (t0 + Date.now()) / 2; S.at = Date.now(); S.st = st;
    sync(st, !S.inited);
  }
  function autoTick() {
    var st = S.st, b = S.bet; if (!st || !b || !b.auto || b.fired || st.phase !== 'FLYING' || S.cashing) return;
    // fire 0.5 s after the target is reached: the server then pays exactly the auto multiplier (and if we are late it settles the auto bet at the crash anyway)
    if (Math.exp(st.k * Math.max(0, srvNow() - 0.5 - st.flight_start)) >= b.auto) { b.fired = true; doCash(true).catch(function () {}); }
  }
  async function doCash(isAuto) {
    if (S.cashing) return; S.cashing = true;
    try {
      var r = await H.api('/live/' + GK + '/cashout', { method: 'POST', json: { slot: SLOT } }), b = S.bet || {}, draw = S.st ? S.st.draw_no : 0;
      S.done[draw] = 1; S.bet = null; await refreshBalance();
      emit('cashed', { amount: b.amount || 0, multiplier: Number(r.multiplier), win: Number(r.payout), balance: S.balance, auto: !!isAuto });
      return r;
    } catch (e) { var c = e && e.body && e.body.code; if (c === 'NOT_FLYING') throw new Error('crashed'); throw e; }
    finally { S.cashing = false; }
  }

  window.LuckBirrAdapter = {
    on: function (e, f) { (ev[e] = ev[e] || []).push(f); },
    getState: async function () {
      if (!H) throw new Error('NO_HOST');
      await refreshBalance(); await poll();
      for (var i = 0; i < 4 && !S.st; i++) { await new Promise(function (r) { setTimeout(r, 400); }); await poll(); }
      var st = S.st; if (!st) throw new Error('offline');
      if (st.enabled === false) throw new Error('disabled');
      var ph = phaseEvt(st), my = st.my && st.my[SLOT], cur = my && my.round_no === st.draw_no;
      S.inited = true; var loop = setInterval(poll, 450); setInterval(autoTick, 100); setInterval(refreshBalance, 8000); void loop;
      return { balance: S.balance, history: (st.last || []).slice().reverse(), phase: ph.phase, roundId: st.draw_no, startedAt: ph.startedAt || 0, endsAt: ph.endsAt || 0, k: st.k,
        crash: ph.multiplier || 1, nextAt: ph.nextAt || 0, players: [], myBet: cur && my.status === 'PENDING' ? { amount: Number(my.stake), auto: my.auto ? Number(my.auto) : null } : null,
        cashed: cur && my.status === 'WON' && Number(my.payout) > 0 ? { amount: Number(my.stake), multiplier: Number(my.mult), win: Number(my.payout) } : null, count: st.players };
    },
    placeBet: async function (amount, auto) {
      var st = S.st; if (!st) throw new Error('offline'); amount = round2(amount); auto = auto ? round2(auto) : null;
      var left = st.seconds_left - (Date.now() - S.at) / 1000;
      if (st.phase === 'BETTING' && left > 1.2) {
        try { await send(amount, auto); return { status: 'placed', balance: S.balance }; }
        catch (e) { if (e && e.body && e.body.code === 'CLOSED') { /* window just closed -> next round */ } else { throw e; } }
      }
      S.queued = { amount: amount, auto: auto }; return { status: 'queued', balance: S.balance };
    },
    cancelBet: async function () {
      if (S.queued) { S.queued = null; return { balance: S.balance }; }
      await H.api('/live/' + GK + '/crash-cancel', { method: 'POST', json: { slot: SLOT } });
      S.bet = null; await refreshBalance(); return { balance: S.balance };
    },
    cashOut: function () { return doCash(false); },
    setAutoCashout: async function (x) { S.auto = x || null; },
    getLeaderboard: async function () {
      var st = S.st; if (!st) { try { await poll(); st = S.st; } catch (e) {} }
      return ((st && st.round_wins) || []).map(function (r) { return { name: r.me ? 'You' : r.name, mult: Number(r.mult) || 0, win: Number(r.payout) || 0 }; })
        .sort(function (a, b) { return b.mult - a.mult; }).slice(0, 10);
    },
    host: H
  };
})();
