/* BOOM - new design. Replaces the old 3x3 "Boom Game" screen (page "boom", pool game) with the animated bomb-rocket front end in /boom_game/.
   The design runs in a same-origin iframe so its CSS/canvas cannot collide with the app. All logic stays on the server
   (live_engine_v1.py, game key "boomcrash" -> /api/live/boomcrash/*); boom_game/adapter.js maps that API to the design (real wallet, real bets).
   Wraps window.goToPage, so load AFTER app.js. The lobby card (key "boom") is unchanged: it simply opens this screen now. */
(function () {
  "use strict";
  var SRC = "boom_game/index.html?v=20261128", prev = window.goToPage;

  function css() {
    if (document.getElementById("bmx-css")) return;
    var s = document.createElement("style"); s.id = "bmx-css";
    s.textContent = "#page-boom.bmx>*:not(#bmx-wrap){display:none!important}#page-boom.bmx{padding-left:0;padding-right:0}" +
      ".bmx-frame{display:block;width:100%;height:calc(100vh - 140px);height:calc(100svh - 140px);min-height:560px;max-height:980px;border:0;border-radius:18px;background:#0b0630}";
    document.head.appendChild(s);
  }

  // what the frame may ask of the app (it never touches money itself)
  window.__bmHost = {
    openWallet: function () { try { if (typeof prev === "function") window.goToPage("wallet"); } catch (_) {} },
    exit: function (page) {
      try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
      try { window.goToPage(page || "lobby"); } catch (_) {}
    }
  };

  function mount() {
    var page = document.getElementById("page-boom"); if (!page) return;
    css(); page.classList.add("bmx");
    try { if (typeof stopBoomPolling === "function") stopBoomPolling(); } catch (_) {}      // the old pool game must not poll in the background
    var wrap = document.getElementById("bmx-wrap");
    if (wrap && wrap.querySelector("iframe.bmx-frame")) return;                               // already mounted: keep the running round
    wrap = document.createElement("div"); wrap.id = "bmx-wrap";
    wrap.innerHTML = '<iframe class="bmx-frame" src="' + SRC + '" title="Boom" allow="autoplay; fullscreen" loading="eager"></iframe>';
    page.appendChild(wrap);
  }

  window.goToPage = function (page) {
    var r = prev.apply(this, arguments);
    if (page === "boom") mount();
    return r;
  };
})();
