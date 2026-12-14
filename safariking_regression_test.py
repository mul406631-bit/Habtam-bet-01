"""Safari King (slot_09) wiring + end-to-end on REAL routes (isolated DB): stage files are served, the hook is in place, the stage has no local result logic,
and the amounts the bridge draws (line wins + scatter + free spins, from the server outcome) add up to the server payout; balance is conserved."""
import hashlib, hmac, json, os, re, sys, tempfile, time
from urllib.parse import urlencode
here = os.path.dirname(os.path.abspath(__file__)); rd = lambda p: open(os.path.join(here, p), encoding="utf-8", errors="ignore").read()
ok = True
def check(name, cond):
    global ok; print(("PASS " if cond else "FAIL ") + name); ok = ok and bool(cond)
app, page, game, slot, idx, bridge, api = rd("kdm_mini_app.py"), rd("safariking/index.html"), rd("safariking/game.js"), rd("kdm_slot.js"), rd("index.html"), rd("kdm_safariking.js"), rd("webapp_api.py")
stage = page + "\n" + game
names = re.findall(r'\["([^"]+)", "[^"]+"\]', api[api.find("_VARIANT_SLOT_NAMES"):][:4000])
check("slot_09 is Safari King (9th in _VARIANT_SLOT_NAMES)", names[8] == "Safari King")
for f in ["safariking/index.html", "safariking/style.css", "safariking/game.js", "kdm_safariking.js"]:
    check("served: /" + f, os.path.isfile(os.path.join(here, f)) and ('"/%s"' % f) in app)
for a in sorted(set(re.findall(r"assets/([a-z0-9_]+\.(?:png|jpg))", stage))):
    check("asset exists + served: " + a, os.path.isfile(os.path.join(here, "safariking/assets", a)) and ('"/safariking/assets/%s"' % a) in app)
for a in ("plate.jpg", "shade.png", "av1.png", "av2.png", "av3.png", "av4.png", "av5.png", "f_lion.png", "f_crown.png", "f_seven.png", "f_diamond.png", "f_bar.png", "f_elephant.png", "f_rhino.png", "f_giraffe.png", "f_zebra.png", "f_tree.png"):
    check("art exists + served: " + a, os.path.isfile(os.path.join(here, "safariking/assets", a)) and ('"/safariking/assets/%s"' % a) in app)
check("slot hook for slot_09", 'kdmSkinKey() === "slot_09"' in slot and "kdmSafariKingOpen" in slot)
check("other slot hooks untouched", all(('kdmSkinKey() === "%s"' % k) in slot for k in ("slot_03", "slot_12", "slot_22", "slot_19", "slot_30", "slot_34", "slot_25", "slot_17", "slot_22", "slot_09")))
check("script tag in index.html", "kdm_safariking.js" in idx)
check("bridge plays /games/slot_09/round/start + action", 'KEY = "slot_09"' in bridge and "/round/start" in bridge and "/action" in bridge)
check("bridge maps all 7 server symbols", all(k in bridge for k in ['a: "zebra"', 'b: "giraffe"', 'c: "rhino"', 'd: "elephant"', 'e: "seven"', 'W: "lion"', 'S: "crown"']))
check("bridge computes no result (no Math.random)", "Math.random" not in bridge)
path = game[game.find("async function spin()"):game.find("/* ---------- buttons ---------- */")]
check("stage round path found", len(path) > 1500)
check("stage round path: no Math.random, no local result", "Math.random" not in path and "rnd(" not in path and "wsym(" not in path and "makeGrid" not in path and "evaluate(" not in path)
check("stage result + balance come from the host", "HOST.spin(bet)" in stage and "HOST.balance()" in stage and "HOST.recent()" in stage)
for bad in ("ADAPTER", "Demo build", "demo values", "Demo balance", "wallet not connected", "HabeshaKing", "Player123", "Winner12", "Abebe21", "LuckyFan", "SafariPro", "500,000.00", "GRAND", "MAJOR", "100000,50000", "2450", "ADAPTER.balance", "telegram.org", "JV[", "Winner12", "Daily bonus", "Demo credit", "makeGrid", "evaluate(", "S.bal+=1000", "genGrid", "evalWins", "LB.force", "pushWinner", "S.jp"):
    check("no demo leftover: " + bad, bad not in stage)


# frame paytable mapping (SV) must equal the bridge mapping (MAP) - otherwise the paytable would show the wrong picture
sv = dict(re.findall(r"(\w):'(\w+)'", re.search(r"const SV=\{([^}]*)\}", game).group(1)))
mp = dict(re.findall(r'(\w): "(\w+)"', re.search(r"var MAP = \{([^}]*)\}", bridge).group(1)))
check("frame SV mapping == bridge MAP for a-e", all(sv.get(k) == mp.get(k) for k in "abcde") and len(sv) == 5)
check("frame picture order has every bridge picture", all(v in re.search(r"const SYM=\[([^\]]*)\]", game).group(1) for v in mp.values()))
check("no real-money number is typed into the frame (payouts come from the server)", not re.search(r"\bPAY\s*=", game) and "WGT" in game and "PAY[" not in game)

# ---------------- end-to-end on the real routes
d = tempfile.mkdtemp(); os.environ["DB_FILE"] = os.path.join(d, "t.db")
for k, v in dict(BOT_TOKEN="1:x", ADMIN_ID="1", ACCOUNT_NAME="a", CBE_ACCOUNT="1", BOA_ACCOUNT="1", TELEBIRR_NUMBER="1",
                 MINI_APP_URL="https://a.example", MINI_APP_API_URL="https://a.example/api", ADMIN_PANEL_PIN="123456", SUPPORT_CONTACT="@s").items():
    os.environ.setdefault(k, v)
import webapp_api as w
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
check("engine routing: slot_09 on the shared slot engine", w._eng("slot_09") == "slot" and w._eng("slot_03") == "gold888")
s, st = call("GET", "/api/games/slot_09/settings")
check("settings give slot_table + 10 slot_lines", s == 200 and "slot_table" in st and len(st.get("slot_lines", [])) == 10)
T = st["slot_table"]
LINES = st["slot_lines"]
check("table has pay for a-e (3/4/5), scatter and free spins", all(sym in T["pay"] and all(str(n) in T["pay"][sym] for n in (3, 4, 5)) for sym in "abcde") and T["free_spins"] == 8 and T["fs_mult"] == 2)
stake = 10.0; n = 600; tot_stake = tot_pay = 0.0; fs_rounds = 0; max_err = 0.0; bad_shape = 0
for i in range(n):
    b0 = bal()
    s1, r1 = call("POST", "/api/games/slot_09/round/start", {"stake": stake, "client_seed": "t%d" % i})
    s2, r2 = call("POST", "/api/games/slot_09/round/%s/action" % r1.get("round_id"), {"action": "play"}) if s1 == 200 else (0, {})
    if s1 != 200 or s2 != 200: print("FAIL round", i, s1, s2, r1, r2); ok = False; break
    o = r2["outcome"]; payout = float(r2["payout"]); sc = float(o.get("payout_scale", 1))
    if not (len(o["grid"]) == 3 and all(len(r) == 5 for r in o["grid"]) and all(x in "abcdeWS" for r in o["grid"] for x in r)): bad_shape += 1
    # exactly what kdm_safariking.js adds up
    amt = sum(round(stake * (x["pay"] / 10) * sc, 2) for x in o["wins"])
    if o["scatters"] >= 3: amt += round(stake * o["scatter_mult"] * sc, 2)
    for f in o.get("free_spins", []): amt += round(stake * f["mult"] * sc, 2)
    if o.get("free_spins"): fs_rounds += 1
    max_err = max(max_err, abs(amt - payout)) if payout < w.MAX_ROUND_PAYOUT_ETB * 0.9 else max_err
    check_bal = abs(bal() - (b0 - stake + payout)) < 0.011
    if not check_bal: print("FAIL balance conservation round", i); ok = False; break
    tot_stake += stake; tot_pay += payout
check("every round has a valid 5x3 server grid", bad_shape == 0)
check("bridge amounts == server payout (max diff %.3f over %d rounds)" % (max_err, n), max_err < 0.06 * max(1, n ** 0.5))
check("money conserved on every round (balance = before - stake + payout)", ok)
check("free-spin rounds occurred and are inside one round (%d of %d)" % (fs_rounds, n), fs_rounds >= 1)
check("RTP sane over %d rounds (%.2f)" % (n, tot_pay / tot_stake), 0.3 < tot_pay / tot_stake < 2.2)
s, j = call("POST", "/api/games/slot_09/round/start", {"stake": 0}); check("bad stake rejected", s == 400)
sys.exit(0 if ok else 1)
