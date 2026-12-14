/* Jet (new design) <-> Tolo Birr server adapter. Runs inside the same-origin frame and talks to the live engine via the parent's apiFetch:
     GET  /live/jet/crash-state     POST /live/jet/crash-bet {slot, stake, auto}
     POST /live/jet/crash-cancel {slot}  (refund, only while betting is open)     POST /live/jet/cashout {slot}
   The server owns the clock, the hidden crash point, auto cash-out, settlement and the wallet. This file only maps server state to the
   events the UI expects. It never decides an outcome and never changes a balance. One bet slot ("A") is used. */
(function () {
  "use strict";
  var GK = "jet", SLOT = "A", P = window.parent, ev = {};
  var S = { st: null, off: 0, balance: 0, real: 0, pend: 0, pendRound: 0, key: "", waitRound: 0, crashAt: 0, betRound: 0, doneRound: 0, lostRound: 0,
            queued: null, busy: false, seeded: false, wasHidden: false, balAt: 0, seen: {}, hist: [], ready: null, timer: 0, gapShown: false, lim: "" };
  var emit = function (e, d) { (ev[e] || []).forEach(function (f) { try { f(d); } catch (x) { console.error(x); } }); };
  var r2 = function (n) { return Math.round(Number(n || 0) * 100) / 100; };
  var api = function (p, o) { return P.apiFetch(p, o); };
  var BASE = null;                                                   // the design's own ladder / chips, filtered again on every limits change
  var fail = function (e) { var m = String((e && e.message) || e || ""); if (/insufficient|balance/i.test(m)) return new Error("insufficient"); return e instanceof Error ? e : new Error(m); };

  async function refreshBalance() {
    try { var p = await api("/profile"); S.real = r2(p.balance); } catch (_) {}
    S.balance = r2(S.real + S.pend);                                  // S.pend = an auto cash-out already guaranteed but not yet credited by the settler
    try { if (typeof P.refreshBalance === "function") P.refreshBalance(); } catch (_) {}
    return S.balance;
  }

  function applyLimits(st) {
    var c = window.JET_CONFIG; if (!c || !st || !st.min_stake || !st.max_stake) return;      // adapter.js loads before config.js: wait until the config exists
    if (!BASE) BASE = { ladder: (c.ladder || []).slice(), chips: (c.chips || []).slice() };
    var lo = Number(st.min_stake), hi = Number(st.max_stake), sig = lo + ":" + hi;
    c.minBet = lo; c.maxBet = hi;
    var lad = BASE.ladder.filter(function (x) { return x >= lo && x <= hi; });
    if (!lad.length) lad = [lo]; if (lad[0] > lo) lad.unshift(lo); c.ladder = lad;
    var ch = BASE.chips.filter(function (x) { return x >= lo && x <= hi; }); c.chips = ch.length ? ch : [lo];
    if (c.defaultBet < lo) c.defaultBet = lo; if (c.defaultBet > hi) c.defaultBet = hi;
    if (sig !== S.lim) { S.lim = sig; if (S.seeded) emit("limits", { min: lo, max: hi }); }
  }

  // idle time after a crash is shown as "next round in ..." (countdown to the next take-off); a bet placed then is queued for the next betting window
  function gapEnds(st) { return Date.now() + (st.seconds_left + st.bet_sec) * 1000; }

  async function poll() {
    if (!window.JET_CONFIG) return;                                                           // config.js loads right after this file
    if (document.hidden || (window.frameElement && window.frameElement.getClientRects().length === 0)) { S.wasHidden = true; return; }   // hidden (another page is open) pauses polling; a fullscreen frame (offsetParent null) keeps running
    if (S.seeded && (S.wasHidden || Date.now() - S.balAt > 8000)) {                           // the wallet may have changed elsewhere (deposit / withdraw): re-read it when the frame is shown again and every few seconds
      S.wasHidden = false; S.balAt = Date.now(); refreshBalance().then(function (b) { emit("balance", { balance: b }); });
    }
    try {
      var st = await api("/live/" + GK + "/crash-state");
      S.off = st.server_time * 1000 - Date.now(); S.st = st; applyLimits(st);
      if (!S.seeded) {
        S.seeded = true; S.hist = (st.last || []).slice().reverse();
        (st.top || []).forEach(function (r) { S.seen[r.name + r.mult + r.payout] = 1; });
        await refreshBalance(); S.balAt = Date.now(); if (S.ready) { S.ready(); S.ready = null; }
      }
      onState(st);
    } catch (e) { /* transient network error: keep the last state, try again on the next tick */ }
  }

  function mine(st) { var my = st.my && st.my[SLOT]; return my && my.round_no === st.draw_no ? my : null; }

  function onState(st) {
    var key = st.draw_no + ":" + st.phase, now = Date.now();
    if (key !== S.key) {
      S.key = key;
      if (st.phase === "BETTING") {
        if (S.waitRound !== st.draw_no) emit("phase", { phase: "waiting", betting: true, roundId: st.draw_no, endsAt: now + st.seconds_left * 1000, total: st.bet_sec * 1000 });
        S.gapShown = false;
      } else if (st.phase === "FLYING") { S.gapShown = false; emit("phase", { phase: "flying", roundId: st.draw_no, startedAt: st.flight_start * 1000 - S.off, k: st.k }); }
      else { S.gapShown = false; S.crashAt = now; S.hist.push(st.crash); S.hist = S.hist.slice(-60); emit("phase", { phase: "crashed", roundId: st.draw_no, multiplier: st.crash }); }
    }
    if (st.phase === "CRASHED" && !S.gapShown && S.crashAt && now - S.crashAt > 3500) {      // after the crash animation: count down to the next take-off
      S.gapShown = true; S.waitRound = st.draw_no + 1; var tot = (st.seconds_left + st.bet_sec) * 1000;
      emit("phase", { phase: "waiting", betting: false, roundId: st.draw_no + 1, endsAt: gapEnds(st), total: tot });
    }
    var my = mine(st);
    if (my && st.draw_no !== S.betRound && my.status === "PENDING") { S.betRound = st.draw_no; emit("bet", { amount: my.stake, auto: my.auto || null, balance: S.balance }); }
    // auto cash-out: the moment the SERVER-reported multiplier has reached my target the win is certain (crash > multiplier >= auto), so show it now;
    // the settler credits the wallet when the round ends and `pend` keeps the shown balance consistent until then
    if (my && my.status === "PENDING" && my.auto && st.phase === "FLYING" && Number(st.multiplier) >= Number(my.auto) && S.doneRound !== st.draw_no) {
      S.doneRound = st.draw_no; S.betRound = st.draw_no; var win = r2(my.stake * my.auto); S.pend = win; S.pendRound = st.draw_no; S.balance = r2(S.real + S.pend);
      emit("cashed", { amount: my.stake, multiplier: Number(my.auto), win: win, balance: S.balance, auto: true });
    }
    if (my && my.status === "WON" && S.pendRound === st.draw_no && S.pend) {                  // settled: the wallet now holds the money
      S.pend = 0; S.pendRound = 0; refreshBalance().then(function (b) { emit("balance", { balance: b }); });
    } else if (my && my.status === "WON" && S.doneRound !== st.draw_no) {                     // page opened after the auto cash-out, or missed the flight
      S.doneRound = st.draw_no; S.betRound = st.draw_no;
      refreshBalance().then(function (b) { emit("cashed", { amount: my.stake, multiplier: Number(my.mult), win: r2(my.payout), balance: b, auto: true }); });
    }
    if (my && my.status !== "PENDING" && my.status !== "WON" && S.lostRound !== st.draw_no) {
      S.lostRound = st.draw_no; S.betRound = st.draw_no; refreshBalance().then(function (b) { emit("balance", { balance: b }); });
      emit("lost", { amount: my.stake, multiplier: st.crash || 1 });
    }
    if (S.queued && st.phase === "BETTING" && st.seconds_left > 2 && !my && !S.busy) fireQueued();   // queued bet goes out as soon as betting opens
    (st.top || []).forEach(function (r) { var k = r.name + r.mult + r.payout; if (!S.seen[k]) { S.seen[k] = 1; emit("recent", { name: String(r.name || ""), mult: Number(r.mult) }); } });
    emit("online", { count: st.players || 0 });
  }

  async function fireQueued() {
    var q = S.queued; S.queued = null; S.busy = true;
    try {
      var body = { slot: SLOT, stake: q.amount }; if (q.auto) body.auto = q.auto;
      await api("/live/" + GK + "/crash-bet", { method: "POST", json: body });
      S.betRound = S.st.draw_no; await refreshBalance();
      emit("bet", { amount: q.amount, auto: q.auto || null, balance: S.balance });
    } catch (e) { emit("queuefail", { message: fail(e).message }); emit("balance", { balance: await refreshBalance() }); }
    S.busy = false;
  }

  window.JetAdapter = {
    live: true,
    on: function (e, f) { (ev[e] = ev[e] || []).push(f); },
    getState: function () {
      return new Promise(function (res) {
        var done = function () {
          var st = S.st || {}; S.key = ""; S.gapShown = false;               // the next tick re-emits the current phase to the freshly bound UI
          res({ balance: S.balance, history: S.hist.slice(), phase: st.phase === "FLYING" ? "flying" : st.phase === "CRASHED" ? "crashed" : "waiting", roundId: st.draw_no,
                startedAt: st.flight_start ? st.flight_start * 1000 - S.off : 0, endsAt: Date.now() + (st.seconds_left || 0) * 1000, total: (st.bet_sec || 15) * 1000, k: st.k, online: st.players || 0 });
        };
        if (S.seeded) done(); else S.ready = done;
      });
    },
    placeBet: async function (amount, auto) {
      amount = r2(amount); var st = S.st; if (!st) throw new Error("Connecting...");
      if (amount > S.balance) throw new Error("insufficient");
      if (S.busy) throw new Error("Please wait...");
      if (st.phase === "BETTING" && st.seconds_left > 1.5 && !mine(st)) {
        var body = { slot: SLOT, stake: amount }; if (auto) body.auto = auto;
        S.busy = true;
        try { await api("/live/" + GK + "/crash-bet", { method: "POST", json: body }); } catch (e) { S.busy = false; throw fail(e); }
        S.busy = false; S.betRound = st.draw_no; S.queued = null; await refreshBalance();
        return { status: "placed", balance: S.balance };
      }
      S.queued = { amount: amount, auto: auto || null };                       // betting is closed: the stake is taken only when the next round opens
      return { status: "queued", balance: S.balance };
    },
    cancelBet: async function () {
      if (S.queued) { S.queued = null; return { balance: S.balance }; }
      var st = S.st; if (!st || st.phase !== "BETTING" || !mine(st)) throw new Error("Bet is locked in for this round");
      try { await api("/live/" + GK + "/crash-cancel", { method: "POST", json: { slot: SLOT } }); } catch (e) { throw fail(e); }
      S.betRound = 0; await refreshBalance();
      return { balance: S.balance };
    },
    cashOut: async function () {
      var st = S.st; if (!st || st.phase !== "FLYING") throw new Error("crashed");
      S.doneRound = st.draw_no;
      try {
        var r = await api("/live/" + GK + "/cashout", { method: "POST", json: { slot: SLOT } });
        var b = await refreshBalance(), m = Number(r.multiplier), w = r2(r.payout);
        emit("cashed", { amount: r2(w / m), multiplier: m, win: w, balance: b, auto: false });
        return { multiplier: m, win: w, balance: b };
      } catch (e) { S.doneRound = 0; var msg = String((e && e.message) || ""); throw /not flying|NOT_FLYING/i.test(msg) ? new Error("crashed") : fail(e); }
    },
    setAutoCashout: function () { return Promise.resolve(); },                  // the auto target is fixed when the bet is placed (server settles it)
    openWallet: function () { try { P.__jtHost && P.__jtHost.openWallet(); } catch (_) {} },
    exit: function (page) { try { P.__jtHost && P.__jtHost.exit(page); } catch (_) {} }
  };

  S.timer = setInterval(poll, 350); poll();
  window.addEventListener("pagehide", function () { clearInterval(S.timer); });
})();
