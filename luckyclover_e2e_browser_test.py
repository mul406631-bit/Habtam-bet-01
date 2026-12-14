"""OPTIONAL browser end-to-end test (needs playwright + chromium): REAL Flask engine + REAL app + real wallet. Opens Lucky Clover (slot_04) from the app the way the lobby does,
plays real rounds in a headless browser and checks the server database after every round (the balance on screen == the wallet in the DB, stake is taken once per spin, Auto Play stops cleanly)."""
import hashlib, hmac, json, os, sys, tempfile, threading, time
os.makedirs("/tmp/e2e", exist_ok=True)
from urllib.parse import urlencode
ROOT = os.path.dirname(os.path.abspath(__file__)); os.chdir(ROOT); sys.path.insert(0, ROOT)
d = tempfile.mkdtemp(); os.environ["DB_FILE"] = os.path.join(d, "t.db")
for k, v in dict(BOT_TOKEN="1:x", ADMIN_ID="1", ACCOUNT_NAME="a", CBE_ACCOUNT="1", BOA_ACCOUNT="1", TELEBIRR_NUMBER="1", MINI_APP_URL="https://a.example", MINI_APP_API_URL="https://a.example/api", ADMIN_PANEL_PIN="123456", SUPPORT_CONTACT="@s").items(): os.environ.setdefault(k, v)
os.environ.setdefault("MARGIN_GOVERNOR_DEFAULT", "0"); os.environ.setdefault("DEFAULT_HOUSE_EDGE", "0.05")
import webapp_api as w
from flask import send_from_directory, abort
@w.app.route('/', defaults={'p': 'index.html'})
@w.app.route('/<path:p>')
def _static(p):
    if p.startswith('api/'): abort(404)
    return send_from_directory(ROOT, p)
UID = 5017
conn = w.db(); cur = conn.cursor()
cur.execute("INSERT OR REPLACE INTO users(user_id,balance,terms_accepted_at) VALUES(?,?,?)", (UID, 1000.0, "2026-01-01 00:00:00")); conn.commit()
def bal():
    c = w.db(); b = c.execute("SELECT balance FROM users WHERE user_id=?", (UID,)).fetchone()[0]; c.close(); return round(b, 2)
def init_data():
    user = json.dumps({"id": UID, "first_name": "T%d" % UID}, separators=(",", ":"))
    f = {"auth_date": str(int(time.time())), "user": user, "query_id": "q"}
    dcs = "\n".join(f"{k}={v}" for k, v in sorted(f.items()))
    sec = hmac.new(b"WebAppData", os.environ["BOT_TOKEN"].encode(), hashlib.sha256).digest()
    f["hash"] = hmac.new(sec, dcs.encode(), hashlib.sha256).hexdigest(); return urlencode(f)
w._rate_limit_hits.clear()
th = threading.Thread(target=lambda: w.app.run(host="127.0.0.1", port=5081, threaded=True, use_reloader=False), daemon=True); th.start(); time.sleep(1.5)
from playwright.sync_api import sync_playwright
R = []
def ok(c, m):
    R.append(bool(c)); print(("PASS " if c else "FAIL ") + m, flush=True)
STUB = """window.Telegram={WebApp:new Proxy({initData:%s,initDataUnsafe:{user:{id:%d,first_name:'T'}},version:'8.0',platform:'android',
 HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}},{get:(t,k)=>k in t?t[k]:function(){}})};""" % (json.dumps(init_data()), UID)
with sync_playwright() as pw:
    b = pw.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1); ctx.add_init_script(STUB)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" and "favicon" not in m.text and "ERR_NAME_NOT_RESOLVED" not in m.text else None)   # telegram.org is unreachable in a sandbox; local files must all load
    failed = []; pg.on("requestfailed", lambda r: failed.append(r.url) if "127.0.0.1" in r.url else None)
    pg.goto("http://127.0.0.1:5081/"); pg.wait_for_function("typeof goToPage==='function' && typeof kdmLuckyCloverOpen==='function'", timeout=20000)
    ok(True, "app loaded with kdm_luckyclover.js")
    ok(pg.evaluate("GAMES.some(g=>g.name==='Lucky Clover 5')"), "lobby has the Lucky Clover tile")
    pg.evaluate("localStorage.setItem('lb_lc_turbo','1')")   # same origin as the srcdoc frame: faster reels so the run stays short
    pg.evaluate("goToPage('slot_04')"); pg.wait_for_selector("#lc-overlay iframe", timeout=15000)
    ok(pg.evaluate("kdmSkinKey()") == "slot_04", "catalog skin key = slot_04")
    fr = pg.frame_locator("#lc-overlay iframe"); fr.locator("#bal").wait_for(); time.sleep(2.0)
    t = lambda sel: fr.locator(sel).inner_text()
    num = lambda s: float(s.replace(",", "").split()[0])
    ok(abs(num(t("#bal")) - 1000.0) < 0.01 and abs(num(t("#blv")) - 1000.0) < 0.01, "frame shows the REAL wallet (1,000.00): " + t("#bal"))
    ok(t("#bv").startswith("10.00"), "default bet 10.00: " + t("#bv"))
    ok(num(t("#jpv")) > 0 and num(t("#pzv")) > 0, "prize plates come from the server table: %s / %s" % (t("#jpv"), t("#pzv")))
    ok(abs(num(t("#jpv")) - 10 * 250 * (1 - 0.05)) < 0.02, "JACKPOT plate = trophy x3 x bet at the live house edge (5% in this test): " + t("#jpv"))
    pg.screenshot(path="/tmp/e2e/lc_idle.png")
    hist = lambda: (lambda c: (c.execute("SELECT COUNT(*) FROM game_history WHERE user_id=? AND game_key='slot_04'", (UID,)).fetchone()[0], c.close())[0])(w.db())
    wins = 0
    for i in range(8):
        before = bal(); n0 = hist(); fr.locator("#spin").click(force=True); time.sleep(0.9)
        ok(hist() == n0 + 1, "round %d: exactly one real round recorded for slot_04" % (i + 1))
        ok(abs(bal() - (before - 10)) < 0.011 or bal() > before - 10 + 0.001, "round %d: stake taken once on the server (%.2f -> %.2f)" % (i + 1, before, bal()))
        time.sleep(6.5)
        shown = num(t("#bal")); db = bal()
        ok(abs(shown - db) < 0.011 and abs(num(t("#blv")) - db) < 0.011, "round %d: balance on screen == wallet in the DB (%.2f vs %.2f)" % (i + 1, shown, db))
        wins += 1 if db > before - 10 + 0.001 else 0
        if i == 2: pg.screenshot(path="/tmp/e2e/lc_round3.png")
    ok(True, "played 8 real rounds, %d with a win" % wins)
    # Auto Play: 5 spins, then it stops by itself (or on a big win); every spin is a real round
    n0 = hist(); fr.locator("#auto").click(force=True); time.sleep(0.4); fr.locator(".mdl[data-n='5']").click(force=True)
    deadline = time.time() + 90
    while time.time() < deadline and hist() < n0 + 5:
        time.sleep(1.0)
    time.sleep(8.0)
    n1 = hist(); ok(1 <= n1 - n0 <= 5, "auto play ran %d real rounds (max 5)" % (n1 - n0))
    time.sleep(2.0); ok(abs(num(t("#bal")) - bal()) < 0.011, "after auto play the screen balance == DB (%s vs %.2f)" % (t("#bal"), bal()))
    # wallet / profile / menu navigation closes the overlay and shows the right page
    pg.screenshot(path="/tmp/e2e/lc_after.png")
    fr.locator("#topup").click(force=True); time.sleep(0.8)
    ok(pg.locator("#lc-overlay").count() == 0 and pg.evaluate("document.querySelector('.page.active').id") == "page-wallet", "+ opens the wallet page and closes the game")
    pg.evaluate("goToPage('slot_04')"); pg.wait_for_selector("#lc-overlay iframe", timeout=15000); fr = pg.frame_locator("#lc-overlay iframe"); fr.locator("#bal").wait_for(); time.sleep(1.5)
    fr.locator("#prof").click(force=True); time.sleep(0.8)
    ok(pg.locator("#lc-overlay").count() == 0 and pg.evaluate("document.querySelector('.page.active').id") == "page-profile", "profile plate opens the profile page")
    pg.evaluate("goToPage('slot_04')"); pg.wait_for_selector("#lc-overlay iframe", timeout=15000); fr = pg.frame_locator("#lc-overlay iframe"); fr.locator("#bal").wait_for(); time.sleep(1.5)
    fr.locator("#gear").click(force=True); time.sleep(0.5); fr.locator("#s8").click(force=True); time.sleep(0.8)
    ok(pg.locator("#lc-overlay").count() == 0, "Menu > Back to lobby closes the full-screen game")
    ok(pg.evaluate("document.querySelector('.page.active')&&document.querySelector('.page.active').id") == "page-lobby", "and shows the lobby")
    ok(not errs, "no JS errors: %s" % errs[:5])
    ok(not failed, "every local file (frame, bridge, art) loaded: %s" % failed[:5])
    b.close()
sys.exit(0 if all(R) else 1)
