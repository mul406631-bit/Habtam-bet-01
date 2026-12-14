/* KDM FLIGHT FX -- makes the flight games feel like a real flight: Aviator, Crash, Jet, Rocket, High Flyer (and Sky Masters).
   Presentation only. It never touches bets, cash-out, the multiplier, the server or the other scripts' variables: it only READS where the
   plane element is on screen and whether the stage has the "crashed" class, and paints a canvas BEHIND the plane.
   What you get:  engine exhaust (jet / rocket = fire + smoke, plane = contrail)  ·  clouds / star streaks rushing past, faster as x grows
                  ·  the aircraft banks, bobs and shakes more the higher the multiplier  ·  crash = fireball + shock-wave + sparks + screen shake
                  (Aviator / Sky Masters: the plane flies away off the screen instead)  ·  rocket gets a proper drawn rocket instead of the emoji.
   Load it AFTER the kdm_skin_*.js files. Respects "reduce motion". */
(function () {
  "use strict";
  var RM = false; try { RM = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (_) {}
  if (RM) return;

  var KINDS = [   // stage selector, plane selector, countdown selector, multiplier selector, game key, how it behaves
    { st: ".klc-stage", pl: "[data-plane]", cd: "[data-cd]", mu: "[data-mult]" },
    { st: ".hfl-stage", pl: ".hfl-plane", cd: ".hfl-cd", mu: ".hfl-mult", gk: "highflyer" },
    { st: ".sml-stage", pl: ".sml-plane", cd: ".sml-cd", mu: ".sml-mult", gk: "skymasters" }
  ];
  var FLYAWAY = { aviator: 1, skymasters: 1 };       // these "fly away"; the others explode
  var FIRE = { jet: 1, rocket: 1 };                    // these burn fuel (flame + smoke); the others leave a contrail
  var ROCKET_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="64" height="64" style="display:block;overflow:visible"><defs>' +
    '<linearGradient id="kfxB" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9aa8c4"/><stop offset=".45" stop-color="#f4f7ff"/><stop offset="1" stop-color="#8794b4"/></linearGradient>' +
    '<linearGradient id="kfxN" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b91c1c"/><stop offset=".5" stop-color="#ff5a4d"/><stop offset="1" stop-color="#991b1b"/></linearGradient></defs>' +
    '<g transform="rotate(45 40 40)"><path d="M40 4C50 14 54 28 54 44V56H26V44C26 28 30 14 40 4Z" fill="url(#kfxB)" stroke="#5b6785" stroke-width="1"/>' +
    '<path d="M40 4C46 10 49 16 50 22H30C31 16 34 10 40 4Z" fill="url(#kfxN)"/><circle cx="40" cy="33" r="6.5" fill="#1e3a8a" stroke="#cbd5e1" stroke-width="2"/><circle cx="38" cy="31" r="2" fill="#93c5fd"/>' +
    '<path d="M26 42L14 62L26 56Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="1"/><path d="M54 42L66 62L54 56Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="1"/>' +
    '<path d="M33 56H47L44 62H36Z" fill="#475569"/></g></svg>';

  function injectCss() {
    if (document.getElementById("kfx-css")) return;
    var s = document.createElement("style"); s.id = "kfx-css";
    s.textContent = ".kfx-cv{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:1}" +
      "@keyframes kfx-shake{0%{transform:translate(0,0)}15%{transform:translate(-6px,3px)}30%{transform:translate(5px,-4px)}45%{transform:translate(-4px,-3px)}60%{transform:translate(3px,4px)}80%{transform:translate(-2px,1px)}100%{transform:translate(0,0)}}" +
      ".kfx-shake{animation:kfx-shake .45s ease-out}" +
      ".kfx-in{will-change:transform,opacity}";
    document.head.appendChild(s);
  }

  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  function Fx(stage, k) {
    this.stage = stage; this.k = k;
    this.plane = stage.querySelector(k.pl); this.cdEl = stage.querySelector(k.cd); this.muEl = stage.querySelector(k.mu);
    var root = stage.closest(".klc");
    this.gk = k.gk || (root && root.dataset.gk) || "aviator";
    this.cv = document.createElement("canvas"); this.cv.className = "kfx-cv";
    stage.insertBefore(this.cv, stage.firstChild && stage.firstChild.className === "kdm-scene" ? stage.firstChild.nextSibling : stage.firstChild);
    this.ctx = this.cv.getContext("2d");
    this.parts = []; this.rings = []; this.flash = 0;
    this.px = null; this.py = null; this.hx = 0.9; this.hy = -0.42; this.speed = 0;
    this.prevCrashed = stage.classList.contains("crashed"); this.exploded = this.prevCrashed; this.shownRound = false;
    this.clouds = []; this.streaks = []; this.t = 0; this.W = 0; this.H = 0; this.dpr = 1; this.emit = 0; this.flew = false;
    this.inner = null; this.refresh();
    this.resize(); this.seed();
  }
  // the skin scripts may swap the plane picture after we started, so look it up again every frame
  Fx.prototype.refresh = function () {
    if (!this.plane) return;
    if (this.gk === "rocket" && !this.plane.querySelector("svg") && /\u{1F680}/u.test(this.plane.textContent)) this.plane.innerHTML = ROCKET_SVG;
    var el = this.plane.firstElementChild;
    if (el !== this.inner) { this.inner = el; if (el) el.classList.add("kfx-in"); }
  };
  Fx.prototype.resize = function () {
    var w = this.stage.clientWidth, h = this.stage.clientHeight; if (!w || !h) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (w === this.W && h === this.H) return;
    this.W = w; this.H = h; this.cv.width = Math.round(w * this.dpr); this.cv.height = Math.round(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  };
  Fx.prototype.seed = function () {
    var i, W = this.W || 300, H = this.H || 250;
    for (i = 0; i < 9; i++) this.clouds.push({ x: rnd(0, W), y: rnd(H * .12, H * .88), s: rnd(.5, 1.4), z: rnd(.35, 1), a: rnd(.1, .2) });
    for (i = 0; i < 26; i++) this.streaks.push({ x: rnd(0, W), y: rnd(0, H), l: rnd(6, 20), z: rnd(.3, 1) });
  };
  Fx.prototype.mult = function () { var m = this.muEl ? parseFloat(this.muEl.textContent) : 1; return isFinite(m) ? Math.max(1, m) : 1; };

  Fx.prototype.burst = function (x, y) {
    var i, a, v;
    for (i = 0; i < 34; i++) { a = rnd(0, 6.283); v = rnd(30, 190); this.parts.push({ t: "fire", x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: rnd(.45, .95), r: rnd(9, 22) }); }
    for (i = 0; i < 36; i++) { a = rnd(0, 6.283); v = rnd(90, 330); this.parts.push({ t: "spark", x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0, max: rnd(.5, 1.1), r: rnd(1.2, 2.6) }); }
    for (i = 0; i < 12; i++) { a = rnd(0, 6.283); v = rnd(10, 70); this.parts.push({ t: "smoke", x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, life: 0, max: rnd(1.1, 1.9), r: rnd(12, 26) }); }
    this.rings.push({ x: x, y: y, r: 6, life: 0 }); this.flash = 1;
    this.stage.classList.remove("kfx-shake"); void this.stage.offsetWidth; this.stage.classList.add("kfx-shake");
  };

  Fx.prototype.step = function (dt) {
    this.resize(); if (!this.W) return;
    this.refresh();
    var st = this.stage, crashed = st.classList.contains("crashed"), betting = !!(this.cdEl && !this.cdEl.hidden && this.cdEl.offsetParent !== null);
    var sr = st.getBoundingClientRect(), pr = (this.inner || this.plane).getBoundingClientRect();
    var cx = pr.left + pr.width / 2 - sr.left, cy = pr.top + pr.height / 2 - sr.top, m = this.mult();
    var heat = clamp(Math.log(m) / Math.log(30), 0, 1), flying = !crashed && !betting;
    // heading = the way the aircraft is pointing (the game sets rotate(..deg) on the plane; art faces right, my rocket faces up-right).
    // Using the rotation instead of the movement keeps the exhaust glued to the tail even when the plane is almost standing still.
    var rm = /rotate\((-?[\d.]+)deg\)/.exec((this.plane && this.plane.style.transform) || ""), deg = (rm ? parseFloat(rm[1]) : -22) + (this.gk === "rocket" ? -45 : 0);
    if (flying || betting) { var rad = deg * Math.PI / 180; this.hx = Math.cos(rad); this.hy = Math.sin(rad); }
    this.px = cx; this.py = cy; this.t += dt;
    var world = crashed ? 0 : betting ? 22 : 70 + 230 * heat;           // how fast the sky rushes past (px/s)
    var ctx = this.ctx; ctx.clearRect(0, 0, this.W, this.H);

    // ---- sky rushing past: clouds (planes) or star streaks (rocket) ----
    var i, c, p;
    if (this.gk === "rocket") {
      ctx.lineCap = "round";
      for (i = 0; i < this.streaks.length; i++) {
        p = this.streaks[i]; p.x -= world * p.z * dt * .8; p.y += world * p.z * dt * .55;
        if (p.x < -30 || p.y > this.H + 30) { p.x = rnd(this.W * .4, this.W + 40); p.y = rnd(-40, this.H * .5); }
        var L = p.l * (.4 + heat * 1.6) * p.z; ctx.strokeStyle = "rgba(255,255,255," + (.18 + .3 * p.z) + ")"; ctx.lineWidth = .8 + p.z;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + L * .82, p.y - L * .57); ctx.stroke();
      }
    } else {
      for (i = 0; i < this.clouds.length; i++) {
        c = this.clouds[i]; c.x -= world * c.z * dt;
        if (c.x < -90 * c.s) { c.x = this.W + rnd(20, 120); c.y = rnd(this.H * .12, this.H * .9); }
        this.cloud(ctx, c.x, c.y, c.s * (60 + 40 * c.z), c.a * (.6 + .6 * c.z) * (crashed ? .5 : 1));
      }
    }

    // ---- aircraft motion: bank, bob, tremble (stronger with the multiplier) ----
    if (this.inner && !this.flew) {
      var amp = flying ? .6 + 2.4 * heat : .5, bank = Math.sin(this.t * 1.7) * (1 + 3 * heat) + Math.sin(this.t * 7.3) * heat * .8;
      this.inner.style.transition = "none";
      this.inner.style.transform = "translateY(" + (Math.sin(this.t * 2.3) * amp * 1.4 + Math.sin(this.t * 13) * heat * 1.1).toFixed(2) + "px) rotate(" + bank.toFixed(2) + "deg)";
    }

    // ---- exhaust ----
    var tl = Math.max(14, (this.inner ? pr.width : 60) * .42), tx = cx - this.hx * tl, ty = cy - this.hy * tl;
    if ((flying || betting) && !(this.exploded && crashed)) {
      var fire = !!FIRE[this.gk], rate = flying ? (fire ? 70 : 26) + 70 * heat : (fire ? 14 : 5);
      this.emit += rate * dt;
      while (this.emit >= 1 && this.parts.length < 320) {
        this.emit -= 1;
        if (fire) {
          this.parts.push({ t: "fire", x: tx, y: ty, vx: -this.hx * rnd(25, 60 + 60 * heat) + rnd(-10, 10), vy: -this.hy * rnd(25, 60 + 60 * heat) + rnd(-10, 10), life: 0, max: rnd(.16, .34), r: rnd(4, 8 + 5 * heat) });
          if (Math.random() < .55) this.parts.push({ t: "smoke", x: tx, y: ty, vx: -this.hx * rnd(10, 32) + rnd(-8, 8), vy: -this.hy * rnd(10, 32) + rnd(-8, 8) - 6, life: 0, max: rnd(.9, 1.6), r: rnd(5, 9) });
        } else {
          this.parts.push({ t: "trail", x: tx, y: ty, vx: -this.hx * rnd(6, 24) + rnd(-5, 5), vy: -this.hy * rnd(6, 24) + rnd(-5, 5), life: 0, max: rnd(.9, 1.5), r: rnd(1.8, 3.2) });
        }
      }
    } else this.emit = 0;

    // ---- crash / fly away (only on a real transition seen while watching) ----
    if (crashed && !this.prevCrashed && !this.exploded) {
      this.exploded = true;
      if (FLYAWAY[this.gk] && this.inner) {
        this.flew = true; var inn = this.inner;
        inn.style.transition = "transform .95s cubic-bezier(.5,0,.9,.4), opacity .95s ease-in";
        inn.style.transform = "translate(" + Math.round(this.W * .8) + "px," + Math.round(-this.H * .35) + "px) rotate(-10deg) scale(.45)"; inn.style.opacity = "0";
      } else {
        this.burst(cx, cy); if (this.plane) this.plane.style.visibility = "hidden";
      }
    }
    if (!crashed && (this.exploded || this.flew)) {      // new round: bring the aircraft back
      this.exploded = false;
      if (this.plane) this.plane.style.visibility = "";
      if (this.inner) { this.inner.style.transition = "none"; this.inner.style.opacity = ""; this.inner.style.transform = ""; }
      this.flew = false; this.parts.length = 0; this.rings.length = 0;
    }
    this.prevCrashed = crashed;

    // ---- paint particles ----
    var alive = [];
    for (i = 0; i < this.parts.length; i++) {
      p = this.parts[i]; p.life += dt; if (p.life >= p.max) continue;
      var u = p.life / p.max;
      p.x += (p.vx - world * .6) * dt; p.y += p.vy * dt;
      if (p.t === "spark") p.vy += 330 * dt; else if (p.t === "smoke") { p.vx *= .985; p.vy -= 10 * dt; }
      if (p.t === "fire") {
        ctx.globalCompositeOperation = "lighter"; var rr = p.r * (1 - u * .55);
        var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
        g.addColorStop(0, "rgba(255,248,200," + (.95 * (1 - u)) + ")"); g.addColorStop(.4, "rgba(255,150,30," + (.7 * (1 - u)) + ")"); g.addColorStop(1, "rgba(220,40,10,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, 6.283); ctx.fill(); ctx.globalCompositeOperation = "source-over";
      } else if (p.t === "spark") {
        ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = "rgba(255," + Math.round(210 - 120 * u) + ",60," + (1 - u) + ")";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - u * .5), 0, 6.283); ctx.fill(); ctx.globalCompositeOperation = "source-over";
      } else if (p.t === "smoke") {
        var sr2 = p.r * (1 + u * 2.2), sg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, sr2);
        sg.addColorStop(0, "rgba(70,70,82," + (.34 * (1 - u)) + ")"); sg.addColorStop(1, "rgba(70,70,82,0)");
        ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(p.x, p.y, sr2, 0, 6.283); ctx.fill();
      } else {   // contrail
        var tr = p.r * (1 + u * 2.6); ctx.fillStyle = "rgba(255,255,255," + (.42 * (1 - u)) + ")"; ctx.beginPath(); ctx.arc(p.x, p.y, tr, 0, 6.283); ctx.fill();
      }
      alive.push(p);
    }
    this.parts = alive;
    for (i = this.rings.length - 1; i >= 0; i--) {
      var rg = this.rings[i]; rg.life += dt; rg.r += 260 * dt; var ru = rg.life / .55; if (ru >= 1) { this.rings.splice(i, 1); continue; }
      ctx.strokeStyle = "rgba(255,230,170," + (.7 * (1 - ru)) + ")"; ctx.lineWidth = 3 * (1 - ru) + .5; ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r, 0, 6.283); ctx.stroke();
    }
    if (this.flash > 0) { ctx.fillStyle = "rgba(255,240,210," + (this.flash * .35) + ")"; ctx.fillRect(0, 0, this.W, this.H); this.flash = Math.max(0, this.flash - dt * 4.5); }

    // engine glow under the plane while flying (jet / rocket)
    if (flying && FIRE[this.gk]) {
      ctx.globalCompositeOperation = "lighter"; var gl = ctx.createRadialGradient(tx, ty, 0, tx, ty, 26 + 18 * heat);
      gl.addColorStop(0, "rgba(255,170,60," + (.45 + .2 * Math.sin(this.t * 40)) + ")"); gl.addColorStop(1, "rgba(255,90,20,0)");
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(tx, ty, 44, 0, 6.283); ctx.fill(); ctx.globalCompositeOperation = "source-over";
    }
  };
  Fx.prototype.cloud = function (ctx, x, y, r, a) {
    var blobs = [[0, 0, 1], [.7, .1, .75], [-.7, .15, .7], [.25, -.3, .65]];
    for (var i = 0; i < blobs.length; i++) {
      var b = blobs[i], rx = x + b[0] * r * .55, ry = y + b[1] * r * .3, rr = r * .5 * b[2], g = ctx.createRadialGradient(rx, ry, 0, rx, ry, rr);
      g.addColorStop(0, "rgba(255,255,255," + a + ")"); g.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(rx, ry, rr, 0, 6.283); ctx.fill();
    }
  };

  // ---- one shared loop for every stage on the page; stages that are gone or hidden cost nothing ----
  var fxs = [], last = 0, running = false;
  function scan() {
    KINDS.forEach(function (k) {
      document.querySelectorAll(k.st).forEach(function (stage) {
        if (stage.dataset.kfx) return;
        if (!stage.querySelector(k.pl)) return;
        stage.dataset.kfx = "1"; injectCss();
        try { fxs.push(new Fx(stage, k)); } catch (e) { if (window.console) console.warn("kdm flight fx", e); }
      });
    });
    if (fxs.length && !running) { running = true; last = performance.now(); requestAnimationFrame(loop); }
  }
  function loop(now) {
    var dt = Math.min(.05, (now - last) / 1000); last = now;
    fxs = fxs.filter(function (f) { return f.stage.isConnected; });
    if (!document.hidden) fxs.forEach(function (f) { if (f.stage.offsetParent !== null) { try { f.step(dt); } catch (e) { if (window.console) console.warn("kdm flight fx", e); } } });
    if (fxs.length) requestAnimationFrame(loop); else running = false;
  }
  var pending = false;
  new MutationObserver(function (ms) {
    for (var i = 0; i < ms.length; i++) { var a = ms[i].addedNodes; for (var j = 0; j < a.length; j++) if (a[j].nodeType === 1) { if (!pending) { pending = true; setTimeout(function () { pending = false; scan(); }, 60); } return; } }
  }).observe(document.documentElement, { childList: true, subtree: true });
  scan();
})();
