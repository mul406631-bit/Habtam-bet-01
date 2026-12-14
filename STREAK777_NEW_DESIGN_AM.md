# Streak 777 - new design + real betting (slot_17, lobby tile "Strike 777")

Lobby tile "Strike 777" (slot_17) now opens the new Streak 777 design. Same server round as the other slots (slot_math.py) - the frame decides nothing.

## Files
- streak777/ (index.html, style.css, game.js, assets/) - the new design (canvas)
- kdm_streak777.js - bridge: /games/slot_17/round/start + /action, balance, recent wins, wallet, exit
- kdm_slot.js (hook for slot_17), index.html (script tag), kdm_mini_app.py (served files), kdm_covers.js (old Strike 777 cover removed -> built-in tile)
- streak777_regression_test.py (server routes), tools_g8/s7_browser_check.py (headless browser, mock host)

## Symbols (server -> picture)
a Orange, b Grapes, c Cherry, d BAR, e Seven, W 777 wild, S Star (scatter). Plum, Melon, Bell, Crown are spin-blur filler only.

## What changed vs the demo (so nothing is fake)
- Balance, bet, spin result, payout, free spins: all from server. Bet = server bet ladder.
- Fake jackpots GRAND/MAJOR/MINOR/MINI -> real prize boards: 5 SEVENS / 5 BARS / 5 CHERRIES / FREE SPINS (x current bet).
- Thunder wild boost and Win-Streak multiplier REMOVED (server has no such feature). "WIN STREAK n" is a counter only.
- Fake winners -> real recent wins. Fake daily bonus/+1000 removed. "+" opens the wallet. Ranking -> leaderboard.
- Free spins: 8 spins, line wins x2, one stake only (server).
- Tapping the reels no longer spins (accidental-bet protection); Spin button / Space only.
