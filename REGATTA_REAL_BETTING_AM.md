# River Regatta — እውነተኛ ውርርድ (Lucky Birr)

- ጨዋታ: 🚤 River Regatta (key `regatta`) — ከ4 ጀልባዎች አንዱን ይምረጡ፣ በአንድ ውድድር አንድ ውርርድ።
- ሰርቨር: `live_regatta_v1.py` (`/api/live/regatta/state`, `/bet`, `/my-bets`)። አሸናፊውን፣ ብዜቱን፣ ቀሪ ሂሳቡንና ክፍያውን ሰርቨሩ ብቻ ይወስናል።
- ሰዓት: ሁሉም ተጫዋቾች አንድ ውድድር ይመለከታሉ። 78 ሰከንድ ዙር: 0-15 ውርርድ፣ 15-19 ጀልባዎች መነሻ ላይ + 3-2-1፣ 19-69 ውድድር (3 ዙር)፣ 69-78 የአሸናፊ ትዕይንት።
- ውጤቱ ውርርድ ከተዘጋ በኋላ ብቻ ይሰጣል (የመጨረሻው 1 ሰከንድ ውርርድ አይቀበልም)። ክፍያ ውድድሩ ሲያልቅ ይፈጸማል።
- ብዜት = 4 × (1 − house edge)፣ ወደ ታች በ2 አስርዮሽ። Default 15% → x3.40 (5% → x3.80)። ብዜቱ ውርርዱ ሲገባ ይቀዘቅዛል።
- ገደብ: 5 – 1,000 ETB (Game Economics ውስጥ ያስተካክሉ፣ ማብራት/ማጥፋትም ይቻላል)።
- ከdemo የተወገደ: Demo top-up፣ Admin ፓነል፣ Bonus፣ "Start now"፣ የሙከራ switches። Wallet ወደ የLucky Birr wallet ይወስዳል።
- ፋይሎች: `river_regatta/`, `kdm_regatta.js`, `kdm_regatta_cover.js`, `live_regatta_v1.py`, `regatta_regression_test.py`; የተነኩ: webapp_api.py, app.js, index.html, kdm_ui.js, game_help.js, kdm_mini_app.py, release_self_check.py.
- ሙከራ: `python3 regatta_regression_test.py` (7,059 ቼኮች)። በአሳሽ (headless Chromium) ሙሉ ዙር ተሞክሯል: ውርርድ → ሂሳብ ቅነሳ → ሰዓት ተከታታይ ደረጃዎች → አሸናፊነት → ክፍያ።
- አልተፈተነም: እውነተኛ ስልክ/Telegram ላይ የfps እና ድምፅ፣ Render/Docker build።
