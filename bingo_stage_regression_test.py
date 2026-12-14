"""Bingo stage (new design) on REAL routes + isolated DB. Checks: the settings route exposes the effective pay table the client
shows; every round's payout == stake * table[lines] (within rounding) and the balance moves by exactly payout - stake; the card /
draws / line_ids the client replays are consistent; the new front-end files are registered (else the server answers 404) and
referenced by index.html; the stage script holds no random result, no local wallet and no demo-only bonuses."""
import hashlib, hmac, json, os, random, re, sys, tempfile, time
from pathlib import Path
from urllib.parse import urlencode
ROOT = Path(__file__).resolve().parent
d = tempfile.mkdtemp(); os.environ["DB_FILE"] = os.path.join(d, "t.db")
for k, v in dict(BOT_TOKEN="1:x", ADMIN_ID="1", ACCOUNT_NAME="a", CBE_ACCOUNT="1", BOA_ACCOUNT="1", TELEBIRR_NUMBER="1",
                 MINI_APP_URL="https://a.example", MINI_APP_API_URL="https://a.example/api", ADMIN_PANEL_PIN="123456", SUPPORT_CONTACT="@s").items():
    os.environ.setdefault(k, v)
import webapp_api as w, new_games_math as m
def need(c, msg):
    if not c: print("BINGO_STAGE_REGRESSION=FAIL:", msg); sys.exit(1)
def init_data(uid):
    user = json.dumps({"id": uid, "first_name": "T"}, separators=(",", ":"))
    f = {"auth_date": str(int(time.time())), "user": user, "query_id": "q"}
    dcs = "\n".join(f"{k}={v}" for k, v in sorted(f.items()))
    sec = hmac.new(b"WebAppData", os.environ["BOT_TOKEN"].encode(), hashlib.sha256).digest()
    f["hash"] = hmac.new(sec, dcs.encode(), hashlib.sha256).hexdigest(); return urlencode(f)
client = w.app.test_client()
def call(method, path, body=None):
    w._rate_limit_hits.clear()
    r = client.open(path, method=method, json=body, headers={"X-Telegram-Init-Data": init_data(3)})
    return r.status_code, (r.get_json(silent=True) or {})
conn = w.db(); cur = conn.cursor()
cur.execute("INSERT OR REPLACE INTO users(user_id,balance,terms_accepted_at) VALUES(3,10000000,'2026-01-01 00:00:00')"); conn.commit()
bal = lambda: round(cur.execute("SELECT balance FROM users WHERE user_id=3").fetchone()[0], 2)

# 1) settings expose the effective table (edge already applied) and the payout cap
st, s = call("GET", "/api/games/bingo/settings"); need(st == 200, f"settings {st}")
need(set(s.get("bingo_table", {})) == {str(i) for i in range(1, 8)}, "bingo_table must list 1..7 lines")
sc = (1.0 - s["house_edge"]) / m.BINGO_BASE_RTP
for k_, v_ in s["bingo_table"].items(): need(abs(v_ - round(m.BINGO_PAYTABLE[int(k_)] * sc, 2)) < 1e-9, f"table[{k_}] is not nominal*scale")
need(s.get("bingo_draws") == m.BINGO_DRAWS and s.get("max_round_payout", 0) > 0, "draws / payout cap missing")

# 2) real rounds: payout, money conservation, replay data
rng = random.Random(5); wins = 0
for i in range(60):
    stake = rng.choice([1, 5, 20, 100]); b0 = bal()
    st, r = call("POST", "/api/games/bingo/round/start", {"stake": stake, "client_seed": "%032x" % rng.getrandbits(128)}); need(st == 200 and r.get("round_id"), f"start {st} {r}")
    st, a = call("POST", f"/api/games/bingo/round/{r['round_id']}/action", {"action": "play"}); need(st == 200, f"action {st} {a}")
    o = a["outcome"]; card, draws = o["card"], o["draws"]
    need(len(card) == 25 and card[12] == 0 and len(draws) == m.BINGO_DRAWS == len(set(draws)), "card/draws shape")
    n, done, marked = m.bingo_score(card, draws)
    need(n == o["lines"] and done == o["line_ids"] and marked == o["marked"], "client replay data inconsistent with server scoring")
    tb = call("GET", "/api/games/bingo/settings")[1]["bingo_table"]
    pay = float(a["payout"]); exp = stake * (tb[str(min(n, 7))] if n else 0.0)
    need(abs(pay - exp) <= max(0.02, stake * 0.01 * 0.5) or pay == w.MAX_ROUND_PAYOUT_ETB, f"payout {pay} != stake*table {exp} (lines {n})")
    need(abs(bal() - (b0 - stake + pay)) < 0.015, "balance must move by exactly payout - stake"); wins += pay > 0
need(wins > 5, "implausibly few wins")

# 3) front-end wiring
src = (ROOT / "kdm_mini_app.py").read_text(encoding="utf-8"); idx = (ROOT / "index.html").read_text(encoding="utf-8"); js = (ROOT / "kdm_bingo_stage.js").read_text(encoding="utf-8")
for f in ("kdm_bingo_stage.js", "kdm_bingo_stage.css", "bingo_art/bg.jpg", "bingo_art/host.png", "bingo_art/Poppins-Bold.ttf"):
    need(f'"/{f}"' in src, f"/{f} missing from MINI_PUBLIC_ASSETS (server would answer 404)"); need((ROOT / f).is_file(), f"{f} file missing")
need("kdm_bingo_stage.js" in idx and "kdm_bingo_stage.css" in idx, "index.html does not load the stage")
need(idx.index("kdm_bingo.js") < idx.index("kdm_bingo_stage.js"), "stage must load after kdm_bingo.js (it replaces setupBingo)")
need("startRealtimeRound(KEY" in js and "realtimeAction(KEY" in js and "walletBalance()" in js, "stage must bet through the server and read the wallet")
code = re.sub(r"/\*.*?\*/", "", js, flags=re.S)   # comments may mention the removed demo features
need("bingo_v1" not in code and "BingoConfig" not in code and "lucky" not in code.lower() and "streak" not in code.lower() and "jack" not in code.lower(), "demo-only fake balance/bonus code must not be present")
need(not re.search(r"seq\s*=\s*shuffle|Math\.random\(\)\s*\*\s*75", js.replace("poolNum", "")) or "poolNum" in js, "ball order must come from the server")
need('bgs-\' + (k === "play" ? "go"' in js, "play button id must not end with -play (global green button style)")
print("BINGO_STAGE_REGRESSION=PASS")
