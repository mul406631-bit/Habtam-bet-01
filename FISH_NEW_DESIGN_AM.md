# Fish - አዲስ ዲዛይን + እውነተኛ ውርርድ

ዲዛይን: `lucky-birr-fish` (የውሃ ውስጥ ትእይንት፣ መድፍ፣ ዓሦች፣ Weekly Top Winners፣ Bet chips፣ Auto Fire / Auto Play፣ Win) በ`fish_game/` ውስጥ በተለየ same-origin frame ይሰራል። ከሎቢ "Fish" ካርድ ይከፈታል (`kdm_fish_game.js`)። የቀድሞው የዓሣ ታንክ (`kdm_fish.js`) በዚህ ተተክቷል።

እውነተኛ ውርርድ: እያንዳንዱ ተኩስ የሰርቨር ዙር ነው `/games/fish/round/start` (stake + shot) + `/action`። ውጤቱ (ሳተ ወይም 1.5x / 2x / 3x / 4x / 8x / 12x) በሰርቨር FISH_TABLE (80 ውጤቶች፣ 50 ሳተ) ይወሰናል፤ ክፍያ = ውርርድ x ማባዣ x (1 - house edge) / 0.95። Stage ሰርቨሩ የመለሰውን ብቻ ያሳያል: ሳተ ከሆነ መረቡ ባዶ ይዘጋል "Miss"፣ ካሸነፈ ጥይቱ ያንን ማባዣ ወደሚከፍለው ዓሣ ይበርና ይይዘዋል። ማነጣጠር ዕድሉን አይቀይርም (በ Help ውስጥ ተጽፏል)።

ከdemo የተቀየረው:
- practice credits (2,450) እና "Demo credit" ተወግደዋል፤ ሂሳብ = እውነተኛ wallet፣ ከሰርቨር ጋር በራስ-ይስተካከላል። ሂሳብ ሲያንስ ተኩስ ይቆማል፣ የ wallet ቁልፍ Deposit ይከፍታል።
- "Players Online" (የውሸት ተጫዋቾች) -> "Weekly Top Winners" = እውነተኛው ሳምንታዊ leaderboard (`/leaderboard/weekly`)፣ ስሞች በ text ብቻ ይገባሉ።
- ዓሦቹ ላይ ያለው ትንሽ ታግ (x1.5 ... x12) = በእውነት የሚከፈለው ማባዣ (house edge ተካቶ)። ይህ ብቻ ነው በዲዛይኑ ላይ የተጨመረው።
- ዓሦቹ ወደ 6ቱ የሰርቨር ክፍያ ደረጃዎች ተመድበዋል: clown 1.5, blue 2, purple 3, angel 4, puffer/jelly/turtle 8, lobster/ray/shark/gold 12። ሁልጊዜ ከእያንዳንዱ ደረጃ ቢያንስ አንድ ዓሣ ይዋኛል።
- Auto Fire በ OFF ይጀምራል፣ ምንም ዓሣ lock ሳይደረግ ይጀምራል፤ ያለ ንክኪ ምንም ብር አይወጣም። Auto Fire / Auto Play ቢበዛ 25 ተኩስ ይተኩሳሉ፣ ገጹ ሲደበቅ ይቆማሉ።
- የተኩስ ፍጥነት ~1 በሰከንድ (ሰርቨሩ በ10 ሰከንድ 12 ዙር እና አንድ ክፍት ዙር ብቻ ይፈቅዳል)፤ ተኩሶች አንድ በአንድ ይላካሉ።
- Home -> Lobby፣ Games ▾ -> Coin Flip / All games፣ ☰ -> Fullscreen / Sound / Help / Wallet / Full ranking / Back።

ፋይሎች: `fish_game/index.html`, `kdm_fish_game.js`, `index.html` (script tag), `kdm_mini_app.py` (public ፋይሎች), `fish_game_regression_test.py`።
ሂሳብ፣ RTP፣ house edge፣ FISH_TABLE፣ wallet እና ክፍያ አልተነኩም (`realtime_engine_v3.py` / `webapp_api.py` አልተቀየሩም)።
