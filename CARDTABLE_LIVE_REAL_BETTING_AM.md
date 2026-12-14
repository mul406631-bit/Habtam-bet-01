# Card Table (አዲሱ CardTable ዲዛይን) + እውነተኛ ውርርድ (lobby key `card`)

ዲዛይኑ (ሴት ዲለር፣ ሠንጠረዥ፣ Chips፣ Hit/Stand/Deal፣ Paytable/Rules/Sound) እንዳለ ነው። ጨዋታው ሙሉ በሙሉ በሰርቨር ይመራል፤ የውሸት demo wallet ተወግዷል።

## እንዴት ይሠራል
- ሎቢ ላይ "Card Table" ሲነካ አዲሱ ስክሪን ይከፈታል (`kdm_cardtable_live.js` → `cardtable/`)።
- ካርድ ማደባለቅ፣ ማደል፣ የዲለር ካርድ፣ stake መቁረጥ እና ክፍያ በሙሉ `blackjack_engine.py` (`/api/blackjack/*`) ላይ ይሆናል (6 ዴክ፣ provably fair፣ ዲለር በ17 ይቆማል፣ Blackjack 3:2፣ house edge ይተገበራል)።
- **ማስታወሻ:** Card Table ከ Blackjack ጋር አንድ engine ይጋራል፤ ስለዚህ stake limits / on-off ቅንብር / Game History አንድ ናቸው።
- የድሮው High/Low `card` UI ከሎቢ አይደርስም (ሰርቨር ኮዱ አልተነካም)።
## ለእውነተኛ ገንዘብ የተቀየሩ ነገሮች
- "Player123" → የተጫዋቹ እውነተኛ ስም፤ የውሸት የሚጨምር "JACKPOT" → እውነተኛ "LAST WIN" (የመጨረሻ አሸናፊ ክፍያ)።
- Paytable ቁጥሮች በእውነተኛው house edge ይሰላሉ። ‹ Lobby አዝራር ታክሏል፤ ዙር ክፍት ሆኖ ቢወጡ ሲመለሱ ይቀጥላል።
## ፋይሎች
አዲስ: `cardtable/` (index.html + plate.jpg)፣ `kdm_cardtable_live.js`፣ `cardtable_e2e_browser_test.py` (12/12 PASS)።
የተቀየሩ: `app.js` (hook)፣ `index.html` (script)፣ `kdm_mini_app.py` (static whitelist)፣ `game_help.js`።
