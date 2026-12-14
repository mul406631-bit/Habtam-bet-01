/* CARD TABLE (CardTable design) - REAL betting. The lobby "Card Table" card (page "card") now opens the new CardTable screen. The table runs
   in an isolated same-origin frame (cardtable/). It uses the same server blackjack engine as the Blackjack game (blackjack_engine.py ->
   /api/blackjack/*): the server shuffles, deals, draws for the dealer, takes the stake and pays the hand; the frame only draws what the
   server returns and sends Hit / Stand. Load AFTER app.js, cards_ui.js and kdm_blackjack.js. */
(function () {
  "use strict";
  var PAGE = "card";
  var overlay = null, loading = false, prevGo = null;
  async function profile() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = await apiFetch("/profile");                 // always the live wallet from the server
    return { id: p.user_id || p.id || 0, name: p.first_name || p.username || "Player", balance: Number(p.balance) || 0 };
  }
  function close(page) {
    if (overlay) { overlay.remove(); overlay = null; }
    try { delete window.__ctHost; } catch (_) { window.__ctHost = null; }
    document.documentElement.style.overflow = "";
    try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
    if (page && prevGo) { try { window.goToPage(page); } catch (_) {} }
  }
  async function open() {
    if (overlay || loading) return; loading = true;
    var s;
    try { s = await apiFetch("/games/blackjack/settings"); } catch (e) { loading = false; alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s && s.enabled === false) { loading = false; alert("Card Table is currently unavailable."); close("lobby"); return; }
    window.__ctHost = {
      api: function (p, o) { return apiFetch(p, o); },
      profile: profile,
      openWallet: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    var base = new URL("cardtable/", document.baseURI).href, html;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); } catch (e) { loading = false; alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "ct-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#07020c";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "Card Table";
    fr.allow = "autoplay; fullscreen"; fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden"; loading = false;
  }
  window.kdmCardTableOpen = open;
  window.setupCardTable = function () {};               // app.js setup hook: the page itself is the full-screen overlay
  prevGo = window.goToPage;
  if (typeof prevGo === "function" && !window.__ctWrapped) {
    window.__ctWrapped = true;
    window.goToPage = function (p) {
      if (overlay && p !== PAGE) close();               // leaving by any other route closes the full-screen game
      var r = prevGo.apply(this, arguments);
      if (p === PAGE) open();
      return r;
    };
  }
})();
