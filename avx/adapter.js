/* Aviator (Tolo Birr red-plane design, 2 bet panels) <-> KDM server adapter.
   Runs inside the iframe (same origin) and talks to the live engine through the parent page's apiFetch:
     GET  /live/aviator/crash-state
     POST /live/aviator/crash-bet    {slot:"A"|"B", stake, auto?}
     POST /live/aviator/cashout      {slot}
     POST /live/aviator/crash-cancel {slot}      (only while betting is open; refunds the stake)
   The server owns the clock, the hidden crash point, auto cash-out, settlement and the wallet. This file only maps server
   state to the events the UI expects. Nothing here decides an outcome or changes a balance.
   UI slot 0 -> server slot "A", UI slot 1 -> server slot "B". */
(function () {
  "use strict";
  var GK = "aviator", SL = ["A", "B"], P = window.parent, ev = {};
  var S = {
    st: null, off: 0, balance: 0, key: "", seeded: false, ready: null, timer: 0, polling: false, actAt: 0, seen: {}, hist: [],
    slot: [{ betRound: 0, doneRound: 0, lostRound: 0, queued: null, busy: false }, { betRound: 0, doneRound: 0, lostRound: 0, queued: null, busy: false }]
  };
  var emit = function (e, d) { (ev[e] || []).forEach(function (f) { try { f(d); } catch (x) { console.error(x); } }); };
  var r2 = function (n) { return Math.round(Number(n || 0) * 100) / 100; };
  var api = function (p, o) { return P.apiFetch(p, o); };
  var CFG = function () { return window.LUCKBIRR_CONFIG || {}; };
  var msg = function (e, d) { var m = e && e.message ? String(e.message) : ""; return m || d; };

  async function refreshBalance() {
    try { var p = await api("/profile"); S.balance = r2(p.balance); } catch (_) {}
    try { if (typeof P.refreshBalance === "function") P.refreshBalance(); } catch (_) {}
    return S.balance;
  }

  function applyLimits(st) {
    var c = CFG(); if (!st) return;
    if (st.min_stake) c.minBet = Number(st.min_stake);
    if (st.max_stake) c.maxBet = Number(st.max_stake);
    if (c.defaultBet < c.minBet) c.defaultBet = c.minBet;
    if (c.defaultBet > c.maxBet) c.defaultBet = c.maxBet;
  }

  var phaseOf = function (p) { return p === "BETTING" ? "waiting" : p === "FLYING" ? "flying" : "crashed"; };
  var mine = function (st, i) { var my = st.my && st.my[SL[i]]; return my && my.round_no === st.draw_no ? my : null; };

  async function poll() {
    if (S.polling) return;
    if (document.hidden || (window.frameElement && window.frameElement.offsetParent === null)) return;
    S.polling = true;
    var t0 = Date.now();
    try {
      var st = await api("/live/" + GK + "/crash-state");
      if (t0 < S.actAt) return;                                         // an action finished while this request was in flight: its answer may be stale
      S.off = st.server_time * 1000 - Date.now(); S.st = st; applyLimits(st);
      if (!S.seeded) {
        S.seeded = true; S.hist = (st.last || []).slice().reverse();
        (st.top || []).forEach(function (r) { S.seen[r.name + r.mult + r.payout] = 1; });
        await refreshBalance();
        if (S.ready) { S.ready(); S.ready = null; }
      }
      onState(st);
    } catch (e) { /* transient network error: keep the last state, try again on the next tick */ }
    finally { S.polling = false; }
  }

  function onState(st) {
    var key = st.draw_no + ":" + st.phase;
    if (key !== S.key) {
      S.key = key;
      if (st.phase === "BETTING") emit("phase", { phase: "waiting", roundId: st.draw_no, endsAt: Date.now() + st.seconds_left * 1000 });
      else if (st.phase === "FLYING") emit("phase", { phase: "flying", roundId: st.draw_no, startedAt: st.flight_start * 1000 - S.off, k: st.k });
      else { S.hist.push(st.crash); S.hist = S.hist.slice(-60); emit("phase", { phase: "crashed", roundId: st.draw_no, multiplier: st.crash }); }
    }
    [0, 1].forEach(function (i) {
      var s = S.slot[i], my = mine(st, i);
      if (my && my.status === "PENDING" && s.betRound !== st.draw_no) {          // a bet that is live this round (placed here, in another tab, or before a reload)
        s.betRound = st.draw_no; emit("bet", { slot: i, amount: my.stake, auto: my.auto || null, balance: S.balance });
      }
      if (my && my.status === "WON" && s.doneRound !== st.draw_no) {              // server-side auto cash-out (a manual one marks doneRound first)
        s.doneRound = st.draw_no; s.betRound = st.draw_no;
        refreshBalance().then(function (b) { emit("cashed", { slot: i, amount: my.stake, multiplier: Number(my.mult), win: r2(my.payout), balance: b, auto: true }); });
      }
      if (my && my.status !== "PENDING" && my.status !== "WON" && s.lostRound !== st.draw_no) {
        s.lostRound = st.draw_no; s.betRound = st.draw_no;
        refreshBalance().then(function (b) { emit("balance", { balance: b }); });
        emit("lost", { slot: i, amount: my.stake, multiplier: st.crash || 1 });
      }
      if (s.queued && st.phase === "BETTING" && st.seconds_left > 2 && !my && !s.busy) fireQueued(i);   // queued bet fires as soon as the next betting window opens
    });
    // other players' real wins -> "recent" feed
    (st.top || []).forEach(function (r) { var k = r.name + r.mult + r.payout; if (!S.seen[k]) { S.seen[k] = 1; emit("recent", { name: r.name, mult: Number(r.mult) }); } });
  }

  async function fireQueued(i) {
    var s = S.slot[i], q = s.queued; s.queued = null; s.busy = true;
    try {
      var body = { slot: SL[i], stake: q.amount }; if (q.auto) body.auto = q.auto;
      await api("/live/" + GK + "/crash-bet", { method: "POST", json: body });
      S.actAt = Date.now(); s.betRound = S.st.draw_no; await refreshBalance();
      emit("bet", { slot: i, amount: q.amount, auto: q.auto || null, balance: S.balance });
    } catch (e) { emit("balance", { balance: await refreshBalance() }); }
    s.busy = false;
  }

  function openDeposit() { try { var b = P.document.getElementById("top-deposit-btn"); if (b) b.click(); } catch (_) {} }

  window.LuckBirrAdapter = {
    live: true,
    on: function (e, f) { (ev[e] = ev[e] || []).push(f); },
    getLeaderboard: function () { var st = S.st; return Promise.resolve(((st && st.top) || []).map(function (r) { return { name: r.name, win: r2(r.payout), mult: Number(r.mult) }; })); },
    getState: function () {
      return new Promise(function (res) {
        var done = function () {
          var st = S.st || {}; S.key = "";                                       // make the next tick re-emit the current phase to the freshly bound UI
          res({ balance: S.balance, history: S.hist.slice(), phase: phaseOf(st.phase), roundId: st.draw_no, startedAt: st.flight_start ? st.flight_start * 1000 - S.off : 0, endsAt: Date.now() + (st.seconds_left || 0) * 1000, k: st.k });
        };
        if (S.seeded) done(); else S.ready = done;
      });
    },
    placeBet: async function (amount, auto, slot) {
      slot = slot || 0; amount = r2(amount); var st = S.st, s = S.slot[slot];
      if (!st) throw new Error("Connecting…");
      if (amount > S.balance) throw new Error("insufficient");
      if (st.phase === "BETTING" && st.seconds_left > 1.5 && !mine(st, slot)) {
        var body = { slot: SL[slot], stake: amount }; if (auto) body.auto = auto;
        await api("/live/" + GK + "/crash-bet", { method: "POST", json: body });
        S.actAt = Date.now(); s.betRound = st.draw_no; s.queued = null; await refreshBalance();
        return { status: "placed", balance: S.balance };
      }
      s.queued = { amount: amount, auto: auto || null };
      return { status: "queued", balance: S.balance };
    },
    cancelBet: async function (slot) {
      slot = slot || 0; var st = S.st, s = S.slot[slot];
      if (s.queued) { s.queued = null; return { balance: S.balance }; }
      if (!st || st.phase !== "BETTING") throw new Error("Bet is locked in for this round");
      try { await api("/live/" + GK + "/crash-cancel", { method: "POST", json: { slot: SL[slot] } }); }
      catch (e) { throw new Error(msg(e, "Bet is locked in for this round")); }
      S.actAt = Date.now(); s.betRound = 0; await refreshBalance();
      return { balance: S.balance };
    },
    cashOut: async function (slot) {
      slot = slot || 0; var st = S.st, s = S.slot[slot];
      if (!st || st.phase !== "FLYING") throw new Error("Not flying");
      s.doneRound = st.draw_no;
      try {
        var r = await api("/live/" + GK + "/cashout", { method: "POST", json: { slot: SL[slot] } });
        S.actAt = Date.now();
        var b = await refreshBalance(), m = Number(r.multiplier), w = r2(r.payout);
        emit("cashed", { slot: slot, amount: r2(w / m), multiplier: m, win: w, balance: b, auto: false });
        return { multiplier: m, win: w, balance: b };
      } catch (e) { s.doneRound = 0; throw new Error(msg(e, "crashed")); }
    },
    setAutoCashout: function () { return Promise.resolve(); },                  // the server fixes auto cash-out when the bet is placed
    claimBonus: function () { return Promise.reject(new Error("Not available here")); },
    bonusReadyAt: function () { return Date.now() + 864e5; },
    topUp: function () { openDeposit(); return Promise.resolve({ balance: S.balance }); }   // never credits anything: opens the real Deposit page
  };

  S.timer = setInterval(poll, 450); poll();
  window.addEventListener("pagehide", function () { clearInterval(S.timer); });
})();
