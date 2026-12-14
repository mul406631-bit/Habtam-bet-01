/* HIGH FLYER (Balloon design) - REAL betting. The lobby "High Flyer" card (skin "highflyer" of the aviator page) now opens the new Balloon
   screen. It runs in an isolated same-origin frame (highflyer_balloon/) on the SAME server engine as before (live_engine_v1.py ->
   /api/live/highflyer/*): the server owns the shared round clock, the hidden crash point, the stake debit, cash-out and settlement; the
   frame only draws the balloon and sends Bet / Cancel / Cash out. Load AFTER kdm_highflyer_live.js and the other setupAviator wrappers. */
(function () {
  "use strict";
  var GK = "highflyer";
  var overlay = null, loading = false, prevGo = null, prevSetup = null;
  async function balance() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = await apiFetch("/profile");                    // always the live wallet from the server
    return Number(p.balance) || 0;
  }
  function close(page) {
    if (overlay) { overlay.remove(); overlay = null; }
    try { delete window.__hfbHost; } catch (_) { window.__hfbHost = null; }
    document.documentElement.style.overflow = "";
    try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
    if (page && prevGo) { try { window.goToPage(page); } catch (_) {} }
  }
  async function open() {
    if (overlay || loading) return; loading = true;
    var s;
    try { s = await apiFetch("/live/" + GK + "/crash-state"); } catch (e) { loading = false; alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s && s.enabled === false) { loading = false; alert("High Flyer is currently unavailable."); close("lobby"); return; }
    var uid = 0; try { var p = await apiFetch("/profile"); uid = p.user_id || p.id || 0; } catch (_) {}
    window.__hfbHost = {
      api: function (p, o) { return apiFetch(p, o); },
      balance: balance, uid: uid,
      limits: { min: Number(s.min_stake) || 0, max: Number(s.max_stake) || 0 },
      openWallet: function () { close("wallet"); },
      openBonus: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    var base = new URL("highflyer_balloon/", document.baseURI).href, html;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); } catch (e) { loading = false; alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "hfb-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#050838";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "High Flyer";
    fr.allow = "autoplay; fullscreen"; fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden"; loading = false;
  }
  window.kdmHighFlyerBalloonOpen = open;
  function isHF() { try { return typeof window.kdmSkinKey === "function" && window.kdmSkinKey() === GK; } catch (_) { return false; } }
  prevSetup = window.setupAviator;
  window.setupAviator = function () {
    if (isHF()) { open(); return; }                        // High Flyer -> Balloon screen; every other aviator skin is untouched
    return prevSetup ? prevSetup.apply(this, arguments) : undefined;
  };
  prevGo = window.goToPage;
  if (typeof prevGo === "function" && !window.__hfbWrapped) {
    window.__hfbWrapped = true;
    window.goToPage = function (p) {
      if (overlay && p !== GK) close();                    // leaving by any other route closes the full-screen game
      return prevGo.apply(this, arguments);
    };
  }
})();
