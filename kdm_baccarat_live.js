/* BACCARAT LIVE - new "Baccarat Live Game" screen, REAL betting. The table runs in an isolated same-origin frame (baccarat_live/). The server
   (realtime_engine_v3.py, game key "baccarat": /api/games/baccarat/round/start + /action) shuffles 8 decks, deals, draws the third cards by
   Punto Banco rules, takes the stake of every side you bet on (Player / Banker / Tie on the same coup) and pays each side at exactly RTP = 1 - house
   edge; the frame only draws what the server returns. Opens from the lobby "Baccarat" card (page "baccarat"). Load AFTER app.js, cards_ui.js and
   kdm_baccarat.js. */
(function () {
  "use strict";
  var PAGE = "baccarat";
  var overlay = null, loading = false, prevGo = null;
  async function profile() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = await apiFetch("/profile");                 // always the live wallet from the server
    return { id: p.user_id || p.id || 0, name: p.first_name || p.username || "Player", balance: Number(p.balance) || 0 };
  }
  function close(page) {
    if (overlay) { overlay.remove(); overlay = null; }
    try { delete window.__bcHost; } catch (_) { window.__bcHost = null; }
    document.documentElement.style.overflow = "";
    try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
    if (page && prevGo) { try { window.goToPage(page); } catch (_) {} }
  }
  async function open() {
    if (overlay || loading) return; loading = true;
    var s;
    try { s = await apiFetch("/games/baccarat/settings"); } catch (e) { loading = false; alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s && s.enabled === false) { loading = false; alert("Baccarat is currently unavailable."); close("lobby"); return; }
    window.__bcHost = {
      api: function (p, o) { return apiFetch(p, o); },
      profile: profile,
      limits: { min: Number(s.min_stake) || 1, max: Number(s.max_stake) || 10000, edge: s.house_edge != null ? Number(s.house_edge) : 0.05 },
      openWallet: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    var base = new URL("baccarat_live/", document.baseURI).href, html;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); } catch (e) { loading = false; alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "bc-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#14041f";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "Baccarat";
    fr.allow = "autoplay; fullscreen"; fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden"; loading = false;
  }
  window.kdmBaccaratOpen = open;
  window.setupBaccarat = function () {};               // app.js setup hook: the page itself is the full-screen overlay
  prevGo = window.goToPage;
  if (typeof prevGo === "function" && !window.__bcWrapped) {
    window.__bcWrapped = true;
    window.goToPage = function (p) {
      if (overlay && p !== PAGE) close();               // leaving by any other route closes the full-screen game
      var r = prevGo.apply(this, arguments);
      if (p === PAGE) open();
      return r;
    };
  }
})();
