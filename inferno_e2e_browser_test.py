"""OPTIONAL browser end-to-end test (needs playwright + chromium): real Flask engine + real app, plays Inferno Streak in a headless browser and checks the server database after every round."""
import hashlib, hmac, json, os, sys, tempfile, threading, time
from urllib.parse import urlencode
ROOT=os.path.dirname(os.path.abspath(__file__)); os.chdir(ROOT); sys.path.insert(0,ROOT)
d=tempfile.mkdtemp(); os.environ["DB_FILE"]=os.path.join(d,"t.db")
for k,v in dict(BOT_TOKEN="1:x",ADMIN_ID="1",ACCOUNT_NAME="a",CBE_ACCOUNT="1",BOA_ACCOUNT="1",TELEBIRR_NUMBER="1",MINI_APP_URL="https://a.example",MINI_APP_API_URL="https://a.example/api",ADMIN_PANEL_PIN="123456",SUPPORT_CONTACT="@s").items(): os.environ.setdefault(k,v)
os.environ.setdefault("MARGIN_GOVERNOR_DEFAULT","0"); os.environ.setdefault("DEFAULT_HOUSE_EDGE","0.05")
import webapp_api as w
from flask import send_from_directory, abort
@w.app.route('/',defaults={'p':'index.html'})
@w.app.route('/<path:p>')
def _static(p):
    if p.startswith('api/'): abort(404)
    return send_from_directory(ROOT,p)
UID=5001
conn=w.db(); cur=conn.cursor()
cur.execute("INSERT OR REPLACE INTO users(user_id,balance,terms_accepted_at) VALUES(?,?,?)",(UID,1000.0,"2026-01-01 00:00:00")); conn.commit()
def bal(): 
    c=w.db(); b=c.execute("SELECT balance FROM users WHERE user_id=?",(UID,)).fetchone()[0]; c.close(); return round(b,2)
def init_data():
    user=json.dumps({"id":UID,"first_name":"T%d"%UID},separators=(",",":"))
    f={"auth_date":str(int(time.time())),"user":user,"query_id":"q"}
    dcs="\n".join(f"{k}={v}" for k,v in sorted(f.items()))
    sec=hmac.new(b"WebAppData",os.environ["BOT_TOKEN"].encode(),hashlib.sha256).digest()
    f["hash"]=hmac.new(sec,dcs.encode(),hashlib.sha256).hexdigest(); return urlencode(f)
w._rate_limit_hits.clear()
th=threading.Thread(target=lambda: w.app.run(host="127.0.0.1",port=5077,threaded=True,use_reloader=False),daemon=True); th.start(); time.sleep(1.5)
from playwright.sync_api import sync_playwright
R=[]
def ok(c,m):
    R.append((bool(c),m)); print(("PASS " if c else "FAIL ")+m,flush=True)
STUB="""window.Telegram={WebApp:new Proxy({initData:%s,initDataUnsafe:{user:{id:%d,first_name:'T'}},version:'8.0',platform:'android',
 HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}},{get:(t,k)=>k in t?t[k]:function(){}})};"""%(json.dumps(init_data()),UID)
with sync_playwright() as pw:
    b=pw.chromium.launch(); ctx=b.new_context(viewport={"width":844,"height":390},device_scale_factor=1); ctx.add_init_script(STUB)
    pg=ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    pg.on("console",lambda m: errs.append("console:"+m.text) if m.type=="error" else None)
    pg.goto("http://127.0.0.1:5077/"); pg.wait_for_function("typeof goToPage==='function' && typeof kdmInfernoOpen==='function'",timeout=20000)
    ok(True,"app loaded with kdm_inferno.js")
    ok(pg.evaluate("GAMES.some(g=>g.key==='inferno'&&g.name==='Inferno Streak')"),"lobby GAMES has the new Inferno Streak tile")
    ok(pg.evaluate("GAMES.filter(g=>g.name==='Inferno Streak').length")==1,"only ONE Inferno Streak tile (old fire-slot tile hidden)")
    pg.evaluate("goToPage('inferno')"); pg.wait_for_selector("#inf-overlay iframe",timeout=15000)
    fr=pg.frame_locator("#inf-overlay iframe")
    fr.locator("#bal").wait_for(); time.sleep(1.2)
    def t(sel): return fr.locator(sel).inner_text()
    ok("1,000.00" in t("#bal"),"frame shows the REAL balance (1,000.00 Br): "+t("#bal"))
    ok(t("#bv").startswith("10.00"),"default bet 10.00 Br: "+t("#bv"))
    ok("Recent Winners" in t("#pl h3"),"players panel = Recent Winners (no invented players)")
    ok(t("#tm")=="READY","round status READY")
    ok("5.00x" in t("#at"),"auto cash-out @5.00x at 5% edge ladder: "+t("#at"))
    pg.screenshot(path="/tmp/e2e/idle.png")
    # ---- manual cash-out round
    fr.locator("#asw").click()           # auto OFF
    before=bal(); fr.locator("#go").click()
    time.sleep(0.6); ok(abs(bal()-(before-10))<0.01,"stake reserved on the server when Start is pressed: %.2f -> %.2f"%(before,bal()))
    cashed=False; lost=False; deadline=time.time()+25
    while time.time()<deadline:
        cls=fr.locator("#go").get_attribute("class") or ""
        gt=t("#gt")
        if gt=="Cash Out" and "busy" not in cls and "cash" in cls and not cashed:
            fr.locator("#go").click(); cashed=True; break
        if "Burned" in (fr.locator("#toast").inner_text() or ""): lost=True; break
        time.sleep(0.1)
    time.sleep(2.5)
    if cashed:
        after=bal(); h=w.db().execute("SELECT stake,payout,status FROM game_history WHERE user_id=? AND game_key='inferno' ORDER BY id DESC LIMIT 1",(UID,)).fetchone()
        ok(h and h[2]=="WON" and abs(after-(before-10+h[1]))<0.01,"cash-out paid by the server: history=%s balance %.2f -> %.2f"%(tuple(h) if h else None,before,after))
        ok(h[1] in (12.0,15.0,20.0,30.0,50.0,100.0),"payout is an exact ladder multiple of the stake (%s)"%h[1])
        ok(t("#lwv").startswith("%.2f"%h[1]),"Last Win panel shows server payout: "+t("#lwv"))
        ok(abs(float(t("#bal").split()[0].replace(",",""))-after)<0.01,"balance panel equals server balance after round: "+t("#bal"))
    else:
        ok(lost,"round ended by server crumble before cash-out (acceptable)")
    # ---- many rounds, judged by the SERVER's database (not by toasts)
    def newest():
        c=w.db(); r=c.execute("SELECT id,status,stake,outcome_json,state_json FROM realtime_game_rounds WHERE user_id=? AND game_key='inferno' ORDER BY id DESC LIMIT 1",(UID,)).fetchone(); c.close(); return r
    def idle_ui():
        return t("#gt")=="Start Game" and "busy" not in (fr.locator("#go").get_attribute("class") or "") and "lock" not in (fr.locator("#bet").get_attribute("class") or "")
    losses=0; wins=0; rounds=0
    while (losses<2 or wins<3) and rounds<30:
        rounds+=1
        end=time.time()+12
        while time.time()<end and not idle_ui(): time.sleep(0.2)
        if not idle_ui(): ok(False,"UI did not return to idle before the next round"); break
        bef=bal(); prev=newest(); prev_id=prev[0] if prev else 0
        if bef<10: break
        fr.locator("#go").click()
        end=time.time()+10; cur=None
        while time.time()<end:
            cur=newest()
            if cur and cur[0]>prev_id: break
            time.sleep(0.1)
        if not(cur and cur[0]>prev_id): ok(False,"Start Game did not create a server round"); break
        want_cash = (wins<=losses)
        end=time.time()+30; clicked=False
        while time.time()<end:
            cur=newest()
            if cur[1]!="ACTIVE": break
            cls=fr.locator("#go").get_attribute("class") or ""
            if want_cash and not clicked and t("#gt")=="Cash Out" and "busy" not in cls and "cash" in cls:
                fr.locator("#go").click(); clicked=True
            time.sleep(0.1)
        cur=newest(); ok(cur[1] in("WON","LOST"),"round %d settled by the server as %s"%(rounds,cur[1]))
        time.sleep(2.6)
        aft=bal(); o=json.loads(cur[3] or "{}"); pay=float(o.get("payout") or 0)
        ui_bal=float(t("#bal").split()[0].replace(",",""))
        if cur[1]=="LOST":
            losses+=1; ok(pay==0 and abs(aft-(bef-10))<0.01 and o.get("hit_step") is not None,"loss #%d: stake gone, balance %.2f -> %.2f (hit step %s)"%(losses,bef,aft,o.get("hit_step")))
        else:
            wins+=1; ok(abs(aft-(bef-10+pay))<0.01 and pay>10,"win #%d: payout %.2f (x%.2f, steps %s), balance %.2f -> %.2f"%(wins,pay,pay/10,o.get("steps_cleared"),bef,aft))
        ok(abs(ui_bal-aft)<0.01,"UI balance equals server balance after round (%.2f vs %.2f)"%(ui_bal,aft))
    ok(losses>=1,"saw at least one real loss animation/result (%d losses, %d wins)"%(losses,wins))
    pg.screenshot(path="/tmp/e2e/after.png")
    # ---- resume: start, wait for a safe hop, leave, reopen
    for attempt in range(8):
        fr=pg.frame_locator("#inf-overlay iframe")
        if bal()<10: break
        fr.locator("#go").click(); time.sleep(2.6)
        c=w.db(); row=c.execute("SELECT id,state_json FROM realtime_game_rounds WHERE user_id=? AND game_key='inferno' AND status='ACTIVE'",(UID,)).fetchone(); c.close()
        if row and json.loads(row[1]).get("progress",0)>=1: break
        time.sleep(3.5)
    c=w.db(); row=c.execute("SELECT id,state_json FROM realtime_game_rounds WHERE user_id=? AND game_key='inferno' AND status='ACTIVE'",(UID,)).fetchone(); c.close()
    if row:
        prog=json.loads(row[1]).get("progress",0)
        pg.evaluate("__infHost.exit('lobby')"); time.sleep(0.5)
        ok(pg.locator("#inf-overlay").count()==0,"leaving the game closes the overlay while the round stays open on the server (progress=%d)"%prog)
        pg.evaluate("goToPage('inferno')"); pg.wait_for_selector("#inf-overlay iframe"); fr=pg.frame_locator("#inf-overlay iframe"); fr.locator("#bal").wait_for(); time.sleep(1.5)
        ok(t("#gt")=="Cash Out" or "Burned" in t("#toast"),"reopening resumes the open round (button shows Cash Out): "+t("#gt")+" / "+t("#toast"))
        c=w.db(); n=c.execute("SELECT COUNT(*) FROM realtime_game_rounds WHERE user_id=? AND game_key='inferno' AND status='ACTIVE'",(UID,)).fetchone()[0]; c.close()
        ok(n<=1,"never more than one open round")
        pg.screenshot(path="/tmp/e2e/resume.png")
    else:
        ok(True,"resume check skipped (round had already settled)")
    ok(not [e for e in errs if "favicon" not in e],"no JS errors: "+str([e for e in errs if "favicon" not in e][:3]))
    b.close()
bad=[m for c,m in R if not c]
print("E2E_RESULT", "PASS" if not bad else "FAIL", len(R),"checks", bad)
os._exit(0 if not bad else 1)
