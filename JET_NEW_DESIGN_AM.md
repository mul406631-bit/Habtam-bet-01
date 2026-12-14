# Jet - new design (real betting)

Ye"Jet" game (live crash engine key `jet`) neW design (`jet_game/`) tekeleto beteTebeqe. Backend, wallet, RTP, house edge **alentekakelem**.

## Mn tesera
- `jet_game/` - ye-demo design (same-origin iframe). `js/adapter.js` ke server `/api/live/jet/crash-state | crash-bet | crash-cancel | cashout` gar yazalal.
- `kdm_jet_game.js` - bridge: Jet page lay frame yimolal. Rocket (skin "rocket") yeraSu screen yizal.
- `index.html` (script tag), `kdm_mini_app.py` (MINI_PUBLIC_ASSETS whitelist) - register.

## Real betting
- Balance ke wallet; bet / cancel (refund, betting open bemehonu gize) / cash out / auto cash-out server lay yifeTemal.
- Betting kefaa kalehone bet "queued" yihonal, round sikefat yiweTal; kesheneffe "queuefail" toast.
- Min/max stake ke admin cabinet; chips ena ladder bezih yitekebelal.
- "+" -> Wallet gets, Rewards -> Leaderboard / Invite, "Exit to lobby". Balance frame sitay ena beyaMsat sekend yitadesal.
- Auto cash-out target bet sitekeTa yitekebelal (bet kahone behwala lock).
- Ye-player sim ke server be text yitayal (HTML ayidelem).

## Tests
- `python3 jet_game_regression_test.py`  (files, whitelist, no demo leftovers, jet in LIVE_CRASH_KEYS)
- `python3 jet_game_e2e_browser_test.py`  (Chromium + mock server: bet, cancel, auto, queue, cash out, wallet/exit, XSS, fullscreen/hidden polling)
- Yeqedemu: crash_game / boom_game / crash_live / crash_refund / auto_cashout regression + api_path_audit - PASS.
