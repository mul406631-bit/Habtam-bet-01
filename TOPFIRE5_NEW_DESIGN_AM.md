# Top Fire 5 - አዲስ ዲዛይን + እውነተኛ ውርርድ (slot_08)

ዲዛይን: `top-fire-5` demo (አስተናጋጇ፣ የሚነድ ርዕስ፣ ወርቃማ መብራት ፍሬም ያለው 5x3 ሪል፣ 4 የሽልማት ሰሌዳዎች፣ Your Balance / Free Spins ሰሌዳዎች፣ Recent Winners፣ Spin / Auto Play / Max Bet / Exit) እንደተላከው ነው የተቀመጠው። በ`topfire5/` ውስጥ በተለየ same-origin frame ይሰራል (Royal Coin 5 / Royal Bags / Coin Hen 5 ጋር ተመሳሳይ ዘዴ)። ከሎቢ "Top Fire 5" (slot_08) ካርድ ይከፈታል።

እውነተኛ ውርርድ: እያንዳንዱ ስፒን ተራ የሰርቨር ዙር ነው `/games/slot_08/round/start` + `/action` (slot_math.py: 5x3፣ 10 መስመሮች፣ Wild፣ Scatter + 8 free spins x2)። ሪሎቹን፣ አሸናፊ መስመሮችን፣ free spins እና ክፍያን ሰርቨሩ ይወስናል፤ ዲዛይኑ የተመለሰውን ብቻ ይሳላል። ሂሳብ = እውነተኛ wallet።

ምልክቶች (ሰርቨር -> ስዕል): a ቼሪ, b ደወል, c BAR, d አልማዝ, e ቀይ 7 (ከፍተኛ), W wild = ዘውድ (ሪል 2-4 ብቻ), S scatter = ሳንቲሞች (3+ = free spins)። ዘውዱና ሳንቲሞቹ የdemo ስዕል ስላልነበራቸው ከRoyal Coin 5 ተመሳሳይ ዘይቤ ስዕሎች ተወስደዋል።

ከdemo የተቀየረው (ሐሰተኛ ወይም ሰርቨር የሌለው ስለነበር):
- የdemo የራሱ ራንደም ውጤት (`ADAPTER.spin/evaluate`)፣ የናሙና paytable፣ ሐሰተኛ ሂሳብ (2,450)፣ "Demo balance" መልእክቶች፣ ሐሰተኛ Ranking ተወግደዋል።
- GRAND / MAJOR / MINOR / MINI ሐሰተኛ jackpot ሰሌዳዎች (ቁጥሮቹ በራሳቸው ይጨምሩ ነበር) -> የሰሌዳዎቹ ስሞች በ`plate.jpg` ላይ ተቀይረዋል (አቀማመጥና ቀለም አልተነካም): 5 SEVENS / 5 DIAMONDS / 5 COINS / FREE SPINS። ቁጥሮቹ = የሰርቨር paytable በአሁኑ bet። ተጫዋቹ እንደ ተራማጅ jackpot እንዳይረዳ ነው (እውነተኛ ገንዘብ ነው)።
- ሐሰተኛ Recent Winners (በየ7 ሰከንድ የሚጨመሩ ስሞች) -> እውነተኛ `/wins/recent`።
- Ranking -> leaderboard፣ "+" -> Wallet፣ Exit -> ሎቢ፣ ☰ = Paytable (የሰርቨር ሰንጠረዥ በአሁኑ bet) + History + Sound + Turbo + Wallet፣ Bonuses = free spins መግለጫ።
- Free spins በአንድ ዙር ውስጥ ናቸው፤ ተጨማሪ bet አይወሰድም፤ "Free Spins" ሰሌዳው የቀሩትን ይቆጥራል።
- Auto Play ቢበዛ 25 ስፒን ነው፤ ትልቅ አሸናፊነት (x20)፣ ሂሳብ ሲያንስ፣ ስህተት ሲፈጠር ወይም ገጹ ሲደበቅ ይቆማል። ስህተት ሲፈጠር ሂሳቡ ከሰርቨር ይስተካከላል።
- የ15 ደቂቃ "Time check" (ተጫዋቹን የሚያስታውስ) ተጨምሯል።
- ዲዛይኑ ምንም የራሱ ውጤት የለውም፤ በፈተና ተረጋግጧል።

ፋይሎች: `topfire5/` (index.html, style.css, game.js, assets/)፣ `kdm_topfire5.js` (ድልድይ)፣ `kdm_slot.js` (slot_08 hook)፣ `index.html` (script tag)፣ `kdm_mini_app.py` (public ፋይል ዝርዝር)፣ `topfire5_regression_test.py`፣ `topfire5_e2e_browser_test.py`፣ `tools_g8/tf_browser_check.py` + `tf_mock_host.html`።
ሂሳብ፣ RTP፣ house edge፣ wallet እና ክፍያ አልተነኩም (`slot_math.py`, `webapp_api.py`, `realtime_engine_v3.py` አልተቀየሩም)።

## ተፈትሿል
- `topfire5_regression_test.py` PASS: በእውነተኛ routes 600 ዙር፣ ድልድዩ የሚያሳያቸው መጠኖች = የሰርቨር ክፍያ (ልዩነት ≤ 0.02)፣ ገንዘብ በእያንዳንዱ ዙር ይጠበቃል፣ free spins በአንድ ዙር ውስጥ (11 ዙሮች)፣ ሁሉም ፋይሎችና ስዕሎች ይቀርባሉ፣ ዲዛይኑ ምንም የራሱ ውጤት የለውም።
- `topfire5_e2e_browser_test.py` PASS: እውነተኛ Flask ሰርቨር + እውነተኛ መተግበሪያ + እውነተኛ wallet በheadless Chromium፤ ከሎቢ (`slot_08`) ይከፈታል፣ 8 እውነተኛ ዙሮች፣ ከእያንዳንዱ ዙር በኋላ በስክሪኑ ላይ ያለው ሂሳብ = በdatabase ያለው wallet፣ stake አንድ ጊዜ ብቻ ይወሰዳል፣ Exit ሎቢ ይመልሳል፣ JS ስህተት የለም፣ ሁሉም ፋይሎች ይጫናሉ።
- `tools_g8/tf_browser_check.py` PASS (ስልክ 390x844 እና ሰፊ 1100x760) ከሙከራ host ጋር: ትክክለኛ bet ይላካል፣ ሪሎች የሰርቨሩን grid በትክክል ያሳያሉ፣ ሰሌዳዎቹ የሰርቨር paytable x bet ያሳያሉ፣ free spins ተጨማሪ bet አይወስዱም፣ ስህተት ሂሳቡን ይመልሳል፣ Max Bet / + / − / Auto Play / menu / paytable / አሰሳ ይሰራሉ።
- `royalcoin5_`፣ `coin_hen5_`፣ `royalbags_`፣ `fruit_fortune_regression_test.py` አሁንም PASS፤ `api_path_audit.py` UNMATCHED=0።
## አልተፈተነም
`release_self_check.py` ሙሉ ሩጫ (እባክዎ በራስዎ ማሽን ያሩጡት)፤ በእውነተኛ Telegram ላይ ስፒን (እዚህ Telegram የለም)፤ ድምጽ እና ንዝረት በስልክ፤ free spins በእውነተኛ ሰርቨር ላይ በአሳሽ (ብርቅ ስለሆነ በ8 ዙር አልመጣም፤ በሙከራ host እና በ600 ዙር ሰርቨር ፈተና ተፈትኗል)፤ Render/Docker build። በ390 ስፋት ስልክ ላይ ዲዛይኑ እንደ demo ወደ ጎን ይዞራል (landscape stage)። ከመልቀቅዎ በፊት በስልክ ጥቂት ስፒን ይሞክሩ።
