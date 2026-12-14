# Pinko – new design + real betting (Lucky Birr)

Yetelake "Pinko" dizayn (lady dealer, Pinko logo, golden pyramid board, 11 multiplier slots, Game History, Bet Amount, Drop Ball, Auto Play, Clear, animations ena sounds) be Lucky Birr wust **Plinko** game bota seteme. **Real betting** new – yeserver engine (`realtime_engine_v3.py`, key `plinko`) ball-un yiwerdal; frame bicha new yemiyaye.

## Endet yeseral
- Lobby "Plinko" -> `setupPlinko` -> `kdm_pinko_live.js` -> `pinko_live/` (full-screen frame). Frame kefetah, yeburun Plinko (`kdm_plinko.js`) yitekemal.
- **Ande Drop Ball = ande server round** (`/games/plinko/round/start` + `/action`, `risk:"pinko"`, `rows:10`). Server 10 fair 50/50 peg yiwerwerral, stake yikeTal, payout be real wallet yikefelal. Frame slot, multiplier, payout, balance **ayiweTam** – yeserver path bicha yasayal.
- **Fair ball:** slot k yemiwesedew probability = C(10,k)/1024. Multiplier table mean = 1.0 (fair), server be house edge (default 15%) yizeragal: RTP = 1 − edge. Edge be Admin cabinet settings yeyaral.
- **Slot multipliers = yeserver table** (`/games/plinko/settings` -> `pinko_table`): edge 15% -> 44.3x · 5.69x · 1.9x · 0.82x · 0.51x · 0.35x (wede ketayew mirror). Admin edge bitekeyer, slot-och be-ras-u yitekeyeralu.
- **Auto Play (10/25/50/100):** ande ball = ande server round, be-ande-ande ~1 sekond. Balance kalekeh, error kamete, wey ketaye Auto Play yikeyayal. Balls be-aer lay ብዙ ሊሆኑ ይችላሉ፤ server rounds gin be-tekatay (ande be-ande) yihedalu.
- `GET /api/games/plinko/pinko-history` (new): **Round History** (ye-ante bicha drops), **Ranking** (be-24 sa'at wust yeneberu real big wins, masked `***42`) ena real players. Ye-Risk/Rows Plinko rounds ayikelalum.

## Ke demo yetelewTew (be real-money honest lemehon)
- Demo wust slots **70x / 35x / 10x** neber; ena 86% ball center lay yiwedek neber (rigged demo odds). Real fair board lay yihe aykeTelem – ahun **server table** yasayal (edge 15%: edge slot 44.3x). Be "How to Play" wust ye-ande slot **chance** (%) yasayal.
- Demo wallet 1250 + "top-up" -> real wallet; green "+" Wallet menu yiketal. "Reset demo balance" tewegede -> "Back to lobby".
- Fake Game History (5 defult rows) -> bado; ye-ante real drops bicha.
- Ranking: fake names -> real masked wins. Round History: real rounds.
- Bet min/max = Admin cabinet settings (ahun 1–500 yihon); bet ladder be-ene yitekeyeral.
- Insufficient balance: server "insufficient" yimeles, stake ayikeTam, balance real wallet yisemal.
- "Last Round Proof" (menu): commit + server seed (SHA-256 → commit).
- Brand image "Addis Casino" be demo endetelakew new yetekeyew (bemefelg `pinko_live/assets/img/brand.png` ማስተካከል ይቻላል).

## Fayloch
Ayadis: `pinko_live/` (index.html, css/style.css, js/app.js, js/audio.js, js/config.js, assets), `kdm_pinko_live.js`, `pinko_regression_test.py`, `pinko_e2e_browser_test.py`
Yetekeyeru: `plinko_math.py` (10-row Pinko table), `realtime_engine_v3.py` (validation + pinko-history), `webapp_api.py` (settings: `pinko_table`), `kdm_mini_app.py` (static whitelist), `index.html` (script)
Ye-Risk/Rows Plinko (`kdm_plinko.js`, 8/12/16 rows) **ayetekeyerem**, fallback hono yitekemal.

## Tests (hulum PASS)
- `python3 pinko_regression_test.py` – table fair (mean 1.0), RTP = 1 − edge (production scaler + 400k Monte Carlo), validation, 300 real rounds (path 10, slot = sum(path), payout = stake × server table, wallet exact, no double pay), 2nd open round refused, insufficient balance, history/ranking (no user ids), Risk/Rows untouched.
- `python3 pinko_e2e_browser_test.py` – real app + browser: 29/29 PASS (balance == DB, path/slot on screen == server, Auto Play x10 = 10 server rounds, History/Ranking/Rules/Proof, Clear, insufficient balance, Back to lobby, no JS errors).
- Ye-bemekedem tests: plinko_regression, rtp_regression, realtime_path_regression, launch_blocker, table_games_rtp, api_path_audit, dragontiger_multibet – PASS.
