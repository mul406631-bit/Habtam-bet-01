"""Gold 888 (slot_03) end-to-end on REAL routes + isolated DB: exact RTP maths (3 reels, 1 payline), outcome matches the strip positions,
payout == stake * line multiplier * (1 - edge), money conservation, seed commitment, edge changes take effect, other slots untouched."""
import hashlib, hmac, json, os, sys, tempfile, time
from urllib.parse import urlencode
d = tempfile.mkdtemp(); os.environ["DB_FILE"] = os.path.join(d, "t.db")
for k, v in dict(BOT_TOKEN="1:x", ADMIN_ID="1", ACCOUNT_NAME="a", CBE_ACCOUNT="1", BOA_ACCOUNT="1", TELEBIRR_NUMBER="1",
                 MINI_APP_URL="https://a.example", MINI_APP_API_URL="https://a.example/api", ADMIN_PANEL_PIN="123456", SUPPORT_CONTACT="@s").items():
    os.environ.setdefault(k, v)
import webapp_api as w, gold888_math as g8
def need(c, m):
    if not c: print("GOLD888_REGRESSION=FAIL:", m); sys.exit(1)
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
cur.execute("INSERT OR REPLACE INTO users(user_id,balance,terms_accepted_at) VALUES(5,1000000,'2026-01-01 00:00:00')"); conn.commit()
bal = lambda: round(cur.execute("SELECT balance FROM users WHERE user_id=5").fetchone()[0], 2)

# --- maths
need(g8.exact_rtp() == 1 and abs(g8.base_rtp() - 1.0) < 1e-12, "exact nominal RTP 1.0")
need(0.30 < g8.hit_frequency() < 0.5, "hit frequency")
need(len(g8.STRIP) == 32 and set(g8.NAMES) == set(g8.STRIP), "strip uses all 8 symbols")
for e in (0.0, 0.05, 0.15, 0.3):
    t = g8.effective_table(e); need(len(t) == 10 and t[0]["symbol"] == "eight" and t[0]["multiplier"] == round(200 * (1 - e), 2), f"effective table edge {e}")
# --- routing: only slot_03 moved to the new engine
need(w._eng("slot_03") == "gold888" and w._eng("slot_01") == "slot" and w._eng("slot_12") == "slot" and w._eng("slot_30") == "slot", "engine routing")
# --- settings
s, st = call("GET", "/api/games/slot_03/settings"); need(s == 200 and len(st["gold888_table"]) == 10 and len(st["gold888_strip"]) == 32 and "slot_table" not in st, f"settings {s} {st}")
need(abs(st["house_edge"] - 0.15) < 1e-9, "default house edge 15%")
s, st1 = call("GET", "/api/games/slot_01/settings"); need(s == 200 and "slot_table" in st1 and "gold888_table" not in st1, "other slots keep the shared 5x3 engine")
# --- input validation
for bad in ({"stake": 10, "extra": 1}, {"stake": 0}, {}):
    s, j = call("POST", "/api/games/slot_03/round/start", bad); need(s == 400, f"bad accepted {bad}")

def play(edge, n, stake=10, tag="g"):
    # the admin's global house edge (enabled by default on this platform) is what _cabinet_limits reads; a change is used by the very next round
    # (the margin governor keeps the floor at its 15% base edge, so only edges >= 0.15 are meaningful here)
    cur.execute("INSERT OR REPLACE INTO platform_settings(key,value,updated_at) VALUES('global_house_edge_enabled','1','2026-01-01 00:00:00')")
    cur.execute("INSERT OR REPLACE INTO platform_settings(key,value,updated_at) VALUES('global_house_edge',?,'2026-01-01 00:00:00')", (repr(edge),)); conn.commit()
    try:
        import margin_governor; margin_governor.reset_cache()
    except Exception: pass
    scale = (1 - edge) / g8.BASE_RTP; staked = paid = 0.0; kinds = {}
    for i in range(n):
        b0 = bal(); s, j = call("POST", "/api/games/slot_03/round/start", {"stake": stake, "client_seed": f"{tag}{i}"}); need(s == 200, f"start {s} {j}")
        need(abs(bal() - (b0 - stake)) < 0.011, "stake debited")
        s, a = call("POST", f"/api/games/slot_03/round/{j['round_id']}/action", {"action": "play"}); need(s == 200, f"play {s} {a}")
        o = a["outcome"]; pos = o["positions"]; ln = g8.line(pos); m = g8.line_multiplier(ln)
        need(o["line"] == [g8.NAMES[x] for x in ln] and o["grid"] == [o["line"]], "outcome line matches strip positions")
        need(o["kind"] == g8.line_kind(ln) and abs(o["base_multiplier"] - m) < 1e-9, "kind / nominal multiplier")
        exp = round(stake * m * scale, 2); need(abs(a["payout"] - exp) < 0.011, f"payout {a['payout']} vs {exp} (m={m} edge={edge} outcome={o})")
        need(abs(bal() - (b0 - stake + a["payout"])) < 0.011, "balance after payout")
        need(hashlib.sha256(a["server_seed"].encode()).hexdigest() == cur.execute("SELECT seed_commit FROM realtime_game_rounds WHERE id=?", (j["round_id"],)).fetchone()[0], "seed commitment")
        need(abs(o["house_edge"] - edge) < 1e-9 and (m == 0 or abs(o["payout_scale"] - round(scale, 6)) < 1e-6), "scale / edge recorded %s %s want %s %s" % (o.get("payout_scale"), o.get("house_edge"), scale, edge))
        row = cur.execute("SELECT game_key,stake,payout FROM game_history WHERE user_id=5 ORDER BY id DESC LIMIT 1").fetchone()
        need(row[0] == "slot_03" and abs(row[1] - stake) < 0.011 and abs(row[2] - a["payout"]) < 0.011, "history row uses the variant key")
        staked += stake; paid += a["payout"]; kinds[o["kind"]] = kinds.get(o["kind"], 0) + 1
    return paid / staked, kinds
r15, k15 = play(0.15, 700, tag="a")
need(0.4 < r15 < 1.6, f"sample RTP at 15% {r15:.3f}"); need(k15.get("three", 0) > 0 and k15.get("two_coins", 0) > 0, f"win kinds seen {k15}")
cur.execute("INSERT OR REPLACE INTO platform_settings(key,value,updated_at) VALUES('governor_enabled','0','2026-01-01 00:00:00')"); conn.commit()   # fixed-edge check: switch the margin governor's live boost off
r40, _ = play(0.40, 150, tag="b")     # admin edge changes take effect immediately
need(r40 < 1.5, "sample RTP at 40% edge is bounded")
s, st = call("GET", "/api/games/slot_03/settings"); need(st["gold888_table"][0]["multiplier"] == 120.0, f"table follows edge: {st['gold888_table'][0]}")
# --- the shared slot engine still works for another variant
cur.execute("INSERT OR REPLACE INTO platform_settings(key,value,updated_at) VALUES('global_house_edge','0.15','2026-01-01 00:00:00')"); conn.commit()
try:
    import margin_governor; margin_governor.reset_cache()
except Exception: pass
s, j = call("POST", "/api/games/slot_01/round/start", {"stake": 10, "client_seed": "x"}); need(s == 200, "slot_01 start")
s, a = call("POST", f"/api/games/slot_01/round/{j['round_id']}/action", {"action": "play"}); need(s == 200 and len(a["outcome"]["grid"]) == 3 and len(a["outcome"]["grid"][0]) == 5, "slot_01 still 5x3")
print(f"GOLD888_REGRESSION=PASS (exact nominal RTP 1.0 -> 0.85; 850 real-route rounds, sample RTP {r15:.3f}, win kinds {k15})")
