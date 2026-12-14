"""Lucky Clover (slot_04) end-to-end on REAL routes + isolated DB: exact RTP maths (3 reels, 1 payline), outcome matches the strip positions,
payout == stake * line multiplier * (1 - edge), money conservation, seed commitment, edge changes take effect, other slots untouched."""
import hashlib, hmac, json, os, sys, tempfile, time
from urllib.parse import urlencode
d = tempfile.mkdtemp(); os.environ["DB_FILE"] = os.path.join(d, "t.db")
for k, v in dict(BOT_TOKEN="1:x", ADMIN_ID="1", ACCOUNT_NAME="a", CBE_ACCOUNT="1", BOA_ACCOUNT="1", TELEBIRR_NUMBER="1",
                 MINI_APP_URL="https://a.example", MINI_APP_API_URL="https://a.example/api", ADMIN_PANEL_PIN="123456", SUPPORT_CONTACT="@s").items():
    os.environ.setdefault(k, v)
import webapp_api as w, clover_math as g8
def need(c, m):
    if not c: print("LUCKYCLOVER_REGRESSION=FAIL:", m); sys.exit(1)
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
need(len(g8.STRIP) == 36 and set(g8.NAMES) == set(g8.STRIP) and len(g8.NAMES) == 5, "strip uses all 5 symbols")
for e in (0.0, 0.05, 0.15, 0.3):
    t = g8.effective_table(e); need(len(t) == 6 and t[0]["symbol"] == "trophy" and t[0]["multiplier"] == round(250 * (1 - e), 2) and t[-1]["kind"] == "two_clovers" and t[-1]["multiplier"] == round(1.5 * (1 - e), 2), f"effective table edge {e}")
# --- routing: only slot_04 moved to the new engine (slot_03 keeps its own Gold 888 engine, the rest the shared 5x3 engine)
need(w._eng("slot_04") == "clover" and w._eng("slot_03") == "gold888" and w._eng("slot_01") == "slot" and w._eng("slot_12") == "slot" and w._eng("slot_30") == "slot" and w._eng("slot_27") == "slot", "engine routing")
# --- settings
s, st = call("GET", "/api/games/slot_04/settings"); need(s == 200 and len(st["clover_table"]) == 6 and len(st["clover_strip"]) == 36 and "slot_table" not in st and "gold888_table" not in st, f"settings {s} {st}")
need(abs(st["house_edge"] - 0.15) < 1e-9, "default house edge 15%")
s, st1 = call("GET", "/api/games/slot_01/settings"); need(s == 200 and "slot_table" in st1 and "clover_table" not in st1, "other slots keep the shared 5x3 engine")
# --- input validation
for bad in ({"stake": 10, "extra": 1}, {"stake": 0}, {}):
    s, j = call("POST", "/api/games/slot_04/round/start", bad); need(s == 400, f"bad accepted {bad}")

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
        b0 = bal(); s, j = call("POST", "/api/games/slot_04/round/start", {"stake": stake, "client_seed": f"{tag}{i}"}); need(s == 200, f"start {s} {j}")
        need(abs(bal() - (b0 - stake)) < 0.011, "stake debited")
        s, a = call("POST", f"/api/games/slot_04/round/{j['round_id']}/action", {"action": "play"}); need(s == 200, f"play {s} {a}")
        o = a["outcome"]; pos = o["positions"]; ln = g8.line(pos); m = g8.line_multiplier(ln)
        need(o["line"] == [g8.NAMES[x] for x in ln] and o["grid"] == [o["line"]], "outcome line matches strip positions")
        need(o["kind"] == g8.line_kind(ln) and abs(o["base_multiplier"] - m) < 1e-9, "kind / nominal multiplier")
        exp = round(stake * m * scale, 2); need(abs(a["payout"] - exp) < 0.011, f"payout {a['payout']} vs {exp} (m={m} edge={edge} outcome={o})")
        need(abs(bal() - (b0 - stake + a["payout"])) < 0.011, "balance after payout")
        need(hashlib.sha256(a["server_seed"].encode()).hexdigest() == cur.execute("SELECT seed_commit FROM realtime_game_rounds WHERE id=?", (j["round_id"],)).fetchone()[0], "seed commitment")
        need(abs(o["house_edge"] - edge) < 1e-9 and (m == 0 or abs(o["payout_scale"] - round(scale, 6)) < 1e-6), "scale / edge recorded %s %s want %s %s" % (o.get("payout_scale"), o.get("house_edge"), scale, edge))
        row = cur.execute("SELECT game_key,stake,payout FROM game_history WHERE user_id=5 ORDER BY id DESC LIMIT 1").fetchone()
        need(row[0] == "slot_04" and abs(row[1] - stake) < 0.011 and abs(row[2] - a["payout"]) < 0.011, "history row uses the variant key")
        staked += stake; paid += a["payout"]; kinds[o["kind"]] = kinds.get(o["kind"], 0) + 1
    return paid / staked, kinds
r15, k15 = play(0.15, 700, tag="a")
need(0.4 < r15 < 1.6, f"sample RTP at 15% {r15:.3f}"); need(k15.get("three", 0) > 0 and k15.get("two_clovers", 0) > 0, f"win kinds seen {k15}")
cur.execute("INSERT OR REPLACE INTO platform_settings(key,value,updated_at) VALUES('governor_enabled','0','2026-01-01 00:00:00')"); conn.commit()   # fixed-edge check: switch the margin governor's live boost off
r40, _ = play(0.40, 150, tag="b")     # admin edge changes take effect immediately
need(r40 < 1.5, "sample RTP at 40% edge is bounded")
s, st = call("GET", "/api/games/slot_04/settings"); need(st["clover_table"][0]["multiplier"] == 150.0, f"table follows edge: {st['clover_table'][0]}")
# --- the shared slot engine still works for another variant
cur.execute("INSERT OR REPLACE INTO platform_settings(key,value,updated_at) VALUES('global_house_edge','0.15','2026-01-01 00:00:00')"); conn.commit()
try:
    import margin_governor; margin_governor.reset_cache()
except Exception: pass
s, j = call("POST", "/api/games/slot_01/round/start", {"stake": 10, "client_seed": "x"}); need(s == 200, "slot_01 start")
s, a = call("POST", f"/api/games/slot_01/round/{j['round_id']}/action", {"action": "play"}); need(s == 200 and len(a["outcome"]["grid"]) == 3 and len(a["outcome"]["grid"][0]) == 5, "slot_01 still 5x3")
# --- wiring: frame + bridge + hook + whitelist, and the frame decides nothing
here = os.path.dirname(os.path.abspath(__file__)); rd = lambda p: open(os.path.join(here, p), encoding="utf-8").read()
app, page, game, slot, idx, bridge = rd("kdm_mini_app.py"), rd("luckyclover/index.html"), rd("luckyclover/game.js"), rd("kdm_slot.js"), rd("index.html"), rd("kdm_luckyclover.js")
for f in ["luckyclover/index.html", "luckyclover/style.css", "luckyclover/game.js", "kdm_luckyclover.js"]:
    need(os.path.isfile(os.path.join(here, f)) and ('"/%s"' % f) in app, "served + exists: " + f)
for a in sorted(os.listdir(os.path.join(here, "luckyclover/assets"))):
    need(('"/luckyclover/assets/%s"' % a) in app, "asset served: " + a)
for a in set(__import__("re").findall(r"assets/([A-Za-z0-9_]+\.(?:png|jpg))", game + page)):
    need(os.path.isfile(os.path.join(here, "luckyclover/assets", a)), "asset referenced by the frame exists: " + a)
need('kdmSkinKey() === "slot_04"' in slot and "kdmLuckyCloverOpen" in slot, "slot hook for slot_04")
need("kdm_luckyclover.js" in idx, "script tag in index.html")
need(all(('kdmSkinKey() === "%s"' % k) in slot for k in ("slot_03", "slot_12", "slot_22", "slot_19", "slot_30", "slot_34", "slot_25", "slot_17", "slot_27")), "other slot hooks untouched")
need("/games/\" + KEY + \"/round/start" in bridge and "/action" in bridge and 'KEY = "slot_04"' in bridge and "clover_table" in bridge, "bridge uses the real round routes of slot_04")
need("__lcHost" in game and "H.spin(" in game and "H.balance(" in game, "frame gets results from the host")
need("Math.random" not in game.replace("const rnd = Math.random", ""), "frame has no local result randomness (only blur filler via rnd)")
need("ADAPTER" not in game and "setInterval(() => { JV" not in game and "JV[" not in game, "no demo mock adapter / fake jackpot counters")
need("telegram.org" not in page, "frame loads nothing external")
print("LUCKYCLOVER_WIRING=PASS")
print(f"LUCKYCLOVER_REGRESSION=PASS (exact nominal RTP 1.0 -> 0.85; 850 real-route rounds, sample RTP {r15:.3f}, win kinds {k15})")
