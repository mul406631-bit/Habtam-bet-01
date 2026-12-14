"""Blackjack SPLIT through the real routes: one split, charge, fairness of the extra cards, per-hand payouts, refusals, money conservation."""
import hashlib, hmac, json, os, random, sys, tempfile, time
from math import comb
from urllib.parse import urlencode

d = tempfile.mkdtemp(); os.environ["DB_FILE"] = os.path.join(d, "t.db")
for k, v in dict(BOT_TOKEN="1:x", ADMIN_ID="1", ACCOUNT_NAME="a", CBE_ACCOUNT="1", BOA_ACCOUNT="1", TELEBIRR_NUMBER="1",
                 MINI_APP_URL="https://a.example", MINI_APP_API_URL="https://a.example/api",
                 ADMIN_PANEL_PIN="123456", SUPPORT_CONTACT="@s").items():
    os.environ.setdefault(k, v)
os.environ.setdefault("MARGIN_GOVERNOR_DEFAULT", "0")   # older fixed-edge math test: central governor off
os.environ.setdefault("DEFAULT_HOUSE_EDGE", "0.05")   # these tests assume the old 5% default edge
import webapp_api as w


def need(c, msg):
    if not c:
        print("BLACKJACK_SPLIT_REGRESSION=FAIL:", msg); sys.exit(1)


def init_data(uid):
    fields = {"auth_date": str(int(time.time())), "user": json.dumps({"id": uid, "first_name": "T"}, separators=(",", ":")), "query_id": "q"}
    dcs = "\n".join(f"{k}={v}" for k, v in sorted(fields.items()))
    secret = hmac.new(b"WebAppData", os.environ["BOT_TOKEN"].encode(), hashlib.sha256).digest()
    fields["hash"] = hmac.new(secret, dcs.encode(), hashlib.sha256).hexdigest()
    return urlencode(fields)

client = w.app.test_client()
def call(uid, method, path, body=None):
    w._rate_limit_hits.clear()
    r = client.open(path, method=method, json=body, headers={"X-Telegram-Init-Data": init_data(uid)})
    return r.status_code, (r.get_json(silent=True) or {})

conn = w.db(); cur = conn.cursor(); UID = 5107
cur.execute("INSERT OR REPLACE INTO users(user_id,balance,terms_accepted_at) VALUES(?,?,?)", (UID, 10_000_000.0, "2026-01-01 00:00:00")); conn.commit()
bal = lambda: round(cur.execute("SELECT balance FROM users WHERE user_id=?", (UID,)).fetchone()[0], 2)
import casino_cards as cc
def bj(m, path, body=None): return call(UID, m, path, body)
def set_bal(v): cur.execute("UPDATE users SET balance=? WHERE user_id=?", (v, UID)); conn.commit()
def start(seed, stake=10):
    st, r = bj("POST", "/api/blackjack/start", {"stake": stake, "client_seed": seed}); need(st == 200, f"start {st} {r}"); return r
def act(r, a):
    return bj("POST", f"/api/blackjack/{r['round_id']}/action", {"action": a, "seq": len(r["player"])})
def finish_standing(r):
    while r["status"] == "ACTIVE":
        st, r = act(r, "stand"); need(st == 200, f"stand {st} {r}")
    return r
def find_pair(stake=10, ace=None):
    for i in range(4000):
        r = start(f"pair{i}", stake)
        if r["status"] == "ACTIVE" and "split" in r["actions"]:
            is_ace = (r["player"][0] % 13) == 0
            if ace is None or ace == is_ace: return r
        if r["status"] == "ACTIVE": finish_standing(r)
    need(False, "could not find a pair in 4000 deals")

set_bal(1_000_000.0)

# 1) split charges the second stake, deals one card to each hand, and the extra cards are the next two from the committed shoe
b0 = bal(); r = find_pair(10, ace=False); b1 = bal()

bs = bal(); rid = r["round_id"]; c0, c1 = r["player"]
need(len(r["hands"]) == 1 and r["actions"].count("split") == 1, "split must be offered once on a pair")
st, bad = bj("POST", f"/api/blackjack/{rid}/action", {"action": "split", "seq": 5}); need(st == 409, f"stale seq on split must be refused ({st})")
st, s1 = act(r, "split"); need(st == 200, f"split {st} {s1}")
need(abs((bs - bal()) - 10) < 1e-6, "split must charge exactly one more stake")
need(len(s1["hands"]) == 2 and all(len(h["cards"]) == 2 for h in s1["hands"]), f"after a split both hands hold two cards: {s1['hands']}")
need(s1["hands"][0]["cards"][0] == c0 and s1["hands"][1]["cards"][0] == c1, "each hand keeps one of the pair")
need(s1["total_stake"] == 20, "total stake after split = 2 stakes")
if s1["status"] == "ACTIVE":
    need("split" not in s1["actions"], "no re-split")
    st, e = act(s1, "split"); need(st == 400, f"re-split must be refused ({st})")
    for hh in s1["hands"]: need(hh["cards"] is not None, "")
# play every remaining hand with stand
r2 = s1
guard = 0
while r2["status"] == "ACTIVE" and guard < 6:
    st, r2 = act(r2, "stand"); need(st == 200, f"stand {st} {r2}"); guard += 1
need(r2["status"] != "ACTIVE", "the round must finish once every hand has stood")
o = r2["outcome"]; shoe = cc.bj_shoe(o["server_seed"], o["client_seed"])
need(o["hands"][0]["cards"][:2] == [shoe[0], shoe[4]] and o["hands"][1]["cards"][:2] == [shoe[2], shoe[5]],
     "revealed seed must reproduce both split hands (extra cards come from positions 4 and 5)")
need(r2["dealer"][:2] == [shoe[1], shoe[3]], "dealer opening cards match the shoe")
exp = sum(cc.bj_payout(h["bet"], h["result"], 0.05) for h in o["hands"])
need(abs(r2["payout"] - min(w.MAX_ROUND_PAYOUT_ETB, round(exp, 2))) < 0.011, f"payout = sum of the per-hand payouts ({r2['payout']} vs {exp})")
need(all(h["result"] != "blackjack" for h in o["hands"]), "21 after a split is never a blackjack")
need(abs((bs - bal()) - (r2["total_stake"] - 10 - r2["payout"])) < 0.011, "money conserved on a split round")

# 2) refusals: split on a non-pair, split without the balance, double after the stake is gone
for i in range(400):
    r = start(f"np{i}", 10)
    if r["status"] == "ACTIVE" and "split" not in r["actions"]: break
    if r["status"] == "ACTIVE": finish_standing(r)
need(r["status"] == "ACTIVE", "no non-pair deal found")
st, e = act(r, "split"); need(st == 400, f"split on a non-pair must be refused ({st})")
finish_standing(r)
r = find_pair(10, ace=False); set_bal(0.0)
st, e = act(r, "split"); need(st == 400 and "insufficient" in json.dumps(e), f"split without balance must be refused ({st} {e})")
st, a = bj("GET", "/api/blackjack/active"); need(st == 200 and a.get("round_id") == r["round_id"] and len(a["hands"]) == 1 and abs(bal()) < 1e-9, "a refused split leaves the round and wallet untouched")
set_bal(1_000_000.0); finish_standing(a)

# 3) split aces: one card each, both hands done, the dealer plays out by itself
r = find_pair(10, ace=True); st, s2 = act(r, "split"); need(st == 200, f"ace split {st} {s2}")
need(s2["status"] != "ACTIVE" and len(s2["hands"]) == 2 and all(len(h["cards"]) == 2 for h in s2["hands"]), "split aces get one card each and the round ends")

# 4) abandoned round after a split: auto-stand on every hand
r = find_pair(10, ace=False); st, s3 = act(r, "split"); need(st == 200, "split")
if s3["status"] == "ACTIVE":
    cur.execute("UPDATE blackjack_rounds SET started_at='2000-01-01 00:00:00' WHERE id=?", (r["round_id"],)); conn.commit()
    st, a = bj("GET", "/api/blackjack/active"); need(st == 200 and a.get("active") is False, "expired split round must be settled")
    cur.execute("SELECT status,total_stake FROM blackjack_rounds WHERE id=?", (r["round_id"],)); row = cur.fetchone()
    need(row[0] in ("WON", "LOST", "PUSH") and row[1] == 20, "expired split round settled by auto-stand with both stakes")

# 5) many rounds that always split when allowed: money conservation, payout table, RTP sanity
set_bal(10_000_000.0); start_bal = bal(); tot_stake = tot_pay = 0.0; splits = 0
for i in range(500):
    r = start(f"m{i}", 10)
    guard = 0
    while r["status"] == "ACTIVE" and guard < 12:
        guard += 1
        if "split" in r["actions"]: a = "split"
        else: a = cc.bj_basic_action(r["player"], r["dealer"][0], "double" in r["actions"])
        st, r = act(r, a); need(st == 200, f"{a} -> {st} {r}")
    need(r["status"] != "ACTIVE", "round must finish")
    if len(r["hands"]) == 2: splits += 1
    o = r["outcome"]
    need(abs(r["total_stake"] - sum(h["bet"] for h in o["hands"])) < 1e-9, "total stake equals the sum of hand bets")
    exp = sum(cc.bj_payout(h["bet"], h["result"], 0.05) for h in o["hands"])
    need(abs(r["payout"] - round(exp, 2)) < 0.011, f"payout table {r['payout']} vs {exp}")
    tot_stake += r["total_stake"]; tot_pay += r["payout"]
need(splits >= 5, f"too few split rounds to be meaningful ({splits})")
need(abs((start_bal - bal()) - (tot_stake - tot_pay)) < 0.05, "balance change must equal staked minus paid across split rounds")
rtp = tot_pay / tot_stake; need(0.80 < rtp < 1.06, f"RTP with splitting {rtp:.3f} outside the sane band")

# 6) recent hands feed for the Game History panel
st, rc = bj("GET", "/api/blackjack/recent"); need(st == 200 and 1 <= len(rc["items"]) <= 5, f"recent {st} {rc}")
need(all(set(i) == {"suit", "total", "result"} and i["result"] in ("Win", "Lose", "Push") and 0 <= i["suit"] <= 3 for i in rc["items"]), "recent rows shape")
print(f"BLACKJACK_SPLIT_REGRESSION=PASS ({splits} split rounds of 500, RTP {rtp:.3f}; one split, charge, per-hand payout, provably fair extra cards, refusals, auto-stand, money conserved)")
