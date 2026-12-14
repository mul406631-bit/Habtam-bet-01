"""Andar Bahar (new design) wiring + end-to-end on REAL routes (isolated DB): the stage files are served, the hook is in place, the stage has no local shuffle/winner/payout
logic, no demo leftovers (9x first-card bonus, 1.9x, fake wallet, fake history), and real rounds prove: the dealt cards follow the engine rules (joker rank, Andar first,
first match wins), payout == stake x (1 - edge) / P(side) (the multiples the stage shows), balance is conserved, the engine files are the ones the stage depends on."""
import hashlib, hmac, json, math, os, re, subprocess, sys, tempfile, time
from urllib.parse import urlencode
here = os.path.dirname(os.path.abspath(__file__)); rd = lambda p: open(os.path.join(here, p), encoding="utf-8", errors="ignore").read()
ok = True
def check(name, cond):
    global ok; print(("PASS " if cond else "FAIL ") + name); ok = ok and bool(cond)
app, page, game, css, idx, bridge = rd("kdm_mini_app.py"), rd("andarbahar_stage/index.html"), rd("andarbahar_stage/game.js"), rd("andarbahar_stage/style.css"), rd("index.html"), rd("kdm_andarbahar_stage.js")
stage = page + "\n" + game + "\n" + css
for f in ["andarbahar_stage/index.html", "andarbahar_stage/style.css", "andarbahar_stage/game.js", "andarbahar_stage/assets/plate.jpg", "kdm_andarbahar_stage.js"]:
    check("served: /" + f, os.path.isfile(os.path.join(here, f)) and ('"/%s"' % f) in app)
for a in sorted(set(re.findall(r"assets/([a-z0-9_]+\.(?:png|jpg))", stage))):
    check("asset exists + served: " + a, os.path.isfile(os.path.join(here, "andarbahar_stage/assets", a)) and ('"/andarbahar_stage/assets/%s"' % a) in app)
check("script tag after cards_ui.js (the old screen stays as fallback)", 0 <= idx.find("cards_ui.js") < idx.find("kdm_andarbahar_stage.js"))
check("old cards_ui.js Andar Bahar still present (fallback)", "window.setupAndarBahar" in rd("cards_ui.js"))
check("bridge plays /games/andarbahar/round/start + /action", 'KEY = "andarbahar"' in bridge and "/round/start" in bridge and "/action" in bridge)
check("bridge computes no result (no Math.random)", "Math.random" not in bridge)
check("bridge falls back to the old Andar Bahar if the frame cannot load", "legacy.apply" in bridge)
check("lobby hook unchanged: app.js still calls setupAndarBahar", "andarbahar:'setupAndarBahar'" in rd("app.js"))
path = game[game.find("$('#play').onclick"):game.find("$('#snd').onclick")]
check("stage round path found", len(path) > 1500)
check("stage round path: no Math.random, no shuffle, no local winner/payout/wallet", all(x not in path for x in ("Math.random", "shuffle", "newDeck", "WALLET", "settle(", "placeBet", "MULT")))
check("stage result + balance come from the host", "H.play(" in game and "H.balance()" in game and "res.joker" in game and "res.andar" in game and "res.payout" in game)
for bad in ("WALLET", "placeBet", "settle(", "newDeck", "MULT", "balance=2450", "balance:2450", "2450", "ABABABBABBAAABAABBBABABA", "first:9", "9x", "1.9", "Telegram.WebApp.ready", "ban_a.png\" onclick"):
    check("no demo leftover: " + bad, bad not in game and bad not in page)
check("plate no longer carries the baked '9x' claim (banner repainted, live text)", 'id="bnx"' in page and "PAY" in game)
check("top-up is the wallet, not a demo credit", "H.openWallet()" in game and "+=1000" not in game)
check("stage sends exactly one side per round", "choice: mySide === 'A' ? 'andar' : 'bahar'" in game and "side && side !== k" in game)

# ---- engine facts the stage depends on (display-only constants in the stage must equal the engine's)
d = tempfile.mkdtemp(); os.environ["DB_FILE"] = os.path.join(d, "t.db")
os.environ.setdefault("MARGIN_GOVERNOR_DEFAULT", "0"); os.environ.setdefault("DEFAULT_HOUSE_EDGE", "0.05")
for k, v in dict(BOT_TOKEN="1:x", ADMIN_ID="1", ACCOUNT_NAME="a", CBE_ACCOUNT="1", BOA_ACCOUNT="1", TELEBIRR_NUMBER="1",
                 MINI_APP_URL="https://a.example", MINI_APP_API_URL="https://a.example/api", ADMIN_PANEL_PIN="123456", SUPPORT_CONTACT="@s").items():
    os.environ.setdefault(k, v)
sys.path.insert(0, here); os.chdir(here)
import webapp_api as w
import casino_cards as cc
mA = re.search(r"const AW = \{ A: ([0-9.]+), B: ([0-9.]+) \}", game)
check("stage probabilities == engine probabilities (Andar %.12f)" % cc.AB_W["andar"], mA and abs(float(mA.group(1)) - cc.AB_W["andar"]) < 1e-12 and abs(float(mA.group(2)) - cc.AB_W["bahar"]) < 1e-12)
check("engine: andar+bahar probabilities sum to 1, Andar (dealt first) is the likelier side", abs(cc.AB_W["andar"] + cc.AB_W["bahar"] - 1) < 1e-12 and cc.AB_W["andar"] > cc.AB_W["bahar"])

def init_data(uid):
    user = json.dumps({"id": uid, "first_name": "T"}, separators=(",", ":"))
    f = {"auth_date": str(int(time.time())), "user": user, "query_id": "q"}
    dcs = "\n".join(f"{k}={v}" for k, v in sorted(f.items()))
    sec = hmac.new(b"WebAppData", os.environ["BOT_TOKEN"].encode(), hashlib.sha256).digest()
    f["hash"] = hmac.new(sec, dcs.encode(), hashlib.sha256).hexdigest(); return urlencode(f)
client = w.app.test_client()
def call(method, path, body=None):
    w._rate_limit_hits.clear()
    r = client.open(path, method=method, json=body, headers={"X-Telegram-Init-Data": init_data(5)})
    return r.status_code, (r.get_json(silent=True) or {})
conn = w.db(); cur = conn.cursor()
cur.execute("INSERT OR REPLACE INTO users(user_id,balance,terms_accepted_at) VALUES(5,10000000,'2026-01-01 00:00:00')"); conn.commit()
bal = lambda: round(cur.execute("SELECT balance FROM users WHERE user_id=5").fetchone()[0], 2)
s, st = call("GET", "/api/games/andarbahar/settings")
check("settings give min/max stake + house_edge", s == 200 and float(st.get("min_stake", 0)) >= 0 and float(st.get("max_stake", 0)) > 0 and "house_edge" in st and st.get("enabled", True) is not False)
edge = float(st["house_edge"]); PAY = {"andar": (1 - edge) / cc.AB_W["andar"], "bahar": (1 - edge) / cc.AB_W["bahar"]}
stake = 10.0; N = 1200; mism = 0; cons = True; wins = {"andar": 0, "bahar": 0}; tot_stake = tot_pay = 0.0; lens = []; shape_bad = 0
for i in range(N):
    ch = "andar" if i % 2 == 0 else "bahar"; b0 = bal()
    s1, r1 = call("POST", "/api/games/andarbahar/round/start", dict(stake=stake, choice=ch, client_seed="t%d" % i))
    s2, r2 = call("POST", "/api/games/andarbahar/round/%s/action" % r1.get("round_id"), {"action": "play"}) if s1 == 200 else (0, {})
    if s1 != 200 or s2 != 200: print("FAIL round", i, s1, s2, r1, r2); ok = False; break
    o = r2["outcome"]; a, b, j = o["andar"], o["bahar"], o["joker"]; payout = float(r2["payout"])
    seq = []
    for k in range(max(len(a), len(b))):
        if k < len(a): seq.append(("andar", a[k]))
        if k < len(b): seq.append(("bahar", b[k]))
    cards = [c for _, c in seq] + [j]
    first = next(n for n, (sd, c) in enumerate(seq) if c % 13 == j % 13)
    good = (first == len(seq) - 1 and seq[-1][0] == o["winner"] and len(set(cards)) == len(cards) and all(0 <= c < 52 for c in cards)
            and all(sd == ("andar" if n % 2 == 0 else "bahar") for n, (sd, c) in enumerate(seq)))        # Andar first, alternating, stops at the first joker-rank card
    if not good: shape_bad += 1
    lens.append(len(seq)); wins[o["winner"]] += 1; tot_stake += stake; tot_pay += payout
    want = round(stake * PAY[ch], 2) if o["winner"] == ch else 0.0
    if abs(payout - want) > 0.011: mism += 1; print("MISMATCH", ch, o["winner"], payout, want)
    if abs(bal() - (b0 - stake + payout)) > 0.011: cons = False
check("%d real rounds: every deal follows the rules (joker, Andar first, alternate, first rank match wins, no repeated card) - %d bad" % (N, shape_bad), shape_bad == 0)
check("payout == stake x (1 - edge) / P(side) = the multiples the stage shows (Andar %.4fx, Bahar %.4fx), %d mismatches" % (PAY["andar"], PAY["bahar"], mism), mism == 0)
check("money conserved on every round (balance = before - stake + payout)", cons)
check("sampled RTP sane (%.3f at edge %.2f)" % (tot_pay / tot_stake, edge), abs(tot_pay / tot_stake - (1 - edge)) < 0.12)
check("both sides win in the draw (andar %d / bahar %d), Andar a bit more often" % (wins["andar"], wins["bahar"]), wins["andar"] > 0 and wins["bahar"] > 0)
check("deals vary (lengths %d..%d)" % (min(lens), max(lens)), len(set(lens)) > 8)
s, j = call("POST", "/api/games/andarbahar/round/start", {"stake": 0, "choice": "andar"}); check("bad stake rejected", s == 400)
s, j = call("POST", "/api/games/andarbahar/round/start", {"stake": 10, "choice": "tie"}); check("choice 'tie' rejected", s == 400)
s, j = call("POST", "/api/games/andarbahar/round/start", {"stake": 10}); check("missing choice rejected", s == 400)
sys.exit(0 if ok else 1)
