# Royal Crown - ዲዛይኑ እንደነበረ + እውነተኛ ውርርድ (slot_11)

ዲዛይን: `lucky-birr-royal-crown` demo (ንጉሱ፣ ወርቃማ ርዕስ፣ 5 ሪል ከማርኬ መብራት ጋር፣ Recent Winners፣ 4 የሽልማት ሰሌዳዎች፣ chips 1/5/10/50/100፣ Bet Amount፣ Auto Play፣ Max Bet፣ Spin) በ`royalcrown/` ውስጥ በተለየ same-origin frame ይሰራል (Safari King / Mather Hen ጋር ተመሳሳይ ዘዴ)። ከሎቢ "Royal Crown" (slot_11) ካርድ ይከፈታል። ስዕሎቹ፣ አኒሜሽኑና አቀማመጡ አልተነኩም።

እውነተኛ ውርርድ: እያንዳንዱ ስፒን የሰርቨር ዙር ነው `/games/slot_11/round/start` + `/action` (slot_math.py: 5x3፣ 10 መስመሮች፣ Wild፣ Scatter + 8 free spins x2)። ሪሎቹን፣ አሸናፊ መስመሮችን፣ free spins እና ክፍያን ሰርቨሩ ይወስናል፤ ዲዛይኑ የተመለሰውን ብቻ ይሳላል። ሂሳብ = እውነተኛ wallet።

ምልክቶች (ሰርቨር -> ስዕል): a ቼሪ, b ሐብሐብ, c ደወል, d BAR, e ቀይ 7 (ከፍተኛ), W wild = አልማዝ (ሪል 2-4 ብቻ), S scatter = ዘውድ (3+ = free spins)። ወይን እና ፕለም ሰርቨሩ ስለማያውቃቸው በሚሽከረከሩ ሪሎች ላይ ለማደብዘዣ ብቻ ይታያሉ።

ከdemo የተቀየረው (ሐሰተኛ ወይም ሰርቨር የሌለው ስለነበር):
- የdemo ራንደም ውጤት፣ 5 መስመር፣ የራሱ paytable፣ ሎካል ሂሳብ (2,450)፣ "+" demo credit፣ "Daily bonus"፣ የውሸት Ranking፣ የውሸት አሸናፊዎች ተወግደዋል።
- GRAND/MAJOR/MINOR/MINI ሐሰተኛ jackpot ሰሌዳዎች (ቁጥሮቹ በራሳቸው ይጨምሩ ነበር) -> ሰሌዳዎቹ የሰርቨሩን paytable x አሁን ያለው bet ያሳያሉ: 5 SEVENS / 5 BARS / 5 BELLS / FREE SPINS። የሰሌዳ ስሞቹ በcanvas ላይ በተመሳሳይ ቅርጽና ቀለም ተተክተዋል (`plate.jpg` ራሱ አልተነካም)። ተጫዋቹ እንደ ተራማጅ jackpot እንዳይረዳ ነው (እውነተኛ ገንዘብ ነው)።
- Recent Winners = እውነተኛ `/wins/recent` (ባዶ ከሆነ "No big wins yet")።
- "+" -> Wallet, Ranking -> leaderboard, Bonuses = የሰርቨር free spins መግለጫ, Menu (☰) = Sound / Turbo / Time check / Paytable / History / Wallet / ሎቢ።
- Chips (1/5/10/50/100) bet ያስቀምጣሉ እንጂ አይሽከረከሩም፤ የሰርቨሩ min/max የማይፈቅደው chip መልእክት ያሳያል። Bet -/+ = የሰርቨር ደረጃዎች።
- Max Bet ከዚህ በኋላ ወዲያውኑ አይሽከረከርም (bet ብቻ ያስቀምጣል)። ሪሎቹን መንካት ስፒን አይጀምርም፤ Spin ቁልፍ / Space ብቻ።
- Auto Play ቢበዛ 25 ስፒን (5 / 10 / 25)፤ ትልቅ አሸናፊነት (>= 20x)፣ ሂሳብ ሲያንስ፣ ስህተት ሲፈጠር ወይም ገጹ ሲደበቅ ይቆማል። ስህተት ሲፈጠር ሂሳቡ ከሰርቨር ይስተካከላል።
- Free spins: ሰርቨሩ 8 ይሰጣል፣ ድሎች x2፣ ተጨማሪ bet አይወሰድም፤ ማያው "FREE SPINS LEFT n" ያሳያል።
- የ15 ደቂቃ "Time check" እንደ ሌሎቹ አዳዲስ ጨዋታዎች አለ። የtelegram.org ውጫዊ script ተወግዷል።

ፋይሎች: `royalcrown/` (index.html, style.css, game.js, assets/)፣ `kdm_royalcrown.js` (ድልድይ)፣ `kdm_slot.js` (slot_11 hook)፣ `index.html` (script tag)፣ `kdm_mini_app.py` (public ፋይል ዝርዝር)፣ `royalcrown_regression_test.py`፣ `royalcrown_e2e_browser_test.py`፣ `tools_g8/rcr_browser_check.py` + `rcr_mock_host.html`።
ሂሳብ፣ RTP፣ house edge፣ wallet እና ክፍያ አልተነኩም (`slot_math.py`, `webapp_api.py`, `realtime_engine_v3.py` byte-for-byte ተመሳሳይ ናቸው)።

## ማስታወሻ
ሰሌዳዎቹ የሰርቨሩን ሰንጠረዥ x bet ያሳያሉ። ሰርቨሩ በአንድ ዙር የሚከፍለው ከ`MAX_ROUND_PAYOUT_ETB` መብለጥ አይችልም - በከፍተኛ bet ላይ ሰሌዳው ከዚህ ገደብ በላይ ሊያሳይ ይችላል (ሌሎቹ አዳዲስ slot ጨዋታዎችም እንዲሁ ናቸው)።

## ተፈትሿል
- `royalcrown_regression_test.py` PASS: በእውነተኛ routes 600 ዙር፣ ድልድዩ የሚያሳያቸው መጠኖች = የሰርቨር ክፍያ (ልዩነት <= 0.01)፣ ገንዘብ በእያንዳንዱ ዙር ይጠበቃል፣ free spins በአንድ ዙር ውስጥ፣ ዲዛይኑ ምንም የራሱ ውጤት የለውም፣ የፍሬሙና የድልድዩ ምልክት ካርታ አንድ ነው።
- `royalcrown_e2e_browser_test.py` PASS (28): እውነተኛ Flask ሰርቨር + እውነተኛ መተግበሪያ + እውነተኛ wallet በheadless Chromium፤ ከሎቢ `slot_11` ይከፈታል፣ 8 እውነተኛ ዙሮች፣ ከእያንዳንዱ ዙር በኋላ በስክሪኑ ላይ ያለው ሂሳብ = በdatabase ያለው wallet፣ Menu > ሎቢ ይሰራል፣ JS ስህተት የለም፣ ሁሉም ፋይሎች ይጫናሉ።
- `tools_g8/rcr_browser_check.py` PASS (88፣ ስልክ 390x844 እና ሰፊ 1100x760) ከሙከራ host ጋር: ትክክለኛ bet ይላካል፣ ሪሎች የሰርቨሩን grid በትክክል ያሳያሉ፣ 4ቱ ሰሌዳዎች = የሰርቨር ሽልማት x bet፣ chips / − / + / Max / Auto / Stop / free spins / paytable / ምናሌ / Wallet / Ranking / ሎቢ ይሰራሉ፣ JS ስህተት የለም።
- `safariking_`, `sunshine_`, `streak777_`, `topfire5_`, `olympus_regression_test.py` አሁንም PASS፤ `api_path_audit.py` UNMATCHED=0።
## አልተፈተነም
በእውነተኛ Telegram ላይ ስፒን (እዚህ Telegram የለም)፤ ድምጽ እና ንዝረት በስልክ፤ Render/Docker build፤ `release_self_check.py` ሙሉ ሩጫ (እባክዎ በራስዎ ማሽን ያሩጡት)። ከመልቀቅዎ በፊት በስልክ ጥቂት ስፒን ይሞክሩ።
