/* COIN FLIP - new animated design (dealer + 3D coin), REAL betting. The design runs in an isolated same-origin frame (coinflip_game/);
   every flip is a normal server round on /games/coinflip/round/start + /action (server RNG, house edge, balance, history, provably fair;
   see realtime_engine_v3.py: stake x2 x (1 - house edge) on a correct pick). The frame never decides a flip or a balance: this bridge only
   hands it what the server returned. Opens from the lobby "Coin Flip" card (page "coinstreak"); load AFTER app.js. */
(function () {
  "use strict";
  var KEY = "coinflip", PAGE = "coinstreak";
  var overlay = null, loading = false, prevGo = null;
  var r2 = function (n) { return Math.round(Number(n || 0) * 100) / 100; };
  async function balance() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = (typeof lastProfile !== "undefined" && lastProfile) ? lastProfile : await apiFetch("/profile");
    return Number(p.balance) || 0;
  }
  async function flip(bet, side) {
    var st, act, stake = Number(bet);
    if (side !== "heads" && side !== "tails") throw new Error("choose heads or tails");
    try {
      st = await apiFetch("/games/" + KEY + "/round/start", { method: "POST", json: { stake: stake, choice: side, client_seed: makeClientSeed() } });
      act = await apiFetch("/games/" + KEY + "/round/" + st.round_id + "/action", { method: "POST", json: { action: "play" } });
    } catch (e) { if (/insufficient|balance/i.test(String((e && e.message) || e))) throw new Error("insufficient"); throw e; }
    var o = act.outcome || {}, payout = r2(act.payout);
    return { side: o.flip === "tails" ? "T" : "H", won: payout > 0, payout: payout, mult: Number(o.effective_multiplier || 0), round_id: st.round_id, balance: await balance() };
  }
  function recent() {   // the player's own last results, straight from the server history
    return apiFetch("/games/" + KEY + "/history?limit=5").then(function (r) {
      return (r.items || []).map(function (i) { return (i.outcome && i.outcome.flip === "tails") ? "T" : "H"; });
    });
  }
  function close(page) {
    if (overlay) { overlay.remove(); overlay = null; }
    try { delete window.__cfHost; } catch (_) { window.__cfHost = null; }
    document.documentElement.style.overflow = "";
    try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
    if (page && prevGo) { try { window.goToPage(page); } catch (_) {} }
  }
  async function open() {
    if (overlay || loading) return; loading = true;
    var s;
    try { s = await apiFetch("/games/" + KEY + "/settings"); } catch (e) { loading = false; alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s.enabled === false) { loading = false; alert("Coin Flip is currently unavailable."); close("lobby"); return; }
    var mn = Number(s.min_stake) || 1, mx = Number(s.max_stake) || 10000, rtp = Number(s.rtp) || 0.95;
    var bets = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].filter(function (x) { return x >= mn && x <= mx; });
    if (!bets.length) bets = [mn];
    window.__cfHost = {
      boot: { bets: bets, defaultBet: bets.indexOf(10) >= 0 ? 10 : bets[0], min: mn, max: mx, rtp: rtp, mult: r2(2 * rtp) },
      balance: function () { return balance().then(function (b) { return { balance: b }; }); },
      flip: flip, recent: recent,
      openWallet: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    var base = new URL("coinflip_game/", document.baseURI).href, html;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); } catch (e) { loading = false; alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "cf-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#07040f";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "Coin Flip";
    fr.allow = "autoplay; fullscreen"; fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay);
    document.documentElement.style.overflow = "hidden"; loading = false;
  }
  window.kdmCoinFlipOpen = open;
  prevGo = window.goToPage;
  if (typeof prevGo === "function" && !window.__cfWrapped) {
    window.__cfWrapped = true;
    window.goToPage = function (p) {
      if (overlay && p !== PAGE) close();      // leaving by any other route closes the full-screen game
      var r = prevGo.apply(this, arguments);
      if (p === PAGE) open();
      return r;
    };
  }
})();
