# Andar Bahar – new design + real betting (Lucky Birr)

Yetelake "Andar Bahar Live Game" dizayn (plate, lady, table, cards, buttons, animations) be Lucky Birr wust seteme. **Real betting** new – yeserver engine (casino_cards.py) alentekakelem.

## Endet yeseral
- Lobby `setupAndarBahar` -> `kdm_andarbahar_stage.js` -> `andarbahar_stage/` (full-screen frame).
- Play = `/games/andarbahar/round/start` + `/action`. Frame joker, card tekekil ena winner **ke server yemiweTaw bicha** new yemiyaye (local shuffle yelem).
- Frame kefetah, yeburun Andar Bahar (cards_ui.js) yitekemal.

## Ke demo yetelewTew (be real-money honest lemehon)
- "Win up to 9x" (baked be plate) – server 9x aykefelem. Ayinew ተሰርዟል; ahun banner **real multiple** yasayal: edge 15% -> **1.75x**; Andar **1.65x**, Bahar **1.75x** (total return, stake yigebal) – `(1-edge)/P(side)`.
- Demo wallet 2450, + top-up -> real wallet; "+" Wallet yiketal.
- Fake Recent Results -> bado new, real winners bicha.
- Ranking -> platform leaderboard; Bonuses -> honest text (be-game bonus yelem); ☰ menu -> Sound / Game Info / Wallet / Back to lobby.
- **Ande round ande gize ande side** (Andar WEYIM Bahar). Lela side sinekut stake wede ezih yiwesedal; ye-ande side ዳግም sinekut yitemerr. (Server engine ande choice bicha yiqebelal.)
- Bet amount −/+ : server min..max wust (10, 20, 50, 100 … ).

## Tests (hulum PASS)
- `python3 andarbahar_stage_regression_test.py` – 1200 real rounds: deal rules, payout = stake×(1−edge)/P, money conserved.
- `python3 andarbahar_e2e_browser_test.py` – real app + browser: balance == DB, cards == server, winner == server.
- `python3 tools_g8/ab_browser_check.py` – phone + wide, hulum button.
