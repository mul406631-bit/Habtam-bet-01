"""Coin Hen 5 (slot_30) wiring check: stage files exist and are publicly served, the hook is in place, and the stage has no local result logic."""
import os, re, sys
here = os.path.dirname(os.path.abspath(__file__)); rd = lambda p: open(os.path.join(here, p), encoding="utf-8", errors="ignore").read()
ok = True
def check(name, cond):
    global ok; print(("PASS " if cond else "FAIL ") + name); ok = ok and bool(cond)
app, game, slot, idx, bridge = rd("kdm_mini_app.py"), rd("coin_hen5/game.js"), rd("kdm_slot.js"), rd("index.html"), rd("kdm_coin_hen5.js")
check("slot_30 is Coin Hen 5 (6th from Mother Hen: index 30)", re.findall(r'\["([^"]+)", "[^"]+"\]', rd("webapp_api.py")[rd("webapp_api.py").find("_VARIANT_SLOT_NAMES"):][:4000])[29] == "Coin Hen 5")
for f in ["coin_hen5/index.html", "coin_hen5/style.css", "coin_hen5/game.js", "kdm_coin_hen5.js"]:
    check("served: /" + f, os.path.isfile(os.path.join(here, f)) and ('"/%s"' % f) in app)
for a in sorted(set(re.findall(r"assets/([a-z0-9]+\.(?:png|jpg))", game))):
    check("asset exists + served: " + a, os.path.isfile(os.path.join(here, "coin_hen5/assets", a)) and ('"/coin_hen5/assets/%s"' % a) in app)
check("Book of Dunes bridge is served too", '"/kdm_book_of_dunes.js"' in app)
check("slot hook for slot_30", 'kdmSkinKey() === "slot_30"' in slot and "kdmCoinHen5Open" in slot)
check("script tag in index.html", "kdm_coin_hen5.js" in idx)
check("bridge plays /games/slot_30/round/start + action", 'KEY = "slot_30"' in bridge and "/round/start" in bridge and "/action" in bridge)
path = game[game.find("function startReels"):game.find("/* ---- fx")]
check("stage has no local result: no ADAPTER, no fake winners/jackpots, no random in the round path (rnd only fills blur/FX)", "ADAPTER" not in game and "WL=[" not in game and "JV=" not in game and "rnd(" not in path and "Math.random" not in path)
check("stage result comes from host.spin", "H.spin(bet)" in game)
sys.exit(0 if ok else 1)
