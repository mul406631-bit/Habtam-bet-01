# Undead Swarm - new game + real betting (key `undead`)

Design: the `undead-swarm-final` demo (3D zombie yard, Red + Blue bets, Cash Out, Auto Cash Out 1.50x-10.00x, Recent Results, nav menu).
Now a real-money game in Lucky Birr, same pattern as Hazard Arena: isolated frame `undead_swarm/` + bridge `kdm_undead.js` + server engine `live_undead_v1.py`.

## IMPORTANT: what changed from the demo concept
The demo was a SKILL game (every zombie you shoot raised the multiplier). Its own README says it must not be used for real money like that:
a good shooter would beat the house for ever. For real money the result is decided by the SERVER, exactly like Hazard Arena:
- The multiplier follows the server clock (10^(t/40), 1.00x -> 10.00x in 40 s), the same for every player.
- Where the horde overruns the player is fixed by the server before the round (HMAC) and is never sent before it has happened.
- The shooting on the screen is for show only. It can kill a zombie on YOUR screen; it never changes a bet, a multiplier or a payout.
  While the run is on a sniper in the watchtower covers the player; when the server says "overrun" the sniper stops and the horde breaks through (lives 4 -> 0).

## How a round works (ONE shared round for all players, server clock)
- 0-10 s betting (one RED and one BLUE bet per player, stake + optional auto cash-out). The server refuses bets in the last 0.8 s.
- 3.4 s countdown (3-2-1-GO), betting closed.
- Run: multiplier = 10^(t/40). The player is overrun at a point only the server knows. If he survives to 10.00x every running bet is paid 10.00x.
- Result 5.6 s (overrun) / 8.2 s (survived), then the next round starts by itself.
- Cash Out: the SERVER measures the multiplier when the request arrives and pays stake x multiplier (rounded down to the cent). After the overrun it is "too late".
- Auto cash-out pays its target if the player survives to it (also if overrun exactly there).

## Fairness and money
- Overrun point = clamp(floor2((1 - edge) / (1 - u)), 1.00, 10.00), u from HMAC-SHA256(server secret, "undead:<round>"). P(player survives to m) = (1 - edge) / m for every m, so every auto target pays back (1 - edge) in the long run.
- The edge is frozen when a round opens; it starts at the platform default like every game. `commit` = sha256(seed) during betting, the previous seed after the round.
- Stake, payout, balance, history (`game_history`, key `undead`), platform house result, round payout cap and bankroll guard work like Hazard Arena.
- Admin: appears in Game Economics as "Undead Swarm" (on/off, min/max stake, house edge). Default limits 10 - 5,000 ETB (one-time, then editable).

## Server API (`/api/live/undead/*`)
- `GET state`, `POST bet {side, stake, auto}`, `POST cashout {side}` - same shape as Hazard Arena (result states are `overrun` / `survived`).

## Changes in the frame
- Demo banner, Free round button, demo deposit and fake leaderboard removed. "+" opens the wallet. Menu: Home / Games (back to the lobby), History (my real bets), Help (rules + sound switches). Player level hidden.
- New `show.js` (the picture of the yard), `run.js` (follows the server clock), `api.js` (live adapter). "Betting closes in" panel added.
- Result card shows the real money result of the round (stake, paid, per-bet lines).

## Files
New: `live_undead_v1.py`, `kdm_undead.js`, `kdm_undead_cover.js`, `undead_swarm/` (frame), `undead_regression_test.py`, `undead_e2e_browser_test.py`, this note.
Edited: `webapp_api.py` (game key, default edge, label, loads the engine), `app.js` (tile, help text, labels, setup hook), `kdm_ui.js`, `index.html` (scripts, promo option), `game_help.js`, `kdm_mini_app.py` (static files, promo list), `release_self_check.py`.
Tables are created automatically on first start (`live_undead_rounds`, `live_undead_bets`); no migration needed.

## Tests
- `python3 undead_regression_test.py` - 90 checks: gap-free rounds, hidden overrun point, bet rules, cash-outs, 10.00x survive, 1.00x rounds, frozen edge, caps, simulated RTP.
- `python3 undead_e2e_browser_test.py` (playwright + chromium) - real app, real wallet. Note: with software WebGL the page runs at about 1 fps, so the test is slow; on a normal machine it is faster.
