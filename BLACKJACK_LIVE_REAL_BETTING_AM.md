# Blackjack (BlackjackLive ዲዛይን) + እውነተኛ ውርርድ (key `blackjack`)

ዲዛይኑ (ሠንጠረዥ፣ ሴት ዲለር፣ Hit/Stand/Double/Split አዝራሮች፣ Game History) እንዳለ ነው። ጨዋታው አሁን ሙሉ በሙሉ በሰርቨር ይመራል፤ የውሸት demo wallet እና በአሳሽ ውስጥ የሚደባለቅ ካርድ ተወግዷል።

## ሰርቨር (`blackjack_engine.py`)
- 6 ዴክ፣ provably fair (commit = sha256(seed))፣ ዲለር በሁሉም 17 ይቆማል፣ Blackjack 3:2፣ ሁሉም ክፍያ በ house edge (default 5%) ይሰላል።
- አዲስ: **Split** (አንድ ጊዜ፣ ጥንድ ዋጋ እኩል ሲሆን፣ ሁለተኛ stake ይቆረጣል)፣ Split Ace አንድ ካርድ ብቻ፣ ከ Split በኋላ 21 እንደ Blackjack አይቆጠርም (1:1)፣ ከ Split በኋላ Double ይፈቀዳል። ጊዜ ካለፈ ሁሉም እጆች auto-stand ይሆናሉ።
- አዲስ endpoint: `GET /api/blackjack/recent` (Game History)። ያሉት `start`/`active`/`action` ተኳሃኝ ናቸው (ቀድሞ የተጀመረ ዙር ይቀጥላል)።
## ፋይሎች
አዲስ: `blackjack_live/` (ፍሬም + plate.jpg)፣ `kdm_blackjack_live.js` (ድልድይ)፣ `blackjack_split_regression_test.py`፣ `blackjack_e2e_browser_test.py`።
የተቀየሩ: `blackjack_engine.py`, `kdm_mini_app.py` (static whitelist), `index.html` (script)፣ `cards_ui.js` (ማስታወሻ)።
## ማስታወሻ
- "+" = Wallet ይከፍታል፣ Ranking = Leaderboard፣ Bonuses = Wallet፣ ☰ = መረጃ + Back to lobby።
- ሙከራ: `casino_cards_regression_test.py` PASS፣ `blackjack_split_regression_test.py` PASS፣ `blackjack_e2e_browser_test.py` PASS (12/12)።
