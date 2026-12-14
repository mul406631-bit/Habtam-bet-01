/* AVIATOR - new design. Replaces the old Aviator screen (Aviator tile only) with the animated front end in /avx/play.html.
   The design runs in a same-origin iframe so its CSS/canvas cannot collide with the app. All logic stays on the server
   (live_engine_v1.py -> /api/live/aviator/*); /avx/adapter.js maps that API to the design. Load AFTER kdm_live_crash.js and the skins. */
(function () {
  "use strict";
  var prev = window.setupAviator, SRC = "avx/play.html?v=20261206";
  var skin = function () { return typeof window.kdmSkinKey === "function" ? window.kdmSkinKey() : null; };

  function css() {
    if (document.getElementById("avx-css")) return;
    var s = document.createElement("style"); s.id = "avx-css";
    s.textContent = ".avx-frame{display:block;width:100%;height:calc(100vh - 140px);height:calc(100svh - 140px);min-height:600px;max-height:980px;border:0;border-radius:18px;background:#0a0626}";
    document.head.appendChild(s);
  }

  window.setupAviator = async function () {
    var s = skin();
    if (!(s === null || s === "aviator")) return prev && prev.apply(this, arguments);       // "Crash" tile and other skins keep their own screen
    var root = document.getElementById("aviator-controls"); if (!root) return;
    ["-scene", "-play", "-result"].forEach(function (x) { var e = document.getElementById("aviator" + x); if (e) e.style.display = "none"; });
    css();
    if (root.dataset.avx === "1" && root.querySelector("iframe.avx-frame")) return;           // already mounted: keep the running round
    root.dataset.avx = "1"; root.dataset.built = "1";
    root.innerHTML = '<iframe class="avx-frame" src="' + SRC + '" title="Aviator" allow="autoplay; fullscreen" loading="eager"></iframe>';
  };
})();
