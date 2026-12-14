/* SKY MASTERS (UFO design) - REAL betting. The lobby "Sky Masters" card (skin "skymasters" of the aviator page) now opens the new UFO
   screen. It runs in an isolated same-origin frame (skymasters_ufo/) on the SAME server engine as before (live_engine_v1.py ->
   /api/live/skymasters/*): the server owns the shared round clock, the hidden crash point, the stake debit, cash-out and settlement; the
   frame only draws the UFO scene and sends Bet / Cancel / Cash out. Load AFTER kdm_skymasters_live.js and the other setupAviator wrappers. */
(function () {
  "use strict";
  var GK = "skymasters";
  var overlay = null, loading = false, prevGo = null, prevSetup = null;
  async function balance() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = await apiFetch("/profile");                    // always the live wallet from the server
    return Number(p.balance) || 0;
  }
  function close(page) {
    if (overlay) { overlay.remove(); overlay = null; }
    try { delete window.__skmHost; } catch (_) { window.__skmHost = null; }
    document.documentElement.style.overflow = "";
    try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
    if (page && prevGo) { try { window.goToPage(page); } catch (_) {} }
  }
  async function open() {
    if (overlay || loading) return; loading = true;
    var s;
    try { s = await apiFetch("/live/" + GK + "/crash-state"); } catch (e) { loading = false; alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s && s.enabled === false) { loading = false; alert("Sky Masters is currently unavailable."); close("lobby"); return; }
    var uid = 0; try { var p = await apiFetch("/profile"); uid = p.user_id || p.id || 0; } catch (_) {}
    window.__skmHost = {
      api: function (p, o) { return apiFetch(p, o); },
      balance: balance, uid: uid,
      limits: { min: Number(s.min_stake) || 0, max: Number(s.max_stake) || 0 },
      openWallet: function () { close("wallet"); },
      openBonus: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    var base = new URL("skymasters_ufo/", document.baseURI).href, html;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); } catch (e) { loading = false; alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "skm-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#04062e";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "Sky Masters";
    fr.allow = "autoplay; fullscreen"; fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden"; loading = false;
  }
  window.kdmSkyMastersUfoOpen = open;
  function isSM() { try { return typeof window.kdmSkinKey === "function" && window.kdmSkinKey() === GK; } catch (_) { return false; } }
  prevSetup = window.setupAviator;
  window.setupAviator = function () {
    if (isSM()) { open(); return; }                        // Sky Masters -> UFO screen; every other aviator skin is untouched
    return prevSetup ? prevSetup.apply(this, arguments) : undefined;
  };
  prevGo = window.goToPage;
  if (typeof prevGo === "function" && !window.__skmWrapped) {
    window.__skmWrapped = true;
    window.goToPage = function (p) {
      if (overlay && p !== GK) close();                    // leaving by any other route closes the full-screen game
      return prevGo.apply(this, arguments);
    };
  }
})();
