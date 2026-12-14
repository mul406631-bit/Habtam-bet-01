# Mini Circuit Race — እውነተኛ ውርርድ (Lucky Birr)

- ጨዋታ: 🏁 Mini Circuit Race (key `circuit`) — ከ4 መኪኖች አንዱን ይምረጡ፣ በአንድ ውድድር አንድ ውርርድ።
- ሰርቨር: `live_circuit_v1.py` (`/api/live/circuit/state`, `/bet`, `/my-bets`)። አሸናፊውን፣ ብዜቱን፣ ቀሪ ሂሳቡንና ክፍያውን ሰርቨሩ ብቻ ይወስናል።
- ሰዓት: ሁሉም ተጫዋቾች አንድ ውድድር ይመለከታሉ። 50 ሰከንድ ዙር: 0-15 ውርርድ፣ 15-20 መብራቶች፣ 20-41.2 ውድድር፣ ከዚያ ፖዲየም።
- ውጤቱ ውርርድ ከተዘጋ በኋላ ብቻ ይሰጣል (የመጨረሻው 1 ሰከንድ ውርርድ አይቀበልም)። ክፍያ ውድድሩ ሲያልቅ ይፈጸማል።
- ብዜት = 4 × (1 − house edge), ወደ ታች በ2 አስርዮሽ። Default 15% → x3.40 (5% → x3.80)። ብዜቱ ውርርዱ ሲገባ ይቀዘቅዛል።
- ገደብ: 5 – 1,000 ETB (Game Economics ውስጥ ያስተካክሉ፣ ማብራት/ማጥፋትም ይቻላል)።
- ፋይሎች: `circuit_race/`, `kdm_circuit.js`, `kdm_circuit_cover.js`, `circuit_regression_test.py`; የተነኩ: webapp_api.py, app.js, index.html, kdm_ui.js, game_help.js, kdm_mini_app.py, release_self_check.py.
- ሙከራ: `python3 circuit_regression_test.py` (7,058 ቼኮች ተሳክተዋል)።
