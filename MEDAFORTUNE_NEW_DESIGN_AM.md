# Meda Fortune (ሜዳ ፎርቹን) - አዲስ ዲዛይን + እውነተኛ ውርርድ (slot_22)

ዲዛይን: `meda-fortune` demo (ሴቲቱ ጀግና፣ የሚያበራ ወርቃማ "MeDa ForTun" ርዕስ፣ ባለ ወርቅ ድስት፣ 5x3 ሪል፣ 4 የሽልማት ሰሌዳዎች፣ Recent Winners፣ ቺፖች 1/5/10/50/100፣ Spin / Auto Play / Max Bet) እንደተላከው ነው የተቀመጠው። መላው መድረክ በአንድ canvas ላይ ነው የሚሳለው፤ ያው ኮድና ስዕሎች ናቸው። በ`medafortune/` ውስጥ በተለየ same-origin frame ይሰራል (Top Fire 5 / Thunder Olympus ጋር ተመሳሳይ ዘዴ)። ከሎቢ "ሜዳ ፎርቹን" (slot_22) ካርድ ይከፈታል።

እውነተኛ ውርርድ: እያንዳንዱ ስፒን ተራ የሰርቨር ዙር ነው `/games/slot_22/round/start` + `/action` (slot_math.py: 5x3፣ 10 መስመሮች፣ Wild፣ Scatter + 8 free spins x2)። ሪሎቹን፣ አሸናፊ መስመሮችን፣ free spins እና ክፍያን ሰርቨሩ ይወስናል፤ ዲዛይኑ የተመለሰውን ብቻ ይሳላል። ሂሳብ = እውነተኛ wallet።

ምልክቶች (ሰርቨር -> ስዕል): a ቼሪ, b ክሎቨር, c ደወል, d BAR, e ቀይ 7 (ከፍተኛ), W wild = ወርቅ ድስት "WILD" (ሪል 2-4 ብቻ), S scatter = ወርቅ ሳንቲም (3+ = free spins)። ሳንቲሙ በdemo ውስጥ ከሚበሩት ሳንቲሞች ስዕል (coin1) ተወስዶ ጠርዙ ተጽዶ ተሳድጓል (`assets/coin.png`)፤ demo ለscatter የራሱ ምልክት አልነበረውም።

ከdemo የተቀየረው (ሰርቨር የሌለው ወይም ሐሰተኛ ስለነበር):
- የdemo የራሱ ራንደም ውጤት (`ADAPTER.spin/evaluate`)፣ የናሙና paytable (5 መስመሮች)፣ ሐሰተኛ ሂሳብ (2,450)፣ "Demo balance" መልእክቶች፣ ሐሰተኛ Ranking፣ `telegram.org` script ተወግደዋል (ሰርቨሩ 10 መስመሮች ነው የሚጠቀመው)።
- **GRAND / MAJOR / MINOR / MINI** ሐሰተኛ jackpot ሰሌዳዎች (ቁጥሮቹ በራሳቸው ይጨምሩ ነበር) -> ሰሌዳዎቹ (ቀለምና አቀማመጥ ሳይነኩ) የእውነተኛውን የሰርቨር paytable ያሳያሉ: **5 SEVENS / 5 BARS / 5 COINS / FREE SPINS**። ቁጥሮቹ = የሰርቨር ክፍያ በአሁኑ bet። ተጫዋቹ እንደ ተራማጅ jackpot እንዳይረዳ ነው (እውነተኛ ገንዘብ ነው)። ሰሌዳው የሚያበራው በእውነት ያ ውጤት ሲገኝ ብቻ ነው (5 ሰባት፣ 5 BAR፣ 5 ሳንቲም፣ free spins ሲጀምር)፤ ቀደም ሲል በትልቅ አሸናፊነት ራንደም ሰሌዳ ያበራ ነበር።
- Free spins: ሰርቨሩ ሁልጊዜ 8 ይሰጣል፣ ድሎች x2፣ ተጨማሪ bet አይወሰድም። የቀሩት ቁጥር በ"FREE SPINS" ሰሌዳ ላይ ይታያል ("3 LEFT · ×2")፤ ሲያልቅ ወደ "8 · ×2" ይመለሳል።
- ሐሰተኛ Recent Winners (በየ7 ሰከንድ የሚጨመሩ ስሞች) -> እውነተኛ `/wins/recent`። ዝርዝሩ ባዶ ከሆነ "No big wins yet" ይታያል። ስም በላይ መጠን ከታች ሆኖ ረጅም ስም አይጠቀለልም።
- "+" -> Wallet፣ Ranking -> leaderboard፣ ☰ ምናሌ = Turbo + 15 ደቂቃ Time check + Paytable (የሰርቨር ሰንጠረዥ በአሁኑ bet) + History + Wallet + Back to lobby፣ Bonuses = free spins መግለጫ።
- ቺፖች (1/5/10/50/100) እና Max Bet በእውነተኛ ሰርቨር bet ደረጃዎች ብቻ ይሰራሉ፤ ሰርቨሩ የማይፈቅደውን ቺፕ ደብዛዛ ይሆናል። ስፒን ወይም Auto Play እየሰራ ሲሆን bet ሊቀየር አይችልም።
- Auto Play ቢበዛ 25 ስፒን (5/10/25 ምርጫ)፤ በትልቅ አሸናፊነት (x20)፣ ሂሳብ ሲያንስ፣ ስህተት ሲፈጠር ወይም ገጹ ሲደበቅ ይቆማል። ስህተት ሲፈጠር ሂሳቡ ከሰርቨር ይስተካከላል።
- የሪል አካባቢን መንካት ስፒኑ እየተሽከረከረ ሲሆን በፍጥነት ብቻ ያቆማል (በስህተት በእውነተኛ ገንዘብ አዲስ ስፒን እንዳይጀምር)።
- ጽሁፍ (ሂሳብ፣ ሰሌዳዎች) በቦታው ውስጥ እንዲገባ በራሱ ይጠባል። Spin ቁልፍ ጽሁፍ በጠባብ ፊደል ስልኮች እንዳይቆረጥ ከ66 ወደ 60 ፒክሰል ተቀንሷል (ሌላ የዲዛይን ለውጥ የለም)።
- ዲዛይኑ ምንም የራሱ ውጤት የለውም፤ በፈተና ተረጋግጧል።

ፋይሎች: `medafortune/` (index.html, style.css, game.js, assets/)፣ `kdm_medafortune.js` (ድልድይ)፣ `kdm_slot.js` (slot_22 hook)፣ `index.html` (script tag)፣ `kdm_mini_app.py` (public ፋይል ዝርዝር)፣ `medafortune_regression_test.py`፣ `medafortune_e2e_browser_test.py`፣ `tools_g8/mf_browser_check.py` + `mf_mock_host.html`።
ሂሳብ፣ RTP፣ house edge፣ wallet እና ክፍያ አልተነኩም (`slot_math.py`, `webapp_api.py`, `realtime_engine_v3.py` አልተቀየሩም፤ ከተላከው ዚፕ ጋር ተነጻጽሯል)።

## ተፈትሿል
- `medafortune_regression_test.py` PASS (59): በእውነተኛ routes 600 ዙር፣ ድልድዩ የሚያሳያቸው መጠኖች = የሰርቨር ክፍያ (ልዩነት ≤ 0.02)፣ ገንዘብ በእያንዳንዱ ዙር ይጠበቃል፣ free spins በአንድ ዙር ውስጥ (9 ዙሮች)፣ ሁሉም ፋይሎችና ስዕሎች ይቀርባሉ፣ ዲዛይኑ ምንም የራሱ ውጤት የለውም፣ የdemo ቅሪት የለም።
- `medafortune_e2e_browser_test.py` PASS (28): እውነተኛ Flask ሰርቨር + እውነተኛ መተግበሪያ + እውነተኛ wallet በheadless Chromium፤ ከሎቢ (`slot_22`) ይከፈታል፣ 8 እውነተኛ ዙሮች (5 አሸናፊ)፣ ከእያንዳንዱ ዙር በኋላ በስክሪኑ ያለው ሂሳብ = በdatabase ያለው wallet፣ stake አንድ ጊዜ ብቻ ይወሰዳል፣ ምናሌ > Back to lobby ሎቢ ይመልሳል፣ JS ስህተት የለም፣ ሁሉም ፋይሎች ይጫናሉ።
- `tools_g8/mf_browser_check.py` PASS (58፣ ስልክ 390x844 እና ሰፊ 1100x760) ከሙከራ host ጋር: ትክክለኛ bet ይላካል፣ ሪሎች የሰርቨሩን grid በትክክል ያሳያሉ፣ ሰሌዳዎቹ የሰርቨር paytable x bet ያሳያሉ (GRAND/MAJOR/MINOR/MINI እና demo ጽሁፍ የለም)፣ free spins ተጨማሪ bet አይወስዱም፣ ስህተት ሂሳቡን ይመልሳል፣ Max Bet / + / − / ቺፖች / Auto Play / ምናሌ / paytable / አሰሳ ይሰራሉ።
- `topfire5_`፣ `olympus_`፣ `streak777_`፣ `coin_hen5_`፣ `royalcoin5_regression_test.py` አሁንም PASS፤ `api_path_audit.py` UNMATCHED=0።
## አልተፈተነም
`release_self_check.py` ሙሉ ሩጫ (በራስዎ ማሽን ያሩጡት)፤ በእውነተኛ Telegram ላይ ስፒን (እዚህ Telegram የለም)፤ ድምጽ እና ንዝረት በስልክ፤ free spins በእውነተኛ ሰርቨር ላይ በአሳሽ (ብርቅ ስለሆነ በ8 ዙር አልመጣም፤ በሙከራ host እና በ600 ዙር ሰርቨር ፈተና ተፈትኗል)፤ Render/Docker build። በ390 ስፋት ስልክ ላይ ዲዛይኑ እንደ demo ወደ ጎን ይዞራል (landscape stage)። Scatter ሳንቲም ከdemo ስዕል የተሰራ ስለሆነ በትልቅ ስክሪን ትንሽ ለስላሳ ሊመስል ይችላል። ከመልቀቅዎ በፊት በስልክ ጥቂት ስፒን ይሞክሩ።
