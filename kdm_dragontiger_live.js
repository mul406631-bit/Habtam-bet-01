/* DRAGON TIGER - new animated "Dragon vs Tiger" design (kept as sent), REAL betting. The table runs in an isolated same-origin frame (dragontiger_live/).
   Every Deal is ONE normal server round on /games/dragontiger/round/start + /action (realtime_engine_v3.py, game key "dragontiger"): the server shuffles
   8 decks, deals one card each, takes the stake of every side you bet on (Dragon and/or Tiger on the same coup) and pays each side at exactly
   RTP = 1 - house edge; a tie on a Dragon / Tiger bet returns the stake (push). The frame only draws what the server returns - it never shuffles,
   decides a winner, a payout or the balance. If the frame cannot load, the previous Dragon Tiger screen (cards_ui.js) is used instead.
   Load AFTER app.js and cards_ui.js. */
(function () {
  "use strict";
  var KEY = "dragontiger", legacy = window.setupDragonTiger, overlay = null, loading = false;
  function seed() {
    try { return typeof makeClientSeed === "function" ? makeClientSeed() : Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (b) { return b.toString(16).padStart(2, "0"); }).join(""); }
    catch (_) { return String(Date.now()) + Math.random().toString(16).slice(2); }
  }
  async function balance() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = await apiFetch("/profile");                    // always the live wallet from the server
    return Number(p.balance) || 0;
  }
  async function finish(roundId) { return apiFetch("/games/" + KEY + "/round/" + roundId + "/action", { method: "POST", json: { action: "play" } }); }
  /* a = { stake, bets:{dragon,tiger} } -> the server result */
  async function play(a) {
    var b = {}, stake = 0;
    ["dragon", "tiger", "tie"].forEach(function (k) { var v = Math.round((Number(a.bets && a.bets[k]) || 0) * 100) / 100; if (v > 0) { b[k] = v; stake += v; } });
    stake = Math.round(stake * 100) / 100; if (stake <= 0) throw new Error("no-bets");
    var st, act;
    try { st = await apiFetch("/games/" + KEY + "/round/start", { method: "POST", json: { stake: stake, bets: b, client_seed: seed() } }); }
    catch (e) {
      var m = String((e && e.message) || e);
      if (e && e.body && e.body.round_id && /active round/i.test(m)) { try { await finish(e.body.round_id); } catch (_) {} throw new Error("recovered"); }   // an interrupted round is closed, then the player bets again
      if (/insufficient|balance/i.test(m)) throw new Error("insufficient"); throw e;
    }
    try { act = await finish(st.round_id); }
    catch (e) {
      try { var s2 = await apiFetch("/games/" + KEY + "/round/" + st.round_id + "/state"); if (s2 && s2.outcome && s2.outcome.winner) act = { payout: s2.outcome.payout != null ? s2.outcome.payout : s2.payout, outcome: s2.outcome, server_seed: s2.server_seed }; } catch (_) {}
      if (!act) throw e;
    }
    var o = act.outcome || {};
    if (o.dragon == null || o.tiger == null || !o.winner) throw new Error("bad server result");
    return { dragon: Number(o.dragon), tiger: Number(o.tiger), winner: o.winner, payout: Number(act.payout != null ? act.payout : o.payout) || 0,
             per: o.per || {}, commit: st.seed_commit || null, seed: act.server_seed || o.server_seed || null };
  }
  function close(page) {
    if (overlay) { overlay.remove(); overlay = null; }
    try { delete window.__dtHost; } catch (_) { window.__dtHost = null; }
    document.documentElement.style.overflow = "";
    try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
    if (page && typeof goToPage === "function") goToPage(page);
  }
  async function open() {
    if (overlay || loading) return; loading = true;
    var s, base, html, rec = { results: [], players: 0 };
    try { s = await apiFetch("/games/" + KEY + "/settings"); } catch (e) { loading = false; alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s && s.enabled === false) { loading = false; alert("Dragon Tiger is currently unavailable."); close("lobby"); return; }
    try { rec = await apiFetch("/games/" + KEY + "/recent-results?limit=30"); } catch (_) {}
    window.__dtHost = {
      boot: { min: Number(s.min_stake) || 1, max: Number(s.max_stake) || 10000, edge: s.house_edge != null ? Number(s.house_edge) : 0.15, history: (rec.results || []).slice(-6), players: Number(rec.players) || 0 },
      balance: function () { return balance().then(function (b) { return { balance: b }; }); },
      recent: function () { return apiFetch("/games/" + KEY + "/recent-results?limit=30"); },
      play: play,
      openWallet: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    base = new URL("dragontiger_live/", document.baseURI).href;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); }
    catch (e) { loading = false; try { delete window.__dtHost; } catch (_) { window.__dtHost = null; } if (typeof legacy === "function") return legacy.apply(window, arguments); alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "dt-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#07020c";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "Dragon Tiger";
    fr.allow = "autoplay; fullscreen"; fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden"; loading = false;
  }
  window.kdmDragonTigerOpen = open;
  window.setupDragonTiger = function () { return open.apply(this, arguments); };
  try {   // leaving the page by any other route closes the full-screen game
    if (typeof goToPage === "function" && !window.__dtWrapped) {
      window.__dtWrapped = true; var _g = goToPage;
      goToPage = function (p) { if (overlay && p !== KEY) close(); return _g.apply(this, arguments); };
    }
  } catch (_) {}
})();
