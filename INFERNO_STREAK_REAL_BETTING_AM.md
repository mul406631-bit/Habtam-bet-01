# Inferno Streak - new design + real betting (key `inferno`)

Design: inferno-streak demo (lava ladder, rocket, Start Game / Cash Out, Auto Cash Out, Game Info) in `inferno/` (isolated frame, same pattern as Coin Hen 5).
Before: "Inferno Streak" was a fire-themed slot skin (slot_34). The demo is a hop + Cash Out ladder, so it now runs on the road-game engine (like Boom Ladder / Chicken Road 2) as its own game key `inferno`.
The old slot tile is hidden (slot numbering unchanged) and slot_34 links open the new game.

Real betting: `/games/inferno/round/start` (stake, difficulty `streak`) -> `/action step` once per platform -> `/action cashout`. Server RNG, provably fair, balance, history, admin switch/limits/house edge like every other cabinet game.
Rungs (realtime_engine_v3.py `INFERNO_PS`): survival 79.2% / 80% / 75% / 66.7% / 60% / 50%. Paid multiplier = RTP / reach probability: exactly 1.2 / 1.5 / 2 / 3 / 5 / 10x at 5% house edge (at the platform default 15%: 1.07 / 1.34 / 1.79 / 2.68 / 4.47 / 8.95x).
The stage draws the SERVER's multipliers; the plate labels baked into the artwork are redrawn from them whenever they differ. Auto Cash Out = reach platform 2..6.
A round left open (app closed / connection lost) is resumed on reopen; the server auto-settles idle rounds like the other road games.

Changed from the demo (because it was fake): Players Online -> Recent Winners (real winning rounds, masked names, `/games/inferno/live-wins`); Next Round In -> Round Status (READY / LIVE); demo balance/wallet/profile/back buttons now use the real wallet and lobby; "Show More" hidden when <= 8 wins.
Cash Out is possible after the first platform (the server needs one step before a cash-out).

Files: inferno/ (index.html, style.css, game.js, assets/art.jpg), kdm_inferno.js (bridge), realtime_engine_v3.py + webapp_api.py (engine, settings, labels), app.js, game_catalog.js, kdm_slot.js, kdm_ui.js, game_help.js, index.html, kdm_mini_app.py (public file list), release_self_check.py,
inferno_regression_test.py (+ `ROAD_GAME=inferno python3 chicken_road_regression_test.py` for 120 real-route rounds), inferno_e2e_browser_test.py (optional, playwright).
Wallet, payments and the other games are untouched.
