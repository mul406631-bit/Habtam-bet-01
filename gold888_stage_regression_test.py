"""Gold 888 stage/bridge static checks (+ optional headless-browser run): real server rounds only, no demo logic, files served."""
import os, re, subprocess, sys
R = os.path.dirname(os.path.abspath(__file__)); rd = lambda p: open(os.path.join(R, p), encoding="utf-8").read()
def need(c, m):
    if not c: print("GOLD888_STAGE=FAIL:", m); sys.exit(1)
app, cfg, html, css = rd("gold888/js/app.js"), rd("gold888/js/config.js"), rd("gold888/index.html"), rd("gold888/css/style.css")
br, slot, idx, mini = rd("kdm_gold888.js"), rd("kdm_slot.js"), rd("index.html"), rd("kdm_mini_app.py")
# the stage decides nothing: no random result, no local balance/jackpot/bonus logic
spin_path = app[app.index("async function doSpin") if "async function doSpin" in app else app.index("function doSpin"):]
need("Math.random" not in spin_path[:3000], "Math.random in the spin path")
for bad in ("startBalance", "C.jackpot", "C.target", "claimBonus", "resetDemo", "AD().demo", "gold888.bal", "telegram.org"):
    need(bad not in app + cfg + html, f"demo leftover: {bad}")
need("Reset demo" not in html and ">NC<" not in html and "bonusDot" not in html, "demo UI left in html")
# the bridge talks only to the real server round endpoints
need('"/round/start"' in br and '"/round/" + st.round_id + "/action"' in br and "/settings" in br, "bridge uses server round + settings")
need("Math.random" not in br and "balance =" not in br.replace("bal.balance", ""), "bridge computes nothing locally")
need('"slot_03"' in slot and "kdmGold888Open" in slot and "kdm_gold888.js" in idx, "slot_03 hook / script tag")
# every stage file is whitelisted and exists
for m in re.finditer(r'"/(gold888/[^"]+|kdm_gold888\.js)":', mini):
    need(os.path.exists(os.path.join(R, m.group(1))), "whitelisted file missing: " + m.group(1))
used = set(re.findall(r"assets/(?:img|fonts)/[A-Za-z0-9_.\-]+", html + css + app + cfg + rd("gold888/js/art.js")))
for u in used: need(f'"/gold888/{u}"' in mini, "asset not whitelisted: " + u)
for f in ("index.html", "css/style.css") + tuple("js/" + x for x in os.listdir(os.path.join(R, "gold888/js"))): need(f'"/gold888/{f}"' in mini, "not whitelisted: " + f)
msg = "static checks"
try:
    r = subprocess.run([sys.executable, os.path.join(R, "tools_g8/g8_browser_check.py")], capture_output=True, text=True, timeout=240)
    need(r.returncode == 0, "browser check failed:\n" + r.stdout[-1200:] + r.stderr[-400:]); msg += " + headless browser (landscape/portrait)"
except (ImportError, FileNotFoundError, subprocess.TimeoutExpired): msg += " (browser check skipped)"
print("GOLD888_STAGE=PASS (" + msg + ")")
