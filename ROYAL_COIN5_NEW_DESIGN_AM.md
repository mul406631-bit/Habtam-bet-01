# Royal Coin 5 - አዲስ ዲዛይን + እውነተኛ ውርርድ (slot_16)

ዲዛይን: `lucky-birr-royal-coin-5` demo (ንጉሡ ባነር፣ 4 የሽልማት ሰሌዳዎች፣ ወርቃማ ፍሬም ያለው 5x3 ሪል፣ Last Win / Total Bet፣ Recent Winners፣ chips፣ Auto Play፣ Max Bet፣ Spin፣ ታችኛው ምናሌ) በ`royalcoin5/` ውስጥ በተለየ same-origin frame ይሰራል (Royal Bags / Coin Hen 5 ጋር ተመሳሳይ ዘዴ)። ከሎቢ "Royal Coins 5" (slot_16) ካርድ ይከፈታል።

እውነተኛ ውርርድ: እያንዳንዱ ስፒን ተራ የሰርቨር ዙር ነው `/games/slot_16/round/start` + `/action` (slot_math.py: 5x3፣ 10 መስመሮች፣ Wild፣ Scatter + 8 free spins x2)። ሪሎቹን፣ አሸናፊ መስመሮችን፣ free spins እና ክፍያን ሰርቨሩ ይወስናል፤ ዲዛይኑ የተመለሰውን ብቻ ይሳላል። ሂሳብ = እውነተኛ wallet።

ምልክቶች (ሰርቨር -> ስዕል): a ቼሪ, b ደወል, c BAR, d አልማዝ, e ቀይ 7 (ከፍተኛ), W wild = ዘውድ (ሪል 2-4 ብቻ), S scatter = ሳንቲሞች (3+ = free spins)።

ከdemo የተቀየረው (ሐሰተኛ ወይም ሰርቨር የሌለው ስለነበር):
- የdemo የራሱ ራንደም ውጤት (`makeGrid`/`evaluate`)፣ "Demo luck"፣ የናሙና paytable፣ localStorage ሂሳብ (2,450)፣ "Add 1,000 demo ETB"፣ የ"Daily bonus" መቀበያ እና የውሸት Ranking ተወግደዋል።
- GRAND/MAJOR/MINOR/MINI ሐሰተኛ jackpot ሰሌዳዎች (ቁጥሮቹ በራሳቸው ይጨምሩ ነበር) -> የሰርቨር paytable በአሁኑ bet: 5 SEVENS፣ 5 DIAMONDS፣ 5 COINS፣ FREE SPINS።
- ሐሰተኛ "712 online" እና የሐሰት አሸናፊዎች -> Recent Winners = እውነተኛ `/wins/recent`።
- Home / Games -> ሎቢ፣ Ranking -> leaderboard፣ "+" -> Wallet፣ አምሳያው -> profile፣ Game Info = የሰርቨሩ paytable በአሁኑ bet፣ Bonuses = free spins መግለጫ።
- Free spins በአንድ ዙር ውስጥ ናቸው፤ ተጨማሪ bet አይወሰድም፤ ባጅ "FREE SPINS n · x2" ይታያል።
- Auto Play ቢበዛ 25 ስፒን ነው፤ ትልቅ አሸናፊነት፣ ሂሳብ ሲያንስ፣ ስህተት ሲፈጠር ወይም ገጹ ሲደበቅ ይቆማል። ስህተት ሲፈጠር ሂሳቡ ከሰርቨር ይስተካከላል።
- የ15 ደቂቃ "Time check" (ተጫዋቹን የሚያስታውስ) እንዳለ ነው።

ፋይሎች: `royalcoin5/` (index.html, style.css, game.js, assets/)፣ `kdm_royalcoin5.js` (ድልድይ)፣ `kdm_slot.js` (slot_16 hook)፣ `index.html` (script tag)፣ `kdm_mini_app.py` (public ፋይል ዝርዝር)፣ `royalcoin5_regression_test.py`፣ `royalcoin5_e2e_browser_test.py`፣ `tools_g8/rc_browser_check.py` + `rc_mock_host.html`።
ሂሳብ፣ RTP፣ house edge፣ wallet እና ክፍያ አልተነኩም (`slot_math.py`, `webapp_api.py`, `realtime_engine_v3.py` አልተቀየሩም)።

## ተፈትሿል
- `royalcoin5_regression_test.py` PASS (45): በእውነተኛ routes 600 ዙር፣ ድልድዩ የሚያሳያቸው መጠኖች = የሰርቨር ክፍያ (ልዩነት ≤ 0.01)፣ ገንዘብ በእያንዳንዱ ዙር ይጠበቃል፣ free spins በአንድ ዙር ውስጥ (10 ዙሮች)፣ ዲዛይኑ ምንም የራሱ ውጤት የለውም።
- `royalcoin5_e2e_browser_test.py` PASS (28): እውነተኛ Flask ሰርቨር + እውነተኛ መተግበሪያ + እውነተኛ wallet በheadless Chromium፤ ከሎቢ ቁልፍ (`slot_16`) ይከፈታል፣ 8 እውነተኛ ዙሮች፣ ከእያንዳንዱ ዙር በኋላ በስክሪኑ ላይ ያለው ሂሳብ = በdatabase ያለው wallet፣ stake አንድ ጊዜ ብቻ ይወሰዳል፣ Home ሎቢ ይመልሳል፣ JS ስህተት የለም፣ ሁሉም ፋይሎች ይጫናሉ።
- `tools_g8/rc_browser_check.py` PASS (3 ስክሪን መጠኖች: 390x844፣ 360x640፣ 1100x760) ከሙከራ host ጋር: ትክክለኛ bet ይላካል፣ ሪሎች የሰርቨሩን grid በትክክል ያሳያሉ፣ free spins ተጨማሪ bet አይወስዱም፣ ስህተት ሂሳቡን ይመልሳል፣ Max Bet / chips / menu / paytable / አሰሳ ይሰራሉ።
- `coin_hen5_`፣ `royalbags_`፣ `fruit_fortune_regression_test.py` አሁንም PASS፤ `api_path_audit.py` UNMATCHED=0።
## አልተፈተነም
`release_self_check.py` ሙሉ ሩጫ (እባክዎ በራስዎ ማሽን ያሩጡት)፤ በእውነተኛ Telegram ላይ ስፒን (እዚህ Telegram የለም)፤ ድምጽ እና ንዝረት በስልክ፤ free spins በእውነተኛ ሰርቨር ላይ በአሳሽ (ብርቅ ስለሆነ በ8 ዙር አልመጣም፤ በሙከራ host እና በ600 ዙር ሰርቨር ፈተና ተፈትኗል)፤ Render/Docker build። ከመልቀቅዎ በፊት በስልክ ጥቂት ስፒን ይሞክሩ።
