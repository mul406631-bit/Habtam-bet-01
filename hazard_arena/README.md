# Hazard Arena (live, real money)

This folder is the 3D game frame. It is opened by `kdm_hazard.js` as a full-screen same-origin frame and talks ONLY to the Lucky Birr server through the host (`window.parent.__hzHost.api`) - see `js/api.js`. Rounds, the destruction point, bets, cash outs, the wallet and every payout live in `live_hazard_v1.py` (`/api/live/hazard/*`). See `HAZARD_ARENA_REAL_BETTING_AM.md` in the project root.
