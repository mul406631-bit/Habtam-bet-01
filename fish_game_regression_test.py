"""Fish (new design, server game key "fish") wiring check: files exist + are served, the bridge plays real server rounds with the
server's own payout tiers, and the stage has no local result / balance / demo data and cannot auto-spend without a tap."""
import ast, os, re, sys
here = os.path.dirname(os.path.abspath(__file__)); rd = lambda p: open(os.path.join(here, p), encoding="utf-8", errors="ignore").read()
ok = True
def check(name, cond):
    global ok; print(("PASS " if cond else "FAIL ") + name); ok = ok and bool(cond)
app, stage, bridge, idx, rt, api = rd("kdm_mini_app.py"), rd("fish_game/index.html"), rd("kdm_fish_game.js"), rd("index.html"), rd("realtime_engine_v3.py"), rd("webapp_api.py")

for f in ["fish_game/index.html", "kdm_fish_game.js"]:
    check("served: /" + f, os.path.isfile(os.path.join(here, f)) and ('"/%s"' % f) in app)
check("script tag in index.html, after kdm_fish.js", "kdm_fish_game.js" in idx and idx.index("kdm_fish_game.js") > idx.index("kdm_fish.js"))
check("bridge plays /games/fish/round/start + action with stake and shot", 'KEY = "fish"' in bridge and "/round/start" in bridge and "/action" in bridge and "stake: stake" in bridge and "shot:" in bridge)
check("server engine supports fish with stake+shot", "'fish': {'stake','shot'}" in rt and "elif key=='fish'" in rt)
check("lobby Fish card (page fish) opens it and the old tank is replaced", 'PAGE = "fish"' in bridge and "window.setupFish = function () {}" in bridge)

# the payout tiers the frame shows must be the server's real FISH_TABLE tiers, and the scale must use its real base RTP
m = re.search(r"^FISH_TABLE\s*=\s*(.+)$", api, re.M); table = eval(m.group(1)) if m else []
tiers = sorted(set(x for x in table if x > 0)); base_rtp = sum(table) / len(table) if table else 0
bt = re.search(r"var TIERS = \[([^\]]*)\]", bridge); bb = re.search(r"var BASE_RTP = ([0-9 /.]+);", bridge)
check("bridge TIERS == server FISH_TABLE tiers %s" % tiers, bt and sorted(float(x) for x in bt.group(1).split(",")) == tiers)
check("bridge BASE_RTP == sum(FISH_TABLE)/len(FISH_TABLE) = %.4f" % base_rtp, bb and abs(eval(bb.group(1)) - base_rtp) < 1e-9)
check("bridge reads the real house edge from /games/fish/settings", "/settings" in bridge and "house_edge" in bridge and "(1 - edge) / BASE_RTP" in bridge)

check("stage result comes from HOST.shoot", "HOST.shoot(" in stage and "shot.res" in stage)
check("fish tiers are mapped before the first fish are spawned", stage.index("TY.forEach") < stage.index(".forEach(a=>spawn(...a))"))
check("stage balance + ranking come from the host", "HOST.balance()" in stage and "HOST.leaderboard()" in stage)
check("stage has no local result / fake balance / demo data", all(x not in stage for x in ["2450", "2,450", "Demo credit", "Players Online", "practice", "ToloBirr", "onWin", "Abebe21", "HabeshaKing"]))
check("stage has no random roll that decides a catch", "R()<Math.min" not in stage and "caught(f,b.bet)" not in stage and "f.m*100" not in stage)
check("stage has no Telegram standalone script", "telegram-web-app.js" not in stage)
check("nothing is spent without a tap: auto fire off + nothing locked at start", "af:false,ap:false" in stage and "S.lock=fish[3]" not in stage)
check("auto modes are capped", "AUTOCAP=25" in stage and "stopAuto()" in stage)
check("shot pace respects the server rate limit (12 starts / 10 s)", "GAP=.95" in stage and "@rate_limit(max_calls=12, window_seconds=10)" in rt)
check("player names are inserted as text only", "sp.textContent=nm" in stage and stage.count("innerHTML") == 1 and "no host" in stage[stage.index("innerHTML") - 80: stage.index("innerHTML") + 200])   # the one innerHTML is the static no-host message
sys.exit(0 if ok else 1)
