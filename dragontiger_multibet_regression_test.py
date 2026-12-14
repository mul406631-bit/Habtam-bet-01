"""Dragon Tiger table mode (Dragon and/or Tiger on one coup): exact per-side RTP, push handling and server validation through the real routes."""
import hashlib, hmac, json, os, random, sys, tempfile, time
from urllib.parse import urlencode
d = tempfile.mkdtemp(); os.environ["DB_FILE"] = os.path.join(d, "t.db")
for k, v in dict(BOT_TOKEN="1:x", ADMIN_ID="1", ACCOUNT_NAME="a", CBE_ACCOUNT="1", BOA_ACCOUNT="1", TELEBIRR_NUMBER="1",
                 MINI_APP_URL="https://a.example", MINI_APP_API_URL="https://a.example/api", ADMIN_PANEL_PIN="123456", SUPPORT_CONTACT="@s").items():
    os.environ.setdefault(k, v)
os.environ.setdefault("MARGIN_GOVERNOR_DEFAULT", "0"); os.environ.setdefault("DEFAULT_HOUSE_EDGE", "0.05")
import webapp_api as w
from casino_cards import dt_deal, dt_settle_bets, DT_W
def need(c, m):
    if not c: print("DRAGONTIGER_MULTIBET=FAIL:", m); sys.exit(1)
# 1) every side lands on its target RTP (Monte Carlo, 8-deck coups) at 0.95 AND at the 15% default edge; a tie pushes dragon/tiger
for target in (0.95, 0.85):
    rng = random.Random(20261209); N = 400000; tot = {"dragon": 0.0, "tiger": 0.0, "tie": 0.0}
    for _ in range(N):
        dl = dt_deal(rng)
        _, per = dt_settle_bets(dl, {"dragon": 1, "tiger": 1, "tie": 1}, target)
        for k in tot: tot[k] += per[k]
    for k in tot:
        rtp = tot[k] / N; need(abs(rtp - target) < 0.012, f"{k} RTP {rtp:.4f} not ~{target}")
dl = {"winner": "tie", "dragon": 0, "tiger": 0}
p, per = dt_settle_bets(dl, {"dragon": 10, "tiger": 20, "tie": 5}, 0.85)
need(per["dragon"] == 10 and per["tiger"] == 20 and per["tie"] > 5 * 7, f"push/tie payout wrong {per}")
p, per = dt_settle_bets({"winner": "dragon"}, {"dragon": 10, "tiger": 20}, 0.85)
need(per["tiger"] == 0 and per["dragon"] > 10 and per["tie"] == 0, f"dragon win payout wrong {per}")
# the multiple shown on the table (frame): (1 - edge - P(tie)) / P(side) must equal what the server pays on a win
shown = (0.85 - DT_W["tie"]) / DT_W["dragon"]
p, per = dt_settle_bets({"winner": "dragon"}, {"dragon": 100}, 0.85)
need(abs(per["dragon"] / 100 - shown) < 0.006, f"table multiple {shown:.4f} != server {per['dragon']/100:.4f}")
# 2) real routes
UID = 7712
c = w.db(); c.execute("INSERT OR REPLACE INTO users(user_id,balance,terms_accepted_at) VALUES(?,?,?)", (UID, 1000.0, "2026-01-01 00:00:00")); c.execute("UPDATE users SET balance=1000.0, bonus_locked=0 WHERE user_id=?", (UID,)); c.commit(); c.close()   # signup welcome bonus is not part of this test
def hdr():
    user = json.dumps({"id": UID, "first_name": "T"}, separators=(",", ":"))
    f = {"auth_date": str(int(time.time())), "user": user, "query_id": "q"}
    dcs = "\n".join(f"{k}={v}" for k, v in sorted(f.items()))
    sec = hmac.new(b"WebAppData", os.environ["BOT_TOKEN"].encode(), hashlib.sha256).digest()
    f["hash"] = hmac.new(sec, dcs.encode(), hashlib.sha256).hexdigest(); return {"X-Telegram-Init-Data": urlencode(f)}
cl = w.app.test_client(); bal = lambda: round(w.db().execute("SELECT balance FROM users WHERE user_id=?", (UID,)).fetchone()[0], 2)
def start(body): w._rate_limit_hits.clear(); return cl.post("/api/games/dragontiger/round/start", json=body, headers=hdr())
def play(rid): w._rate_limit_hits.clear(); return cl.post(f"/api/games/dragontiger/round/{rid}/action", json={"action": "play"}, headers=hdr())
for bad in ({"stake": 30, "bets": {"dragon": 10, "tiger": 10}}, {"stake": 10, "bets": {"dragon": -5, "tie": 15}}, {"stake": 10, "bets": {"player": 10}},
            {"stake": 10, "bets": {}}, {"stake": 10, "bets": "dragon"}):
    r = start(bad); need(r.status_code == 400, f"bad bets accepted: {bad} -> {r.status_code} {r.get_json()}")
need(bal() == 1000.0, "rejected bets must not touch the wallet")
staked = paid = 0.0; seen = set()
for i in range(40):
    bets = {"dragon": 20.0, "tiger": 15.0} if i % 2 else {"dragon": 40.0}
    st = sum(bets.values()); b0 = bal(); r = start({"stake": st, "bets": bets, "client_seed": "s%d" % i}); need(r.status_code == 200, f"start failed {r.get_json()}")
    need(abs(bal() - (b0 - st)) < 0.005, "stake not taken once at start")
    a = play(r.get_json()["round_id"]); need(a.status_code == 200, f"play failed {a.get_json()}"); j = a.get_json(); o = j["outcome"]
    need(abs(sum(o["per"].values()) - j["payout"]) < 0.011, "payout != sum of per-side payouts")
    need(abs(bal() - (b0 - st + j["payout"])) < 0.011, "wallet != before - stake + payout")
    need(o["winner"] in ("dragon", "tiger", "tie") and "bets" in o and 0 <= o["dragon"] < 52 and 0 <= o["tiger"] < 52, "outcome missing")
    rd, rt = o["dragon"] % 13, o["tiger"] % 13
    need(o["winner"] == ("dragon" if rd > rt else "tiger" if rt > rd else "tie"), "winner does not follow the cards (A low, K high)")
    if o["winner"] == "tie": need(abs(j["payout"] - st) < 0.011, "tie on dragon/tiger bets must return the stakes")
    seen.add(o["winner"]); staked += st; paid += j["payout"]
    again = play(r.get_json()["round_id"]); need(again.status_code == 409, "a settled round must not pay twice")
need(abs(bal() - (1000 - staked + paid)) < 0.05, "wallet drift over 40 rounds")
rr = cl.get("/api/games/dragontiger/recent-results?limit=10", headers=hdr()).get_json()
need(len(rr["results"]) == 10 and set(rr["results"]) <= {"dragon", "tiger", "tie"} and rr["players"] == 1, f"recent-results wrong {rr}")
# single-choice rounds (old UI / API) still work
r = start({"stake": 10, "choice": "tiger", "client_seed": "x"}); need(r.status_code == 200, "legacy single-choice start broken"); a = play(r.get_json()["round_id"]); need(a.status_code == 200, "legacy play broken")
print("DRAGONTIGER_MULTIBET=PASS", sorted(seen))
