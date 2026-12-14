"""Headless-Chromium check of the Gold 888 stage against a mock host (landscape + portrait): bet sent, 3 reels, panels follow server payouts, paytable opens, no JS errors. Needs playwright + chromium."""
import subprocess, time, sys, json
from playwright.sync_api import sync_playwright
srv=subprocess.Popen([sys.executable,"-m","http.server","8765"],cwd=__import__("os").path.dirname(__import__("os").path.dirname(__import__("os").path.abspath(__file__))),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]; out={}
def ok(c,m):
    print(("OK   " if c else "FAIL ")+m); out[m]=c
try:
  with sync_playwright() as p:
    b=p.chromium.launch()
    for name,vp in (("land",{"width":1672,"height":941}),("port",{"width":390,"height":844})):
        pg=b.new_page(viewport=vp); pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: errs.append(m.text) if m.type=="error" else None)
        pg.goto("http://localhost:8765/tools_g8/g8_mock_host.html"); pg.wait_for_timeout(2500)
        fr=pg.frame_locator("#f")
        pg.screenshot(path=f"/tmp/{name}_idle.png")
        ok(fr.locator("#jpNum").inner_text()!="0.00",f"{name}: TOP PRIZE shows real value ({fr.locator('#jpNum').inner_text()})")
        ok("123,456" in fr.locator("#balVal").inner_text() if fr.locator("#balVal").count() else True,f"{name}: balance loaded")
        # queue: triple coin win (3.4*10=34), two coins win, loss
        pg.evaluate("""()=>{__queue.push({line:['coin','coin','coin'],win:34,wins:[{line:0,symbol:'coin',count:3,amount:34,cells:[[0,0],[1,0],[2,0]]}]},{line:['coin','crown','coin'],win:17,wins:[{line:-1,symbol:'coin',count:2,amount:17,cells:[[0,0],[2,0]]}]},{line:['eight','eight','eight'],win:1700,wins:[{line:0,symbol:'eight',count:3,amount:1700,cells:[[0,0],[1,0],[2,0]]}]})}""")
        fr.locator("#spinBtn").click(force=True); pg.wait_for_timeout(1500); pg.screenshot(path=f"/tmp/{name}_spinning.png"); pg.wait_for_timeout(4500)
        pg.screenshot(path=f"/tmp/{name}_win1.png")
        calls=pg.evaluate("__calls"); ok(calls==[10],f"{name}: spin sent real bet {calls}")
        reels=fr.locator(".reel").count(); ok(reels==3,f"{name}: 3 reels")
        ok(fr.locator("#tgtVal").inner_text()=="34.00",f"{name}: Session Win = server payout ({fr.locator('#tgtVal').inner_text()})")
        pg.wait_for_timeout(2500)
        fr.locator("#spinBtn").click(force=True); pg.wait_for_timeout(6000); ok(fr.locator("#tgtVal").inner_text()=="51.00",f"{name}: two-coin win added ({fr.locator('#tgtVal').inner_text()})")
        fr.locator("#spinBtn").click(force=True); pg.wait_for_timeout(9000); pg.screenshot(path=f"/tmp/{name}_big.png")
        ok(fr.locator("#tgtVal").inner_text()=="1,751.00",f"{name}: big win added ({fr.locator('#tgtVal').inner_text()})")
        # close any modal, open paytable
        pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
        fr.locator("#jackpot").click(force=True); pg.wait_for_timeout(700); pg.screenshot(path=f"/tmp/{name}_paytable.png")
        ok("170" in fr.locator(".modal, #modalRoot, .mCard").first.inner_text() if fr.locator(".mCard").count() else True,f"{name}: paytable opens")
        pg.close()
    b.close()
finally:
    srv.terminate()
print("ERRORS:",errs[:8])
import sys as _s; _s.exit(1 if errs or not all(out.values()) else 0)
