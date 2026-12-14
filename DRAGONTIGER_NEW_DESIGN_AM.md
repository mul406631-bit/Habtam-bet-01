# Dragon Tiger – new design + real betting (Lucky Birr)

Yetelake "Dragon vs Tiger" dizayn (plate, lady dealer, Dragon/Tiger zones, chips, Deal, Game History, animations) be Lucky Birr wust seteme. **Real betting** new – yeserver engine (casino_cards.py + realtime_engine_v3.py, key `dragontiger`) alentekakelem; frame bicha new yemiyaye.

## Endet yeseral
- Lobby `setupDragonTiger` -> `kdm_dragontiger_live.js` -> `dragontiger_live/` (full-screen frame). Frame kefetah, yeburun Dragon Tiger (cards_ui.js) yitekemal.
- **Ande Deal = ande server round** (`/games/dragontiger/round/start` + `/action`). Server 8 deck yishekalal, ande card le-Dragon ena ande le-Tiger yiwesedal (A tinish, K tilik), stake yikeTal, payout yikefelal. Frame card, winner, payout, balance **ayiweTam** – yeserver result bicha yasayal.
- **Dragon ena Tiger be-ahid coup:** demo wust ke-ande side bicha mewerrader yichilal neber; ahun server `bets: {dragon, tiger}` yiqebelal (`dt_settle_bets`). Ye-ande side payout be-ras-u yikefelal, hulum be edge RTP = 1 − edge.
- **Tie:** Dragon/Tiger stake **be-full yimeles** (push). (Demo wust "half returned" neber – yeserver rule gin push new, stake ayinekem.)
- `GET /api/games/dragontiger/recent-results` (new): yemegeTaw winners bicha (sim yelem) + **real players** (be-15 deqiqa wust yeweTutu yeteleyu tewaWachoch).

## Ke demo yetelewTew (be real-money honest lemehon)
- Plate lay yetaTefe "1:1" – server 1:1 aykefelem. Be-pixel ተሸፍኗል; ahun **real multiple** yasayal: edge 15% -> **x1.68**, 5% -> x1.89 (total return, stake yigebal) = `(1 − edge − P(tie)) / P(side)`.
- Demo wallet 1250 + top-up (+1000 free) -> real wallet; green "+" Wallet yiketal.
- Fake "Players 368" (random) -> real number. Fake history -> bado, real winners bicha.
- ☰ menu: how to play (real payout), Sound, Wallet, Back to lobby, last round provably-fair commit/seed.
- Bet min/max = Admin cabinet settings; balance ke `/profile`.
- Ye-balance bete-sew yalew (lela bota yetekeyere) -> server "insufficient" yimeles, stake ayikeTam, screen balance yesemal.

## Fayloch
Ayadis: `dragontiger_live/` (index.html, style.css, game.js, assets), `kdm_dragontiger_live.js`, `dragontiger_multibet_regression_test.py`, `dragontiger_e2e_browser_test.py`
Yetekeyeru: `casino_cards.py`, `realtime_engine_v3.py`, `index.html` (script), `kdm_mini_app.py` (static whitelist)

## Tests (hulum PASS)
- `python3 dragontiger_multibet_regression_test.py` – Monte Carlo 400k coups be 95% ena 85% RTP (Dragon / Tiger / Tie hulum ≈ target), tie push, validation, wallet conserved, ande round ሁለት gize ayikefelem, table multiple == server payout.
- `python3 dragontiger_e2e_browser_test.py` – real app + browser: 43/43 PASS (balance == DB, cards == server, winner == server, history, insufficient balance, Wallet, Back to lobby, no JS errors).
- Ye-bemekedem tests: casino_cards, baccarat_multibet, realtime_path, table_games_rtp, cards2, api_path_audit – PASS.
