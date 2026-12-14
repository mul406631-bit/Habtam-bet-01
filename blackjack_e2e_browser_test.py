"""OPTIONAL browser end-to-end test (needs playwright + chromium): REAL Flask engine + REAL app + real wallet.
Opens Blackjack from the app the way the lobby does (new BlackjackLive screen), plays real hands through the screen and checks the database:
stake taken once, Hit/Stand/Double/Split buttons follow the server, the table shows the server's cards, and wallet = start - staked + paid."""
import hashlib, hmac, json, os, re, sys, tempfile, threading, time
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
UID = 5041
conn = w.db(); cur = conn.cursor()
cur.execute("INSERT OR REPLACE INTO users(user_id,balance,terms_accepted_at) VALUES(?,?,?)", (UID, 1000.0, "2026-01-01 00:00:00")); conn.commit()
def one(sql, *a):
    c = w.db(); r = c.execute(sql, a).fetchone(); c.close(); return r
bal = lambda: round(one("SELECT balance FROM users WHERE user_id=?", UID)[0], 2)
def init_data():
    user = json.dumps({"id": UID, "first_name": "T%d" % UID}, separators=(",", ":"))
    f = {"auth_date": str(int(time.time())), "user": user, "query_id": "q"}
    dcs = "\n".join(f"{k}={v}" for k, v in sorted(f.items()))
    sec = hmac.new(b"WebAppData", os.environ["BOT_TOKEN"].encode(), hashlib.sha256).digest()
    f["hash"] = hmac.new(sec, dcs.encode(), hashlib.sha256).hexdigest(); return urlencode(f)
w._rate_limit_hits.clear()
threading.Thread(target=lambda: w.app.run(host="127.0.0.1", port=5086, threaded=True, use_reloader=False), daemon=True).start(); time.sleep(1.5)
from playwright.sync_api import sync_playwright
R = []
def ok(c, m):
    R.append(bool(c)); print(("PASS " if c else "FAIL ") + m, flush=True)
STUB = """window.Telegram={WebApp:new Proxy({initData:%s,initDataUnsafe:{user:{id:%d,first_name:'T'}},version:'8.0',platform:'android',
 HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}},{get:(t,k)=>k in t?t[k]:function(){}})};""" % (json.dumps(init_data()), UID)
from playwright.sync_api import sync_playwright
num = lambda s: float(re.search(r"[0-9][0-9,]*\.?[0-9]*", s).group(0).replace(",", ""))
with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": 1000, "height": 563}); ctx.add_init_script(STUB)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:5086/"); pg.wait_for_function("typeof goToPage==='function' && typeof kdmBlackjackOpen==='function'", timeout=20000)
    ok(True, "app loaded with kdm_blackjack_live.js")
    ok(pg.evaluate("GAMES.some(g=>g.key==='blackjack')"), "lobby has the Blackjack tile")
    pg.evaluate("goToPage('blackjack')"); pg.wait_for_selector("#bj-overlay iframe", timeout=15000)
    fr = pg.frame_locator("#bj-overlay iframe"); fr.locator("#dealbtn").wait_for(timeout=15000)
    t = lambda sel: fr.locator(sel).inner_text()
    time.sleep(1.5)
    ok(abs(num(t("#botbal")) - 1000.0) < 0.011, "frame shows the REAL wallet: " + t("#botbal"))
    ok(fr.locator("#topup").count() == 1, "wallet + button present")
    START = bal(); staked = paid = 0.0; seen_split = False; hands_played = 0
    for n in range(40):
        if fr.locator("#dealbtn").is_visible() is False:
            time.sleep(0.5)
        fr.locator("#dealbtn").wait_for(state="visible", timeout=20000)
        fr.locator("#dealbtn").click()
        # wait until the round ends (idle again) or it is our turn
        for _ in range(200):
            time.sleep(0.15)
            row = one("SELECT id,status,total_stake,payout FROM blackjack_rounds WHERE user_id=? ORDER BY id DESC LIMIT 1", UID)
            hit_on = not fr.locator("#hit").evaluate("e=>e.classList.contains('off')")
            if row["status"] != "ACTIVE" and fr.locator("#dealbtn").is_visible(): break
            if hit_on: 
                split_on = not fr.locator("#split").evaluate("e=>e.classList.contains('off')")
                if split_on and not seen_split:
                    fr.locator("#split").click(); seen_split = True; time.sleep(1.5); continue
                dbl_on = not fr.locator("#dbl").evaluate("e=>e.classList.contains('off')")
                tot = int(re.search(r"(\d+)", fr.locator("#tags .tag.p").first.inner_text()).group(1)) if fr.locator("#tags .tag.p").count() else 0
                (fr.locator("#dbl") if (dbl_on and tot in (10, 11)) else fr.locator("#hit") if tot < 15 else fr.locator("#stand")).click(); time.sleep(0.9)
        row = one("SELECT id,status,total_stake,payout FROM blackjack_rounds WHERE user_id=? ORDER BY id DESC LIMIT 1", UID)
        ok(row["status"] != "ACTIVE", f"round {n+1} finished ({row['status']}, stake {row['total_stake']}, paid {row['payout']})") if n < 3 else None
        staked += row["total_stake"]; paid += row["payout"] or 0; hands_played += 1
        time.sleep(0.6)
        if n >= 12 and seen_split: break
    time.sleep(1.0)
    ok(abs((START - bal()) - (staked - paid)) < 0.02, f"wallet = start - staked + paid ({START} -> {bal()}, staked {staked:.2f}, paid {paid:.2f})")
    ok(abs(num(t("#botbal")) - bal()) < 0.011, "screen balance equals the database wallet: " + t("#botbal"))
    ok(one("SELECT COUNT(*) FROM game_history WHERE user_id=? AND game_key='blackjack'", UID)[0] == hands_played, "one history row per round")
    ok(one("SELECT COUNT(*) FROM blackjack_rounds WHERE user_id=? AND status='ACTIVE'", UID)[0] == 0, "no round left open")
    pg.screenshot(path="/tmp/e2e/blackjack_live.png")
    ok(not errs, "no JS errors: " + "; ".join(errs[:3]))
    b.close()
print("blackjack_e2e_browser_test %s (%d/%d)" % ("PASS" if all(R) else "FAIL", sum(R), len(R)))
sys.exit(0 if all(R) else 1)
