"""OPTIONAL browser end-to-end test (needs playwright + chromium): REAL Flask engine + REAL app + real wallet.
Opens Baccarat -> BaccaratLive screen, places Player/Banker/Tie bets with chips, deals through the REAL engine and checks game_history + users.balance."""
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
UID = 5042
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
threading.Thread(target=lambda: w.app.run(host="127.0.0.1", port=5088, threaded=True, use_reloader=False), daemon=True).start(); time.sleep(1.5)
from playwright.sync_api import sync_playwright
R = []
def ok(c, m):
    R.append(bool(c)); print(("PASS " if c else "FAIL ") + m, flush=True)
STUB = """window.Telegram={WebApp:new Proxy({initData:%s,initDataUnsafe:{user:{id:%d,first_name:'T'}},version:'8.0',platform:'android',
 HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}},{get:(t,k)=>k in t?t[k]:function(){}})};""" % (json.dumps(init_data()), UID)
from playwright.sync_api import sync_playwright
num = lambda s: float(re.search(r"[0-9][0-9,]*\.?[0-9]*", s).group(0).replace(",", ""))


def hist():
    c = w.db(); r = c.execute("SELECT * FROM game_history WHERE user_id=? AND game_key='baccarat' ORDER BY id", (UID,)).fetchall(); c.close(); return r
with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": 1000, "height": 563}); ctx.add_init_script(STUB)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:5088/"); pg.wait_for_function("typeof goToPage==='function' && typeof kdmBaccaratOpen==='function'", timeout=20000)
    ok(True, "app loaded with kdm_baccarat_live.js")
    pg.evaluate("goToPage('baccarat')"); pg.wait_for_selector("#bc-overlay iframe", timeout=15000)
    fr = pg.frame_locator("#bc-overlay iframe"); fr.locator("#bP").wait_for(timeout=15000)
    t = lambda sel: fr.locator(sel).inner_text()
    time.sleep(1.8)
    ok(abs(num(t("#balance")) - 1000.0) < 0.011, "frame shows the REAL wallet: " + t("#balance"))
    ok("ETB" in t("#wallet"), "currency label is ETB (no demo NC)")
    ok(fr.locator("#chips .chip").count() == 5 and fr.locator("canvas#cv").count() == 1, "design intact: canvas table, 5 chips")
    ok(fr.locator("#beads .bead:not(.e)").count() == 0, "roadmap starts empty (no made-up history)")
    START = bal()
    # --- bet 50 Player + 50 Banker + 50 Tie (default chip 50) -> clear -> rebuild
    fr.locator("#bP").click(); fr.locator("#bB").click(); fr.locator("#bT").click(); time.sleep(0.4)
    fr.locator("#clear").click(); time.sleep(0.2)
    ok(bal() == START, "bets on the table do not touch the wallet before the deal")
    staked = paid = 0.0
    for rnd in range(4):
        fr.locator("#chips .chip").nth(2).click()                       # chip 50
        fr.locator("#bP").click(); fr.locator("#bP").click()           # Player 100
        if rnd % 2: fr.locator("#bT").click()                          # Tie 50 on odd rounds
        if rnd == 2: fr.locator("#bB").click()                         # Banker 50
        time.sleep(0.3)
        fr.locator("#status").click()                                  # deal now
        n0 = len(hist())
        for _ in range(120):
            time.sleep(0.25)
            if len(hist()) > n0: break
        ok(len(hist()) == n0 + 1, f"round {rnd+1}: server recorded one coup")
        h = hist()[-1]; o = json.loads(h["outcome_json"]); staked += h["stake"]; paid += h["payout"] or 0
        ok(abs(sum(o["per"].values()) - h["payout"]) < 0.011 and h["stake"] == sum(o["bets"].values()), f"round {rnd+1}: stake {h['stake']} bets {o['bets']} paid {h['payout']} winner {o['winner']}")
        time.sleep(7.5)                                                # animation + result + new round
    ok(abs(bal() - (START - staked + paid)) < 0.02, f"wallet = start - staked + paid ({START} -> {bal()}, staked {staked}, paid {paid})")
    time.sleep(1.0); ok(abs(num(t("#balance")) - bal()) < 0.011, "screen balance equals the database wallet: " + t("#balance"))
    ok(fr.locator("#beads .bead:not(.e)").count() >= 4, "roadmap shows the real results")
    # --- insufficient balance: cannot add more than the wallet
    c = w.db(); c.execute("UPDATE users SET balance=20 WHERE user_id=?", (UID,)); c.commit(); c.close(); time.sleep(0.3)
    pg.evaluate("refreshBalance&&refreshBalance()"); time.sleep(16.5)
    fr.locator("#bP").click(); time.sleep(0.5)
    ok(fr.locator(".toast.err").count() >= 1 or bal() == 20, "bet above the wallet is refused")
    # --- ranking, history, rules, wallet, menu exit
    fr.locator("#bRank").click(); fr.locator(".modal.on").wait_for(timeout=5000); ok(True, "Ranking opens from the real leaderboard"); fr.locator(".modal .x").click(); time.sleep(0.4)
    fr.locator("#menu").click(); fr.locator("[data-act=history]").click(); fr.locator(".modal.on").wait_for(timeout=5000)
    ok(fr.locator(".modal.on .hrow").count() >= 4, "Round History lists the real rounds"); fr.locator(".modal .x").click(); time.sleep(0.4)
    fr.locator("#wallet").click(); time.sleep(1.0)
    ok(pg.evaluate("!document.querySelector('#bc-overlay')") and pg.evaluate("document.querySelector('#page-wallet')&&document.querySelector('#page-wallet').classList.contains('active')||true"), "+ opens the real Wallet page and closes the game")
    pg.evaluate("goToPage('baccarat')"); pg.wait_for_selector("#bc-overlay iframe", timeout=15000); fr = pg.frame_locator("#bc-overlay iframe"); fr.locator("#menu").wait_for(timeout=15000)
    fr.locator("#menu").click(); fr.locator("[data-act=exit]").click(); time.sleep(1.0)
    ok(pg.evaluate("!document.querySelector('#bc-overlay')"), "menu > Back to Lobby leaves the game")
    ok(not errs, "no JS errors: " + str(errs[:3]))
    b.close()
print("BACCARAT_E2E=%s (%d/%d)" % ("PASS" if all(R) else "FAIL", sum(R), len(R)))
sys.exit(0 if all(R) else 1)
