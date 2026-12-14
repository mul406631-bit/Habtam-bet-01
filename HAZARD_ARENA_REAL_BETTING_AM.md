# Hazard Arena - new game + real betting (key `hazard`)

Design: the `hazard-arena-stage4` demo (3D stunt car on a lava bridge, Red + Blue bets, Cash Out, Auto Cash Out 1.50x-10.00x, Recent Results).
Now a real-money game in Lucky Birr, same pattern as Drone Arena: isolated frame `hazard_arena/` + bridge `kdm_hazard.js` + server engine `live_hazard_v1.py`.

## How a round works (ONE shared round for all players, server clock)
- 0-10 s betting (one RED and one BLUE bet per player, stake + optional auto cash-out). The server refuses bets in the last 0.8 s.
- 3.4 s countdown (3-2-1-GO), betting closed.
- Run: multiplier = 10^(t/40), 1.00x -> 10.00x in 40 s. The car is destroyed at a point only the server knows. If it reaches 10.00x every running bet is paid 10.00x.
- Result 5.6 s (destroyed) / 8.2 s (finish), then the next round starts by itself (rounds follow each other without a gap; an early crash means a short round).
- Cash Out: the SERVER measures the multiplier at the moment the request arrives and pays stake x multiplier (rounded down to the cent). After the car is destroyed it is "too late".
- Auto cash-out pays its target if the car reaches it (also if destroyed exactly there), even if you are not watching.

## Fairness and money
- Destruction point = clamp(floor2((1 - edge) / (1 - u)), 1.00, 10.00), u from HMAC-SHA256(server secret, "hazard:<round>"). P(car reaches m) = (1 - edge) / m for every m, so any auto target pays back (1 - edge) in the long run. Hand cash-outs are worth very slightly less (the car must also be alive at the next cent).
- The house edge is frozen when a round opens (admin changes apply from the next round). It starts at the platform default (15%) like every game.
- The destruction point is never sent before it has happened. `commit` = sha256(seed) is shown during betting, the previous round's seed is shown after it.
- Stake, payout, balance, history (`game_history`, key `hazard`), platform house result, round payout cap (`MAX_ROUND_PAYOUT_ETB`) and bankroll guard (`PLATFORM_BANKROLL_ETB`, worst case 10x) work like the other live games. Settlement is idempotent (status guard), also from many workers; a background settler pays auto cash-outs and closes rounds.
- Admin: appears in Game Economics as "Hazard Arena" (on/off, min/max stake, house edge). Default limits 10 - 5,000 ETB (one-time, then freely editable).

## Server API (`/api/live/hazard/*`)
- `GET state` - round, phase, server time, result (only after the run), my bets, recent bets, balance, history, commit/last seed, limits.
- `POST bet {side:'red'|'blue', stake, auto}` - stake taken once; second bet on the same colour in a round refused.
- `POST cashout {side}` - pays at the server's multiplier.

## Changes from the demo (because it was fake)
- Demo banner, "Start now", demo deposit removed; "+" opens the wallet; exit button under the sound button; player level hidden (no real level).
- Rounds, results, bets and balance come from the server (`hazard_arena/js/api.js`); `run.js` follows the server clock so everyone sees the same round.
- Betting buttons are disabled in the last 0.85 s of the window (the server closes at 0.8 s).

## Files
New: `live_hazard_v1.py`, `kdm_hazard.js`, `kdm_hazard_cover.js`, `hazard_arena/` (frame), `hazard_regression_test.py`, `hazard_e2e_browser_test.py`, this note.
Edited: `webapp_api.py` (game key, default edge, label, loads the engine), `app.js` (tile, help text, labels, setup hook), `kdm_ui.js`, `index.html` (scripts, promo option), `game_help.js`, `kdm_mini_app.py` (static whitelist, promo list), `release_self_check.py` (hazard in key list + test list).
Tables are created automatically on first start (`live_hazard_rounds`, `live_hazard_bets`); no migration needed.

## Tests
- `python3 hazard_regression_test.py` - rounds without gaps, hidden destruction point, bet rules, hand cash-out, auto cash-out, finish at 10.00x, 1.00x rounds, edge frozen per round, payout cap, bankroll guard, 4000-round simulation (money conserved, RTP ~ 1 - edge).
- `python3 hazard_e2e_browser_test.py` (needs playwright + chromium) - real app, real wallet: bets through the screen, cash out, next round, exit.
