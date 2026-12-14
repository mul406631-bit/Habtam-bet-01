/* CRASH - new design. Replaces the "Crash" catalog screen (skin "crash" on the shared Aviator page) with the animated front end in /crash_game/.
   The design runs in a same-origin iframe so its CSS/canvas cannot collide with the app. All logic stays on the server
   (live_engine_v1.py -> /api/live/crash/*); crash_game/js/adapter.js maps that API to the design (real wallet, real bets).
   Load AFTER kdm_aviator_pro.js. */
(function () {
  "use strict";
  var prev = window.setupAviator, SRC = "crash_game/index.html?v=20261127";
  var skin = function () { return typeof window.kdmSkinKey === "function" ? window.kdmSkinKey() : null; };

  function css() {
    if (document.getElementById("cgm-css")) return;
    var s = document.createElement("style"); s.id = "cgm-css";
    s.textContent = ".cgm-frame{display:block;width:100%;height:calc(100vh - 140px);height:calc(100svh - 140px);min-height:600px;max-height:980px;border:0;border-radius:18px;background:#0a0626}";
    document.head.appendChild(s);
  }

  // what the frame may ask of the app (it never touches money itself)
  window.__crHost = {
    openWallet: function () { try { if (typeof goToPage === "function") goToPage("wallet"); } catch (_) {} },
    exit: function (page) {
      try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
      try { if (typeof goToPage === "function") goToPage(page || "lobby"); } catch (_) {}
    }
  };

  window.setupAviator = async function () {
    if (skin() !== "crash") return prev && prev.apply(this, arguments);                       // Aviator, High Flyer, Sky Masters ... keep their own screens
    var root = document.getElementById("aviator-controls"); if (!root) return;
    [ "-scene", "-play", "-result" ].forEach(function (x) { var e = document.getElementById("aviator" + x); if (e) e.style.display = "none"; });
    css();
    if (root.dataset.cgm === "1" && root.querySelector("iframe.cgm-frame")) return;           // already mounted: keep the running round
    delete root.dataset.avx; delete root.dataset.klcGk; delete root.dataset.hfl; delete root.dataset.sml; delete root.dataset.skl;
    root.dataset.cgm = "1"; root.dataset.built = "1";
    root.innerHTML = '<iframe class="cgm-frame" src="' + SRC + '" title="Crash" allow="autoplay; fullscreen" loading="eager"></iframe>';
  };
})();
