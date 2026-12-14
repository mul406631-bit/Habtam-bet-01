/* BOOM LADDER (canvas design, real rounds).
   Page key "tower" (single-player ladder engine in realtime_engine_v3.py, level "ladder"). Every rung is rolled on the SERVER
   (/api/games/tower/round/start -> action step -> action cashout); this file only draws and animates what the server answered.
   Balance, stake, payout and multipliers all come from the server. SELF-REGISTERING: wraps window.setupAddedGameControls for
   key "tower". Load after app.js. Needs kdm_boom.css and boom_art/*.  Player picks a TARGET rung (2x/5x/12x/25x/50x/100x),
   presses CLIMB, the client steps rung by rung and cashes out on the target (or earlier via CASH OUT). */
(function () {
  "use strict";
  var KEY = "tower", LEVEL = "ladder";
  var IW = 1672, IH = 941;
  var LAD = [1, 2, 5, 10, 20, 50, 100, 200, 500];
  var PS = [0.475, 0.4, 5 / 12, 0.48, 0.5, 0.5];            // MUST match BOOMLADDER_PS in realtime_engine_v3.py (chance pill only)
  var JM = { MINI: 1000, MINOR: 2500, MAJOR: 10000, GRAND: 50000 };   // decorative panel only: no jackpot is paid out
  var RUNG = [735, 655, 568, 483, 400, 322], PLQ = [695, 620, 541, 465, 388, 308], TX = 1005;
  var ART = "boom_art/", V = "?v=bl1";

  var prev = window.setupAddedGameControls;
  window.setupAddedGameControls = function (key) { if (key === KEY) return window.setupBoomLadder(); return prev ? prev.apply(this, arguments) : undefined; };

  var inst = null;   // single instance, created on first open
  window.setupBoomLadder = async function () {
    var root = document.getElementById(KEY + "-controls");
    ["-scene", "-play", "-result"].forEach(function (s) { var e = document.getElementById(KEY + s); if (e) e.style.display = "none"; });
    if (root) root.style.display = "none";
    if (!inst) inst = create();
    inst.open();
  };

  function create() {
    var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); }, lerp = function (a, b, t) { return a + (b - a) * t; };
    var fmt = function (n) { return Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
    var RM = window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches;
    var tg = window.Telegram && window.Telegram.WebApp;
    var hap = function (t) { try { if (typeof haptic === "function") haptic(t === "error" ? "error" : "success"); } catch (e) {} };

    /* ---------- DOM ---------- */
    var host = document.createElement("div"); host.id = "bl-root";
    host.innerHTML = '<div id="bl-ld">Loading…</div><canvas id="bl-cv"></canvas>';
    document.body.appendChild(host);
    var cv = host.querySelector("#bl-cv"), ld = host.querySelector("#bl-ld"), g = cv.getContext("2d");
    cv.width = IW; cv.height = IH;
    if (!document.getElementById("bl-font")) { var lk = document.createElement("link"); lk.id = "bl-font"; lk.rel = "stylesheet"; lk.href = "https://fonts.googleapis.com/css2?family=Baloo+2:wght@800&display=swap"; document.head.appendChild(lk); }

    /* ---------- state ---------- */
    var S = { bal: 0, balShow: 0, bet: 10, target: 2, state: "idle", auto: false, autoT: 0, turbo: false, sound: true, lastWin: 0, hold: null, holdT: 0, press: null, pressT: 0,
              busy: false, round: null, mult: [2, 5, 12, 25, 50, 100], min: 1, max: 10000, rtp: 0.95, name: "" };
    try { var d = JSON.parse(localStorage.getItem("boom_v2")); if (d) { if (LAD.indexOf(d.bet) >= 0) S.bet = d.bet; if (d.target >= 1 && d.target <= 6) S.target = d.target; if (d.sound === false) S.sound = false; } } catch (e) {}
    var save = function () { try { localStorage.setItem("boom_v2", JSON.stringify({ bet: S.bet, target: S.target, sound: S.sound })); } catch (e) {} };
    try { var u = tg && tg.initDataUnsafe && tg.initDataUnsafe.user; if (u && (u.first_name || u.username)) S.name = String(u.first_name || u.username).slice(0, 14); } catch (e) {}

    var R, tok, BN = [], FT = [], P = [], rings = [], AMB = [], T = 0, flash = 0, shake = 0, joy = 0, recoil = 0, stateT = 0, suf = {}, bombT = 0;
    function resetRun() { R = { j: 0, phase: "idle", t: 0, res: null, cash: false, fx: TX, fy: 790, ty: 790 }; tok = { x: TX, y: 790, rot: 0, vx: 0, vy: 0, fly: false, a: 1 }; }
    resetRun();
    var tokY = function (j) { return j === 0 ? 790 : RUNG[j - 1] - 40; };
    var reach = function (k) { var p = 1; for (var i = 0; i < k; i++) p *= PS[i]; return p; };
    var maxBet = function () { return Math.min(S.max, S.bal); };

    /* ---------- audio (WebAudio, synthesized) ---------- */
    var ac = null, musT = null, chI = 0;
    var A = function () { return ac || (ac = new (window.AudioContext || window.webkitAudioContext)()); };
    function tone(f, dd, ty, v, fe, dl) { try { var a = A(), o = a.createOscillator(), q = a.createGain(), n = a.currentTime + (dl || 0); o.type = ty || "sine"; o.frequency.setValueAtTime(f, n); if (fe) o.frequency.exponentialRampToValueAtTime(fe, n + dd); q.gain.setValueAtTime(v || 0.06, n); q.gain.exponentialRampToValueAtTime(0.0001, n + dd); o.connect(q).connect(a.destination); o.start(n); o.stop(n + dd); } catch (e) {} }
    function noise(dd, f, v) { try { var a = A(), n = a.sampleRate * dd, b = a.createBuffer(1, n, a.sampleRate), c = b.getChannelData(0); for (var i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2); var s = a.createBufferSource(), q = a.createGain(), fl = a.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = f; q.gain.value = v; s.buffer = b; s.connect(fl).connect(q).connect(a.destination); s.start(); } catch (e) {} }
    function sfx(k, n) {
      if (!S.sound || !ac) return;
      if (k === "tap") tone(520, 0.06, "square", 0.03); else if (k === "climb") { tone(160 + n * 35, 0.1, "square", 0.035); noise(0.12, 900, 0.12); } else if (k === "fuse") noise(0.1, 3000, 0.05);
      else if (k === "boom") { noise(1.1, 700, 0.8); tone(80, 0.9, "sine", 0.35, 25); } else if (k === "win") [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.2, "triangle", 0.07, 0, i * 0.07); });
      else if (k === "big") [392, 523, 659, 784, 1047, 1319, 1568, 2093].forEach(function (f, i) { tone(f, 0.3, "triangle", 0.09, 0, i * 0.07); }); else if (k === "tick") tone(1300, 0.03, "square", 0.02);
      else if (k === "drum") for (var i = 0; i < 10; i++) tone(130 + i * 12, 0.05, "triangle", 0.05, 0, i * 0.06);
    }
    var CHD = [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7], [164.8, 196, 246.9]];
    function pad() { if (!S.sound || !ac || !visible) return; var ch = CHD[chI++ % 4]; ch.forEach(function (f) { try { var a = A(), o = a.createOscillator(), q = a.createGain(), n = a.currentTime; o.type = "sine"; o.frequency.value = f; q.gain.setValueAtTime(0.0001, n); q.gain.linearRampToValueAtTime(0.022, n + 0.8); q.gain.linearRampToValueAtTime(0.0001, n + 2.6); o.connect(q).connect(a.destination); o.start(n); o.stop(n + 2.7); } catch (e) {} }); }
    function wake() { try { A().resume(); } catch (e) {} if (!musT) musT = setInterval(pad, 2400); }

    /* ---------- server I/O ---------- */
    var api = function (path, opt) { return apiFetch("/games/" + KEY + path, opt); };
    async function syncBal() { try { if (typeof refreshBalance === "function") await refreshBalance(); if (typeof lastProfile !== "undefined" && lastProfile && isFinite(lastProfile.balance)) S.bal = Number(lastProfile.balance); } catch (e) {} }
    function say(txt) { FT.push({ x: 830, y: 600, l: 2.2, txt: String(txt).slice(0, 38) }); }
    async function loadSettings() {
      try { var s = await api("/settings"); S.rtp = Number(s.rtp) || (1 - Number(s.house_edge || 0.05)); S.min = Number(s.min_stake) || 1; S.max = Number(s.max_stake) || 10000; } catch (e) {}
      await syncBal(); S.balShow = S.bal;
    }
    async function adoptActive() {
      try {
        var d = await api("/active");
        if (!d || !d.round_id || d.status !== "ACTIVE") return;
        var st = d.state || {}, inp = st.input || {}; if (inp.difficulty !== LEVEL) return;   // a leftover round of the old skin: the server settles it on its own
        var prog = Number(st.progress || 0);
        S.round = { id: d.round_id, stake: Number(d.stake) }; S.bet = LAD.indexOf(Number(d.stake)) >= 0 ? Number(d.stake) : S.bet; S.mult = st.multipliers || S.mult;
        S.target = clamp(Math.max(S.target, prog, 1), 1, 6); S.state = "run"; S.lastWin = 0;
        resetRun(); R.j = prog; tok.y = tokY(prog); R.phase = prog >= 1 ? "pause" : "fetch"; R.t = 0;
        if (prog < 1) fetchStep();
      } catch (e) {}
    }
    async function startRun() {
      if (S.state !== "idle" || S.busy) return;
      if (S.bet < S.min || S.bet > S.max) { S.auto = false; say("Bet " + S.min + " - " + S.max); return; }
      if (S.bal < S.bet) { S.auto = false; say("Not enough balance"); return; }
      S.busy = true; wake(); sfx("tap");
      try {
        var r = await api("/round/start", { method: "POST", json: { stake: S.bet, difficulty: LEVEL, client_seed: makeClientSeed() } });
        S.round = { id: r.round_id, stake: S.bet }; S.mult = (r.state && r.state.multipliers) || S.mult; S.bal = Math.max(0, S.bal - S.bet);
        S.state = "run"; S.lastWin = 0; resetRun(); hap("success"); syncBal(); fetchStep();
      } catch (e) { S.auto = false; say(e && e.message ? e.message : "Error"); await syncBal(); }
      S.busy = false;
    }
    async function fetchStep() {
      R.phase = "fetch"; R.t = 0; R.fx = tok.x; R.fy = tok.y;
      try {
        var res = await api("/round/" + S.round.id + "/action", { method: "POST", json: { action: "step" } });
        R.res = res; R.ty = tokY(R.j + 1); R.phase = "climb"; R.t = 0;
      } catch (e) { await recover(e); }
    }
    async function doCashout() {
      R.phase = "settle";
      try {
        var r = await api("/round/" + S.round.id + "/action", { method: "POST", json: { action: "cashout" } });
        finishRun(Number(r.payout || 0), r.outcome && r.outcome.multiplier);
      } catch (e) { await recover(e); }
    }
    async function recover(e) {   // network / server hiccup: look at what the server says and continue from the truth
      S.auto = false; say(e && e.message ? e.message : "Connection error");
      try {
        var d = await api("/active");
        if (d && d.round_id && d.status === "ACTIVE" && S.round && d.round_id === S.round.id) { var prog = Number((d.state || {}).progress || 0); R.j = prog; tok.y = tokY(prog); R.phase = "pause"; R.t = 0; R.res = null; return; }
      } catch (_) {}
      S.round = null; S.state = "idle"; resetRun(); await syncBal();
    }

    /* ---------- game flow ---------- */
    var dur = function () { return S.turbo ? 0.5 : 1; };
    function update(dt) {
      if (S.state === "run") {
        R.t += dt / dur();
        if (R.phase === "climb") {
          var D = 0.55, k = clamp(R.t / D, 0, 1), e = k * k * (3 - 2 * k);
          tok.x = TX; tok.y = lerp(R.fy, R.ty, e) - Math.sin(k * Math.PI) * 16; tok.rot = Math.sin(k * 10) * 0.06;
          if (k >= 1) {
            R.j++; sfx("climb", R.j); shake = Math.max(shake, 0.15);
            for (var i = 0; i < 6; i++) P.push({ x: TX + (Math.random() - 0.5) * 160, y: RUNG[R.j - 1], vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 120, l: 0.5, ml: 0.5, k: "d", s: 3 + Math.random() * 4 });
            var res = R.res || {};
            if (res.status === "LOST") { R.phase = "bomb"; R.t = 0; sfx("drum"); }
            else if (res.status === "WON") { R.phase = "settle"; finishRun(Number(res.payout || 0), res.outcome && res.outcome.multiplier); }
            else if (R.j >= S.target || R.cash) { doCashout(); }
            else { R.phase = "pause"; R.t = 0; }
          }
        } else if (R.phase === "pause") {
          tok.y = tokY(R.j) + Math.sin(T * 8) * 2;
          if (R.cash && R.t > 0.12) { doCashout(); }
          else if (R.t > 0.38 + 0.06 * R.j) { if (R.j >= S.target) doCashout(); else fetchStep(); }
        } else if (R.phase === "fetch" || R.phase === "settle") { tok.y = tokY(R.j) + Math.sin(T * 6) * 2; }
        else if (R.phase === "bomb") {
          tok.y = tokY(R.j) + Math.sin(T * 30) * 3; bombT = R.t;
          if (Math.random() < 0.5) { sfx("fuse"); P.push({ x: TX + 22, y: RUNG[R.j - 1] - 52, vx: (Math.random() - 0.5) * 90, vy: -60 - Math.random() * 90, l: 0.3, ml: 0.3, k: "f", s: 5 + Math.random() * 4 }); }
          if (R.t > 0.85) explode();
        }
      } else if (S.state === "boom") {
        stateT -= dt; tok.x += tok.vx * dt; tok.y += tok.vy * dt; tok.vy += 1400 * dt; tok.rot += dt * 9; tok.a = Math.max(0, tok.a - dt * 0.7);
        if (stateT <= 0) { S.state = "idle"; resetRun(); S.autoT = 1; }
      } else if (S.state === "win") {
        stateT -= dt; if (stateT <= 0) { S.state = "idle"; resetRun(); S.autoT = 1; }
      } else if (S.state === "idle" && S.auto && !S.busy) { S.autoT -= dt; if (S.autoT <= 0) startRun(); }
    }
    function finishRun(w, mult) {
      var m = Number(mult) || (S.bet ? w / S.bet : 0), j = R.j;
      S.round = null; S.bal += w; S.lastWin = w; S.state = "win"; stateT = 2.2; R.phase = "done"; joy = Math.min(1.6, 0.5 + m / 30); flash = m >= 12 ? 1 : 0.4;
      BN.push({ txt: m >= 50 ? "MEGA WIN" : m >= 12 ? "BIG WIN" : "NICE WIN", sub: "Step " + j + "  x" + m.toFixed(2), amt: w, l: 3, t: 0 });
      sfx(m >= 12 ? "big" : "win"); hap("success"); coinBurst(m >= 50 ? 90 : m >= 12 ? 55 : 30); if (m >= 12) shake = 0.6; syncBal();
    }
    function explode() {
      S.state = "boom"; stateT = 1.9; var y = RUNG[R.j - 1] - 30; sfx("boom"); hap("error"); flash = 1; shake = 1; recoil = 1; R.phase = "done"; S.lastWin = 0; S.round = null;
      var i, a, sp, l;
      for (i = 0; i < 150; i++) { a = Math.random() * 6.3; sp = 100 + Math.pow(Math.random(), 2) * 700; l = 0.5 + Math.random() * 0.9; P.push({ x: TX, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, l: l, ml: l, k: "f", s: 5 + Math.random() * 12, g: 300 }); }
      for (i = 0; i < 28; i++) { a = Math.random() * 6.3; sp = 40 + Math.random() * 120; P.push({ x: TX, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, l: 1.6, ml: 1.6, k: "s", s: 20 + Math.random() * 34 }); }
      for (i = 0; i < 22; i++) { a = Math.random() * 6.3; sp = 200 + Math.random() * 500; P.push({ x: TX, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 200, l: 1.2, ml: 1.2, k: "w", s: 8 + Math.random() * 14, g: 1500, r: Math.random() * 6 }); }
      rings.push({ x: TX, y: y, l: 0.6 }); tok.vx = (Math.random() < 0.5 ? -1 : 1) * (300 + Math.random() * 200); tok.vy = -700; tok.fly = true;
      BN.push({ txt: "BOOM!", sub: "Step " + R.j + " blew up", amt: 0, noamt: 1, l: 2.2, t: 0, red: 1 }); syncBal();
    }
    function coinBurst(n) { for (var i = 0; i < n; i++) P.push({ x: 1005 + (Math.random() - 0.5) * 200, y: 420, vx: (Math.random() - 0.5) * 1000, vy: -500 - Math.random() * 900, l: 2.4, ml: 2.4, g: 1900, k: "c", w: 12 + Math.random() * 10, ph: Math.random() * 6 }); }

    /* ---------- input ---------- */
    var BT = { minus: [38, 822, 76, 76], plus: [408, 822, 76, 76], climb: [560, 770, 500, 150], auto: [1085, 780, 150, 140], max: [1258, 780, 148, 140], cash: [1425, 790, 230, 130], snd: [420, 20, 44, 44], turbo: [420, 72, 44, 44], back: [420, 124, 44, 44] };
    var hit = function (k, p) { var r = BT[k]; return p[0] >= r[0] && p[0] <= r[0] + r[2] && p[1] >= r[1] && p[1] <= r[1] + r[3]; };
    function betStep(d) { var i = LAD.indexOf(S.bet); if (i < 0) i = 3; var v = LAD[clamp(i + d, 0, LAD.length - 1)]; if (v >= S.min && v <= S.max) { S.bet = v; save(); } }
    function setTarget(k) { if (S.state !== "idle") return; S.target = k; save(); sfx("tap"); }
    var rot = false, sc = 1;
    function layout() { var w = innerWidth, h = innerHeight; rot = w / h < 0.9; sc = Math.min((rot ? h : w) / IW, (rot ? w : h) / IH); cv.style.width = IW * sc + "px"; cv.style.height = IH * sc + "px"; cv.style.transform = "translate(-50%,-50%)" + (rot ? " rotate(90deg)" : ""); }
    function toImg(e) { var vx = e.clientX - innerWidth / 2, vy = e.clientY - innerHeight / 2, u = rot ? vy : vx, v = rot ? -vx : vy; return [u / sc + IW / 2, v / sc + IH / 2]; }
    function leave() { if (S.state === "run") { say("Finish the climb first"); return; } S.auto = false; try { if (typeof goToPage === "function") goToPage("lobby"); } catch (e) {} hide(); }
    function press(e) {
      var p = toImg(e); wake();
      for (var n in BT) if (hit(n, p)) {
        var idle = S.state === "idle" && !S.busy;
        if (n === "cash") { if (S.state === "run" && R.j >= 1 && R.j < S.target && R.phase !== "bomb" && R.phase !== "settle" && !R.cash) { R.cash = true; S.press = n; S.pressT = 0.15; sfx("tap"); } return; }
        S.press = n; S.pressT = 0.15; sfx("tap");
        if (n === "climb") startRun();
        else if (n === "minus" || n === "plus") { S.hold = n; S.holdT = 0.4; if (idle) betStep(n === "plus" ? 1 : -1); }
        else if (n === "auto") { S.auto = !S.auto; if (S.auto && idle) S.autoT = 0.2; }
        else if (n === "max") { if (idle) { var k = LAD.filter(function (v) { return v <= maxBet() && v >= S.min; }); S.bet = k[k.length - 1] || S.bet; save(); } }
        else if (n === "snd") { S.sound = !S.sound; save(); }
        else if (n === "turbo") S.turbo = !S.turbo;
        else if (n === "back") leave();
        return;
      }
      var k2;
      for (k2 = 1; k2 <= 6; k2++) { if (p[0] > 525 && p[0] < 795 && Math.abs(p[1] - PLQ[k2 - 1]) < 38) { setTarget(k2); return; } }
      for (k2 = 1; k2 <= 6; k2++) { if (p[0] > 790 && p[0] < 1225 && Math.abs(p[1] - RUNG[k2 - 1]) < 34) { setTarget(k2); return; } }
    }

    /* ---------- drawing ---------- */
    var IMG = {};
    var rr = function (x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
    function txt(s, x, y, size, al, fill, stroke) {
      g.font = "800 " + size + 'px "Baloo 2","Arial Rounded MT Bold",system-ui'; g.textAlign = al || "left"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = size * 0.16; g.strokeStyle = stroke || "#4a2200"; g.strokeText(s, x, y);
      if (fill) g.fillStyle = fill; else { var q = g.createLinearGradient(0, y - size / 2, 0, y + size / 2); q.addColorStop(0, "#fff9b0"); q.addColorStop(0.5, "#ffe44d"); q.addColorStop(1, "#ffb300"); g.fillStyle = q; }
      g.fillText(s, x, y);
    }
    function patch(x, y, w, h, sx) { g.drawImage(IMG.bg, sx, y, 3, h, x, y, w, h); }
    function val(s, x0, x1, y, size, sf, maxw) {
      var sz = size, sw = function () { return sf.width * (sz / 38); };
      g.font = "800 " + size + 'px "Baloo 2","Arial Rounded MT Bold",system-ui';
      while (sz > 12 && g.measureText(s).width * (sz / size) + sw() + 8 > (maxw || (x1 - x0))) sz -= 1;
      g.font = "800 " + sz + 'px "Baloo 2","Arial Rounded MT Bold",system-ui';
      var tw = g.measureText(s).width, w = sw(), sx = (x0 + x1) / 2 - (tw + w + 8) / 2; txt(s, sx, y, sz, "left"); g.drawImage(sf, sx + tw + 8, y - sz * 0.58, w, sf.height * (sz / 38));
    }
    function glowAt(x, y, r, a, c) { var q = g.createRadialGradient(x, y, 1, x, y, r); q.addColorStop(0, "rgba(" + (c || "255,210,110") + "," + a + ")"); q.addColorStop(1, "rgba(" + (c || "255,170,60") + ",0)"); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }

    function render(dt) {
      var i, k;
      g.save(); if (shake > 0 && !RM) { g.translate((Math.random() - 0.5) * 14 * shake, (Math.random() - 0.5) * 14 * shake); shake = Math.max(0, shake - dt * 2); }
      g.drawImage(IMG.bg, 0, 0);
      g.save(); g.globalCompositeOperation = "lighter"; glowAt(100, 205, 60, 0.3 + 0.12 * Math.sin(T * 5), "255,190,90"); glowAt(1278, 465, 60, 0.3 + 0.12 * Math.sin(T * 5 + 1), "255,190,90");
      AMB.forEach(function (a) { a.y -= a.v * dt; a.x += Math.sin(T + a.p) * 0.4; if (a.y < -10) { a.y = IH + 10; a.x = Math.random() * IW; } g.fillStyle = "rgba(255,200,120," + ((0.3 + 0.3 * Math.sin(T * 2 + a.p)) * 0.7) + ")"; g.beginPath(); g.arc(a.x, a.y, a.r, 0, 6.3); g.fill(); }); g.restore();
      { var e = Math.sin(T * 1.6), jump = -Math.abs(Math.sin(T * 9)) * 16 * joy; g.save(); g.translate(250, 774); g.scale(1 + 0.004 * e, 1 + 0.007 * e); g.rotate(-recoil * 0.05 + Math.sin(T * 40) * recoil * 0.012); g.translate(-250 + (recoil > 0 ? Math.sin(T * 50) * 8 * recoil : 0), -774 + jump); g.drawImage(IMG.miner, 0, 182);
        g.globalCompositeOperation = "lighter"; glowAt(362, 236, 70, 0.35 + 0.25 * Math.sin(T * 7) + (Math.random() < 0.05 ? 0.3 : 0), "255,230,150"); glowAt(462, 372, 34, 0.4 + 0.3 * Math.sin(T * 20), "255,160,60"); g.restore(); recoil = Math.max(0, recoil - dt * 1.3); joy = Math.max(0, joy - dt * 1.1); }
      if (Math.random() < 0.6) P.push({ x: 462 + (Math.random() - 0.5) * 10, y: 372, vx: (Math.random() - 0.5) * 80, vy: -40 - Math.random() * 80, l: 0.35, ml: 0.35, k: "f", s: 3 + Math.random() * 4 });
      var run = S.state === "run" || S.state === "win" || S.state === "boom", failAt = S.state === "boom" ? R.j : 99;
      for (k = 1; k <= 6; k++) {
        var y = PLQ[k - 1], sel = k === S.target, cur = run && R.j === k, passed = run && R.j >= k && !(S.state === "boom" && k >= failAt);
        if (sel) { g.save(); g.globalCompositeOperation = "lighter"; g.strokeStyle = "rgba(255,230,120," + (0.6 + 0.4 * Math.sin(T * 5)) + ")"; g.lineWidth = 7; g.shadowColor = "#ffcc33"; g.shadowBlur = 18; rr(k === 6 ? 523 : 546, y - (k === 6 ? 36 : 31), k === 6 ? 268 : 244, k === 6 ? 72 : 62, 14); g.stroke(); g.restore(); }
        if (passed) { g.fillStyle = "rgba(60,220,80,.92)"; g.beginPath(); g.arc(768, y, 16, 0, 6.3); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 5; g.lineCap = "round"; g.beginPath(); g.moveTo(760, y); g.lineTo(766, y + 7); g.lineTo(777, y - 7); g.stroke(); }
        g.save(); g.globalCompositeOperation = "lighter"; var rg = sel || cur; g.strokeStyle = rg ? "rgba(255,220,100," + (cur ? 0.9 : 0.45 + 0.2 * Math.sin(T * 5)) + ")" : "rgba(255,200,100,0)"; g.lineWidth = 10; g.shadowColor = "#ffb300"; g.shadowBlur = cur ? 30 : 16;
        if (rg) { g.beginPath(); g.moveTo(k === 6 ? 865 : 820, RUNG[k - 1]); g.lineTo(k === 6 ? 1145 : 1195 - (k - 1) * 8, RUNG[k - 1]); g.stroke(); } g.restore();
      }
      if (S.state === "run" && R.phase === "bomb") { var by = RUNG[R.j - 1] - 34, kk = clamp(R.t / 0.85, 0, 1), s0 = 0.4 + 0.1 * Math.sin(T * 30) * kk + 0.06; g.save(); g.translate(TX + 34, by + (1 - Math.min(1, R.t * 4)) * -60); g.rotate(Math.sin(T * 25) * 0.1); g.scale(s0, s0); g.drawImage(IMG.bomb, -IMG.bomb.width / 2, -IMG.bomb.height / 2); g.restore(); glowAt(TX + 44, by - 30, 30 + 20 * kk, 0.5 + 0.4 * Math.sin(T * 40), "255,170,60"); }
      if (!(S.state === "boom" && tok.a <= 0)) { g.save(); g.globalAlpha = tok.a; g.translate(tok.x, tok.y); g.rotate(tok.rot); var ts = 0.27; g.drawImage(IMG.head, -IMG.head.width * ts / 2, -IMG.head.height * ts / 2, IMG.head.width * ts, IMG.head.height * ts); g.globalCompositeOperation = "lighter"; glowAt(IMG.head.width * ts * 0.28, -IMG.head.height * ts * 0.28, 40, 0.5 + 0.2 * Math.sin(T * 9), "255,230,150"); g.restore(); }
      g.drawImage(IMG.bg, 0, 766, IW, IH - 766, 0, 766, IW, IH - 766);
      /* HUD */
      patch(203, 75, 172, 38, 378); val(fmt(S.balShow), 205, 372, 92, 32, suf.b);
      if (S.name) { patch(160, 31, 228, 38, 392); txt(S.name, 162, 48, 30, "left", "#fff", "#000"); }
      [["GRAND", 83, 1405, 1622], ["MAJOR", 188, 1396, 1612], ["MINOR", 285, 1410, 1608], ["MINI", 383, 1412, 1604]].forEach(function (j) { patch(j[2] - 6, j[1] - 22, j[3] - j[2] + 12, 44, j[2] - 14); val(fmt(JM[j[0]] * S.bet), j[2], j[3], j[1], 36, suf.j, j[3] - j[2]); });
      patch(128, 838, 266, 54, 122); val(fmt(S.bet), 128, 392, 866, 50, suf.t, 250);
      var cashOn = S.state === "run" && R.j >= 1 && R.j < S.target && R.phase !== "bomb" && R.phase !== "done" && R.phase !== "settle" && !R.cash;
      if (cashOn) { var q = g.createLinearGradient(0, 792, 0, 918); q.addColorStop(0, "#ffb040"); q.addColorStop(1, "#d05a10"); g.fillStyle = q; rr(1430, 796, 222, 118, 26); g.fill(); g.strokeStyle = "#ffe09a"; g.lineWidth = 5; g.stroke(); txt("CASH OUT", 1541, 834, 34, "center", "#fff", "#6a2a00"); txt(fmt((S.round ? S.round.stake : S.bet) * S.mult[R.j - 1]), 1541, 878, 40, "center"); }
      else { patch(1440, 845, 200, 48, 1432); val(fmt(S.lastWin), 1440, 1640, 868, 40, suf.w, 190); }
      var pul = 0.5 + 0.5 * Math.sin(T * 4); g.save(); g.globalCompositeOperation = "lighter"; g.strokeStyle = "rgba(80,255,80," + (S.state === "idle" ? 0.15 + 0.25 * pul : 0.05) + ")"; g.lineWidth = 10; rr(566, 776, 488, 138, 70); g.stroke(); g.restore();
      if (S.state !== "idle" || S.busy || S.bal < S.bet) { g.fillStyle = "rgba(0,0,0,.5)"; rr(562, 772, 496, 146, 72); g.fill(); if (S.state === "run" || S.busy) txt("CLIMBING…", 810, 845, 50, "center"); else if (S.state === "idle") txt("NO BALANCE", 810, 845, 44, "center"); }
      if (S.auto) { g.strokeStyle = "#ffd23f"; g.lineWidth = 6; rr(1088, 784, 144, 132, 34); g.stroke(); txt("ON", 1160, 800, 28, "center"); }
      if (S.pressT > 0) { S.pressT -= dt; var r = BT[S.press]; g.fillStyle = "rgba(255,255,255," + (S.pressT * 1.6) + ")"; rr(r[0], r[1], r[2], r[3], 26); g.fill(); }
      { var ch = reach(S.target) * 100, s2 = "Target " + S.mult[S.target - 1].toFixed(2) + "x  -  Chance " + (ch < 10 ? ch.toFixed(1) : ch.toFixed(0)) + "%"; g.fillStyle = "rgba(40,18,6,.9)"; rr(1280, 690, 300, 40, 20); g.fill(); g.strokeStyle = "#ffd23f"; g.lineWidth = 3; g.stroke(); txt(s2, 1430, 711, 24, "center", "#ffe9a0", "#3a1800"); }
      g.fillStyle = "rgba(20,10,60,.75)"; g.beginPath(); g.arc(442, 42, 22, 0, 6.3); g.fill(); g.strokeStyle = "#f0b040"; g.lineWidth = 3; g.stroke(); g.font = "24px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff"; g.fillText(S.sound ? "🔊" : "🔇", 442, 44);
      g.fillStyle = S.turbo ? "rgba(255,150,30,.95)" : "rgba(20,10,60,.75)"; g.beginPath(); g.arc(442, 94, 22, 0, 6.3); g.fill(); g.strokeStyle = "#f0b040"; g.lineWidth = 3; g.stroke(); g.fillStyle = "#fff"; g.fillText("⚡", 442, 96);
      g.fillStyle = "rgba(20,10,60,.75)"; g.beginPath(); g.arc(442, 146, 22, 0, 6.3); g.fill(); g.strokeStyle = "#f0b040"; g.lineWidth = 3; g.stroke(); g.fillStyle = "#fff"; g.font = "800 26px system-ui"; g.fillText("✕", 442, 148);
      for (i = P.length - 1; i >= 0; i--) {
        var p = P[i]; p.l -= dt; if (p.l <= 0) { P.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; if (p.g) p.vy += p.g * dt; var kf = p.l / p.ml;
        if (p.k === "c") { var w = p.w * Math.abs(Math.cos(p.l * 7 + p.ph)) + 2; g.fillStyle = "#ffc61a"; g.strokeStyle = "#b87400"; g.lineWidth = 2; g.beginPath(); g.ellipse(p.x, p.y, w, p.w, 0, 0, 6.3); g.fill(); g.stroke(); }
        else if (p.k === "f") { g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = "hsla(" + (10 + 40 * kf) + ",100%," + (45 + 25 * kf) + "%," + (kf * 0.85) + ")"; g.beginPath(); g.arc(p.x, p.y, p.s * (0.3 + kf), 0, 6.3); g.fill(); g.restore(); }
        else if (p.k === "s") { g.fillStyle = "rgba(60,45,40," + (kf * 0.4) + ")"; g.beginPath(); g.arc(p.x, p.y, p.s * (2 - kf), 0, 6.3); g.fill(); }
        else if (p.k === "w") { g.save(); g.translate(p.x, p.y); g.rotate(p.r += dt * 8); g.fillStyle = "#8a5a2a"; g.fillRect(-p.s, -p.s / 4, p.s * 2, p.s / 2); g.restore(); }
        else if (p.k === "d") { g.fillStyle = "rgba(200,170,120," + (kf * 0.7) + ")"; g.beginPath(); g.arc(p.x, p.y, p.s, 0, 6.3); g.fill(); }
      }
      for (i = rings.length - 1; i >= 0; i--) { var rg2 = rings[i]; rg2.l -= dt; if (rg2.l <= 0) { rings.splice(i, 1); continue; } var q2 = 1 - rg2.l / 0.6; g.strokeStyle = "rgba(255,220,140," + (rg2.l * 1.6) + ")"; g.lineWidth = 10 * rg2.l + 2; g.beginPath(); g.arc(rg2.x, rg2.y, q2 * 420, 0, 6.3); g.stroke(); g.save(); g.globalCompositeOperation = "lighter"; glowAt(rg2.x, rg2.y, 260 * (1 - q2 * 0.6), 0.7 * rg2.l, "255,170,60"); g.restore(); }
      BN.forEach(function (b) {
        b.l -= dt; b.t += dt; var kb = Math.min(1, b.t / 0.45), sc2 = 1 + Math.sin(kb * Math.PI) * 0.22 - (1 - kb) * 0.8, al = Math.min(1, b.l * 2);
        g.save(); g.globalAlpha = al; g.translate(830, 480); g.save(); g.rotate(b.t * 0.6); g.globalCompositeOperation = "lighter";
        for (var n = 0; n < 12; n++) { g.rotate(Math.PI / 6); g.fillStyle = b.red ? "rgba(255,90,40,.18)" : "rgba(255,215,90,.17)"; g.beginPath(); g.moveTo(0, 0); g.lineTo(-70, -600); g.lineTo(70, -600); g.fill(); }
        g.restore(); g.scale(sc2, sc2);
        txt(b.txt, 0, -40, b.txt.length > 9 ? 96 : 130, "center", b.red ? "#ffb09a" : null, b.red ? "#5a0a00" : null); if (!b.noamt) txt(fmt(b.amt * Math.min(1, b.t / 1.1)), 0, 60, 80, "center"); txt(b.sub, 0, b.noamt ? 40 : 130, 34, "center", "#fff6c8", "#3a2a00"); g.restore();
      }); BN = BN.filter(function (b) { return b.l > 0; });
      FT.forEach(function (f) { f.l -= dt; f.y -= 40 * dt; g.globalAlpha = Math.min(1, f.l * 2); txt(f.txt, f.x, f.y, 40, "center"); g.globalAlpha = 1; }); FT = FT.filter(function (f) { return f.l > 0; });
      if (flash > 0) { g.fillStyle = "rgba(255,235,190," + (Math.min(1, flash) * 0.4) + ")"; g.fillRect(0, 0, IW, IH); flash -= dt * 1.8; }
      g.restore();
    }

    /* ---------- loop / lifecycle ---------- */
    var last = 0, tickT = 0, visible = false, running = false, ready = false, loading = null;
    function frame(now) {
      if (!visible) { running = false; return; }
      var dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
      S.balShow += (S.bal - S.balShow) * Math.min(1, dt * 5); if (Math.abs(S.bal - S.balShow) < 0.5) S.balShow = S.bal;
      tickT -= dt; if (S.balShow < S.bal - 1 && tickT <= 0) { tickT = 0.07; sfx("tick"); }
      if (S.hold && S.state === "idle") { S.holdT -= dt; if (S.holdT <= 0) { S.holdT = 0.09; betStep(S.hold === "plus" ? 1 : -1); } }
      update(dt); render(dt); requestAnimationFrame(frame);
    }
    function loadAssets() {
      if (loading) return loading;
      var names = { bg: "bg.jpg", miner: "miner_big.png", head: "head.png", bomb: "bomb.png" };
      loading = new Promise(function (res, rej) {
        var left = 0, bad = false; Object.keys(names).forEach(function (k) { left++; var im = new Image(); im.onload = function () { if (--left === 0 && !bad) res(); }; im.onerror = function () { bad = true; rej(new Error("asset " + names[k])); }; im.src = ART + names[k] + V; IMG[k] = im; });
      }).then(function () { return Promise.race([document.fonts ? document.fonts.load('800 40px "Baloo 2"') : 0, new Promise(function (r) { setTimeout(r, 1500); })]).catch(function () {}); })
        .then(function () {
          var bc = document.createElement("canvas"); bc.width = IW; bc.height = IH; var b = bc.getContext("2d"); b.drawImage(IMG.bg, 0, 0);
          var cut = function (x, y, w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(bc, x, y, w, h, 0, 0, w, h); return c; };
          suf = { b: cut(332, 78, 38, 30), j: cut(1586, 62, 40, 42), t: cut(310, 845, 50, 42), w: cut(1558, 850, 54, 40) };
          for (var k in suf) { var c = suf[k], x = c.getContext("2d"), im = x.getImageData(0, 0, c.width, c.height), d = im.data; for (var i = 0; i < d.length; i += 4) { var l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, t = Math.max(0, Math.min(1, (l - 110) / 60)); d[i + 3] = t * 255; } x.putImageData(im, 0, 0); }
          for (var n = 0; n < 50; n++) AMB.push({ x: Math.random() * IW, y: Math.random() * IH, v: 8 + Math.random() * 22, r: 1.2 + Math.random() * 2.4, p: Math.random() * 6 });
          g.imageSmoothingQuality = "high"; ready = true;
        });
      return loading;
    }
    cv.addEventListener("pointerdown", press); addEventListener("pointerup", function () { S.hold = null; }); addEventListener("resize", layout);
    addEventListener("keydown", function (e) { if (visible && e.code === "Space") { e.preventDefault(); startRun(); } });

    function hide() { visible = false; host.classList.remove("bl-on"); document.documentElement.classList.remove("bl-open"); }
    // leaving the page by any other route (bottom nav, header back, deep link) also closes the overlay
    function watchPage() {
      var pg = document.getElementById("page-" + KEY); if (!pg || pg.dataset.blWatch) return; pg.dataset.blWatch = "1";
      new MutationObserver(function () { if (!pg.classList.contains("active") && visible) { S.auto = false; hide(); } }).observe(pg, { attributes: true, attributeFilter: ["class"] });
    }
    async function open() {
      watchPage(); host.classList.add("bl-on"); document.documentElement.classList.add("bl-open"); visible = true; layout();
      try { if (tg) { tg.ready(); tg.expand(); tg.requestFullscreen && tg.requestFullscreen(); } } catch (e) {}
      try { await loadAssets(); } catch (e) { ld.textContent = "Could not load game art"; return; }
      ld.style.display = "none";
      if (S.state === "idle" && !S.busy) { await loadSettings(); if (!S.round) await adoptActive(); }
      if (!running && visible) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    }
    return { open: open };
  }
})();
