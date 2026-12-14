"""Roulette (new design) wiring + end-to-end on REAL routes (isolated DB): the stage files are served, the hook is in place, the stage has no local result logic,
every spot of the table maps to a server bet that pays exactly what the table says (36x / 3x / 2x, zeros lose outside bets), balance is conserved, the engine is unchanged."""
import hashlib, hmac, json, os, re, subprocess, sys, tempfile, time
from urllib.parse import urlencode
here = os.path.dirname(os.path.abspath(__file__)); rd = lambda p: open(os.path.join(here, p), encoding="utf-8", errors="ignore").read()
ok = True
def check(name, cond):
    global ok; print(("PASS " if cond else "FAIL ") + name); ok = ok and bool(cond)
app, page, game, css, idx, bridge = rd("kdm_mini_app.py"), rd("roulette_stage/index.html"), rd("roulette_stage/game.js"), rd("roulette_stage/style.css"), rd("index.html"), rd("kdm_roulette_stage.js")
stage = page + "\n" + game + "\n" + css
for f in ["roulette_stage/index.html", "roulette_stage/style.css", "roulette_stage/game.js", "roulette_stage/assets/plate.jpg", "kdm_roulette_stage.js"]:
    check("served: /" + f, os.path.isfile(os.path.join(here, f)) and ('"/%s"' % f) in app)
for a in sorted(set(re.findall(r"assets/([a-z0-9_]+\.(?:png|jpg))", stage))):
    check("asset exists + served: " + a, os.path.isfile(os.path.join(here, "roulette_stage/assets", a)) and ('"/roulette_stage/assets/%s"' % a) in app)
check("script tag after kdm_roulette.js (the old screen stays as fallback)", 0 <= idx.find("kdm_roulette.js") < idx.find("kdm_roulette_stage.js"))
check("old kdm_roulette.js still present (fallback)", "window.setupRoulette" in rd("kdm_roulette.js"))
check("bridge plays /games/roulette/round/start + /action", 'KEY = "roulette"' in bridge and "/round/start" in bridge and "/action" in bridge)
check("bridge computes no result (no Math.random)", "Math.random" not in bridge)
check("bridge falls back to the old Roulette if the frame cannot load", "legacy.apply" in bridge)
check("lobby hook unchanged: app.js still calls setupRoulette", "roulette:'setupRoulette'" in rd("app.js"))
path = game[game.find("$('#spin').onclick"):game.find("function menuHtml")]
check("stage round path found", len(path) > 1500)
check("stage round path: no Math.random, no local winner, no local payout", "Math.random" not in path and "wins(" not in path and "WALLET" not in path and "ret+=" not in path)
check("stage result + balance come from the host", "H.play(" in game and "H.balance()" in game and "res.spin" in path and "res.payout" in path)
for bad in ("WALLET", "placeBet", "settle(", "Math.floor(Math.random()*37)", "players=Math.max", "telegram.org", "Demo", "Wallet adapter", "history=[16,33,21,4,27]", "balance:1250"):
    check("no demo leftover: " + bad, bad not in stage)
check("American wheel in the stage: 38 pockets incl. 00 (same order as the server layout)", "const ORDER=[0,28,9,26,30,11,7,20,32,17,5,22,34,15,3,24,36,13,1,37,27,10,25,29,12,8,19,31,18,6,21,33,16,4,23,35,14,2]" in game)
check("stage has a 00 spot", 'POS.n37' in game and ">00</div>" in page)

# ---- every spot of the table: the stage's mapping (run in node) against the server math
spots = ["n%d" % n for n in range(38)] + ["d1", "d2", "d3", "r1", "r2", "r3", "low", "high", "even", "odd", "red", "black"]
fn = re.search(r"function toEngine\(k\)\{.*?return\{bet:k\}\}", game, re.S).group(0)
js = fn + ";console.log(JSON.stringify(%s.reduce((o,k)=>(o[k]=toEngine(k),o),{})))" % json.dumps(spots)
mapping = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)
check("all %d spots map to a server bet" % len(spots), len(mapping) == len(spots))

d = tempfile.mkdtemp(); os.environ["DB_FILE"] = os.path.join(d, "t.db")
os.environ.setdefault("MARGIN_GOVERNOR_DEFAULT", "0"); os.environ.setdefault("DEFAULT_HOUSE_EDGE", "0.05")
for k, v in dict(BOT_TOKEN="1:x", ADMIN_ID="1", ACCOUNT_NAME="a", CBE_ACCOUNT="1", BOA_ACCOUNT="1", TELEBIRR_NUMBER="1",
                 MINI_APP_URL="https://a.example", MINI_APP_API_URL="https://a.example/api", ADMIN_PANEL_PIN="123456", SUPPORT_CONTACT="@s").items():
    os.environ.setdefault(k, v)
sys.path.insert(0, here); os.chdir(here)
import webapp_api as w
import new_games_math as m
for k, v in mapping.items():
    try: m.roulette_validate(v["bet"], v.get("value")); good = True
    except Exception: good = False
    if not good: check("server accepts the mapped bet for " + k, False)
check("server accepts the mapped bet for every spot", True)
# what the table SHOWS for each spot (columns/dozens as printed on the plate) -> expected gross multiplier for a pocket
RED = {1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36}
def table_pays(k, s):
    if k[0] == "n" and k[1:].isdigit(): return 36.0 if s == int(k[1:]) else 0.0
    if s in (0, 37): return 0.0
    return {"d1": 3.0 if 1 <= s <= 12 else 0.0, "d2": 3.0 if 13 <= s <= 24 else 0.0, "d3": 3.0 if 25 <= s <= 36 else 0.0,
            "r1": 3.0 if s % 3 == 1 else 0.0, "r2": 3.0 if s % 3 == 2 else 0.0, "r3": 3.0 if s % 3 == 0 else 0.0,   # plate: 3,6,9.. = top row "2 to 1" = r3
            "low": 2.0 if s <= 18 else 0.0, "high": 2.0 if s >= 19 else 0.0, "even": 2.0 if s % 2 == 0 else 0.0, "odd": 2.0 if s % 2 == 1 else 0.0,
            "red": 2.0 if s in RED else 0.0, "black": 2.0 if s not in RED else 0.0}[k]
bad = [(k, s) for k in spots for s in range(38) if abs(m.roulette_multiplier(s, mapping[k]["bet"], mapping[k].get("value")) - table_pays(k, s)) > 1e-9]
check("server pays exactly what the plate says for all %d spots x 38 pockets (%d mismatches)" % (len(spots), len(bad)), not bad)
rtp = [sum(table_pays(k, s) for s in range(38)) / 38 for k in spots]
check("every spot has the same 36/38 return (%.4f..%.4f)" % (min(rtp), max(rtp)), all(abs(r - 36 / 38) < 1e-12 for r in rtp))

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
s, st = call("GET", "/api/games/roulette/settings")
check("settings give min/max stake", s == 200 and float(st.get("min_stake", 0)) >= 0 and float(st.get("max_stake", 0)) > 0 and st.get("enabled", True) is not False)
stake = 10.0; per = 14; n_rounds = 0; seen = set(); mism = 0; cons = True; scales = set(); tot_stake = tot_pay = 0.0
for k in spots:
    for i in range(per):
        b0 = bal(); body = dict(stake=stake, bet=mapping[k]["bet"], client_seed="t%s%d" % (k, i))
        if "value" in mapping[k]: body["value"] = mapping[k]["value"]
        s1, r1 = call("POST", "/api/games/roulette/round/start", body)
        s2, r2 = call("POST", "/api/games/roulette/round/%s/action" % r1.get("round_id"), {"action": "play"}) if s1 == 200 else (0, {})
        if s1 != 200 or s2 != 200: print("FAIL round", k, i, s1, s2, r1, r2); ok = False; break
        o = r2["outcome"]; sp = o["spin"]; payout = float(r2["payout"]); seen.add(sp); n_rounds += 1
        if not (0 <= sp <= 37 and o["label"] == ("00" if sp == 37 else str(sp)) and o["color"] == ("green" if sp in (0, 37) else "red" if sp in RED else "black")): mism += 1
        sc = float(o.get("payout_scale", 1.0)); tot_stake += stake; tot_pay += payout   # the server applies the platform house-edge scale to every WIN (same as all cabinet games)
        pays = table_pays(k, sp)
        if pays > 0:    # a spot that the plate says wins must pay stake x plate multiplier x scale (scale > 0)
            scales.add(round(sc, 6))
            if sc <= 0 or abs(payout - round(stake * pays * sc, 2)) > 0.011: mism += 1; print("MISMATCH win", k, sp, payout, sc)
        elif payout != 0: mism += 1; print("MISMATCH loss paid", k, sp, payout)
        if abs(bal() - (b0 - stake + payout)) > 0.011: cons = False
check("%d real rounds: label/colour/payout = plate multiplier x the server's payout_scale (%d mismatches)" % (n_rounds, mism), mism == 0)
check("one house-edge scale for all rounds %s, close to 1 at the default 5%% edge" % sorted(scales), len(scales) == 1 and 0.97 < list(scales)[0] < 1.03)
check("sampled RTP sane (%.3f over %d rounds)" % (tot_pay / tot_stake, n_rounds), 0.75 < tot_pay / tot_stake < 1.2)
check("money conserved on every round (balance = before - stake + payout)", cons)
check("the wheel produced many pockets (%d of 38 seen), 0/00 included in the draw space" % len(seen), len(seen) >= 25)
s, j = call("POST", "/api/games/roulette/round/start", {"stake": 0, "bet": "red"}); check("bad stake rejected", s == 400)
s, j = call("POST", "/api/games/roulette/round/start", {"stake": 10, "bet": "number", "value": 38}); check("number 38 rejected (only 0-36 and 37=00)", s == 400)
s, j = call("POST", "/api/games/roulette/round/start", {"stake": 10}); check("missing bet rejected", s == 400)
# the engine files are the ones shipped before this change (checked by the delivery script against the original zip; here: the rules the stage depends on)
check("engine: American wheel, 38 pockets, 36x/3x/2x", m.ROULETTE_POCKETS == 38 and m.roulette_multiplier(5, "number", 5) == 36.0 and m.roulette_multiplier(5, "dozen", 1) == 3.0 and m.roulette_multiplier(5, "red", None) == 2.0)
sys.exit(0 if ok else 1)
