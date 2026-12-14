/* Andar Bahar - new animated design (Andar Bahar Live Game demo, kept as sent), REAL betting. The design runs in an isolated same-origin frame (andarbahar_stage/);
   every Play is a normal server round on /games/andarbahar/round/start + /action (server shuffle, wallet, history, provably fair - unchanged engine in
   casino_cards.py / realtime_engine_v3.py: one deck, a joker, Andar dealt first, first card of the joker's rank wins, ONE side per round, payout = stake x (1 - edge) / P(side)).
   The frame never decides a card, a winner, a payout or the balance: this bridge only hands it the server result. If the frame cannot load,
   the previous Andar Bahar screen (cards_ui.js) is used instead. */
(function () {
  "use strict";
  var KEY = "andarbahar", legacy = window.setupAndarBahar, overlay = null, loading = false, hist = [];
  async function balance() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = (typeof lastProfile !== "undefined" && lastProfile) ? lastProfile : await apiFetch("/profile");
    return Number(p.balance) || 0;
  }
  async function play(a) {
    var st, act;
    if (a.choice !== "andar" && a.choice !== "bahar") throw new Error("bad side");
    try {
      st = await apiFetch("/games/" + KEY + "/round/start", { method: "POST", json: { stake: Number(a.stake), choice: a.choice, client_seed: makeClientSeed() } });
      act = await apiFetch("/games/" + KEY + "/round/" + st.round_id + "/action", { method: "POST", json: { action: "play" } });
    } catch (e) { if (/insufficient|balance/i.test(String((e && e.message) || e))) throw new Error("insufficient"); throw e; }
    var o = act.outcome || {};
    return { joker: Number(o.joker), andar: (o.andar || []).map(Number), bahar: (o.bahar || []).map(Number), winner: o.winner, payout: Number(act.payout || 0),
             commit: st.seed_commit || null, seed: act.server_seed || o.server_seed || null };
  }
  function close(page) {
    if (overlay) { overlay.remove(); overlay = null; }
    try { delete window.__abHost; } catch (_) { window.__abHost = null; }
    document.documentElement.style.overflow = "";
    try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
    if (page && typeof goToPage === "function") goToPage(page);
  }
  async function open() {
    if (overlay || loading) return; loading = true;
    var s, base, html;
    try { s = await apiFetch("/games/" + KEY + "/settings"); } catch (e) { loading = false; alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s.enabled === false) { loading = false; alert("Andar Bahar is currently unavailable."); close("lobby"); return; }
    var mn = Number(s.min_stake) || 1, mx = Number(s.max_stake) || 10000;
    window.__abHost = {
      boot: { min: mn, max: mx, edge: Number(s.house_edge), history: hist.slice(0, 24) },
      balance: function () { return balance().then(function (b) { return { balance: b }; }); },
      play: play,
      remember: function (w) { hist.unshift(w === "B" ? "B" : "A"); hist = hist.slice(0, 24); },
      openWallet: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    base = new URL("andarbahar_stage/", document.baseURI).href;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); }
    catch (e) { loading = false; try { delete window.__abHost; } catch (_) { window.__abHost = null; } if (typeof legacy === "function") return legacy.apply(window, arguments); alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "ab-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#07020c";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "Andar Bahar";
    fr.allow = "autoplay; fullscreen"; fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden"; loading = false;
  }
  window.setupAndarBahar = function () { return open.apply(this, arguments); };
  try {   // leaving the page by any other route closes the full-screen game
    if (typeof goToPage === "function" && !window.__abWrapped) {
      window.__abWrapped = true; var _g = goToPage;
      goToPage = function (p) { if (overlay && p !== KEY) close(); return _g.apply(this, arguments); };
    }
  } catch (_) {}
})();
