"""OPTIONAL browser end-to-end test (needs playwright + chromium): REAL Flask engine + REAL app + real wallet. Opens Roulette from the app the way the lobby does,
plays real rounds in a headless browser and checks the server database after every round: stake is taken once, the balance on screen == the wallet in the DB,
the number the wheel stopped on == the number the server stored, and the payout == the plate multiplier x the server's payout scale."""
import hashlib, hmac, json, os, sys, tempfile, threading, time
os.makedirs("/tmp/e2e", exist_ok=True)
from urllib.parse import urlencode
ROOT = os.path.dirname(os.path.abspath(__file__)); os.chdir(ROOT); sys.path.insert(0, ROOT)
d = tempfile.mkdtemp(); os.environ["DB_FILE"] = os.path.join(d, "t.db")
for k, v in dict(BOT_TOKEN="1:x", ADMIN_ID="1", ACCOUNT_NAME="a", CBE_ACCOUNT="1", BOA_ACCOUNT="1", TELEBIRR_NUMBER="1", MINI_APP_URL="https://a.example", MINI_APP_API_URL="https://a.example/api", ADMIN_PANEL_PIN="123456", SUPPORT_CONTACT="@s").items():
    os.environ.setdefault(k, v)
os.environ.setdefault("MARGIN_GOVERNOR_DEFAULT", "0"); os.environ.setdefault("DEFAULT_HOUSE_EDGE", "0.05")
import webapp_api as w
from flask import send_from_directory, abort
@w.app.route('/', defaults={'p': 'index.html'})
@w.app.route('/<path:p>')
def _static(p):
    if p.startswith('api/'): abort(404)
    return send_from_directory(ROOT, p)
UID = 5018
conn = w.db(); cur = conn.cursor()
cur.execute("INSERT OR REPLACE INTO users(user_id,balance,terms_accepted_at) VALUES(?,?,?)", (UID, 1000.0, "2026-01-01 00:00:00")); conn.commit()
def bal():
    c = w.db(); b = c.execute("SELECT balance FROM users WHERE user_id=?", (UID,)).fetchone()[0]; c.close(); return round(b, 2)
def last_round():
    c = w.db(); r = c.execute("SELECT stake,payout,outcome_json FROM game_history WHERE user_id=? AND game_key='roulette' ORDER BY id DESC LIMIT 1", (UID,)).fetchone()
    n = c.execute("SELECT COUNT(*) FROM game_history WHERE user_id=? AND game_key='roulette'", (UID,)).fetchone()[0]; c.close()
    return (float(r[0]), float(r[1]), json.loads(r[2])) if r else None, n
def init_data():
    user = json.dumps({"id": UID, "first_name": "T%d" % UID}, separators=(",", ":"))
    f = {"auth_date": str(int(time.time())), "user": user, "query_id": "q"}
    dcs = "\n".join(f"{k}={v}" for k, v in sorted(f.items()))
    sec = hmac.new(b"WebAppData", os.environ["BOT_TOKEN"].encode(), hashlib.sha256).digest()
    f["hash"] = hmac.new(sec, dcs.encode(), hashlib.sha256).hexdigest(); return urlencode(f)
w._rate_limit_hits.clear()
th = threading.Thread(target=lambda: w.app.run(host="127.0.0.1", port=5082, threaded=True, use_reloader=False), daemon=True); th.start(); time.sleep(1.5)
from playwright.sync_api import sync_playwright
R = []
def ok(c, m):
    R.append(bool(c)); print(("PASS " if c else "FAIL ") + m, flush=True)
RED = {1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36}
def pays(k, s):
    if k[0] == "n": return 36.0 if s == int(k[1:]) else 0.0
    if s in (0, 37): return 0.0
    return {"d2": 3.0 if 13 <= s <= 24 else 0.0, "r1": 3.0 if s % 3 == 1 else 0.0, "odd": 2.0 if s % 2 == 1 else 0.0, "red": 2.0 if s in RED else 0.0, "low": 2.0 if s <= 18 else 0.0, "black": 2.0 if s not in RED else 0.0}[k]
STUB = """window.Telegram={WebApp:new Proxy({initData:%s,initDataUnsafe:{user:{id:%d,first_name:'T'}},version:'8.0',platform:'android',
 HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}},{get:(t,k)=>k in t?t[k]:function(){}})};""" % (json.dumps(init_data()), UID)
with sync_playwright() as pw:
    b = pw.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1); ctx.add_init_script(STUB)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" and "favicon" not in m.text and "ERR_NAME_NOT_RESOLVED" not in m.text else None)
    failed = []; pg.on("requestfailed", lambda r: failed.append(r.url) if "127.0.0.1" in r.url else None)
    pg.goto("http://127.0.0.1:5082/"); pg.wait_for_function("typeof goToPage==='function' && typeof setupRoulette==='function' && String(setupRoulette).includes('open.apply')", timeout=20000)
    ok(True, "app loaded with kdm_roulette_stage.js (setupRoulette is the new bridge)")
    ok(pg.evaluate("typeof GAMES!=='undefined' && JSON.stringify(GAMES).toLowerCase().includes('roulette')"), "lobby catalog has Roulette")
    pg.evaluate("goToPage('roulette')"); pg.wait_for_selector("#rt-overlay iframe", timeout=15000)
    fr = [f for f in pg.frames if f != pg.main_frame][-1]; F = pg.frame_locator("#rt-overlay iframe"); F.locator("#bal").wait_for(); time.sleep(1.5)
    t = lambda sel: F.locator(sel).inner_text()
    num = lambda s: float(s.replace(",", "").split()[0])
    def tap(x, y):
        xy = fr.evaluate("([x,y])=>{const m=new DOMMatrix(getComputedStyle(document.getElementById('stage')).transform);const p=m.transformPoint(new DOMPoint(x,y));return [p.x,p.y]}", [x, y]); pg.mouse.click(xy[0], xy[1])
    def spot(k):
        x, y = fr.evaluate("(k)=>POS[k]", k); tap(x, y)
    ok(abs(num(t("#bal")) - 1000.0) < 0.01, "frame shows the REAL wallet (1,000.00): " + t("#bal"))
    ok(t("#players").strip() == "", "no made-up Players number")
    pg.screenshot(path="/tmp/e2e/rt_idle.png")
    plan = [("red", "25", 1), ("n17", "10", 1), ("d2", "10", 2), ("n37", "10", 1), ("r1", "25", 1), ("odd", "50", 1)]
    scales = set(); wins = 0
    for i, (k, chip, taps) in enumerate(plan):
        fr.evaluate("(c)=>pickChip(+c)", chip)
        for _ in range(taps): spot(k)
        stake = float(chip) * taps; ok(abs(num(t("#total")) - stake) < 0.01, "round %d: %s x%d on %s -> total %.2f" % (i + 1, chip, taps, k, stake))
        before = bal(); lr0, n0 = last_round()
        F.locator("#spin").click(force=True); time.sleep(1.8)
        lr, n1 = last_round()
        ok(n1 == n0 + 1 and abs(lr[0] - stake) < 0.011, "round %d: ONE server round with stake %.2f (rows %d -> %d)" % (i + 1, stake, n0, n1))
        spin = int(lr[2]["spin"]); exp_scale = float(lr[2].get("payout_scale", 0))
        if pays(k, spin) > 0: scales.add(round(exp_scale, 6))
        ok(abs(lr[1] - round(stake * pays(k, spin) * exp_scale, 2)) < 0.011, "round %d: server number %s -> payout %.2f = plate x scale" % (i + 1, lr[2]["label"], lr[1]))
        ok(abs(bal() - (before - stake + lr[1])) < 0.011, "round %d: wallet = before - stake + payout (%.2f)" % (i + 1, bal()))
        ok(abs(num(t("#bal")) - (before - stake)) < 0.011, "round %d: screen shows the stake on the table while the wheel runs (%s)" % (i + 1, t("#bal")))
        deadline = time.time() + 40
        while time.time() < deadline and fr.evaluate("()=>state") != "idle": time.sleep(0.4)
        time.sleep(0.6)
        ok(abs(num(t("#bal")) - bal()) < 0.011, "round %d: balance on screen == wallet in the DB (%.2f vs %.2f)" % (i + 1, num(t("#bal")), bal()))
        ok(fr.evaluate("()=>history[0]") == spin, "round %d: history/wheel number %s == server number %s" % (i + 1, fr.evaluate("()=>history[0]"), spin))
        wins += 1 if lr[1] > 0 else 0
        if i == 2: pg.screenshot(path="/tmp/e2e/rt_round3.png")
    ok(len(scales) <= 1, "one payout scale for all wins %s" % sorted(scales))
    ok(True, "played %d real rounds, %d with a win" % (len(plan), wins))
    # menu -> Back to lobby closes the overlay and shows the lobby
    tap(1622, 54); time.sleep(0.5); F.locator("#modal button", has_text="Back to lobby").click(force=True); time.sleep(0.8)
    ok(pg.locator("#rt-overlay").count() == 0, "Menu > Back to lobby closes the full-screen game")
    ok(pg.evaluate("document.querySelector('.page.active')&&document.querySelector('.page.active').id") == "page-lobby", "and shows the lobby")
    ok(not errs, "no JS errors: %s" % errs[:5])
    ok(not failed, "every local file (frame, bridge, art) loaded: %s" % failed[:5])
    b.close()
sys.exit(0 if all(R) else 1)
