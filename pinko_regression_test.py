"""Pinko (10-row plinko board, risk="pinko"): exact fair table, exact RTP through the production scaler, validation, and the REAL routes
(round/start + action, wallet, game_history, settings table, pinko-history). The Risk/Rows Plinko is checked untouched."""
import hashlib, hmac, json, math, os, random, sys, tempfile, time
from urllib.parse import urlencode
d = tempfile.mkdtemp(); os.environ["DB_FILE"] = os.path.join(d, "t.db")
for k, v in dict(BOT_TOKEN="1:x", ADMIN_ID="1", ACCOUNT_NAME="a", CBE_ACCOUNT="1", BOA_ACCOUNT="1", TELEBIRR_NUMBER="1",
                 MINI_APP_URL="https://a.example", MINI_APP_API_URL="https://a.example/api", ADMIN_PANEL_PIN="123456", SUPPORT_CONTACT="@s").items():
    os.environ.setdefault(k, v)
os.environ.setdefault("MARGIN_GOVERNOR_DEFAULT", "0"); os.environ.setdefault("DEFAULT_HOUSE_EDGE", "0.15")
import plinko_math as P
import webapp_api as w

ok = True
def check(name, cond, extra=""):
    global ok
    ok &= bool(cond); print(("PASS " if cond else "FAIL ") + name, extra, flush=True)

# 1) the table: symmetric, 11 slots, fair (mean exactly 1.0), ordered edge > centre
nom = P.nominal_table("pinko", 10); pr = P.probs(10)
check("11 slots", len(nom) == 11)
check("probabilities are C(10,k)/1024 and sum to 1", abs(sum(pr) - 1) < 1e-12 and pr[0] == 1 / 1024 and pr[5] == 252 / 1024)
check("symmetric", all(abs(nom[k] - nom[10 - k]) < 1e-12 for k in range(11)))
check("fair: probability-weighted mean == 1.0", abs(sum(p * m for p, m in zip(pr, nom)) - 1) < 1e-12)
check("edge slots pay most, centre least", nom[0] > nom[1] > nom[2] > nom[3] > nom[4] > nom[5] > 0)
for edge in (.03, .05, .15, .30):
    eff = P.effective_table("pinko", 10, edge)
    check(f"effective table RTP == 1 - edge ({edge})", abs(P.expected_rtp(eff, 10) - (1 - edge)) < 0.001, f"{P.expected_rtp(eff, 10):.5f}")
# production scaler on every slot
for edge in (.05, .15):
    got = 0.0
    for k in range(11):
        out = {"plinko_mode": "binomial", "risk": "pinko", "rows": 10, "multiplier": nom[k]}
        pay, _ = w._apply_cabinet_house_edge("plinko", 100.0, 100.0 * nom[k], out, edge); got += pr[k] * pay / 100.0
    check(f"production scaler RTP edge={edge}", abs(got - (1 - edge)) < 0.002, f"{got:.5f}")
# the old tables are untouched
check("Risk/Rows tables unchanged", P.RISKS == ("low", "med", "high") and P.ROWS == (8, 12, 16) and abs(sum(p * m for p, m in zip(P.probs(12), P.nominal_table("med", 12))) - 1) < 1e-12)
for bad in (("pinko", 8), ("pinko", 12), ("low", 10), ("med", 10)):
    try: P.nominal_table(*bad); check(f"rejects {bad}", False)
    except ValueError: check(f"rejects {bad}", True)

# 2) real routes
UID, UID2 = 8821, 8822
c = w.db()
for u in (UID, UID2): c.execute("INSERT OR REPLACE INTO users(user_id,balance,terms_accepted_at) VALUES(?,?,?)", (u, 100000.0, "2026-01-01 00:00:00"))
c.commit(); c.close()
def hdr(uid):
    user = json.dumps({"id": uid, "first_name": "T"}, separators=(",", ":"))
    f = {"auth_date": str(int(time.time())), "user": user, "query_id": "q"}
    dcs = "\n".join(f"{k}={v}" for k, v in sorted(f.items()))
    sec = hmac.new(b"WebAppData", os.environ["BOT_TOKEN"].encode(), hashlib.sha256).digest()
    f["hash"] = hmac.new(sec, dcs.encode(), hashlib.sha256).hexdigest(); return {"X-Telegram-Init-Data": urlencode(f)}
cl = w.app.test_client()
def bal(u=UID):
    c = w.db(); r = c.execute("SELECT balance FROM users WHERE user_id=?", (u,)).fetchone()[0]; c.close(); return round(r, 2)
def start(body, u=UID): w._rate_limit_hits.clear(); return cl.post("/api/games/plinko/round/start", json=body, headers=hdr(u))
def play(rid, u=UID): w._rate_limit_hits.clear(); return cl.post(f"/api/games/plinko/round/{rid}/action", json={"action": "play"}, headers=hdr(u))

w._rate_limit_hits.clear()
s = cl.get("/api/games/plinko/settings", headers=hdr(UID)).get_json()
check("settings carries pinko_table", isinstance(s.get("pinko_table"), list) and len(s["pinko_table"]) == 11, str(s.get("pinko_table")))
edge = float(s.get("house_edge"))
check("pinko_table == effective_table(edge)", s["pinko_table"] == P.effective_table("pinko", 10, edge), f"edge={edge}")
check("Risk/Rows tables still in settings", "plinko_tables" in s and "med" in s["plinko_tables"])
mn, mx = float(s["min_stake"]), float(s["max_stake"])

b0 = bal()
for bad in ({"stake": 10, "risk": "pinko", "rows": 8}, {"stake": 10, "risk": "pinko", "rows": 12}, {"stake": 10, "risk": "low", "rows": 10}, {"stake": 10, "risk": "pinko"},
            {"stake": 10, "risk": "pinko", "rows": 10.0 + 0.5}, {"stake": 10, "risk": "pinko", "rows": 10, "x": 1}, {"stake": -5, "risk": "pinko", "rows": 10}, {"stake": 0, "risk": "pinko", "rows": 10},
            {"stake": mx + 1, "risk": "pinko", "rows": 10}, {"stake": mn / 2, "risk": "pinko", "rows": 10}):
    r = start(bad); check(f"rejects {bad}", r.status_code == 400, f"{r.status_code} {r.get_json()}")
check("rejected drops never touch the wallet", bal() == b0)

slots_seen = set(); staked = paid = 0.0; rounds = []
for i in range(300):
    stake = [10.0, 25.0, 100.0][i % 3]; b = bal()
    r = start({"stake": stake, "risk": "pinko", "rows": 10, "client_seed": "s%d" % i}); j = r.get_json()
    if r.status_code != 200: check("start", False, str(j)); break
    if abs(bal() - (b - stake)) > 0.005: check("stake taken once at start", False); break
    a = play(j["round_id"]); aj = a.get_json()
    if a.status_code != 200: check("play", False, str(aj)); break
    o = aj["outcome"]; path = o["path"]; slot = sum(path)
    good = (len(path) == 10 and set(path) <= {0, 1} and o["landing_slot"] == slot and o["risk"] == "pinko" and o["rows"] == 10)
    good &= abs(aj["payout"] - round(stake * nom[slot] * (1 - edge), 2)) < 0.011
    good &= abs(o["effective_multiplier"] - aj["payout"] / stake) < 0.0006 and abs(o["effective_multiplier"] - s["pinko_table"][slot]) < 0.0006
    good &= abs(bal() - (b - stake + aj["payout"])) < 0.011
    again = play(j["round_id"]); good &= (again.status_code == 409)
    if not good: check("round %d consistent (path/slot/payout/wallet/no double pay)" % i, False, str(aj)); break
    slots_seen.add(slot); staked += stake; paid += aj["payout"]; rounds.append((slot, stake, aj["payout"]))
else:
    check("300 real rounds: path length 10, slot == sum(path), payout == stake x server table, wallet exact, no double pay", True, f"slots seen {sorted(slots_seen)}")
check("outcomes vary", len(slots_seen) >= 5)
c = w.db(); n = c.execute("SELECT COUNT(*) FROM game_history WHERE user_id=? AND game_key='plinko'", (UID,)).fetchone()[0]; c.close()
check("every round is in game_history", n == len(rounds), f"{n}/{len(rounds)}")

# a second active round is refused (no parallel rounds / no double stake)
b = bal(); r1 = start({"stake": 10, "risk": "pinko", "rows": 10, "client_seed": "a"}); r2 = start({"stake": 10, "risk": "pinko", "rows": 10, "client_seed": "b"})
check("second open round is refused with the open round id", r1.status_code == 200 and r2.status_code == 409 and r2.get_json().get("round_id") == r1.get_json()["round_id"])
check("only one stake taken while a round is open", abs(bal() - (b - 10)) < 0.005)
play(r1.get_json()["round_id"])

# insufficient balance
c = w.db(); c.execute("UPDATE users SET balance=? WHERE user_id=?", (5.0, UID2)); c.commit(); c.close()
r = start({"stake": 10, "risk": "pinko", "rows": 10}, UID2); check("insufficient balance refused, wallet untouched", r.status_code == 400 and "insufficient" in str(r.get_json()).lower() and bal(UID2) == 5.0, str(r.get_json()))

# 3) exact RTP of the sampling the engine uses (10 fair coin flips) through the production payout scale, Monte Carlo
rng = random.Random(20261210); N = 400000; tot = 0.0
for _ in range(N):
    k = sum(rng.randint(0, 1) for _ in range(10)); tot += w._apply_cabinet_house_edge("plinko", 100.0, 100.0 * nom[k], {"plinko_mode": "binomial", "risk": "pinko", "rows": 10, "multiplier": nom[k]}, 0.15)[0] / 100.0
check("Monte Carlo 400k drops: RTP ~ 0.85", abs(tot / N - 0.85) < 0.012, f"{tot / N:.4f}")

# 4) history endpoint: own rounds, real ranking (masked), players
c = w.db(); c.execute("UPDATE users SET balance=? WHERE user_id=?", (100000.0, UID2)); c.commit(); c.close()
for i in range(6):
    r = start({"stake": 50, "risk": "pinko", "rows": 10, "client_seed": "u2%d" % i}, UID2); play(r.get_json()["round_id"], UID2)
# a Risk/Rows plinko round and a legacy one must never leak into the Pinko history
r = start({"stake": 7, "risk": "high", "rows": 12, "client_seed": "x"}, UID); play(r.get_json()["round_id"])
w._rate_limit_hits.clear(); h = cl.get("/api/games/plinko/pinko-history?limit=30", headers=hdr(UID)).get_json()
check("history: own rounds only, newest first, pinko only", len(h["rounds"]) == 30 and all(set(x) >= {"slot", "stake", "payout", "multiplier", "created_at"} and "user_id" not in x for x in h["rounds"]) and h["rounds"][0]["id"] > h["rounds"][1]["id"])
check("history rounds match what was paid", all(abs(x["payout"] - round(x["stake"] * nom[x["slot"]] * (1 - edge), 2)) < 0.011 for x in h["rounds"]))
check("history never mixes in other players or other plinko modes", all(x["stake"] in (10.0, 25.0, 100.0) for x in h["rounds"]))
check("ranking: wins only, sorted desc, masked ids", all(x["payout"] > x["stake"] and x["name"].startswith("***") and len(x["name"]) == 5 for x in h["ranking"]) and [x["payout"] for x in h["ranking"]] == sorted((x["payout"] for x in h["ranking"]), reverse=True))
check("ranking never exposes a user id", "8821" not in json.dumps(h) and "8822" not in json.dumps(h))
check("players = real distinct players in 15 min", h["players"] == 2, str(h["players"]))
w._rate_limit_hits.clear(); h2 = cl.get("/api/games/plinko/pinko-history?limit=3", headers=hdr(UID2)).get_json()
check("limit respected and per-player", len(h2["rounds"]) == 3 and all(x["stake"] == 50 for x in h2["rounds"]))
w._rate_limit_hits.clear(); check("history needs login", cl.get("/api/games/plinko/pinko-history").status_code in (401, 403))

print("PINKO REGRESSION", "PASS" if ok else "FAIL"); sys.exit(0 if ok else 1)
