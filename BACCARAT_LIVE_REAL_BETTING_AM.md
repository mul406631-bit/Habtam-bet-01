# Baccarat (አዲሱ "Baccarat Live Game" ዲዛይን) + እውነተኛ ውርርድ (key `baccarat`)

ዲዛይኑ (ሰንጠረዥ፣ ዲለር፣ chips፣ Player/Tie/Banker ዞኖች፣ Roadmap፣ Recent Results) እንዳለ ነው። Demo wallet፣ በአሳሽ ውስጥ የሚደባለቅ ካርድ፣ ሐሰተኛ ታሪክ እና ሐሰተኛ Ranking ተወግደዋል።

## ሰርቨር (`realtime_engine_v3.py`, `casino_cards.py`)
- 8 ዴክ፣ provably fair፣ Punto Banco የሶስተኛ ካርድ ሕግ — በሰርቨር ብቻ።
- **አዲስ: ብዙ ውርርድ በአንድ coup።** `/api/games/baccarat/round/start` አሁን `bets: {player, banker, tie}` ይቀበላል (`stake` = የሁሉም ድምር)። አንድ ዙር ይደለላል፤ እያንዳንዱ ጎን በራሱ በ house edge ይከፈላል (`bacc_settle_bets`) → እያንዳንዱ ውርርድ RTP = 1 − edge። Tie ሲወጣ Player/Banker ውርርድ ይመለሳል (Push)። ያለ `bets` የድሮው `choice` ዙር ይሠራል።
- አዲስ: `GET /api/games/baccarat/recent-results` — የመጨረሻ አሸናፊዎች ብቻ (ስም የለም) ለ Roadmap።
- Stake limits / on-off / house edge = ከ Admin cabinet settings (ድምር ውርርድ ላይ)።
## ፍሬም (`baccarat_live/`) + ድልድይ (`kdm_baccarat_live.js`)
- `js/config.js` = እውነተኛ adapter (አሮጌው demo adapter ተተክቷል)። ሚዛኑ ከ `/profile`።
- ብር: NC → **ETB**። Payout ቁጥሮች (ሰንጠረዥ ላይ ያለው Tie፣ How to Play) እውነተኛው ክፍያ ናቸው (ከ edge ጋር)።
- **+** እና **Bonuses** → እውነተኛ Wallet ገጽ። **Ranking** → weekly leaderboard። **Round History** → እውነተኛ ታሪክ። ☰ → "Back to Lobby" (Reset demo ተወግዷል)።
- ዙር ከተቋረጠ (stake ተቆርጦ ውጤት ሳይደርስ) ቀጣዩ Deal የተቋረጠውን ዙር ይዘጋል።
## ፋይሎች
አዲስ: `baccarat_live/`, `kdm_baccarat_live.js`, `baccarat_multibet_regression_test.py`, `baccarat_live_e2e_browser_test.py`
የተቀየሩ: `realtime_engine_v3.py`, `casino_cards.py`, `index.html` (script), `kdm_mini_app.py` (static whitelist)
## ሙከራ
`baccarat_multibet_regression_test.py` PASS (Monte Carlo 400k coups: Player 0.953 / Banker 0.947 / Tie 0.944 ≈ 0.95፤ validation፤ ሁለት ጊዜ አይከፍልም) · `baccarat_live_e2e_browser_test.py` PASS 23/23 · `casino_cards_regression_test.py` PASS · `realtime_path_regression_test.py` PASS
