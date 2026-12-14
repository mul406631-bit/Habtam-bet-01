# Gold 888 — new design + REAL betting (slot_03)

## Yetekeyerew
- `gold888_math.py` (new): 3 reel, 1 payline, 32-symbol strip, independent reels (server RNG). Nominal RTP is exactly 1.0 (checked over all 32^3 stops); the server scales every payout by (1 - house edge), like every other game.
- `webapp_api.py`: `slot_03` now uses engine `gold888` (other slots still use the shared 5x3 engine). Settings payload adds `gold888_table` (what is really paid), `gold888_strip`, `max_round_payout`.
- `realtime_engine_v3.py`: `gold888` stake validation + round action (positions, line, kind, multiplier).
- `kdm_gold888.js` (bridge) + `gold888/` (design in an isolated same-origin frame) + hook in `kdm_slot.js` + script tag in `index.html` + whitelist in `kdm_mini_app.py`.

## Pay table (nominal x stake; the player is paid x(1 - edge). At 15%: x0.85)
3 Golden 8 x200 (170) | 3 Blue 7 x100 (85) | 3 Trophy x50 (42.5) | 3 Crown x25 (21.25) | 3 Ruby x15 (12.75) | 3 Diamond x10 (8.5) | 3 Champion Ball x6 (5.1) | 3 Gold Coin x4 (3.4)
Golden 8 on reels 1+2 x1.5 (1.275) | exactly 2 Gold Coins x2 (1.7). Hit frequency 36.98%.

## Demo parts replaced with real things
Fake jackpot -> TOP PRIZE (server multiplier x current bet, capped by max payout) | Target Win -> Session Win (this visit) | Prize -> 2nd Prize (3 x Blue 7) | Win Big banner -> opens the paytable | Ranking -> leaderboard page | Bonuses -> Invite page | demo balance / reset / daily bonus removed | currency "Br" | new Back button.

## Tests
`python3 gold888_regression_test.py` (real routes, 850 rounds, edge changes, other slots untouched)
`python3 gold888_stage_regression_test.py` (static checks + headless Chromium via `tools_g8/`)
Note: the margin governor can raise the edge above the admin value; the paytable shown is the edge in force when the game opens.
