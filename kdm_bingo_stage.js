/* BINGO - full-art stage (your Lucky Bingo design) with REAL betting.
   The SERVER deals the 5x5 card, draws the 40 balls, counts the completed lines and pays, all in one round
   (/api/games/bingo/round/start + /action). This file only replays what the server returned: it has no random result,
   no local balance, no local paytable, no "lucky ball" or streak bonus (those were demo-only). The balance is the wallet
   balance from /profile. Loaded after kdm_bingo.js (replaces window.setupBingo); needs apiFetch, startRealtimeRound,
   realtimeAction, refreshBalance, lastProfile, goToPage from app.js. Art: bingo_art/. Styles: kdm_bingo_stage.css. */
(function () {
  "use strict";
  var KEY = "bingo", CUR = "ETB", IW = 1672, IH = 941, DIR = "bingo_art/";
  var LADDER = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
  var CX = [681, 790, 902, 1012, 1127], CW = [103, 106, 105, 109, 106], RY = [343, 421, 500, 578, 656], CH = 73;
  var FONT = '"BingoBold","Poppins","Arial Rounded MT Bold",system-ui,sans-serif';
  var C = { min: 1, max: 10000, table: null, cap: 100000, draws: 40, loaded: false };
  var S = { bal: 0, balShow: 0, bet: 10, auto: false, autoT: 0, sound: true, turbo: false, phase: "idle", busy: false, open: false,
            press: null, pressT: 0, hold: null, holdT: 0, skip: false, last: null };
  try { var sb = Number(localStorage.getItem("bingo_stage_bet")); if (sb > 0) S.bet = sb; } catch (_) {}
  var el = {}, IMG = {}, ready = null, cv = null, g = null, Q = 1, raf = 0, lastT = 0, T = 0, tt0 = 0, tickT = 0, goldM = null, sh = null, shg = null, fontOk = null;
  var card, mk, drawn = [], seq = [], recent = [], glow = new Set(), popC = [], needS = new Set(), BN = [], FT = [], P = [], flights = [], draw = null;
  var drawT = 0, nDraw = 0, joy = 0, flash = 0, shake = 0, lc = 0, doneL = {}, R = null, stir = 0, stirT = 0, MB = [], AMB = [], statusMsg = null, statusT = 0;
  var BC = {};
  var GC = { x: 495, y: 372, r: 150, fl: 486 };
  var $ = function (s) { return document.getElementById(s); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var fmt = function (n) { return Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var hap = function (n) { if (typeof haptic === "function") try { haptic(n); } catch (_) {} };
  function xf(m) { m = Number(m); return m >= 100 ? String(Math.round(m)) : m >= 10 ? m.toFixed(1).replace(/\.0$/, "") : String(+m.toFixed(2)); }
  function walletBalance() { try { return lastProfile && isFinite(lastProfile.balance) ? Number(lastProfile.balance) : 0; } catch (_) { return 0; } }
  function playerName() { try { var p = lastProfile || {}; return String(p.first_name || p.username || "Player"); } catch (_) { return "Player"; } }

  /* ---------------- sound ---------------- */
  var ac;
  function tone(f, d, ty, v, fe, dl) {
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); var a = ac, o = a.createOscillator(), q = a.createGain(), n = a.currentTime + (dl || 0);
      o.type = ty || "sine"; o.frequency.setValueAtTime(f, n); if (fe) o.frequency.exponentialRampToValueAtTime(fe, n + d);
      q.gain.setValueAtTime(v || .06, n); q.gain.exponentialRampToValueAtTime(.0001, n + d); o.connect(q); q.connect(a.destination); o.start(n); o.stop(n + d); } catch (_) {}
  }
  function sfx(k) {
    if (!S.sound) return;
    if (k === "tap") tone(520, .06, "square", .03); else if (k === "mix") tone(180 + Math.random() * 80, .12, "triangle", .03);
    else if (k === "pop") tone(500, .2, "sine", .07, 1000); else if (k === "mark") tone(880, .12, "triangle", .06);
    else if (k === "win") [523, 659, 784, 1047, 1318].forEach(function (f, i) { tone(f, .25, "triangle", .08, 0, i * .08); });
    else if (k === "start") tone(330, .3, "sawtooth", .04, 660); else if (k === "tick") tone(1300, .03, "square", .02);
    else if (k === "drum") for (var i = 0; i < 10; i++) tone(140 + i * 12, .05, "triangle", .05, 0, i * .06);
    else if (k === "beat") { tone(70, .12, "sine", .18); tone(60, .14, "sine", .16, 0, .16); }
    else if (k === "big") [392, 523, 659, 784, 1047, 1319, 1568, 2093].forEach(function (f, i) { tone(f, .3, "triangle", .09, 0, i * .07); });
  }

  /* ---------------- assets ---------------- */
  function loadArt() {
    if (ready) return ready;
    var jobs = [["bg", "bg.jpg"], ["host", "host.png"]].map(function (a) { return new Promise(function (r) { var i = new Image(); i.onload = function () { IMG[a[0]] = i; r(); }; i.onerror = function () { r(); }; i.src = DIR + a[1]; }); });
    fontOk = new Promise(function (r) {
      try { var ff = new FontFace("BingoBold", "url(" + DIR + "Poppins-Bold.ttf)", { weight: "700" }); ff.load().then(function (f) { document.fonts.add(f); r(); }).catch(function () { r(); }); } catch (_) { r(); }
      setTimeout(r, 2500);
    });
    jobs.push(fontOk);
    ready = Promise.all(jobs).then(prepArt); return ready;
  }
  function prepArt() {
    if (!IMG.bg || goldM) return;
    var bc = document.createElement("canvas"); bc.width = IW; bc.height = IH; var b = bc.getContext("2d"); b.drawImage(IMG.bg, 0, 0);
    var hw = IW >> 1, hh = IH >> 1, d = b.getImageData(0, 0, IW, IH).data, m = document.createElement("canvas"); m.width = hw; m.height = hh;
    var mc = m.getContext("2d"), id = mc.createImageData(hw, hh);
    for (var y = 0; y < hh; y++) for (var x = 0; x < hw; x++) { var i = ((y * 2) * IW + x * 2) * 4;
      if (d[i] > 205 && d[i + 1] > 145 && d[i + 2] < 120 && d[i] - d[i + 2] > 110) { var o = (y * hw + x) * 4; id.data[o] = id.data[o + 1] = id.data[o + 2] = id.data[o + 3] = 255; } }
    mc.putImageData(id, 0, 0); mc.globalCompositeOperation = "destination-out";
    // keep the shimmer off the card, the host, the panels and every area whose baked text is repainted with real values
    [[335, 230, 330, 270], [0, 330, 640, 420], [1280, 250, 380, 500], [676, 340, 566, 400], [1290, 70, 360, 135], [190, 60, 215, 60], [140, 800, 280, 100], [1500, 770, 130, 150]].forEach(function (r) { mc.fillRect(r[0] / 2, r[1] / 2, r[2] / 2, r[3] / 2); });
    goldM = m; sh = document.createElement("canvas"); sh.width = hw; sh.height = hh; shg = sh.getContext("2d");
  }

  /* ---------------- balls ---------------- */
  function bcol(n) { return n <= 15 ? ["#ff8a8a", "#d81e1e", "#6a0808"] : n <= 30 ? ["#8ac0ff", "#1e63e0", "#0a2470"] : n <= 45 ? ["#8aff8a", "#22b422", "#0a560a"] : n <= 60 ? ["#ffcf80", "#f08a1a", "#7a3c00"] : ["#dca8ff", "#8a2ae0", "#3c0e70"]; }
  function ball(n) {
    if (BC[n]) return BC[n];
    var c = document.createElement("canvas"); c.width = c.height = 140; var x = c.getContext("2d"), k = bcol(n), q = x.createRadialGradient(48, 44, 6, 70, 70, 70);
    q.addColorStop(0, k[0]); q.addColorStop(.55, k[1]); q.addColorStop(1, k[2]); x.fillStyle = q; x.beginPath(); x.arc(70, 70, 67, 0, 6.3); x.fill();
    x.fillStyle = "#fff"; x.beginPath(); x.arc(70, 70, 39, 0, 6.3); x.fill(); x.strokeStyle = "rgba(0,0,0,.18)"; x.lineWidth = 2; x.stroke();
    x.fillStyle = "#111"; x.font = "700 40px " + FONT; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(n, 70, 73);
    x.fillStyle = "rgba(255,255,255,.6)"; x.beginPath(); x.ellipse(44, 32, 19, 9, -.6, 0, 6.3); x.fill(); return (BC[n] = c);
  }

  /* ---------------- board state (server card is row-major; the stage works column-major: card[c][r]) ---------------- */
  function blankBoard() {
    card = []; mk = []; for (var c = 0; c < 5; c++) { card.push([0, 0, 0, 0, 0]); mk.push([false, false, false, false, false]); } mk[2][2] = true;
    drawn = []; recent = []; glow = new Set(); popC = []; needS = new Set(); lc = 0; doneL = {}; flights = []; draw = null; seq = []; nDraw = 0; R = null;
  }
  function putCard(flat) { for (var c = 0; c < 5; c++) for (var r = 0; r < 5; r++) card[c][r] = flat[r * 5 + c] || 0; mk[2][2] = true; }
  var LN = []; (function () { var i, j; for (i = 0; i < 5; i++) { LN.push([0, 1, 2, 3, 4].map(function (j) { return [i, j]; })); LN.push([0, 1, 2, 3, 4].map(function (j) { return [j, i]; })); }
    LN.push([0, 1, 2, 3, 4].map(function (i2) { return [i2, i2]; })); LN.push([0, 1, 2, 3, 4].map(function (i2) { return [i2, 4 - i2]; })); })();
  function check() {   // visual only: lines completed so far while the balls roll (the payout is the server's)
    LN.forEach(function (l, li) { if (!doneL[li] && l.every(function (p) { return mk[p[0]][p[1]]; })) { doneL[li] = 1; lc++; l.forEach(function (p) { glow.add(p[0] * 5 + p[1]); });
      FT.push({ x: 830, y: 300, l: 1.6, txt: lc + (lc === 1 ? " LINE!" : " LINES!") }); flash = .6; joy = 1; sfx("win"); hap("light"); coinBurst(lc > 2 ? 30 : 14); } });
  }
  function needCalc() {
    needS = new Set();
    LN.forEach(function (l, li) { if (doneL[li]) return; var ms = l.filter(function (p) { return !mk[p[0]][p[1]]; }); if (ms.length === 1) needS.add(ms[0][0] * 5 + ms[0][1]); });
  }
  function hasNeed(n) { for (var c = 0; c < 5; c++) for (var r = 0; r < 5; r++) if (card[c][r] === n && needS.has(c * 5 + r)) return true; return false; }
  function markNum(n, quiet) {
    for (var c = 0; c < 5; c++) for (var r = 0; r < 5; r++) if (card[c][r] === n) { mk[c][r] = true; if (!quiet) { popC.push({ c: c, r: r, t: 0 }); sfx("mark"); } }
    check(); needCalc();
  }

  /* ---------------- particles ---------------- */
  function coinBurst(n) { for (var i = 0; i < n; i++) P.push({ x: 830 + (Math.random() - .5) * 200, y: 470, vx: (Math.random() - .5) * 900, vy: -500 - Math.random() * 800, l: 2.2, ml: 2.2, g: 1900, k: "c", w: 14 + Math.random() * 10, ph: Math.random() * 6 }); }
  function confetti(n) { for (var i = 0; i < n; i++) P.push({ x: Math.random() * IW, y: -20 - Math.random() * 300, vx: (Math.random() - .5) * 100, vy: 200 + Math.random() * 250, l: 2.6, ml: 2.6, c: ["#ffd23f", "#ff4d6d", "#4dd0ff", "#7dff7d"][i % 4], w: 10 + Math.random() * 10 }); }

  /* ---------------- machine globe ---------------- */
  function poolNum() { var n, k = 0; do { n = 1 + Math.random() * 75 | 0; } while ((drawn.indexOf(n) >= 0 || MB.some(function (b) { return b.n === n; })) && ++k < 60); return n; }
  function spawnB() { MB.push({ n: poolNum(), x: GC.x + (Math.random() - .5) * 150, y: GC.y + 70 + Math.random() * 50, vx: 0, vy: 0, r: 30 }); }
  function machine(dt) {
    stirT -= dt; if (stirT <= 0) { stirT = stir > 0 ? .07 : .8; MB.forEach(function (b) { if (Math.random() < (stir > 0 ? .6 : .2)) { b.vy -= (stir > 0 ? 1100 : 320) * Math.random(); b.vx += (Math.random() - .5) * (stir > 0 ? 900 : 240); } }); if (stir > 0) sfx("mix"); }
    stir = Math.max(0, stir - dt);
    MB.forEach(function (b) { b.vy += 2400 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= Math.pow(.15, dt); var dx = b.x - GC.x, dy = b.y - GC.y, d = Math.hypot(dx, dy), mx = GC.r - b.r;
      if (d > mx) { var nx = dx / d, ny = dy / d; b.x = GC.x + nx * mx; b.y = GC.y + ny * mx; var vn = b.vx * nx + b.vy * ny; if (vn > 0) { b.vx -= 1.5 * vn * nx; b.vy -= 1.5 * vn * ny; } }
      if (b.y > GC.fl - b.r) { b.y = GC.fl - b.r; b.vy *= -.35; } });
    for (var k = 0; k < 2; k++) for (var i = 0; i < MB.length; i++) for (var j = i + 1; j < MB.length; j++) { var a = MB[i], b = MB[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
      if (d < m && d > .01) { var o = (m - d) / 2, nx = dx / d, ny = dy / d; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o; var rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rv < 0) { a.vx += nx * rv * .5; a.vy += ny * rv * .5; b.vx -= nx * rv * .5; b.vy -= ny * rv * .5; } } }
  }

  /* ---------------- the replay of the server's 40 balls ---------------- */
  function interval() { return S.turbo ? .2 : .5; }
  function startDraw() {
    if (!seq.length) { endRound(); return; }
    var n = seq.pop(); nDraw++; draw = { n: n, t: 0 }; stir = .9; drawT = interval(); if (needS.size && !S.turbo) sfx("beat");
  }
  function updDraw(dt) {
    if (!draw) return; draw.t += dt;
    if (draw.t > (S.turbo ? .18 : .32) && !draw.go) { draw.go = 1; var b = MB[0]; MB.forEach(function (q) { if (q.y < b.y) b = q; }); MB.splice(MB.indexOf(b), 1); setTimeout(spawnB, 200);
      flights.push({ n: draw.n, x: b.x, y: b.y, x0: b.x, y0: b.y, t: 0, st: 0, mark: 0 }); sfx("pop"); draw = null; }
  }
  function updFlights(dt) {
    var sp = S.turbo ? 2.4 : 1.3;
    flights.forEach(function (f) { f.t += dt * sp;
      if (f.st === 0) { var k = Math.min(1, f.t / .45), e = 1 - Math.pow(1 - k, 3); f.x = lerp(f.x0, 520, e); f.y = lerp(f.y0, 150, e); f.s = lerp(30 / 66, 1.5, e);
        if (k >= 1) { f.st = 1; f.t = 0; f.x = 520; f.y = 150; drawn.push(f.n); f.sus = hasNeed(f.n); f.marked = 0; if (f.sus && !S.turbo) sfx("drum"); } }
      else if (f.st === 1) { f.s = 1.5 + Math.sin(f.t * 8) * .04 + (f.sus ? .25 * Math.min(1, f.t) : 0); if (!f.marked && f.t > (f.sus ? .8 : .15)) { f.marked = 1; markNum(f.n); }
        if (f.t > (f.sus ? 1.1 : .35)) { f.st = 2; f.t = 0; } }
      else { var k2 = Math.min(1, f.t / .5), e2 = k2 * k2 * (3 - 2 * k2); f.x = lerp(520, 1611, e2); f.y = lerp(150, 353, e2) - Math.sin(k2 * Math.PI) * 60; f.s = lerp(1.5, 35 / 66, e2);
        if (k2 >= 1) { f.done = 1; pushRecent(f.n); } } });
    flights = flights.filter(function (f) { return !f.done; });
  }
  function pushRecent(n) { recent.push({ n: n, x: 1611 + 70, tx: 0 }); if (recent.length > 5) recent.shift(); recent.forEach(function (r, i) { r.tx = 1611 - 70 * (recent.length - 1 - i); }); }
  function finishNow() {   // Skip: show the rest of the server's balls at once
    if (S.phase !== "playing" || !R) return;
    flights = []; draw = null; seq = []; drawn = R.draws.slice(); R.draws.forEach(function (n) { markNum(n, true); });
    recent = []; R.draws.slice(-5).forEach(pushRecent); recent.forEach(function (r) { r.x = r.tx; }); nDraw = R.draws.length; endRound();
  }

  /* ---------------- one real round ---------------- */
  function say(t, bad) { el.toast.textContent = t; el.toast.classList.toggle("bad", !!bad); el.toast.classList.add("show"); clearTimeout(tt0); tt0 = setTimeout(function () { el.toast.classList.remove("show"); }, 2600); }
  function setStatus(t, secs) { statusMsg = t; statusT = secs || 0; }
  function clampBet(v) { v = Math.round(Number(v) * 100) / 100; if (!(v >= C.min)) v = C.min; if (v > C.max) v = C.max; return v; }
  function saveBet() { try { localStorage.setItem("bingo_stage_bet", String(S.bet)); } catch (_) {} }
  function ladder() { var l = LADDER.filter(function (x) { return x >= C.min && x <= C.max; }); if (l.indexOf(C.min) < 0) l.unshift(C.min); return l; }
  function betStep(d) {
    if (S.busy || S.phase === "playing") return; var l = ladder(), v = S.bet, i;
    if (d > 0) { var n = l.filter(function (x) { return x > v + 1e-9; })[0]; S.bet = n == null ? C.max : n; }
    else { var lo = l.filter(function (x) { return x < v - 1e-9; }); S.bet = lo.length ? lo[lo.length - 1] : C.min; }
    saveBet();
  }
  function maxBet() {
    if (S.busy || S.phase === "playing") return;
    var l = ladder().filter(function (x) { return x <= S.bal + 1e-9; }); S.bet = l.length ? l[l.length - 1] : C.min; saveBet(); sfx("tap"); say("Max bet " + fmt(S.bet) + " " + CUR);
  }
  function newBoardForRound() { blankBoard(); popC = []; BN = []; FT = []; P = []; }
  async function play() {
    if (!S.open) return;
    if (S.phase === "playing") { S.skip = true; finishNow(); return; }
    if (S.busy) return;
    var stake = clampBet(S.bet);
    if (!(stake >= C.min && stake <= C.max)) { S.auto = false; say("Bet must be " + C.min + " – " + C.max + " " + CUR, true); return; }
    if (S.bal + 1e-9 < stake) { S.auto = false; say("Not enough balance — tap + to deposit", true); hap("error"); return; }
    S.busy = true; S.skip = false; S.phase = "dealing"; newBoardForRound(); setStatus("Dealing your card…", 0);
    var before = S.bal; S.bal = before - stake; stir = 1.2; sfx("start"); joy = .6;
    var r0 = null, rr = null, o = null, t0 = performance.now();
    try {
      r0 = await startRealtimeRound(KEY, { stake: stake });
      S.last = { code: r0.round_code || "", commit: String(r0.seed_commit || r0.commitment || ""), seed: "" };
      rr = await realtimeAction(KEY, "play"); o = rr.outcome || {};
      if (!Array.isArray(o.card) || o.card.length !== 25 || !Array.isArray(o.draws) || !o.draws.length) throw new Error("bad server card");
    } catch (e) {
      S.busy = false; S.phase = "idle"; S.auto = false; blankBoard(); setStatus(null);
      say(String((e && e.message) || e), true); hap("error");
      try { await refreshBalance(); } catch (_) {} S.bal = walletBalance(); return;
    }
    if (!S.open) { S.busy = false; return; }
    var wait = 650 - (performance.now() - t0); if (wait > 0) await new Promise(function (r) { setTimeout(r, wait); });   // let the dealing shuffle be seen
    if (rr.server_seed && S.last) S.last.seed = String(rr.server_seed);
    putCard(o.card); seq = o.draws.slice().reverse(); nDraw = 0; C.draws = o.draws.length;
    R = { draws: o.draws.slice(), stake: stake, before: before, payout: Number(rr.payout || 0), lines: Number(o.lines || 0), line_ids: o.line_ids || [], marked: o.marked || [], status: rr.status };
    S.phase = "playing"; drawT = .25; sfx("start"); setStatus(null);
    S.busy = false;
  }
  function endRound() {
    if (S.phase !== "playing" && S.phase !== "dealing") return; if (!R) { S.phase = "idle"; return; }
    S.phase = "done"; draw = null; flights = [];
    R.vis = lc;   // lines the replay found on its own (must equal the server's count)
    // reconcile the replay with the server's own result (cells + lines)
    for (var f = 0; f < 25; f++) { var c = f % 5, r = (f / 5) | 0; if (R.marked[f] || f === 12) mk[c][r] = true; }
    glow = new Set();
    var rows = [0, 1, 2, 3, 4], flatLines = []; rows.forEach(function (r) { flatLines.push([0, 1, 2, 3, 4].map(function (c) { return r * 5 + c; })); }); rows.forEach(function (c) { flatLines.push([0, 1, 2, 3, 4].map(function (r) { return r * 5 + c; })); });
    flatLines.push([0, 6, 12, 18, 24]); flatLines.push([4, 8, 12, 16, 20]);
    (R.line_ids || []).forEach(function (li) { (flatLines[li] || []).forEach(function (fi) { glow.add((fi % 5) * 5 + ((fi / 5) | 0)); }); });
    lc = R.lines; needS = new Set(); S.skip = false;
    var p = R.payout, st = R.stake; S.bal = R.before - st + p;
    if (p > st + 1e-9) {
      var x = p / st; BN.push({ txt: x >= 50 ? "MEGA WIN" : x >= 10 ? "BIG WIN" : "NICE WIN", sub: R.lines + (R.lines === 1 ? " LINE" : " LINES"), amt: p, l: 3.4, t: 0 });
      flash = 1; joy = 1.6; shake = x >= 10 ? .7 : .3; sfx(x >= 10 ? "big" : "win"); hap("success"); coinBurst(x >= 10 ? 70 : 35); confetti(30);
      try { if (typeof celebrateWin === "function" && x >= 10) celebrateWin(); } catch (_) {}
      setStatus("You won " + fmt(p) + " " + CUR, 0);
    } else if (p > 0) { setStatus(R.lines + " line · " + fmt(p) + " " + CUR + " returned", 0); hap("light"); }
    else { setStatus(R.lines ? R.lines + " line · try again!" : "No line — try again!", 0); hap("error"); }
    S.autoT = p > st * 5 ? 4 : 2;
    (async function () { try { await refreshBalance(); if (!S.busy && S.phase !== "playing") S.bal = walletBalance(); } catch (_) {} })();
    C.loaded = false; load();
  }

  /* ---------------- canvas drawing ---------------- */
  function patch(x, y, w, h, sx) { g.drawImage(IMG.bg, sx, y, 3, h, x, y, w, h); }
  function txt(s, x, y, size, al, fill, stroke) {
    g.font = "700 " + size + "px " + FONT; g.textAlign = al || "left"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = size * .16; g.strokeStyle = stroke || "#4a2200"; g.strokeText(s, x, y);
    if (fill) g.fillStyle = fill; else { var q = g.createLinearGradient(0, y - size / 2, 0, y + size / 2); q.addColorStop(0, "#fff9b0"); q.addColorStop(.5, "#ffe44d"); q.addColorStop(1, "#ffb300"); g.fillStyle = q; }
    g.fillText(s, x, y);
  }
  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  function fit1(s, size, maxW) { g.font = "700 " + size + "px " + FONT; while (size > 12 && g.measureText(s).width > maxW) { size -= 2; g.font = "700 " + size + "px " + FONT; } return size; }
  function valueWithCur(v, x0, x1, y, size) {
    var s = fmt(v), cs = Math.round(size * .55); g.font = "700 " + size + "px " + FONT; var w = g.measureText(s).width; g.font = "700 " + cs + "px " + FONT; var cw = g.measureText(CUR).width + 8;
    while (w + cw > x1 - x0 && size > 16) { size -= 2; cs = Math.round(size * .55); g.font = "700 " + size + "px " + FONT; w = g.measureText(s).width; g.font = "700 " + cs + "px " + FONT; cw = g.measureText(CUR).width + 8; }
    var sx = (x0 + x1) / 2 - (w + cw) / 2; txt(s, sx, y, size, "left"); txt(CUR, sx + w + 8, y + size * .08, cs, "left", "#ffe9a0", "#5a2c00");
  }
  function drawCard(dealing) {
    for (var c = 0; c < 5; c++) for (var r = 0; r < 5; r++) {
      if (c === 2 && r === 2) continue;
      var x = CX[c], y = RY[r], w = CW[c], m = mk[c][r], n = card[c][r];
      if (dealing) n = c * 15 + 1 + ((Math.floor(T * 14) * 7 + c * 5 + r * 3 + c * r) % 15);
      var q = g.createLinearGradient(0, y, 0, y + CH); q.addColorStop(0, "#fffaf0"); q.addColorStop(1, "#f0e2c2"); g.fillStyle = q; rr(x, y, w, CH, 10); g.fill();
      var pc = null; for (var i = 0; i < popC.length; i++) if (popC[i].c === c && popC[i].r === r) { pc = popC[i]; break; }
      var k = pc ? Math.min(1, pc.t / .35) : 1, sc2 = m ? lerp(1.7, 1, 1 - Math.pow(1 - k, 3)) : 1;
      if (m && n) { g.save(); g.translate(x + w / 2, y + CH / 2); g.scale(sc2, sc2); var dg = g.createRadialGradient(-8, -8, 4, 0, 0, 36); dg.addColorStop(0, "#ff9ab4"); dg.addColorStop(.6, "#e0194f"); dg.addColorStop(1, "#9a0a34");
        g.fillStyle = dg; g.beginPath(); g.arc(0, 0, 33, 0, 6.3); g.fill(); g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = 3; g.stroke(); g.restore(); txt(n, x + w / 2, y + CH / 2 + 2, 40, "center", "#fff", "#6a0a24"); }
      else if (n) { g.globalAlpha = dealing ? .45 : 1; txt(n, x + w / 2, y + CH / 2 + 2, 42, "center", "#161616", "rgba(255,255,255,0)"); g.globalAlpha = 1; }
      if (glow.has(c * 5 + r)) { g.save(); g.strokeStyle = "rgba(255,215,60," + (.6 + .4 * Math.sin(T * 8)) + ")"; g.lineWidth = 6; g.shadowColor = "#ffcc00"; g.shadowBlur = 14; rr(x - 2, y - 2, w + 4, CH + 4, 12); g.stroke(); g.restore(); }
    }
    popC.forEach(function (p) { p.t += 1 / 60; });
    var hv = null; for (var j = 0; j < flights.length; j++) if (flights[j].st === 1) { hv = flights[j]; break; }
    if (hv) for (var c2 = 0; c2 < 5; c2++) for (var r2 = 0; r2 < 5; r2++) if (card[c2][r2] === hv.n) { g.save(); g.strokeStyle = "rgba(255,255,255," + (.6 + .4 * Math.sin(T * 14)) + ")"; g.lineWidth = 7; g.shadowColor = "#fff"; g.shadowBlur = 18; rr(CX[c2] - 3, RY[r2] - 3, CW[c2] + 6, CH + 6, 13); g.stroke(); g.restore(); }
    if (S.phase === "playing") needS.forEach(function (i) { var c3 = (i / 5) | 0, r3 = i % 5; if (mk[c3][r3]) return; g.save(); g.strokeStyle = "rgba(80,230,255," + (.5 + .5 * Math.sin(T * 6)) + ")"; g.lineWidth = 4; g.setLineDash([10, 7]); rr(CX[c3] + 2, RY[r3] + 2, CW[c3] - 4, CH - 4, 10); g.stroke(); g.restore(); });
  }
  function maxWin() { var mult = C.table && C.table["7"] ? Number(C.table["7"]) : 1000; return Math.min(C.cap || 1e9, S.bet * mult); }
  function drawPay() {
    patch(1300, 490, 342, 252, 1310);
    var rows = [1, 2, 3, 4, 5, 6, 7], y0 = 515, dy = 33;
    rows.forEach(function (n, i) { var y = y0 + i * dy;
      if (lc >= 1 && Math.min(lc, 7) === n) { g.fillStyle = "rgba(255,215,60," + (.28 + .18 * Math.sin(T * 10)) + ")"; rr(1302, y - 16, 336, 32, 8); g.fill(); }
      txt(n + (n === 7 ? "+" : "") + (n === 1 ? " line" : " lines"), 1324, y, 24, "left", "#fff", "#1a1040");
      var v = C.table && C.table[String(n)] != null ? "x" + xf(C.table[String(n)]) : "—"; txt(v, 1630, y, 26, "right", n === 7 ? "#fff36a" : "#ffe23a", "#3a2000");
      if (i < 6) { g.fillStyle = "rgba(255,255,255,.09)"; g.fillRect(1318, y + 16, 312, 2); } });
  }
  function frame(now) {
    if (!S.open) { raf = 0; return; }
    var dt = Math.min(.05, (now - lastT) / 1000); lastT = now; T += dt;
    S.balShow += (S.bal - S.balShow) * Math.min(1, dt * 5); if (Math.abs(S.bal - S.balShow) < .5) S.balShow = S.bal;
    tickT -= dt; if (S.balShow < S.bal - 1 && tickT <= 0) { tickT = .07; sfx("tick"); }
    if (S.hold && S.phase !== "playing" && !S.busy) { S.holdT -= dt; if (S.holdT <= 0) { S.holdT = .09; betStep(S.hold === "plus" ? 1 : -1); } }
    if (S.phase === "playing") { drawT -= dt; var susp = flights.some(function (f) { return f.st === 1 && f.sus; }); if (drawT <= 0 && !draw && !susp) startDraw(); }
    if (S.auto && !S.busy && S.phase !== "playing" && S.phase !== "dealing") { S.autoT -= dt; if (S.autoT <= 0) { if (S.bal + 1e-9 >= clampBet(S.bet)) play(); else { S.auto = false; say("Auto play stopped — not enough balance", true); } } }
    if (statusT > 0) { statusT -= dt; if (statusT <= 0) statusMsg = null; }
    machine(dt); updDraw(dt); updFlights(dt); render(dt); raf = requestAnimationFrame(frame);
  }
  function render(dt) {
    if (!IMG.bg || !IMG.host || !g) return;
    g.save(); if (shake > 0) { g.translate((Math.random() - .5) * 8 * shake, (Math.random() - .5) * 8 * shake); shake = Math.max(0, shake - dt * 2); }
    g.drawImage(IMG.bg, 0, 0);
    g.save(); g.globalCompositeOperation = "lighter";
    [[260, -20, 1], [1420, -20, -1]].forEach(function (o, i) { g.save(); g.translate(o[0], o[1]); g.rotate(Math.sin(T * .5 + i * 2) * .35 * o[2]); var q = g.createLinearGradient(0, 0, 0, 700); q.addColorStop(0, "rgba(255,230,160,.16)"); q.addColorStop(1, "rgba(255,230,160,0)");
      g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.lineTo(-120, 700); g.lineTo(120, 700); g.fill(); g.restore(); });
    AMB.forEach(function (a) { a.y -= a.v * dt; if (a.y < -10) a.y = IH + 10; g.fillStyle = "rgba(255,230,160," + ((.4 + .4 * Math.sin(T * 2 + a.p)) * .7) + ")"; g.beginPath(); g.arc(a.x, a.y, a.r, 0, 6.3); g.fill(); });
    g.restore();
    /* globe balls */
    g.save(); g.beginPath(); g.arc(GC.x, GC.y, GC.r + 4, 0, 6.3); g.clip();
    MB.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (b) { var s = b.r * 2.05; g.drawImage(ball(b.n), b.x - s / 2, b.y - s / 2, s, s); });
    var gl = g.createLinearGradient(GC.x - 150, GC.y - 150, GC.x + 100, GC.y + 80); gl.addColorStop(0, "rgba(255,255,255,.22)"); gl.addColorStop(.4, "rgba(255,255,255,0)"); g.fillStyle = gl; g.fillRect(GC.x - 160, GC.y - 160, 320, 320); g.restore();
    g.strokeStyle = "rgba(255,255,255,.45)"; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.arc(GC.x, GC.y, GC.r + 2, 3.5, 4.2); g.stroke();
    /* host */
    var hb = -Math.abs(Math.sin(T * 9)) * 14 * joy; g.save(); g.translate(300, 756); g.scale(1 + .006 * Math.sin(T * 1.8), 1 + .009 * Math.sin(T * 1.8 + 1)); g.rotate(Math.sin(T * 1.1) * .004);
    g.translate(-300, -756 + hb + Math.sin(T * 1.8) * 2); g.drawImage(IMG.host, 0, 142);
    if ((T % 4.6) < .13) { g.fillStyle = "#e8aa80"; [[183, 275], [245, 288]].forEach(function (e) { g.beginPath(); g.ellipse(e[0], e[1], 23, 12, .1, 0, 6.3); g.fill(); g.strokeStyle = "#2a1410"; g.lineWidth = 4; g.lineCap = "round"; g.beginPath(); g.arc(e[0], e[1] - 4, 18, .3, 2.85); g.stroke(); }); }
    g.restore(); joy = Math.max(0, joy - dt * 1.2);
    /* card */
    drawCard(S.phase === "dealing");
    /* recent numbers */
    { var q = g.createLinearGradient(0, 313, 0, 395); q.addColorStop(0, "#111848"); q.addColorStop(1, "#080b2a"); g.fillStyle = q; rr(1298, 313, 346, 82, 10); g.fill(); }
    recent.forEach(function (r) { r.x += (r.tx - r.x) * Math.min(1, dt * 9); g.drawImage(ball(r.n), r.x - 35, 353 - 35, 70, 70); });
    /* payout table (the server's real multipliers) */
    drawPay();
    /* player + balance (real wallet) */
    patch(158, 30, 225, 38, 378);
    { var av = g.createRadialGradient(70, 62, 4, 84, 76, 50); av.addColorStop(0, "#9a6bff"); av.addColorStop(1, "#2a0f6a"); g.fillStyle = av; g.beginPath(); g.arc(84, 76, 47, 0, 6.3); g.fill();
      txt((playerName().trim().charAt(0) || "?").toUpperCase(), 84, 79, 52, "center", "#fff", "#2a0f6a"); }
    { var nm = playerName(); var ns = fit1(nm, 26, 215); txt(nm, 160, 48, ns, "left", "#fff", "#12052a"); }
    patch(203, 75, 172, 38, 378); valueWithCur(S.balShow, 205, 374, 92, 30);
    /* MAX WIN (replaces the demo's fake jackpot) */
    patch(1322, 78, 276, 42, 1316); txt("MAX WIN", 1460, 99, 44, "center");
    patch(1300, 138, 322, 56, 1285); valueWithCur(maxWin(), 1304, 1620, 166, 46);
    /* bet */
    patch(150, 828, 252, 56, 146); valueWithCur(S.bet, 152, 398, 857, 40);
    /* status pill */
    { var s = statusMsg || (S.phase === "playing" ? "Ball " + nDraw + " / " + C.draws : S.phase === "dealing" ? "Dealing your card…" : "Press PLAY"); var sz = fit1(s, 30, 330); txt(s, 495, 530, sz, "center", "#fff6c8", "#5a2c00"); }
    /* flights */
    flights.forEach(function (f) { var s = 132 * f.s; g.save(); g.shadowColor = "rgba(255,230,120,.8)"; g.shadowBlur = f.st === 1 ? 30 : 12; g.drawImage(ball(f.n), f.x - s / 2, f.y - s / 2, s, s); g.restore(); });
    /* buttons */
    var pul = .5 + .5 * Math.sin(T * 4), playing = S.phase === "playing";
    g.save(); g.globalCompositeOperation = "lighter"; g.strokeStyle = "rgba(80,255,80," + (S.busy ? .1 : .2 + .25 * pul) + ")"; g.lineWidth = 10; rr(579, 764, 507, 152, 76); g.stroke(); g.restore();
    if (playing || S.phase === "dealing") {   // PLAY becomes SKIP while the server's balls roll
      patch(655, 792, 380, 100, 640); var lbl = playing ? "SKIP" : "DEALING"; txt(lbl, 842, 848, 64, "center", "#fff", "#0a4a10");
      if (playing) { g.fillStyle = "#fff"; [0, 34].forEach(function (o) { g.beginPath(); g.moveTo(955 + o, 826); g.lineTo(955 + o + 30, 848); g.lineTo(955 + o, 870); g.closePath(); g.fill(); }); }
    } else if (S.bal + 1e-9 < S.bet) { g.fillStyle = "rgba(0,0,0,.45)"; rr(575, 760, 515, 160, 80); g.fill(); }
    if (S.auto) { g.strokeStyle = "#ffd23f"; g.lineWidth = 7; g.beginPath(); g.arc(1202, 845, 78, 0, 6.3); g.stroke(); txt("ON", 1202, 780, 30, "center"); }
    /* quick-pick slot is a real Max Bet button (a card is dealt by the server, so there is nothing to quick-pick) */
    patch(1528, 785, 84, 117, 1519); g.fillStyle = "#ffd23f"; g.beginPath(); g.arc(1570, 812, 22, 0, 6.3); g.fill(); g.strokeStyle = "#a85a00"; g.lineWidth = 4; g.stroke(); txt("$", 1570, 814, 28, "center", "#8a4a00", "rgba(255,255,255,0)");
    txt("Max", 1570, 858, 26, "center", "#fff", "#7a3500"); txt("Bet", 1570, 884, 26, "center", "#fff", "#7a3500");
    if (S.pressT > 0) { S.pressT -= dt; var b = BT[S.press]; if (b) { g.fillStyle = "rgba(255,255,255," + (S.pressT * 1.6) + ")"; rr(b[0], b[1], b[2], b[3], b[2] > 200 ? 70 : b[2] * .5); g.fill(); } }
    /* top-bar icons are DOM buttons; turbo glow */
    /* shimmer */
    if (goldM) { var bx = ((T * 420) % (IW * 2.2)) - 300; shg.clearRect(0, 0, IW >> 1, IH >> 1); var sq = shg.createLinearGradient(bx / 2 - 60, 0, bx / 2 + 60, IH / 4); sq.addColorStop(0, "rgba(255,255,255,0)"); sq.addColorStop(.5, "rgba(255,255,255,.95)"); sq.addColorStop(1, "rgba(255,255,255,0)");
      shg.fillStyle = sq; shg.fillRect(0, 0, IW >> 1, IH >> 1); shg.globalCompositeOperation = "destination-in"; shg.drawImage(goldM, 0, 0); shg.globalCompositeOperation = "source-over";
      g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = .45; g.drawImage(sh, 0, 0, IW, IH); g.restore(); }
    /* confetti + text */
    P = P.filter(function (p) { return (p.l -= dt) > 0; });
    P.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; if (p.g) p.vy += p.g * dt;
      if (p.k === "c") { var w = p.w * Math.abs(Math.cos(p.l * 7 + p.ph)) + 2; g.fillStyle = "#ffc61a"; g.strokeStyle = "#b87400"; g.lineWidth = 2; g.beginPath(); g.ellipse(p.x, p.y, w, p.w, 0, 0, 6.3); g.fill(); g.stroke(); }
      else { g.fillStyle = p.c; g.save(); g.translate(p.x, p.y); g.rotate(p.l * 5); g.fillRect(-p.w / 2, -3, p.w, 6); g.restore(); } });
    BN.forEach(function (b) { b.l -= dt; b.t += dt; var k = Math.min(1, b.t / .45), e = 1 + Math.sin(k * Math.PI) * .22 - (1 - k) * .8, al = Math.min(1, b.l * 2);
      g.save(); g.globalAlpha = al; g.translate(830, 430); g.save(); g.rotate(b.t * .6); g.globalCompositeOperation = "lighter";
      for (var i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.fillStyle = "rgba(255,215,90,.16)"; g.beginPath(); g.moveTo(0, 0); g.lineTo(-70, -560); g.lineTo(70, -560); g.fill(); }
      g.restore(); g.scale(e, e); txt(b.txt, 0, -30, 120, "center"); txt(fmt(b.amt * Math.min(1, b.t / 1.1)) + " " + CUR, 0, 70, 72, "center"); txt(b.sub, 0, 140, 36, "center", "#fff6c8", "#5a2c00"); g.restore(); });
    BN = BN.filter(function (b) { return b.l > 0; });
    FT.forEach(function (f) { f.l -= dt; f.y -= 40 * dt; g.globalAlpha = Math.min(1, f.l * 2); txt(f.txt, f.x, f.y, 46, "center"); g.globalAlpha = 1; }); FT = FT.filter(function (f) { return f.l > 0; });
    if (flash > 0) { g.fillStyle = "rgba(255,230,140," + (flash * .22) + ")"; g.fillRect(0, 0, IW, IH); flash -= dt * 1.4; }
    g.restore();
  }

  /* ---------------- DOM ---------------- */
  var BT = { minus: [52, 818, 78, 78], plus: [422, 818, 78, 78], play: [575, 760, 515, 160], auto: [1118, 768, 168, 155], clear: [1300, 768, 168, 155], max: [1484, 768, 168, 155] };
  function build() {
    if ($("bgs")) return;
    var d = document.createElement("div"); d.id = "bgs";
    var hits = Object.keys(BT).map(function (k) { var b = BT[k], rd = k === "play" ? "pill" : (k === "minus" || k === "plus") ? "round" : "round";
      var lb = { minus: "Bet minus", plus: "Bet plus", play: "Play", auto: "Auto play", clear: "Clear card", max: "Max bet" }[k];
      return '<button type="button" class="hit ' + rd + '" id="bgs-' + (k === "play" ? "go" : k) + '" aria-label="' + lb + '" style="left:' + b[0] + "px;top:" + b[1] + "px;width:" + b[2] + "px;height:" + b[3] + 'px"></button>'; }).join("");
    d.innerHTML = '<div id="bgs-stage"><canvas id="bgs-c"></canvas>' + hits +
      '<button type="button" class="hud" id="bgs-back" aria-label="Back" style="left:398px">‹</button>' +
      '<button type="button" class="hud" id="bgs-snd" aria-label="Sound" style="left:456px"><span id="bgs-sic">🔊</span></button>' +
      '<button type="button" class="hud" id="bgs-turbo" aria-label="Turbo" style="left:514px">⚡</button>' +
      '<button type="button" class="hud" id="bgs-info" aria-label="Rules and paytable" style="left:572px;font-size:30px">ℹ️</button>' +
      '<button type="button" class="hud" id="bgs-topup" aria-label="Deposit" style="left:630px">+</button>' +
      '<div id="bgs-toast"></div><div id="bgs-modal"></div></div>';
    document.body.appendChild(d);
    el.root = d; el.stage = $("bgs-stage"); el.c = $("bgs-c"); el.toast = $("bgs-toast"); el.modal = $("bgs-modal"); el.sic = $("bgs-sic"); el.turbo = $("bgs-turbo");
    cv = el.c; g = cv.getContext("2d");
    function press(k) { S.press = k; S.pressT = .15; sfx("tap"); }
    function hold(k, dir) {
      var b = $("bgs-" + k);
      b.addEventListener("pointerdown", function (e) { press(k); S.hold = k; S.holdT = .4; betStep(dir); if (e.preventDefault) e.preventDefault(); });
      ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) { b.addEventListener(ev, function () { S.hold = null; }); });
    }
    hold("minus", -1); hold("plus", 1);
    $("bgs-go").onclick = function () { press("play"); play(); };
    $("bgs-auto").onclick = function () { press("auto"); S.auto = !S.auto; if (S.auto) { S.autoT = .3; say("Auto play ON — every round is a real bet"); } else say("Auto play OFF"); };
    $("bgs-clear").onclick = function () { press("clear"); if (S.phase === "playing" || S.busy) return; blankBoard(); BN = []; FT = []; statusMsg = null; S.phase = "idle"; };
    $("bgs-max").onclick = function () { press("max"); maxBet(); };
    $("bgs-back").onclick = function () { leave("lobby"); };
    $("bgs-topup").onclick = function () { leave("wallet"); };
    $("bgs-snd").onclick = function () { S.sound = !S.sound; el.sic.textContent = S.sound ? "🔊" : "🔇"; say(S.sound ? "Sound ON" : "Sound OFF"); };
    $("bgs-turbo").onclick = function () { S.turbo = !S.turbo; el.turbo.style.background = S.turbo ? "radial-gradient(#ffb347,#c85a00)" : ""; say(S.turbo ? "Turbo ON" : "Turbo OFF"); };
    $("bgs-info").onclick = showInfo;
    el.modal.onclick = function (e) { if (e.target === el.modal || (e.target.classList && e.target.classList.contains("x"))) el.modal.classList.remove("show"); };
    addEventListener("resize", fit); addEventListener("orientationchange", function () { setTimeout(fit, 120); });
    new MutationObserver(function () { var pg = $("page-" + KEY); if (S.open && pg && !pg.classList.contains("active")) close(); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"] });
    for (var i = 0; i < 40; i++) AMB.push({ x: Math.random() * IW, y: Math.random() * IH, v: 10 + Math.random() * 25, r: 1.5 + Math.random() * 2.5, p: Math.random() * 6 });
    for (var j = 0; j < 12; j++) { spawnB(); MB[j].y = GC.y + Math.random() * 100; }
    blankBoard();
  }
  function showInfo() {
    var tb = C.table || {}, rows = [1, 2, 3, 4, 5, 6, 7].map(function (n) { return "<div><span>" + n + (n === 7 ? "+" : "") + (n === 1 ? " line" : " lines") + "</span><b>" + (tb[n] != null ? "×" + xf(tb[n]) : "—") + "</b></div>"; }).join("");
    var pr = S.last ? '<p class="proof">Last round ' + esc(S.last.code) + (S.last.commit ? " · COMMIT " + esc(S.last.commit.slice(0, 20)) + "…" : "") + (S.last.seed ? " · SERVER SEED " + esc(S.last.seed.slice(0, 20)) + "…" : "") + "</p>" : "";
    el.modal.innerHTML = '<div class="box"><h2>🎱 Bingo · how it pays</h2><p>Each round the server deals you a 5×5 card (the centre ★ is free) and draws <b>' + C.draws + '</b> of 75 balls. You win for every completed line: <b>5 rows + 5 columns + 2 diagonals = 12 lines</b>. The more lines, the bigger the prize.</p>' +
      '<div class="pt">' + rows + '</div><p>Values are multiples of your bet with the house edge already applied; 8 or more lines pay the same as 7. Highest payout per round is capped at ' + fmt(C.cap) + " " + CUR + ".</p>" + pr + '<button type="button" class="x">OK</button></div>';
    el.modal.classList.add("show");
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fit() {
    if (!el.stage) return; var vw = innerWidth, vh = innerHeight, por = vh > vw * 1.15, k = por ? Math.min(vh / IW, vw / IH) : Math.min(vw / IW, vh / IH);
    el.stage.style.transform = "rotate(" + (por ? 90 : 0) + "deg) scale(" + k + ")";
    Q = Math.min(2, Math.max(.75, k * (devicePixelRatio || 1))); cv.width = Math.round(IW * Q); cv.height = Math.round(IH * Q); g.setTransform(Q, 0, 0, Q, 0, 0);
  }
  function load() {
    if (C.loaded) return Promise.resolve();
    return apiFetch("/games/" + KEY + "/settings").then(function (s) {
      C.min = Number(s.min_stake) || 1; C.max = Number(s.max_stake) || 10000; if (s.bingo_table) C.table = s.bingo_table; if (s.bingo_draws) C.draws = Number(s.bingo_draws); if (s.max_round_payout) C.cap = Number(s.max_round_payout);
      C.loaded = true; S.bet = clampBet(S.bet);
    }).catch(function () { C.loaded = true; });
  }
  function open() {
    build(); S.open = true; el.root.classList.add("on"); document.documentElement.style.overflow = "hidden";
    S.bal = S.balShow = walletBalance(); S.bet = clampBet(S.bet); fit(); lastT = performance.now(); if (!raf) raf = requestAnimationFrame(frame);
    try { if (typeof refreshBalance === "function") refreshBalance().then(function () { if (!S.busy && S.phase !== "playing") S.bal = walletBalance(); }).catch(function () {}); } catch (_) {}
  }
  function close() {
    if (!S.open) return; S.open = false; S.auto = false; S.hold = null; el.root.classList.remove("on"); el.modal.classList.remove("show"); document.documentElement.style.overflow = "";
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (S.phase === "playing" || S.phase === "dealing") { S.phase = "idle"; blankBoard(); statusMsg = null; }
  }
  function leave(page) { var p = typeof page === "string" ? page : "lobby"; close(); try { goToPage(p); } catch (_) {} }

  window.setupBingo = async function () {
    var root = document.getElementById(KEY + "-controls");
    ["-scene", "-play", "-result"].forEach(function (s) { var e = document.getElementById(KEY + s); if (e) e.style.display = "none"; });
    if (root) root.innerHTML = "";
    open();
    C.loaded = false; await Promise.all([load(), loadArt()]); if (!S.open) return;
    S.bet = clampBet(S.bet);
  };
  window.BingoStage = { state: S, config: C, play: play, open: open, close: close, round: function () { return R; } };
})();
