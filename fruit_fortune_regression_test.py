"""Fruit Fortune (slot_12) wiring check: stage files exist and are publicly served, the hook is in place, and the stage has no local result logic."""
import os, re, sys
here = os.path.dirname(os.path.abspath(__file__)); rd = lambda p: open(os.path.join(here, p), encoding="utf-8", errors="ignore").read()
ok = True
def check(name, cond):
    global ok; print(("PASS " if cond else "FAIL ") + name); ok = ok and bool(cond)
app, game, slot, idx, bridge, api = rd("kdm_mini_app.py"), rd("fruit_fortune/game.js"), rd("kdm_slot.js"), rd("index.html"), rd("kdm_fruit_fortune.js"), rd("webapp_api.py")
names = re.findall(r'\["([^"]+)", "[^"]+"\]', api[api.find("_VARIANT_SLOT_NAMES"):][:4000])
check("slot_12 is Fruity Fortune (12th in _VARIANT_SLOT_NAMES)", names[11] == "Fruity Fortune")
for f in ["fruit_fortune/index.html", "fruit_fortune/style.css", "fruit_fortune/game.js", "kdm_fruit_fortune.js"]:
    check("served: /" + f, os.path.isfile(os.path.join(here, f)) and ('"/%s"' % f) in app)
for a in sorted(set(re.findall(r"assets/([a-z_]+\.(?:png|jpg))", game))):
    check("asset exists + served: " + a, os.path.isfile(os.path.join(here, "fruit_fortune/assets", a)) and ('"/fruit_fortune/assets/%s"' % a) in app)
check("slot hook for slot_12", 'kdmSkinKey() === "slot_12"' in slot and "kdmFruitFortuneOpen" in slot)
check("Coin Hen 5 and Book of Dunes hooks untouched", 'kdmSkinKey() === "slot_30"' in slot and 'kdmSkinKey() === "slot_19"' in slot)
check("script tag in index.html", "kdm_fruit_fortune.js" in idx)
check("bridge plays /games/slot_12/round/start + action", 'KEY = "slot_12"' in bridge and "/round/start" in bridge and "/action" in bridge)
check("bridge maps all 7 server symbols", all(k in bridge for k in ['a: "cherry"', 'b: "orange"', 'c: "grapes"', 'd: "melon"', 'e: "seven"', 'W: "wild"', 'S: "scatter"']))
path = game[game.find("function startReels"):game.find("/* ---- fx")]
check("stage has no local result: no ADAPTER, no fake winners/jackpots, no random in the round path (rnd only fills blur/FX)", "ADAPTER" not in game and "WL=[" not in game and "JV=" not in game and "rnd(" not in path and "Math.random" not in path)
check("no demo leftovers (fake balance, demo toast, fake ranking)", "Demo" not in game and "HabeshaKing" not in game and "2450" not in game)
check("stage result comes from host.spin", "H.spin(bet)" in game)
sys.exit(0 if ok else 1)
