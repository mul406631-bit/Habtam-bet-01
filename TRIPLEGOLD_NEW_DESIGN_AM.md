# Triple Gold - new design + real betting (slot_36, lobby tile "Triple Gold")

Lobby tile "Triple Gold" (slot_36) now opens the new Triple Gold design. Same server round as the other 5x3 slots (slot_math.py) - the frame decides nothing.

## Files
- triplegold_slot/ (index.html, style.css, game.js, assets/) - the new design (canvas)
- kdm_triplegold_slot.js - bridge: /games/slot_36/round/start + /action, balance, recent wins, wallet, exit
- kdm_slot.js (hook for slot_36), index.html (script tag), kdm_mini_app.py (served files)
- tools_g8/tg_mock_host.html + tg_browser_check.py (headless browser, mock host)

## Symbols (server -> picture)
a Cherry, b Grapes, c Bell, d BAR, e Seven, W Wild, S Gold coin (scatter). Melon = spin-blur filler only.

## What changed vs the demo (nothing is fake)
- Balance, bet, spin result, payout, free spins: all from server. Bet = server bet ladder.
- Fake jackpots GRAND/MAJOR/MINOR/MINI -> real prize boards: 5 SEVENS / 5 BELLS / 5 BARS / 5 GOLD (x current bet).
- "Demo luck", demo wallet (+1000), daily bonus, fake players online / fake leaderboard removed. Recent wins = real /wins/recent.
- Free spins: 3+ gold coins -> server free spins (line wins x2, no extra stake).
- Wild only on reels 2-4 (server rule); auto play max 25 spins, stops on big win / low balance.
- Tapping the reels never starts a spin (accidental-bet protection).
