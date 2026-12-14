/* BUFFALO PLAINS - animated full-art stage (design from the Buffalo Plains demo).
   5x3 slot, 243 ways, coin scatters start the Stampede Bonus (free spins, wins x2).
   REAL BETTING: the SERVER stops every reel (base spin and each free spin), evaluates the ways, applies the disclosed edge and pays,
   all in one round (/api/games/buffalo/round/start + /action). This file only draws what the server returned: it has no random
   result, no local balance, no local paytable and no fake jackpot. Loaded after app.js (needs apiFetch, startRealtimeRound,
   realtimeAction, refreshBalance, lastProfile, goToPage). Art: buffalo_plains_art/. Styles: kdm_buffalo_stage.css.
   The server symbol names are only re-skinned here (visual mapping, same pay order): buffalo->lion, eagle->eagle, wolf->zebra,
   cactus->giraffe, A K Q J unchanged, coin->SCATTER. */
(function () {
  "use strict";
  var KEY = "buffalo", CUR = "ETB";
  var SYMS = ["J", "Q", "K", "A", "cactus", "wolf", "eagle", "buffalo", "coin"];          // names the server grid uses
  var SKIN = { J: "J", Q: "Q", K: "K", A: "A", cactus: "giraffe", wolf: "zebra", eagle: "eagle", buffalo: "lion", coin: "scatter" };
  var SNAME = { J: "J", Q: "Q", K: "K", A: "A", cactus: "GIRAFFE", wolf: "ZEBRA", eagle: "EAGLE", buffalo: "LION", coin: "SCATTER" };
  var ART = { plate: "plate.jpg", mascot: "mascot.png", gold: "title_gold.png", J: "J.png", Q: "Q.png", K: "K.png", A: "A.png", giraffe: "giraffe.png", zebra: "zebra.png", eagle: "eagle.png", lion: "lion.png", scatter: "scatter.png" };
  var DIR = "buffalo_plains_art/";
  var LADDER = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
  var COLS = [[408, 568], [584, 745], [762, 925], [942, 1105], [1122, 1280]], RY = 270, RH = 453, CH = RH / 3, L = 24;
  var B = { min: 1, max: 10000, table: null, fs: { 3: 8, 4: 12, 5: 20 }, mult: 2, loaded: false, busy: false, auto: 0, skip: false, sound: true, bet: 10, shown: 0, last: null, hl: {}, free: 0, freeTotal: 0, lastWin: 0, open: false };
  var el = {}, IM = {}, reels = null, ctx = null, cv = null, Q = 1, raf = 0, P = [], STR = [], henJ = 0, tc = null, TC = null, ready = null, finishNow = null, tt0 = 0, msgT = 0;
  var rnd = Math.random, md = function (a, n) { return ((a % n) + n) % n; };
  var $ = function (s) { return document.getElementById(s); };
  var hap = function (n) { if (typeof haptic === "function") try { haptic(n); } catch (_) {} };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, B.skip ? 15 : ms); }); };
  var fmt = function (n) { return Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  function xf(m) { m = Number(m); return m >= 100 ? String(Math.round(m)) : m >= 10 ? m.toFixed(1).replace(/\.0$/, "") : String(+m.toFixed(2)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function walletBalance() { try { return lastProfile && isFinite(lastProfile.balance) ? Number(lastProfile.balance) : 0; } catch (_) { return 0; } }
  function symSrc(n) { return DIR + ART[SKIN[n]]; }

  /* ---------------- sound ---------------- */
  var ac;
  function snd(f, d, t, v, f2) {
    if (!B.sound) return; d = d || .1; t = t || "sine"; v = v == null ? .07 : v;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); var o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime; o.type = t; o.frequency.setValueAtTime(f, n); if (f2) o.frequency.exponentialRampToValueAtTime(f2, n + d); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + d); o.connect(g); g.connect(ac.destination); o.start(); o.stop(n + d); } catch (_) {}
  }
  function jingle() { [523, 659, 784, 1047, 1319].forEach(function (f, i) { setTimeout(function () { snd(f, .28, "triangle", .1); }, i * 100); }); }

  function loadArt() {
    if (ready) return ready;
    ready = Promise.all(Object.keys(ART).map(function (k) { return new Promise(function (r) { var i = new Image(); i.onload = function () { IM[k] = i; r(); }; i.onerror = function () { r(); }; i.src = DIR + ART[k]; }); }));
    return ready;
  }

  /* ---------------- DOM ---------------- */
  function build() {
    if ($("bx")) return;
    var d = document.createElement("div"); d.id = "bx";
    d.innerHTML = '<div id="bx-blur"></div><div id="bx-stage"><canvas id="bx-c"></canvas>' +
      '<button type="button" id="bx-back" aria-label="Back">‹</button>' +
      '<div id="bx-prof"><i class="cn">$</i><b id="bx-bal" title="' + CUR + '">0.00</b><button type="button" id="bx-topup" aria-label="Deposit">+</button></div>' +
      '<button type="button" id="bx-menu" aria-label="Menu">☰</button>' +
      '<button type="button" class="jp" id="bx-j1" style="left:1274px;top:10px;width:378px;height:108px"></button>' +
      '<button type="button" class="jp" id="bx-j2" style="left:1284px;top:110px;width:372px;height:98px"></button>' +
      '<button type="button" class="jp" id="bx-j3" style="left:1324px;top:203px;width:332px;height:92px"></button>' +
      '<button type="button" class="jp" id="bx-j4" style="left:1328px;top:290px;width:330px;height:92px"></button>' +
      '<div id="bx-bet"><h4>Bet Amount</h4><div><button type="button" id="bx-minus" class="rb" aria-label="minus">−</button><button type="button" id="bx-bv">0.00</button><button type="button" id="bx-plus" class="rb" aria-label="plus">+</button></div></div>' +
      '<button type="button" id="bx-spin"><i>↻</i><span>SPIN</span></button>' +
      '<button type="button" id="bx-auto" class="pb"><i>↻</i><span>Auto<br>Play</span></button>' +
      '<button type="button" id="bx-max" class="pb"><i>🪙</i>Max<br>Bet</button>' +
      '<div id="bx-winbox"><h4 id="bx-lwt">Last Win</h4><b id="bx-lw">0.00</b></div>' +
      '<div id="bx-winpop"><small>WIN</small><b id="bx-wv">0.00</b></div>' +
      '<div id="bx-msg"></div>' +
      '<div id="bx-modal"></div><div id="bx-toast"></div></div>';
    document.body.appendChild(d);
    ["blur", "stage", "c", "back", "bal", "prof", "topup", "menu", "bv", "minus", "plus", "auto", "max", "spin", "winbox", "lwt", "lw", "winpop", "wv", "msg", "modal", "toast"].forEach(function (k) { el[k] = $("bx-" + k); });
    el.root = d; cv = el.c; ctx = cv.getContext("2d");
    tc = (TC = document.createElement("canvas")).getContext("2d"); TC.width = 590; TC.height = 215;
    var HS = [[600, 60], [1050, 70], [850, 40], [760, 180], [1000, 150], [1500, 630], [1560, 680], [1440, 610], [1330, 60], [1330, 150], [40, 780], [400, 420], [470, 330], [1250, 520]];
    STR = []; for (var i = 0; i < 40; i++) { var q = HS[i % HS.length]; STR.push({ x: q[0] + (rnd() - .5) * 40, y: q[1] + (rnd() - .5) * 40, p: rnd() * 6, s: 5 + rnd() * 9 }); }
    reels = COLS.map(function () { var S = []; for (var k = 0; k < L; k++) S.push(rndSym()); return { S: S, pos: 0, v: 0, st: "idle", stopAt: 0, t0: 0 }; });

    el.back.onclick = function () { leave(); };
    el.spin.onclick = function () { if (B.busy) { B.skip = true; paint(); } else spin(); };
    el.max.onclick = function () { if (B.busy) return; var m = Math.min(B.max, Math.floor(walletBalance() * 100) / 100); setBet(m >= B.min ? m : B.min); };
    el.minus.onclick = function () { step(-1); }; el.plus.onclick = function () { step(1); };
    el.bv.onclick = betPicker;
    el.auto.onclick = function () { if (B.auto > 0) { B.auto = 0; paint(); toast("Auto Play stopped"); } else if (!B.busy) { B.auto = 10; paint(); spin(); } snd(600, .06, "square", .04); };
    el.topup.onclick = function () { leave("wallet"); };
    el.menu.onclick = menu;
    [1, 2, 3, 4].forEach(function (n) { $("bx-j" + n).onclick = showPaytable; });
    el.modal.onclick = function (e) {
      var t = e.target; if (t === el.modal || (t.classList && t.classList.contains("x"))) { el.modal.classList.remove("show"); return; }
      var b = t.closest ? t.closest("[data-act],[data-bet]") : null; if (!b) return;
      if (b.dataset.bet) { setBet(+b.dataset.bet); el.modal.classList.remove("show"); return; }
      var a = b.dataset.act;
      if (a === "pt") showPaytable(); else if (a === "bon") bonusInfo(); else if (a === "rank") leave("leaderboard"); else if (a === "dep") leave("wallet");
      else if (a === "snd") { B.sound = !B.sound; b.textContent = soundLabel(); toast(B.sound ? "Sound ON" : "Sound OFF"); }
    };
    window.addEventListener("resize", fit);
    new MutationObserver(function () { var pg = $("page-" + KEY); if (B.open && pg && !pg.classList.contains("active")) close(); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"] });
  }
  function rndSym() { return SYMS[Math.floor(rnd() * SYMS.length)]; }
  function soundLabel() { return (B.sound ? "🔊" : "🔇") + " Sound: " + (B.sound ? "ON" : "OFF"); }
  function toast(t, bad) { el.toast.textContent = t; el.toast.classList.toggle("bad", !!bad); el.toast.classList.add("show"); clearTimeout(tt0); tt0 = setTimeout(function () { el.toast.classList.remove("show"); }, 2200); }
  function flash(big, small) { el.msg.innerHTML = esc(big) + (small ? "<small>" + esc(small) + "</small>" : ""); el.msg.classList.remove("show"); void el.msg.offsetWidth; el.msg.classList.add("show"); }
  function modal(h) { el.modal.innerHTML = '<div class="box">' + h + '<button type="button" class="x">OK</button></div>'; el.modal.classList.add("show"); }
  function fit() {
    if (!el.stage) return; var vw = innerWidth, vh = innerHeight, por = vh > vw * 1.15, k = por ? Math.min(vh / 1672, vw / 941) : Math.min(vw / 1672, vh / 941);
    el.stage.style.transform = "rotate(" + (por ? 90 : 0) + "deg) scale(" + k + ")";
    Q = Math.min(2, k * (devicePixelRatio || 1)); cv.width = Math.round(1672 * Q); cv.height = Math.round(941 * Q); ctx.setTransform(Q, 0, 0, Q, 0, 0);
  }

  /* ---------------- bet ---------------- */
  function clampBet(v) { v = Math.round(Number(v) * 100) / 100; if (!(v >= B.min)) v = B.min; if (v > B.max) v = B.max; return v; }
  function setBet(v) { if (B.busy) return; B.bet = clampBet(v); paint(); snd(400 + Math.min(B.bet, 100) * 3, .06, "square", .04); hap("light"); }
  function step(dir) {
    if (B.busy) return; var v = B.bet, n;
    if (dir > 0) { n = LADDER.filter(function (x) { return x > v + 1e-9; })[0]; if (n == null) n = B.max; }
    else { var lo = LADDER.filter(function (x) { return x < v - 1e-9; }); n = lo.length ? lo[lo.length - 1] : B.min; }
    setBet(n);
  }
  function betPicker() {
    if (B.busy) return;
    var ch = LADDER.filter(function (x) { return x >= B.min && x <= B.max; }).map(function (x) { return '<button type="button" class="bp' + (Math.abs(x - B.bet) < 1e-9 ? " on" : "") + '" data-bet="' + x + '">' + x + "</button>"; }).join("");
    modal("<h2>Bet Amount</h2><p>" + B.min + " – " + B.max + " " + CUR + "</p><div class=\"bps\">" + ch + "</div>");
  }

  /* ---------------- reels (canvas) ---------------- */
  function drawSym(n, cx, cy, sc, al) {
    var im = IM[SKIN[n]]; if (!im) return;
    var u = (cy - (RY + RH / 2)) / (RH / 2), cu = Math.max(.35, 1 - .22 * u * u), big = n === "coin";
    var k = Math.min(158 / im.width, (big ? 148 : 136) / im.height) * sc * cu, w = im.width * k, h = im.height * k * Math.max(.55, 1 - .18 * Math.abs(u));
    ctx.globalAlpha = al * (1 - .25 * Math.min(1, u * u)); ctx.shadowColor = "rgba(0,18,0,.4)"; ctx.shadowBlur = 10 * Q; ctx.shadowOffsetY = 6 * Q;
    ctx.drawImage(im, cx - w / 2, cy - h / 2, w, h); ctx.shadowColor = "transparent"; ctx.globalAlpha = 1;
  }
  function drawReels(t) {
    reels.forEach(function (rl, i) {
      var x0 = COLS[i][0], x1 = COLS[i][1], cx = (x0 + x1) / 2, fl = Math.floor(rl.pos), fr = rl.pos - fl;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, RY, x1 - x0, RH); ctx.clip();
      for (var r = -1; r <= 3; r++) {
        var s = rl.S[md(fl - r, L)], cy = RY + (r + fr) * CH + CH / 2, win = B.hl[i + "," + r];      // key = reel,row
        if (win) { var p = .5 + .5 * Math.sin(t * 9); ctx.fillStyle = "rgba(255,210,60," + (.18 + .22 * p) + ")"; ctx.beginPath(); ctx.roundRect(x0 + 4, cy - CH / 2 + 3, x1 - x0 - 8, CH - 6, 16); ctx.fill(); ctx.strokeStyle = "rgba(255,240,140," + (.6 + .4 * p) + ")"; ctx.lineWidth = 5; ctx.stroke(); }
        if (rl.v > 10) { var o = rl.v * 1.4; drawSym(s, cx, cy - o, 1, .35); drawSym(s, cx, cy + o, 1, .35); drawSym(s, cx, cy, 1, .8); } else drawSym(s, cx, cy, win ? 1.08 + .06 * Math.sin(t * 9) : 1, 1);
      }
      var gs = ctx.createLinearGradient(0, RY, 0, RY + RH); gs.addColorStop(0, "rgba(0,18,0,.4)"); gs.addColorStop(.22, "rgba(0,18,0,0)"); gs.addColorStop(.78, "rgba(0,18,0,0)"); gs.addColorStop(1, "rgba(0,18,0,.4)"); ctx.fillStyle = gs; ctx.fillRect(x0, RY, x1 - x0, RH);
      var gh = ctx.createLinearGradient(x0, 0, x1, 0); gh.addColorStop(0, "rgba(0,18,0,.28)"); gh.addColorStop(.15, "rgba(0,18,0,0)"); gh.addColorStop(.85, "rgba(0,18,0,0)"); gh.addColorStop(1, "rgba(0,18,0,.28)"); ctx.fillStyle = gh; ctx.fillRect(x0, RY, x1 - x0, RH);
      ctx.restore();
    });
  }
  var ease = function (k) { var c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
  function updReels(now, dt) {
    reels.forEach(function (rl) {
      if (rl.st === "wait" && now >= rl.t0) { rl.st = "spin"; rl.v = 0; }
      if (rl.st === "spin") {
        rl.v = Math.min(26, rl.v + dt * 90); rl.pos += rl.v * dt;
        if (now >= rl.stopAt && rl.grid) { var T = Math.ceil(rl.pos) + 14; for (var r = 0; r < 3; r++) rl.S[md(T - r, L)] = rl.grid[r]; rl.p0 = rl.pos; rl.T = T; rl.ts = now; rl.st = "stop"; }
      } else if (rl.st === "stop") {
        var k = Math.min(1, (now - rl.ts) / (B.skip ? 250 : 1000)); rl.pos = rl.p0 + (rl.T - rl.p0) * ease(k); rl.v = (1 - k) * 18;
        if (k >= 1) { rl.pos = rl.T; rl.v = 0; rl.st = "idle"; snd(140, .12, "sine", .12, 60); hap("light"); if (reels.every(function (x) { return x.st === "idle"; }) && rl.onAll) { var f = rl.onAll; rl.onAll = null; f(); } }
      }
    });
  }
  // Start a spin NOW (reels begin turning at once) and stop them on `gridP` (a promise for the server grid, rows x reels) once it arrives.
  function spinReels(gridP) {
    return new Promise(function (resolve, reject) {
      var now = performance.now(), t0 = now, done = false;
      reels.forEach(function (rl, i) { rl.st = "wait"; rl.t0 = now + i * 110; rl.stopAt = Infinity; rl.grid = null; rl.onAll = null; });
      snd(300, .35, "sawtooth", .05, 900); hap("medium"); henJ = .5;
      var last = reels[reels.length - 1];
      finishNow = function () { if (done) return; done = true; reels.forEach(function (rl) { if (rl.grid) { var T = Math.ceil(rl.pos) + 14; for (var r = 0; r < 3; r++) rl.S[md(T - r, L)] = rl.grid[r]; rl.pos = T; } rl.st = "idle"; rl.v = 0; rl.onAll = null; }); finishNow = null; resolve(); };
      last.onAll = function () { if (done) return; done = true; finishNow = null; resolve(); };
      Promise.resolve(gridP).then(function (g) {
        if (done) return; var n = performance.now(), base = Math.max(n, t0 + (B.skip ? 250 : 900));
        reels.forEach(function (rl, i) { rl.grid = [g[0][i], g[1][i], g[2][i]]; rl.stopAt = base + i * (B.skip ? 60 : 330); });
      }, function (e) { if (done) return; done = true; finishNow = null; reels.forEach(function (rl) { rl.st = "idle"; rl.v = 0; rl.pos = Math.round(rl.pos); rl.onAll = null; }); reject(e); });
    });
  }

  /* ---------------- fx ---------------- */
  function burst(x, y, t, n) { for (var i = 0; i < n; i++) { var a = rnd() * 6.283, s = 2 + rnd() * (t === "sp" ? 7 : 10); P.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (t === "sp" ? 0 : 7), t: t, l: 1, r: t === "coin" ? 9 + rnd() * 7 : 2 + rnd() * 4, ph: rnd() * 6, c: "hsl(" + [48, 35, 55, 320][i % 4] + ",100%,62%)" }); } }
  function rain(n) { for (var i = 0; i < n; i++) P.push({ x: rnd() * 1672, y: -20 - rnd() * 400, vx: (rnd() - .5) * 2, vy: 3 + rnd() * 4, t: "coin", l: 1, r: 9 + rnd() * 7, ph: rnd() * 6 }); }
  function drawFX(dt) {
    for (var i = P.length - 1; i >= 0; i--) {
      var p = P[i]; p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.vy += (p.t === "sp" ? .05 : .3) * dt * 60; p.ph += .2 * dt * 60; p.l -= (p.t === "sp" ? .025 : .004) * dt * 60;
      if (p.l <= 0 || p.y > 960) { P.splice(i, 1); continue; } ctx.globalAlpha = Math.min(1, p.l * 2);
      if (p.t === "coin") { ctx.fillStyle = "#ffc61f"; ctx.strokeStyle = "#b36a00"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * Math.abs(Math.cos(p.ph)) + .5, p.r, 0, 0, 7); ctx.fill(); ctx.stroke(); }
      else { ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * p.l, 0, 7); ctx.fill(); ctx.globalCompositeOperation = "source-over"; }
    }
    ctx.globalAlpha = 1;
  }
  function drawPlate(t) {
    if (IM.plate) ctx.drawImage(IM.plate, 0, 0, 1672, 941);
    ctx.save(); ctx.beginPath(); ctx.rect(1480, 430, 128, 118); ctx.clip(); ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = "rgba(255,255,255,.4)"; ctx.lineWidth = 2;      // waterfall
    for (var i = 0; i < 16; i++) { var x = 1486 + i * 7.5, y = 430 + ((t * 140 + i * 43) % 150) - 30; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 30); ctx.stroke(); }
    ctx.restore();
  }
  var lastT = 0, T0 = 0;
  function loop(now) {
    if (!B.open) { raf = 0; return; }
    var dt = Math.min(.05, (now - lastT) / 1000); lastT = now; var t = (now - T0) / 1000; ctx.clearRect(0, 0, 1672, 941);
    drawPlate(t); if (henJ > 0) henJ = Math.max(0, henJ - dt);
    var spinning = reels.some(function (r) { return r.st !== "idle"; });
    if (IM.mascot) {       // buffalo: breathes, grass sways, snorts on a win
      var pop = henJ > 0 ? Math.abs(Math.sin((1.6 - henJ) * 6)) * .015 * Math.min(1, henJ * 1.5) : 0;
      ctx.save(); ctx.translate(215, 772); ctx.rotate(Math.sin(t * .8) * .003 + (henJ > 0 ? Math.sin(t * 9) * .004 : 0));
      var bs = 1 + Math.sin(t * 1.3) * .005 + pop; ctx.scale(bs, bs * (1 + Math.sin(t * 1.3) * .003));
      for (var sy = 0; sy < 625; sy += 4) { var off = sy > 430 ? Math.sin(t * 2 + sy * .05) * 2.2 * Math.min(1, (sy - 430) / 100) : 0; ctx.drawImage(IM.mascot, 0, sy, 430, 4, -215 + off, 150 - 772 + sy, 430, 4.5); }
      ctx.restore();
    }
    if (IM.gold) {         // title shine only on the golden letters
      tc.globalCompositeOperation = "source-over"; tc.clearRect(0, 0, 590, 215);
      var bx = ((t * 300) % 1300) - 300, gr = tc.createLinearGradient(bx, 0, bx + 130, 90); gr.addColorStop(0, "#fff0"); gr.addColorStop(.5, "#ffffffcc"); gr.addColorStop(1, "#fff0");
      tc.fillStyle = gr; tc.fillRect(0, 0, 590, 215); tc.globalCompositeOperation = "destination-in"; tc.drawImage(IM.gold, 0, 0);
      ctx.globalCompositeOperation = "lighter"; ctx.drawImage(TC, 540, 20); ctx.globalCompositeOperation = "source-over";
    }
    updReels(now, dt); drawReels(t);
    ctx.globalCompositeOperation = "lighter";      // glints run around the wooden reel frame
    var per = 2 * (940 + 500), n = Object.keys(B.hl).length ? 4 : (spinning ? 3 : 1);
    for (var q = 0; q < n; q++) {
      var d = ((t * (spinning ? 420 : 260) + q * per / n) % per), x, y;
      if (d < 940) { x = 378 + d; y = 250; } else if (d < 1440) { x = 1318; y = 250 + (d - 940); } else if (d < 2380) { x = 1318 - (d - 1440); y = 744; } else { x = 378; y = 744 - (d - 2380); }
      var g = ctx.createRadialGradient(x, y, 0, x, y, 34); g.addColorStop(0, "rgba(255,245,190,.9)"); g.addColorStop(1, "#ffd04000"); ctx.fillStyle = g; ctx.fillRect(x - 34, y - 34, 68, 68);
    }
    ctx.strokeStyle = "#fff";
    STR.forEach(function (s) { var a = Math.max(0, Math.sin(t * 2.2 + s.p)); if (a < .05) return; ctx.globalAlpha = a * .9; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(s.x - s.s, s.y); ctx.lineTo(s.x + s.s, s.y); ctx.moveTo(s.x, s.y - s.s); ctx.lineTo(s.x, s.y + s.s); ctx.stroke(); });
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; drawFX(dt); raf = requestAnimationFrame(loop);
  }

  /* ---------------- panels (all REAL data) ---------------- */
  function setShown(v, tween) {
    var a = B.shown, b = Number(v) || 0; B.shown = b; var t0 = performance.now(), ms = tween ? 700 : 0;
    (function s(t) { var k = ms ? Math.min(1, (t - t0) / ms) : 1; var txt = fmt(a + (b - a) * k); el.bal.textContent = txt; el.bal.style.fontSize = txt.length > 12 ? "22px" : txt.length > 10 ? "26px" : txt.length > 8 ? "30px" : "34px"; if (k < 1) requestAnimationFrame(s); })(t0);
  }
  function paintPrizes() {   // the four panels show the REAL top pays of the server table (x5 reels, one way) at the current bet
    var top = ["buffalo", "eagle", "wolf", "cactus"], tb = {};
    (B.table || []).forEach(function (x) { tb[x.symbol] = x; });
    top.forEach(function (s, i) {
      var box = $("bx-j" + (i + 1)), x = tb[s]; if (!box) return;
      box.innerHTML = x ? '<small><img alt="" src="' + symSrc(s) + '">' + SNAME[s] + ' ×5</small><b>' + fmt(B.bet * Number(x.x5)) + " " + CUR + "</b>" : "<small>" + SNAME[s] + "</small><b>—</b>";
    });
  }
  function paint() {
    el.bv.textContent = fmt(B.bet); el.minus.disabled = el.plus.disabled = el.max.disabled = el.bv.disabled = B.busy;
    var a = el.auto; a.querySelector("span").innerHTML = B.auto > 0 ? "Stop<br>(" + B.auto + ")" : "Auto<br>Play"; a.classList.toggle("on", B.auto > 0); a.disabled = B.busy && B.auto === 0;
    el.spin.classList.toggle("busy", B.busy); el.spin.classList.toggle("skip", B.busy && B.free > 0 && !B.skip);
    el.spin.querySelector("span").textContent = B.busy ? (B.free > 0 && !B.skip ? "SKIP ›" : "...") : "SPIN"; el.spin.querySelector("i").style.display = B.busy ? "none" : "";
    if (B.free > 0) { el.winbox.classList.add("fs"); el.lwt.textContent = "FREE SPINS ×" + B.mult; el.lw.textContent = B.free + " / " + B.freeTotal; }
    else { el.winbox.classList.remove("fs"); el.lwt.textContent = "Last Win"; el.lw.textContent = fmt(B.lastWin); }
    paintPrizes();
  }
  function winnersHtml(w) {
    return w.length ? w.map(function (x) { return '<li><span class="av">' + esc(x.icon || "🏆") + "</span><b>" + esc(x.name || "Player") + "</b><em>" + fmt(x.amount) + "</em></li>"; }).join("") : '<li class="empty">No big wins yet — be the first! 🍀</li>';
  }
  function menu() {
    modal('<h2>🦬 Buffalo Plains</h2><div class="mn"><button type="button" data-act="pt">📖 Paytable</button><button type="button" data-act="bon">🎁 Bonus</button><button type="button" data-act="rank">🏆 Ranking</button><button type="button" data-act="dep">➕ Deposit</button><button type="button" data-act="snd">' + soundLabel() + '</button></div><h3>👑 Recent Winners</h3><ul id="bx-wl"><li class="empty">…</li></ul>');
    if (typeof apiFetch !== "function") return;
    apiFetch("/wins/recent").then(function (d) { var u = $("bx-wl"); if (u) u.innerHTML = winnersHtml((d && d.wins || []).slice(0, 5)); }).catch(function () { var u = $("bx-wl"); if (u) u.innerHTML = winnersHtml([]); });
  }
  function bonusInfo() { modal("<h2>🎁 Stampede Bonus</h2><p>🪙 3 / 4 / 5 SCATTER anywhere on the reels start <b>" + B.fs[3] + " / " + B.fs[4] + " / " + B.fs[5] + " free spins</b>, every win paid <b>×" + B.mult + "</b>.</p><p>Scatters inside free spins do not retrigger. The whole bonus is played and paid by the server in the same round.</p>"); }
  function showPaytable() {
    var rows = (B.table || []).slice().reverse().map(function (x) {
      return '<div><img alt="" src="' + symSrc(x.symbol) + '"><span>×' + xf(x.x3) + " · ×" + xf(x.x4) + " · ×" + xf(x.x5) + "<small>3 · 4 · 5 reels</small></span></div>";
    }).join("");
    var last = B.last ? '<p class="proof">Last round ' + esc(B.last.code) + " · " + esc(B.last.proof) + "</p>" : "";
    modal("<h2>📖 Paytable · 243 ways</h2><p>A symbol pays when it shows on 3, 4 or 5 adjacent reels from the LEFT. The number of ways is the product of how many of that symbol are visible on each reel. Values are multiples of your total bet per way, house edge already applied.</p>" +
      '<div class="pt">' + rows + '<div><img alt="" src="' + symSrc("coin") + '"><span>3 / 4 / 5 SCATTER<small>' + B.fs[3] + " / " + B.fs[4] + " / " + B.fs[5] + " free spins · wins ×" + B.mult + "</small></span></div></div>" + last);
  }
  function load() {
    if (B.loaded) return Promise.resolve();
    return apiFetch("/games/" + KEY + "/settings").then(function (s) {
      B.min = Number(s.min_stake) || 1; B.max = Number(s.max_stake) || 10000; if (s.buffalo_table) B.table = s.buffalo_table;
      if (s.buffalo_free_spins) B.fs = s.buffalo_free_spins; if (s.buffalo_fs_mult) B.mult = Number(s.buffalo_fs_mult); B.loaded = true;
    }).catch(function () { B.loaded = true; });
  }

  /* ---------------- open / close ---------------- */
  function highlight(sp) {      // cells (key reel,row) that belong to a server-reported win, plus all scatters when 3+ are visible
    var hl = {}; (sp.wins || []).forEach(function (w) { for (var k = 0; k < w.reels; k++) for (var r = 0; r < 3; r++) if (sp.grid[r][k] === w.symbol) hl[k + "," + r] = 1; });
    var coins = 0; for (var r2 = 0; r2 < 3; r2++) for (var k2 = 0; k2 < 5; k2++) if (sp.grid[r2][k2] === "coin") coins++;
    if (coins >= 3) for (var r3 = 0; r3 < 3; r3++) for (var k3 = 0; k3 < 5; k3++) if (sp.grid[r3][k3] === "coin") hl[k3 + "," + r3] = 1;
    return hl;
  }
  function open() {
    build(); B.open = true; el.root.classList.add("on"); document.documentElement.style.overflow = "hidden";
    B.bet = clampBet(B.bet); fit(); lastT = performance.now(); T0 = lastT; if (!raf) raf = requestAnimationFrame(loop);
    loadArt().then(function () { if (!B.open) return; el.blur.style.backgroundImage = "url(" + DIR + ART.plate + ")"; reels.forEach(function (rl) { for (var r = 0; r < 3; r++) rl.S[md(-r, L)] = rndSym(); }); });
    setShown(walletBalance(), false); paint();
    try { if (typeof refreshBalance === "function") refreshBalance().then(function () { if (!B.busy) setShown(walletBalance(), true); }).catch(function () {}); } catch (_) {}
  }
  function close() {
    if (!B.open) return; B.open = false; B.auto = 0; B.skip = true; if (finishNow) finishNow();
    el.root.classList.remove("on"); el.modal.classList.remove("show"); document.documentElement.style.overflow = "";
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  function leave(page) { var p = typeof page === "string" ? page : "lobby"; close(); try { goToPage(p); } catch (_) {} }

  window.setupBuffalo = async function () {
    var root = document.getElementById(KEY + "-controls");
    ["-scene", "-play", "-result"].forEach(function (s) { var e = document.getElementById(KEY + s); if (e) e.style.display = "none"; });
    if (root) root.innerHTML = "";
    B.skip = false; open();
    await Promise.all([load(), loadArt()]); if (!B.open) return;
    B.bet = clampBet(B.bet); paint();
  };

  /* ---------------- one real round ---------------- */
  function say(t, bad) { toast(t, bad); }
  async function spin() {
    if (B.busy || !B.open) return;
    var stake = B.bet;
    if (!(stake > 0)) { B.auto = 0; say("Enter a valid bet", true); paint(); return; }
    if (stake < B.min || stake > B.max) { B.auto = 0; say("Bet must be " + B.min + " – " + B.max + " " + CUR, true); paint(); return; }
    B.busy = true; B.skip = false; B.free = 0; B.hl = {}; el.winpop.className = ""; paint();
    var before = walletBalance(), ok = true, rr = null, o = null;
    var gridP = (async function () {      // the reels are already turning while the server plays the round
      var r0 = await startRealtimeRound(KEY, { stake: stake });
      setShown(before - stake, true); B.last = { code: r0.round_code || "", proof: "COMMIT " + String(r0.seed_commit || r0.commitment || "").slice(0, 16) + "…" };
      rr = await realtimeAction(KEY, "play"); o = rr.outcome || {};
      if (!o.grid || o.grid.length !== 3) throw new Error("bad server grid");
      return o.grid;
    })();
    gridP.catch(function () {});
    try {
      await spinReels(gridP);
      var tot = Number(o.base_multiple || 0) + Number(o.feature_multiple || 0), unit = tot > 0 ? Number(rr.payout || 0) / tot : 0;   // money per nominal multiple (stake x edge scale)
      var win = Number(o.base_multiple || 0) * unit, base = { grid: o.grid, wins: o.wins || [] };
      B.hl = highlight(base); if (win > 0) celebrate(win, stake, false); else if (Object.keys(B.hl).length) snd(660, .2, "triangle", .08);
      await sleep(win > 0 ? 1500 : 500);
      if (o.free_spins > 0) {
        B.free = o.free_spins; B.freeTotal = o.free_spins; B.hl = highlight(base); paint(); hap("success"); jingle(); flash("STAMPEDE BONUS", o.free_spins + " free spins · wins ×" + B.mult); await sleep(1900);
        for (var i = 0; i < o.free_spin_rounds.length; i++) {
          var fs = o.free_spin_rounds[i]; B.hl = {}; B.free = o.free_spins - i; paint(); await spinReels(Promise.resolve(fs.grid));
          B.free = o.free_spins - i - 1; var w = Number(fs.multiple || 0) * unit; win += w; B.hl = highlight(fs); paint();
          if (w > 0) { celebrate(win, stake, true); await sleep(1100); } else await sleep(320);
        }
        B.free = 0; B.freeTotal = 0; toast("🦬 STAMPEDE BONUS finished");
      }
      var pay = Number(rr.payout || 0); B.hl = {}; B.free = 0; B.lastWin = pay; paint();
      if (pay > 0) { show(pay); if (pay >= stake * 10) { rain(50); jingle(); hap("success"); } }
      if (pay > stake) toast("🎉 +" + fmt(pay - stake) + " " + CUR);
      else if (pay > 0) toast("↩️ " + fmt(pay) + " " + CUR + " returned");
      else hap("error");
      if (rr.server_seed) B.last.proof = "SERVER SEED " + String(rr.server_seed).slice(0, 16) + "…";
      try { await refreshBalance(); setShown(walletBalance(), true); } catch (_) { setShown(before - stake + pay, true); }
    } catch (e) {
      ok = false; B.auto = 0; B.free = 0; B.freeTotal = 0; B.hl = {}; say(String((e && e.message) || e), true); hap("error");
      try { await refreshBalance(); } catch (_) {} setShown(walletBalance(), true);
    }
    B.busy = false; B.skip = false; if (B.auto > 0) B.auto--; paint();
    if (ok && B.auto > 0 && B.open) setTimeout(function () { if (B.auto > 0 && !B.busy && B.open) spin(); }, 1000);
  }
  function show(v) { el.wv.innerHTML = fmt(v) + '<span class="cur">' + CUR + "</span>"; var p = el.winpop; p.classList.remove("show"); void p.offsetWidth; p.classList.add("show"); }
  function celebrate(total, stake) {
    show(total); burst(840, 610, "sp", 40); burst(840, 610, "coin", 30); rain(total >= stake * 10 ? 50 : 18); jingle(); hap("heavy"); henJ = 1.6;
  }
})();
