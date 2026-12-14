"""Coin Flip (new design, server game key "coinflip") wiring check: files exist + are served, bridge plays real server rounds, stage has no local result/balance."""
import os, re, sys
here = os.path.dirname(os.path.abspath(__file__)); rd = lambda p: open(os.path.join(here, p), encoding="utf-8", errors="ignore").read()
ok = True
def check(name, cond):
    global ok; print(("PASS " if cond else "FAIL ") + name); ok = ok and bool(cond)
app, stage, bridge, idx, rt = rd("kdm_mini_app.py"), rd("coinflip_game/index.html"), rd("kdm_coinflip_game.js"), rd("index.html"), rd("realtime_engine_v3.py")
for f in ["coinflip_game/index.html", "coinflip_game/assets/dealer.webp", "kdm_coinflip_game.js"]:
    check("served: /" + f, os.path.isfile(os.path.join(here, f)) and ('"/%s"' % f) in app)
check("script tag in index.html", "kdm_coinflip_game.js" in idx)
check("bridge plays /games/coinflip/round/start + action with choice", 'KEY = "coinflip"' in bridge and "/round/start" in bridge and "/action" in bridge and "choice: side" in bridge)
check("server engine supports coinflip with stake+choice", "'coinflip': {'stake','choice'}" in rt and "elif key=='coinflip'" in rt)
check("lobby Coin Flip card (page coinstreak) opens it", 'PAGE = "coinstreak"' in bridge)
check("stage result comes from host.flip", "HOST.flip(" in stage)
check("stage has no local result / fake balance / demo data", all(x not in stage for x in ["Math.random()<", "2450", "lb_bal", "Abebe_K", "claim(", "practice"]))
check("stage has no Telegram standalone script", "telegram-web-app.js" not in stage)
sys.exit(0 if ok else 1)
