"""OPTIONAL browser end-to-end test (needs playwright + chromium): REAL Flask engine + REAL app + real wallet.
Opens Sky Masters (skin of the aviator page) -> UFO screen, bets / cancels / cashes out / auto-cashes through the screen and checks the database
(live_crash_bets + users.balance): stake taken once, cancel refunds, queued bet is placed next round, wallet = start - staked + paid."""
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
threading.Thread(target=lambda: w.app.run(host="127.0.0.1", port=5088, threaded=True, use_reloader=False), daemon=True).start(); time.sleep(1.5)
from playwright.sync_api import sync_playwright
R = []
def ok(c, m):
    R.append(bool(c)); print(("PASS " if c else "FAIL ") + m, flush=True)
STUB = """window.Telegram={WebApp:new Proxy({initData:%s,initDataUnsafe:{user:{id:%d,first_name:'T'}},version:'8.0',platform:'android',
 HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}},{get:(t,k)=>k in t?t[k]:function(){}})};""" % (json.dumps(init_data()), UID)
from playwright.sync_api import sync_playwright
num = lambda s: float(re.search(r"[0-9][0-9,]*\.?[0-9]*", s).group(0).replace(",", ""))

def rows():
    c = w.db(); r = c.execute("SELECT * FROM live_crash_bets WHERE user_id=? AND game_key='skymasters' ORDER BY id", (UID,)).fetchall(); c.close(); return r
def st_(pg): return pg.evaluate("apiFetch('/live/skymasters/crash-state')")
def wait_phase(pg, ph, min_left=0, timeout=130):
    t0 = time.time()
    while time.time() - t0 < timeout:
        s = st_(pg)
        if s["phase"] == ph and s["seconds_left"] >= min_left: return s
        time.sleep(0.9)
    raise Exception("timeout waiting " + ph)
with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": 430, "height": 860}); ctx.add_init_script(STUB)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:5088/"); pg.wait_for_function("typeof goToPage==='function' && typeof kdmSkyMastersUfoOpen==='function'", timeout=20000)
    ok(True, "app loaded with kdm_skymasters_ufo.js")
    pg.evaluate("goToPage('skymasters')"); pg.wait_for_selector("#skm-overlay iframe", timeout=15000)
    fr = pg.frame_locator("#skm-overlay iframe"); fr.locator("#betBtn").wait_for(timeout=15000)
    t = lambda sel: fr.locator(sel).inner_text()
    time.sleep(1.5)
    ok(abs(num(t("#balance")) - 1000.0) < 0.011, "frame shows the REAL wallet: " + t("#balance"))
    ok(pg.evaluate("!!document.querySelector('#skm-overlay')") and not pg.evaluate("!!document.querySelector('.hfl-stage')"), "UFO screen replaces the old Sky Masters UI")
    START = bal()
    # ---- round 1: cancel (refund) then bet again and cash out
    wait_phase(pg, "BETTING", 8); fr.locator("#betBtn").click(); time.sleep(1.2)
    r = rows(); ok(len(r) == 1 and r[0]["status"] == "PENDING" and r[0]["stake"] == 100 and abs(bal() - (START - 100)) < 0.01, "bet placed once, 100 taken from wallet (PENDING)")
    ok("CANCEL" in t("#betLbl"), "button turned into CANCEL")
    fr.locator("#betBtn").click(); time.sleep(1.2)
    ok(len(rows()) == 0 and abs(bal() - START) < 0.01, "cancel refunded the stake and removed the bet")
    fr.locator("#betBtn").click(); time.sleep(1.2)
    ok(len(rows()) == 1 and abs(bal() - (START - 100)) < 0.01, "re-bet placed")
    wait_phase(pg, "FLYING"); got = None; t0 = time.time()
    while time.time() - t0 < 40:
        m = fr.locator("#mult").inner_text().strip()          # read the multiplier from the screen (no extra API calls)
        mm = re.match(r"^([0-9]+\.[0-9]+)x$", m)
        if mm and float(mm.group(1)) >= 1.25 and fr.locator("#cashBtn").is_visible():
            fr.locator("#cashBtn").click(); got = True; break
        if fr.locator("#mult.crash").count(): break
        time.sleep(0.1)
    time.sleep(1.5); r = rows()[-1]
    if got:
        ok(r["status"] == "WON" and r["payout"] > 100 and abs(r["payout"] - round(100 * r["mult"], 2)) < 0.011, f"manual cash-out paid stake*mult ({r['mult']}x -> {r['payout']})")
    else:
        ok(r["status"] == "LOST", "round crashed before cash-out target: bet LOST (low crash point)")
    ok(abs(bal() - (START - 100 + (r["payout"] or 0))) < 0.01, "wallet = start - stake + payout after round 1: %s" % bal())
    # ---- round 2: set auto cash-out 1.2x, queue a bet while the round is not open, server places it next round
    wait_phase(pg, "CRASHED"); time.sleep(0.5)
    fr.locator("#btnMenu").click(); fr.locator("[data-act=auto]").click(); fr.locator(".cc[data-x='1.2']").click(); time.sleep(0.5)
    fr.locator("#betBtn").click(); time.sleep(0.8)
    ok(len(rows()) == 1, "bet queued client-side only (nothing taken before the next round opens)")
    wait_phase(pg, "BETTING", 0); time.sleep(2.0)
    r = rows(); ok(len(r) == 2 and r[-1]["stake"] == 100 and r[-1]["auto"] == 1.2, "queued bet placed at the next round with auto 1.2x")
    wait_phase(pg, "CRASHED"); time.sleep(3.0)
    r = rows()[-1]
    ok((r["status"] == "WON" and abs(r["mult"] - 1.2) < 0.001 and abs(r["payout"] - 120) < 0.011) or (r["status"] == "LOST" and not r["payout"]), f"auto cash-out settled exactly ({r['status']} {r['mult']}x {r['payout']})")
    all_ = rows(); st = sum(x["stake"] for x in all_); pd = sum(x["payout"] or 0 for x in all_)
    ok(abs(bal() - (START - st + pd)) < 0.02, f"wallet = start - staked + paid ({START} -> {bal()}, staked {st}, paid {pd})")
    ok(abs(num(t("#balance")) - bal()) < 0.011, "screen balance equals the database wallet: " + t("#balance"))
    # ---- UI honesty checks (no demo leftovers, real navigation)
    body = fr.locator("body").inner_text().lower()
    ok("demo" not in body and "reset" not in body, "no demo wording left on the screen")
    fr.locator("#btnMenu").click(); time.sleep(0.4)
    ok(fr.locator("[data-act=lobby]").count() == 1 and fr.locator("[data-act=reset]").count() == 0, "menu has Back to Lobby and no demo reset")
    fr.locator("#scrim").click(position={"x": 6, "y": 300}); time.sleep(0.4)
    fr.locator("#nav [data-nav=leaderboard]").click(); time.sleep(0.8)
    lb = fr.locator("#modalRoot").inner_text()
    ok("Leaderboard" in lb and not any(n in lb for n in ("Abebe_K", "Selam_21", "Dawit_77", "Hana_2020", "Kebede_B")), "leaderboard shows only real cash-outs (no invented names)")
    fr.locator("#scrim").click(position={"x": 6, "y": 300}); time.sleep(0.4)
    pg.screenshot(path="/tmp/e2e/skymasters_ufo.png")
    fr.locator("#nav [data-nav=bonus]").click(); time.sleep(1.0)
    ok(pg.evaluate("!document.querySelector('#skm-overlay')"), "Bonuses button leaves the game for the real wallet page")
    pg.evaluate("goToPage('skymasters')"); pg.wait_for_selector("#skm-overlay iframe", timeout=15000)
    fr = pg.frame_locator("#skm-overlay iframe"); fr.locator("#btnMenu").wait_for(timeout=15000); time.sleep(1.0)
    fr.locator("#btnMenu").click(); fr.locator("[data-act=lobby]").click(); time.sleep(1.0)
    ok(pg.evaluate("!document.querySelector('#skm-overlay')"), "Back to Lobby closes the game")

    ok(not errs, "no JS errors: " + "; ".join(errs[:3]))
    b.close()
print("skymasters_ufo_e2e_browser_test %s (%d/%d)" % ("PASS" if all(R) else "FAIL", sum(R), len(R)))
sys.exit(0 if all(R) else 1)
