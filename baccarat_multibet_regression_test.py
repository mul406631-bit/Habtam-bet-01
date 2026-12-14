"""Baccarat table mode (several sides on one coup): exact per-side RTP, push handling and server validation through the real routes."""
import hashlib, hmac, json, os, random, sys, tempfile, time
from urllib.parse import urlencode
d = tempfile.mkdtemp(); os.environ["DB_FILE"] = os.path.join(d, "t.db")
for k, v in dict(BOT_TOKEN="1:x", ADMIN_ID="1", ACCOUNT_NAME="a", CBE_ACCOUNT="1", BOA_ACCOUNT="1", TELEBIRR_NUMBER="1",
                 MINI_APP_URL="https://a.example", MINI_APP_API_URL="https://a.example/api", ADMIN_PANEL_PIN="123456", SUPPORT_CONTACT="@s").items():
    os.environ.setdefault(k, v)
os.environ.setdefault("MARGIN_GOVERNOR_DEFAULT", "0"); os.environ.setdefault("DEFAULT_HOUSE_EDGE", "0.05")
import webapp_api as w
from casino_cards import bacc_deal, bacc_settle_bets
def need(c, m):
    if not c: print("BACCARAT_MULTIBET=FAIL:", m); sys.exit(1)
# 1) every side lands on RTP = 0.95 (Monte Carlo, 8-deck coups) and a tie pushes player/banker
rng = random.Random(20261209); N = 400000; tot = {"player": 0.0, "banker": 0.0, "tie": 0.0}
for _ in range(N):
    dl = bacc_deal(rng)
    _, per = bacc_settle_bets(dl, {"player": 1, "banker": 1, "tie": 1}, 0.95)
    for k in tot: tot[k] += per[k]
for k in tot:
    rtp = tot[k] / N; need(abs(rtp - 0.95) < 0.012, f"{k} RTP {rtp:.4f} not ~0.95")
dl = {"winner": "tie", "player": [], "banker": []}
p, per = bacc_settle_bets(dl, {"player": 10, "banker": 20, "tie": 5}, 0.95)
need(per["player"] == 10 and per["banker"] == 20 and per["tie"] > 5 * 9, f"push/tie payout wrong {per}")
p, per = bacc_settle_bets({"winner": "player"}, {"player": 10, "banker": 20}, 0.95)
need(per["banker"] == 0 and per["player"] > 10 and per["tie"] == 0, f"player win payout wrong {per}")
# 2) real routes
UID = 7711
c = w.db(); c.execute("INSERT OR REPLACE INTO users(user_id,balance,terms_accepted_at) VALUES(?,?,?)", (UID, 1000.0, "2026-01-01 00:00:00")); c.execute("UPDATE users SET balance=1000.0, bonus_locked=0 WHERE user_id=?", (UID,)); c.commit(); c.close()   # signup welcome bonus is not part of this test
def hdr():
    user = json.dumps({"id": UID, "first_name": "T"}, separators=(",", ":"))
    f = {"auth_date": str(int(time.time())), "user": user, "query_id": "q"}
    dcs = "\n".join(f"{k}={v}" for k, v in sorted(f.items()))
    sec = hmac.new(b"WebAppData", os.environ["BOT_TOKEN"].encode(), hashlib.sha256).digest()
    f["hash"] = hmac.new(sec, dcs.encode(), hashlib.sha256).hexdigest(); return {"X-Telegram-Init-Data": urlencode(f)}
cl = w.app.test_client(); bal = lambda: round(w.db().execute("SELECT balance FROM users WHERE user_id=?", (UID,)).fetchone()[0], 2)
def start(body): w._rate_limit_hits.clear(); return cl.post("/api/games/baccarat/round/start", json=body, headers=hdr())
def play(rid): w._rate_limit_hits.clear(); return cl.post(f"/api/games/baccarat/round/{rid}/action", json={"action": "play"}, headers=hdr())
for bad in ({"stake": 30, "bets": {"player": 10, "banker": 10}}, {"stake": 10, "bets": {"player": -5, "tie": 15}}, {"stake": 10, "bets": {"dragon": 10}},
            {"stake": 10, "bets": {}}, {"stake": 10, "bets": "player"}):
    r = start(bad); need(r.status_code == 400, f"bad bets accepted: {bad} -> {r.status_code} {r.get_json()}")
need(bal() == 1000.0, "rejected bets must not touch the wallet")
staked = paid = 0.0
for i in range(25):
    bets = {"player": 20.0, "banker": 15.0, "tie": 5.0} if i % 2 else {"player": 40.0}
    st = sum(bets.values()); b0 = bal(); r = start({"stake": st, "bets": bets, "client_seed": "s%d" % i}); need(r.status_code == 200, f"start failed {r.get_json()}")
    need(abs(bal() - (b0 - st)) < 0.005, "stake not taken once at start")
    a = play(r.get_json()["round_id"]); need(a.status_code == 200, f"play failed {a.get_json()}"); j = a.get_json(); o = j["outcome"]
    need(abs(sum(o["per"].values()) - j["payout"]) < 0.011, "payout != sum of per-side payouts")
    need(abs(bal() - (b0 - st + j["payout"])) < 0.011, "wallet != before - stake + payout")
    need(o["winner"] in ("player", "banker", "tie") and "bets" in o, "outcome missing")
    staked += st; paid += j["payout"]
    again = play(r.get_json()["round_id"]); need(again.status_code == 409, "a settled round must not pay twice")
need(abs(bal() - (1000 - staked + paid)) < 0.05, "wallet drift over 25 rounds")
rr = cl.get("/api/games/baccarat/recent-results?limit=10", headers=hdr()).get_json(); need(len(rr["results"]) == 10 and set(rr["results"]) <= {"player", "banker", "tie"}, "recent-results wrong")
# single-choice rounds (old UI / API) still work
r = start({"stake": 10, "choice": "banker", "client_seed": "x"}); need(r.status_code == 200, "legacy single-choice start broken"); a = play(r.get_json()["round_id"]); need(a.status_code == 200, "legacy play broken")
print("BACCARAT_MULTIBET=PASS", {k: round(v / N, 4) for k, v in tot.items()})
