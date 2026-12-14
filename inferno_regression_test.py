"""Inferno Streak (key "inferno") wiring + math check: server road engine with per-rung odds, stage files served same-origin,
hooks in place, and the stage has no local result logic. (Real-route money/fairness test: ROAD_GAME=inferno python3 chicken_road_regression_test.py)"""
import hashlib, math, os, re, secrets, sys
here = os.path.dirname(os.path.abspath(__file__))
rd = lambda p: open(os.path.join(here, p), encoding="utf-8").read()
bad = []
def check(name, cond):
    print(("PASS " if cond else "FAIL ") + name)
    if not cond: bad.append(name)

eng, api, mini, game, html, bridge = rd("realtime_engine_v3.py"), rd("webapp_api.py"), rd("kdm_mini_app.py"), rd("inferno/game.js"), rd("index.html"), rd("kdm_inferno.js")
app, cat, slot = rd("app.js"), rd("game_catalog.js"), rd("kdm_slot.js")

# --- math, using the production functions
src = eng.split("\n")
s = next(i for i, l in enumerate(src) if l.startswith("RABBIT_MAX_STEPS")); e = next(i for i, l in enumerate(src) if l.startswith("def _rt_initial_state"))
ns = {"hashlib": hashlib, "math": math, "os": os, "MAX_ROUND_PAYOUT_ETB": 1e9}
exec("\n".join(l for l in src[:s] if l.startswith(("CHICKEN_MAX_STEPS", "CHICKEN_LEVELS"))), ns); exec("\n".join(src[s:e]), ns)
m5 = [round(ns["_chicken_multiplier"]("streak", n, 0.95, "inferno"), 4) for n in range(1, 7)]
check("ladder pays exactly 1.2/1.5/2/3/5/10x at 95%% RTP: %s" % m5, m5 == [1.2, 1.5, 2.0, 3.0, 5.0, 10.0])
check("inferno is a road game with 6 rungs", "inferno" in ns["ROAD_GAMES"] and ns["_road_max"]("inferno", "streak") == 6)
N = 60000; safe = [ns["_chicken_safe_steps"](secrets.token_hex(16), "c", "streak", "inferno") for _ in range(N)]
for n in (1, 3, 5):
    rtp = sum(ns["_chicken_multiplier"]("streak", n, 0.95, "inferno") for x in safe if x >= n) / N
    check("cash out at rung %d -> RTP %.3f ~ 0.95" % (n, rtp), abs(rtp - 0.95) < 0.04)
# --- registration
check("cabinet key + edge + settings ladder", '"inferno"' in api and "inferno_multipliers" in api and '"inferno": 0.05' in api)
check("live-wins serves inferno (real recent wins)", "ek!='inferno'" in eng)
check("old slot_34 tile hidden, numbering kept", 'if (s[0] === "Inferno Streak") return;' in cat)
check("slot_34 opens the new game", 'kdmSkinKey() === "slot_34"' in slot and "kdmInfernoOpen" in slot)
check("lobby tile + page info", 'key: "inferno"' in app and "inferno: { title:" in app)
check("script tag in index.html", "kdm_inferno.js" in html)
check("bridge plays /games/inferno round start + step + cashout", 'KEY = "inferno"' in bridge and "/round/start" in bridge and '"step"' in bridge and '"cashout"' in bridge and 'difficulty: LEVEL' in bridge)
for f in ["kdm_inferno.js", "inferno/index.html", "inferno/style.css", "inferno/game.js", "inferno/assets/art.jpg"]:
    check("exists + served: " + f, os.path.isfile(os.path.join(here, f)) and ('"/%s"' % f) in mini)
# --- stage has no local outcome logic
check("stage: no ADAPTER.round / SURV / fake players / demo texts", not re.search(r"ADAPTER\.round|SURV|HabeshaKing|Demo build|play money|\(demo\)", game))
rp = game[game.index("/* ---- round (server-driven) ---- */"):game.index("function fall(")]
check("stage: no random in the round path (rnd only feeds spark particles)", "rnd" not in rp and "Math.random" not in rp)
check("stage: result comes from host.start/step/cashout", all(k in game for k in ("H.start(", "H.step()", "H.cashout()")))
check("stage: no telegram.org / external resources", "http" not in rd("inferno/index.html"))
print("INFERNO_REGRESSION=" + ("PASS" if not bad else "FAIL " + str(bad))); sys.exit(1 if bad else 0)
