# Lucky Clover (slot_04, lobby tile "Lucky Clover 5") - new design + REAL betting

Design: the `lucky-clover` demo as sent (leprechaun, golden title, 3 reels, panels, SPIN / Auto Play / Max Bet, glints, coin rain). Only change to the art: the placeholder name "Player123" was removed from the plate and the real player's name is drawn there.

## Server (new 3-reel / 1-line engine - the design has 3 reels x 1 row, so it cannot use the shared 5x3 engine)
- `clover_math.py` (new): 36-stop strip, independent reels, 1 payline. Three of a kind: Trophy x250, Gift x40, Coin x12, Horseshoe x6, Clover x4; exactly two Clovers x1.5. Nominal RTP is exactly 1.0 (checked over all 36^3 stops); the server scales every payout by (1 - house edge), like every other game. At the default 15% edge the player is paid Trophy x212.5, Gift x34, Coin x10.2, Horseshoe x5.1, Clover x3.4, two Clovers x1.27. Hit frequency 35.8%.
- `webapp_api.py`: `slot_04` -> engine `clover` (other slots unchanged; Gold 888 keeps its own engine). Settings payload adds `clover_table`, `clover_strip`, `max_round_payout`.
- `realtime_engine_v3.py`: `clover` stake validation + round action (positions, line, kind, multiplier).

## Frontend
- `luckyclover/` (frame), `kdm_luckyclover.js` (bridge: /games/slot_04/round/start + /action, balance, wallet, exit), hook in `kdm_slot.js`, script tag in `index.html`, whitelist in `kdm_mini_app.py`.
- What changed vs the demo so nothing is fake: balance, bet ladder, reel result, payout all from the server. Demo ADAPTER (random reels, x20/x30/x50/x100/x250 table, 250% RTP) removed. JACKPOT plate = trophy x3 x current bet and Prize plate = gift x3 x current bet (both from the server table, capped at the payout cap) - they are the top line prizes, not a growing pool. Fake jackpot counters removed. "Last Wins" starts empty and shows your real winning symbols. "Target Win" is only a session goal tracker (starts at 100 x default bet, doubles when reached) and says so; it pays nothing.
- Added like the other new games: Auto Play (5/10/25, stops on big win / low balance / error), Turbo, sound toggle, paytable (server table x bet), history, 15-minute time check, wallet / profile / back-to-lobby. Tapping the reels never starts a spin; Spin button / Space only.
- Lobby cover picture unchanged (old Lucky Clover 5 tile).

## Tests
- `python3 luckyclover_regression_test.py` - real routes + isolated DB, 850 rounds, exact RTP, edge changes, other slots untouched, wiring.
- `python3 tools_g8/lc_browser_check.py` - headless Chromium, phone + wide, mock host.
- `python3 luckyclover_e2e_browser_test.py` - real Flask + real app + real wallet (8 rounds + Auto Play).
