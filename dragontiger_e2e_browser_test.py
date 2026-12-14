"""OPTIONAL browser end-to-end test (needs playwright + chromium): REAL Flask engine + REAL app + real wallet.
Opens Dragon Tiger -> DragonTigerLive screen, places Dragon/Tiger bets with chips, deals through the REAL engine and checks game_history + users.balance + the cards on screen."""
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
UID = 5043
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
threading.Thread(target=lambda: w.app.run(host="127.0.0.1", port=5089, threaded=True, use_reloader=False), daemon=True).start(); time.sleep(1.5)
from playwright.sync_api import sync_playwright
R = []
def ok(c, m):
    R.append(bool(c)); print(("PASS " if c else "FAIL ") + m, flush=True)
STUB = """window.Telegram={WebApp:new Proxy({initData:%s,initDataUnsafe:{user:{id:%d,first_name:'T'}},version:'8.0',platform:'android',
 HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}},{get:(t,k)=>k in t?t[k]:function(){}})};""" % (json.dumps(init_data()), UID)
from playwright.sync_api import sync_playwright
num = lambda s: float(re.search(r"[0-9][0-9,]*\.?[0-9]*", s).group(0).replace(",", ""))


def hist():
    c = w.db(); r = c.execute("SELECT * FROM game_history WHERE user_id=? AND game_key='dragontiger' ORDER BY id", (UID,)).fetchall(); c.close(); return r

RK = ['A','2','3','4','5','6','7','8','9','10','J','Q','K']; SU = ['♠','♥','♦','♣']
cardtxt = lambda c: (RK[c % 13], SU[(c // 13) % 4])
with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": 1000, "height": 563}); ctx.add_init_script(STUB)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:5089/"); pg.wait_for_function("typeof goToPage==='function' && typeof kdmDragonTigerOpen==='function'", timeout=20000)
    ok(True, "app loaded with kdm_dragontiger_live.js")
    pg.evaluate("goToPage('dragontiger')"); pg.wait_for_selector("#dt-overlay iframe", timeout=15000)
    fr = pg.frame_locator("#dt-overlay iframe"); fr.locator("#deal").wait_for(timeout=15000)
    t = lambda sel: fr.locator(sel).inner_text()
    time.sleep(1.5)
    ok(abs(num(t("#bal")) - 1000.0) < 0.011, "frame shows the REAL wallet: " + t("#bal"))
    edge = pg.evaluate("window.__dtHost.boot.edge"); pt = 13 * (32 * 31) / (416 * 415); exp = (1 - edge - pt) / ((1 - pt) / 2)
    ok(abs(num(t("#payD")) - exp) < 0.006 and abs(num(t("#payT")) - exp) < 0.006, f"table shows the REAL multiple x{exp:.2f}: {t('#payD')} / {t('#payT')} (the baked 1:1 is covered)")
    ok(fr.locator("#chips .chipb").count() == 0 and "Not" not in t("#msg"), "table starts empty; no made-up history rows: %d" % fr.locator("#hist .hrow").count())
    ok(num(t("#players")) >= 1, "Players shows a real number, not a random one: " + t("#players"))
    # stage -> screen scale (the frame is scaled to the viewport)
    box = fr.locator("#table-hit").bounding_box(); sc = box["width"] / 1672.0
    def tap(x, y): fr.locator("#table-hit").click(position={"x": x * sc, "y": (y - 590) * sc})
    START = bal()
    # --- bets sit on the table only: wallet is untouched until Deal
    fr.locator('[data-chip="50"]').click(); tap(400, 690); tap(400, 690); tap(1270, 690); time.sleep(0.4)
    ok(abs(num(t("#total")) - 150.0) < 0.011 and fr.locator("#chips .chipb").count() == 2, "Dragon 100 + Tiger 50 on the table, total " + t("#total"))
    ok(bal() == START, "bets on the table do not touch the wallet before the deal")
    staked = paid = 0.0; n_ok = 0
    for rnd in range(4):
        if rnd:                                                        # new round: tap again (clears the old table first)
            fr.locator('[data-chip="25"]').click(); tap(400, 690)
            if rnd % 2: tap(1270, 690)
            if rnd == 3: fr.locator("#dbl").click()
            time.sleep(0.3)
        shown = num(t("#total"))
        n0 = len(hist()); fr.locator("#deal").click()
        for _ in range(60):
            time.sleep(0.25)
            if len(hist()) > n0: break
        ok(len(hist()) == n0 + 1, f"round {rnd+1}: server recorded one coup")
        h = hist()[-1]; o = json.loads(h["outcome_json"]); staked += h["stake"]; paid += h["payout"] or 0
        ok(abs(h["stake"] - shown) < 0.011 and abs(sum(o["bets"].values()) - h["stake"]) < 0.011 and abs(sum(o["per"].values()) - h["payout"]) < 0.011,
           f"round {rnd+1}: stake {h['stake']} (screen {shown}) bets {o['bets']} paid {h['payout']} winner {o['winner']}")
        time.sleep(3.2)                                                # card animation + result banner
        cs = fr.locator("#cards .card"); ok(cs.count() == 2, f"round {rnd+1}: two cards on the table")
        shownc = [cs.nth(i).locator(".c b").inner_text() + cs.nth(i).locator(".c small").inner_text() for i in range(2)]
        expc = [cardtxt(o["dragon"])[0] + cardtxt(o["dragon"])[1], cardtxt(o["tiger"])[0] + cardtxt(o["tiger"])[1]]
        ok(shownc == expc, f"round {rnd+1}: cards on screen {shownc} == server {expc}")
        for _ in range(20):
            if fr.locator("#msg.show").count() == 1: break
            time.sleep(0.25)
        ok(fr.locator("#msg.show").count() == 1, f"round {rnd+1}: result banner: " + t("#msg").replace("\n", " | "))
        ok(abs(num(t("#bal")) - bal()) < 0.011, f"round {rnd+1}: screen balance == database wallet ({t('#bal')} / {bal()})")
        want = {"dragon": "Dragon", "tiger": "Tiger", "tie": "Tie"}[o["winner"]]
        ok(want in fr.locator("#hist .hrow").first.inner_text(), f"round {rnd+1}: Game History newest row = {want}")
        n_ok += 1
    ok(abs(bal() - (START - staked + paid)) < 0.02, f"wallet = start - staked + paid ({START} -> {bal()}, staked {staked}, paid {paid})")
    # --- insufficient balance: the wallet changed elsewhere (frame still shows the old balance) -> the SERVER refuses, nothing is taken, the screen resyncs
    c = w.db(); c.execute("UPDATE users SET balance=20 WHERE user_id=?", (UID,)); c.commit(); c.close(); time.sleep(0.3)
    n0 = len(hist()); fr.locator('[data-chip="50"]').click(); tap(400, 690); time.sleep(0.3); fr.locator("#deal").click(); time.sleep(1.8)
    ok("Not enough balance" in t("#msg") and len(hist()) == n0 and abs(bal() - 20) < 0.011, "a bet above the real wallet is refused by the server; wallet untouched")
    ok(abs(num(t("#bal")) - 20) < 0.011, "screen resynced to the real wallet: " + t("#bal"))
    time.sleep(1.6); fr.locator("#deal").click(); time.sleep(0.8)
    ok("Not enough balance" in t("#msg") and len(hist()) == n0 and abs(bal() - 20) < 0.011, "frame refuses a table above the wallet before calling the server")
    # --- menu: how to play with the real payout, wallet, back to lobby
    time.sleep(1.5); fr.locator("#menu").click(); fr.locator("#mbody").wait_for(timeout=5000)
    ok("returns" in t("#mbody") and ("%.2fx" % exp) in t("#mbody"), "menu explains the REAL payout")
    fr.locator("#mWal").click(); time.sleep(1.0)
    ok(pg.evaluate("!document.querySelector('#dt-overlay')"), "Wallet button opens the real Wallet page and closes the game")
    pg.evaluate("goToPage('dragontiger')"); pg.wait_for_selector("#dt-overlay iframe", timeout=15000); fr = pg.frame_locator("#dt-overlay iframe"); fr.locator("#menu").wait_for(timeout=15000)
    fr.locator("#menu").click(); fr.locator("#mBack").click(); time.sleep(1.0)
    ok(pg.evaluate("!document.querySelector('#dt-overlay')"), "menu > Back to lobby leaves the game")
    ok(not errs, "no JS errors: " + str(errs[:3]))
    b.close()
print("DRAGONTIGER_E2E=%s (%d/%d)" % ("PASS" if all(R) else "FAIL", sum(R), len(R)))
sys.exit(0 if all(R) else 1)
