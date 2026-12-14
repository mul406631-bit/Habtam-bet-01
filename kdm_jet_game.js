/* JET - new design. Replaces the "Jet" game screen (page "jet", live crash engine key "jet") with the animated jet front end in /jet_game/.
   The design runs in a same-origin iframe so its CSS/canvas cannot collide with the app. All logic stays on the server
   (live_engine_v1.py -> /api/live/jet/*); jet_game/js/adapter.js maps that API to the design (real wallet, real bets).
   Rocket (skin "rocket") shares the same page and keeps its own screen. Load AFTER kdm_rocket_live.js / kdm_live_crash.js / kdm_aviator_pro.js. */
(function () {
  "use strict";
  var prev = window.setupJet, SRC = "jet_game/index.html?v=20261206";
  var skin = function () { return typeof window.kdmSkinKey === "function" ? window.kdmSkinKey() : null; };

  function css() {
    if (document.getElementById("jgm-css")) return;
    var s = document.createElement("style"); s.id = "jgm-css";
    s.textContent = ".jgm-frame{display:block;width:100%;height:calc(100vh - 140px);height:calc(100svh - 140px);min-height:600px;max-height:980px;border:0;border-radius:18px;background:#050a3a}";
    document.head.appendChild(s);
  }

  // what the frame may ask of the app (it never touches money itself)
  window.__jtHost = {
    openWallet: function () { try { if (typeof goToPage === "function") goToPage("wallet"); } catch (_) {} },
    exit: function (page) {
      try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
      try { if (typeof goToPage === "function") goToPage(page || "lobby"); } catch (_) {}
    }
  };

  window.setupJet = async function () {
    var root = document.getElementById("jet-controls");
    var s = skin();
    if (s !== null && s !== "jet") {                                                         // Rocket (and any other skin on this page) keeps its own screen
      if (root && root.dataset.jgm === "1") { delete root.dataset.jgm; delete root.dataset.built; root.innerHTML = ""; }   // drop the frame so the other skin rebuilds cleanly
      return prev && prev.apply(this, arguments);
    }
    if (!root) return;
    ["-scene", "-play", "-result"].forEach(function (x) { var e = document.getElementById("jet" + x); if (e) e.style.display = "none"; });
    css();
    if (root.dataset.jgm === "1" && root.querySelector("iframe.jgm-frame")) return;            // already mounted: keep the running round
    ["built", "lk", "rkl", "jtl", "klcGk", "hfl", "sml", "skl", "avx", "cgm"].forEach(function (k) { delete root.dataset[k]; });
    root.dataset.jgm = "1"; root.dataset.built = "1";
    root.innerHTML = '<iframe class="jgm-frame" src="' + SRC + '" title="Jet" allow="autoplay; fullscreen" loading="eager"></iframe>';
  };
})();
