/* Lucky Clover (slot_04) - the Lucky Clover design, REAL betting. The design runs in an isolated same-origin frame (luckyclover/);
   every spin is a normal server round on /games/slot_04/round/start + /action (server RNG, house edge, balance, history, provably fair).
   The frame never decides outcomes or balance: this bridge only translates the server result (clover_math.py: 3 reels, 1 payline,
   three of a kind / exactly two Clovers anywhere on the line) into what the stage draws. */
(function () {
  "use strict";
  var KEY = "slot_04";
  var overlay = null, loading = false;
  var r2 = function (n) { return Math.round(Number(n || 0) * 100) / 100; };
  async function balance() {
    try { if (typeof refreshBalance === "function") await refreshBalance(); } catch (_) {}
    var p = (typeof lastProfile !== "undefined" && lastProfile) ? lastProfile : await apiFetch("/profile");
    return Number(p.balance) || 0;
  }
  function winsOf(o, payout) {
    var line = o.line || [], cells = [];
    if (o.kind === "three") return [{ line: 0, symbol: line[0], count: 3, amount: payout, cells: [[0, 0], [1, 0], [2, 0]] }];
    if (o.kind === "two_clovers") { line.forEach(function (s, k) { if (s === "clover") cells.push([k, 0]); }); return [{ line: 0, symbol: "clover", count: 2, amount: payout, cells: cells }]; }
    return [];
  }
  async function spin(bet) {
    var st, act, stake = Number(bet);
    try {
      st = await apiFetch("/games/" + KEY + "/round/start", { method: "POST", json: { stake: stake, client_seed: makeClientSeed() } });
      act = await apiFetch("/games/" + KEY + "/round/" + st.round_id + "/action", { method: "POST", json: { action: "play" } });
    } catch (e) { if (/insufficient|balance/i.test(String((e && e.message) || e))) throw new Error("insufficient"); throw e; }
    var o = act.outcome, payout = r2(act.payout);
    return { grid: (o.line || []).map(function (s) { return [s]; }), wins: winsOf(o, payout), win: payout, balance: await balance() };
  }
  function close(page) {
    if (overlay) { overlay.remove(); overlay = null; }
    try { delete window.__lcHost; } catch (_) { window.__lcHost = null; }
    document.documentElement.style.overflow = "";
    try { if (typeof refreshBalance === "function") refreshBalance(); } catch (_) {}
    if (page && typeof goToPage === "function") goToPage(page);
  }
  window.kdmLuckyCloverOpen = async function () {
    if (overlay || loading) return; loading = true;
    var s;
    try { s = await apiFetch("/games/" + KEY + "/settings"); } catch (e) { loading = false; alert(String((e && e.message) || e)); close("lobby"); return; }
    if (s.enabled === false) { loading = false; alert("Lucky Clover is currently unavailable."); close("lobby"); return; }
    if (!s.clover_table || !s.clover_strip) { loading = false; alert("Lucky Clover is not ready yet, please try again later."); close("lobby"); return; }
    var mn = Number(s.min_stake) || 1, mx = Number(s.max_stake) || 10000;
    var bets = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].filter(function (x) { return x >= mn && x <= mx; });
    if (!bets.length) bets = [mn];
    var name = (typeof lastProfile !== "undefined" && lastProfile && lastProfile.first_name) ? String(lastProfile.first_name) : "Player";
    window.__lcHost = {
      boot: { playerName: name, bets: bets, defaultBet: bets.indexOf(10) >= 0 ? 10 : bets[0], maxBet: bets[bets.length - 1], table: s.clover_table, strip: s.clover_strip, rtp: Number(s.rtp) || 0, maxPayout: Number(s.max_round_payout) || 0 },
      balance: function () { return balance().then(function (b) { return { balance: b }; }); },
      spin: function (bet) { return spin(bet); },
      openWallet: function () { close("wallet"); },
      exit: function (page) { close(page || "lobby"); }
    };
    var base = new URL("luckyclover/", document.baseURI).href, html;
    try { html = await (await fetch(base + "index.html", { cache: "no-cache" })).text(); } catch (e) { loading = false; alert("Could not load the game."); close("lobby"); return; }
    html = html.replace("<head>", '<head><base href="' + base + '">');
    overlay = document.createElement("div"); overlay.id = "lc-overlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:#1b3a10";
    var fr = document.createElement("iframe"); fr.style.cssText = "width:100%;height:100%;border:0;display:block"; fr.title = "Lucky Clover";
    fr.allow = "autoplay; fullscreen"; fr.srcdoc = html; overlay.appendChild(fr); document.body.appendChild(overlay); document.documentElement.style.overflow = "hidden"; loading = false;
  };
  try {   // leaving the page by any other route closes the full-screen game
    if (typeof goToPage === "function" && !window.__lcWrapped) {
      window.__lcWrapped = true; var _g = goToPage;
      goToPage = function (p) { if (overlay && p !== "slot") close(); return _g.apply(this, arguments); };
    }
  } catch (_) {}
})();
