/* BLACKJACK LIVE - new "BlackjackLive" screen, REAL betting. The table runs in an isolated same-origin frame (blackjack_live/). The server
   (blackjack_engine.py -> /api/blackjack/*) shuffles, deals, draws for the dealer, takes every stake (deal / double / split) and pays every
   hand; the frame only draws what the server returns and sends Hit / Stand / Double / Split. Opens from the lobby "Blackjack" card (page
   "blackjack"). Load AFTER app.js, cards_ui.js and kdm_blackjack.js. */
(function () {
  "use strict";
  var PAGE = "blackjack";
  var overlay = null, loading = false, prevGo = null;
  async function profile() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = await apiFetch("/profile");                 // always the live wallet from the server
    return { id: p.user_id || p.id || 0, name: p.first_name || p.username || "Player", balance: Number(p.balance) || 0 };
  }
  function close(page) {
    if (overlay) { overlay.remove(); overlay = null; }
    try { delete window.__bjHost; } catch (_) { window.__bjHost = null; }
    document.documentElement.style.overflow = "";
    try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
    if (page && prevGo) { try { window.goToPage(page); } catch (_) {} }
  }
  async function open() {
    if (overlay || loading) return; loading = true;
    var s;
    try { s = await apiFetch("/games/blackjack/settings"); } catch (e) { loading = false; alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s && s.enabled === false) { loading = false; alert("Blackjack is currently unavailable."); close("lobby"); return; }
    window.__bjHost = {
      api: function (p, o) { return apiFetch(p, o); },
      profile: profile,
      openWallet: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    var base = new URL("blackjack_live/", document.baseURI).href, html;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); } catch (e) { loading = false; alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "bj-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#07020c";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "Blackjack";
    fr.allow = "autoplay; fullscreen"; fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden"; loading = false;
  }
  window.kdmBlackjackOpen = open;
  window.setupBlackjack = function () {};               // app.js setup hook: the page itself is the full-screen overlay
  prevGo = window.goToPage;
  if (typeof prevGo === "function" && !window.__bjWrapped) {
    window.__bjWrapped = true;
    window.goToPage = function (p) {
      if (overlay && p !== PAGE) close();               // leaving by any other route closes the full-screen game
      var r = prevGo.apply(this, arguments);
      if (p === PAGE) open();
      return r;
    };
  }
})();
