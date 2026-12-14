# Royal Bags - አዲስ ዲዛይን + እውነተኛ ውርርድ (slot_13)

ዲዛይን: `Lucky-Birr-Royal-Bags` demo (አስተናጋጇ፣ ቀይ/ሐምራዊ ከረጢቶች፣ የወርቅ ክፍል፣ የሚሽከረከሩ ሪሎች፣ ማርኬ መብራቶች፣ Recent Winners፣ 4 የሽልማት ሰሌዳዎች፣ chips፣ Auto Play፣ Max Bet፣ Spin) በ`royalbags/` ውስጥ በተለየ same-origin frame ይሰራል (Fruit Fortune / Book of Dunes ጋር ተመሳሳይ ዘዴ)። ከሎቢ "Royal Bags" (slot_13) ካርድ ይከፈታል።

እውነተኛ ውርርድ: እያንዳንዱ ስፒን ተራ የሰርቨር ዙር ነው `/games/slot_13/round/start` + `/action` (slot_math.py: 5x3፣ 10 መስመሮች፣ Wild፣ Scatter + 8 free spins x2)። ሪሎቹን፣ አሸናፊ መስመሮችን፣ free spins እና ክፍያን ሰርቨሩ ይወስናል፤ ዲዛይኑ የተመለሰውን ብቻ ይሳላል። ሂሳብ = እውነተኛ wallet።

ምልክቶች (ሰርቨር -> ስዕል): a አረንጓዴ ከረጢት, b ሐምራዊ ከረጢት, c ሳንቲሞች, d አልማዝ, e ቀይ 7 (ከፍተኛ), W wild = ቀይ ከረጢት (ሪል 2-4 ብቻ), S scatter = ዘውድ (3+ = free spins)። ሰርቨሩ 5 ምልክት + W + S ብቻ ስላለው የ"bar" ምልክት በሪሎች ላይ አይውልም።

ከdemo የተቀየረው (ሐሰተኛ ወይም ሰርቨር የሌለው ስለነበር):
- የdemo የራሱ ራንደም ሪሎች፣ 5 መስመሮች፣ የናሙና paytable፣ localStorage ሂሳብ (2,450)፣ "Reset balance"፣ ነጻ Hourly/Daily/Welcome bonus እና የውሸት Ranking ተወግደዋል።
- GRAND/MAJOR/MINOR/MINI ሐሰተኛ jackpot ሰሌዳዎች -> የሰርቨር paytable በአሁኑ bet: 5 SEVENS፣ 5 DIAMONDS፣ 5 CROWNS፣ FREE SPINS (ጠቅ = paytable)።
- "Pick a Royal Bag" ቦነስ እና "7 አሸናፊ ተከታታይ = +5 free spins" ተወግደዋል (በሰርቨር ሒሳብ ውስጥ የሉም፤ በውሸት ገንዘብ መስጠት አይቻልም)። ዘውድ 3+ = የሰርቨሩ 8 free spins x2 (በአንድ ዙር ውስጥ፣ ተጨማሪ ውርርድ አይወሰድም)። STREAK ቆጣሪ የአሸናፊ ዙሮች ቆጠራ ብቻ ነው (ሽልማት የለውም)።
- Recent Winners = እውነተኛ `/wins/recent`። Ranking -> leaderboard። Bonuses = free spins መግለጫ። "+" -> Wallet። አዲስ "Lobby" ቁልፍ እና ☰ ምናሌ (Paytable / How to play / Fullscreen / Wallet / Back)።
- Auto Play ቢበዛ 25 ስፒን ነው፤ ሂሳብ ሲያንስ፣ ስህተት ሲፈጠር ወይም ገጹ ሲደበቅ ይቆማል። ስህተት ሲፈጠር ሂሳቡ ከሰርቨር ይስተካከላል።

ፋይሎች: `royalbags/` (index.html + assets/*.webp)፣ `kdm_royalbags.js` (ድልድይ)፣ `kdm_slot.js` (slot_13 hook)፣ `index.html` (script tag)፣ `kdm_mini_app.py` (public ፋይል ዝርዝር)፣ `royalbags_regression_test.py`፣ `tools_g8/rb_browser_check.py` + `rb_mock_host.html`።
ሂሳብ፣ RTP፣ house edge፣ wallet እና ክፍያ አልተነኩም (`slot_math.py`, `webapp_api.py`, `realtime_engine_v3.py` አልተቀየሩም)።

## ተፈትሿል
- `royalbags_regression_test.py` PASS: በእውነተኛ routes 600 ዙር፣ ድልድዩ የሚያሳያቸው መጠኖች (መስመር + scatter + free spins) = የሰርቨር ክፍያ (ልዩነት ≤ 0.01)፣ ገንዘብ በእያንዳንዱ ዙር ይጠበቃል፣ free spins በአንድ ዙር ውስጥ (15 ዙሮች)።
- በheadless Chromium (landscape + portrait) ከሙከራ host ጋር: ትክክለኛ bet ይላካል፣ ሪሎች የሰርቨሩን grid በትክክል ያሳያሉ፣ free spins ተጨማሪ bet አይወስዱም፣ ስህተት ሂሳቡን ይመልሳል፣ paytable/menu/Back ይሰራሉ፣ JS ስህተት የለም። `fruit_fortune_regression_test.py` አሁንም PASS። `release_self_check.py` በ280 ሰከንድ ገደብ ውስጥ አላለቀም (348 PASS፣ አንድም FAIL የለም፤ ግን የመጨረሻው SELF_CHECK=PASS መስመር አልደረሰም)።
## አልተፈተነም
`release_self_check.py` ሙሉ ሩጫ እስከ መጨረሻ (እባክዎ በራስዎ ማሽን ያሩጡት)፤ በእውነተኛ Telegram/ሰርቨር ላይ ስፒን (እዚህ ሰርቨር የለም)፣ Render/Docker build። ከመልቀቅዎ በፊት በስልክ ጥቂት ስፒን ይሞክሩ።

## ዙር 2: አዲሱ `lucky-birr-bags` ዲዛይን (plate ዳራ) + እውነተኛ ውርርድ
- አዲሱ demo ዳራ (`assets/plate.webp`፣ አስተናጋጇ + ከረጢቶች + ወርቅ በአንድ ምስል)፣ አዲስ አቀማመጥ (Winners/jackpot ሰሌዳ/machine/bet panel)፣ glint ብልጭታዎች እና ተንቀሳቃሽ parallax ወደ `royalbags/index.html` ገብተዋል። የድሮው canvas vault እና የተለዩ ከረጢት ንብርብሮች (bag_purple/bag_red) ተወግደዋል።
- እውነተኛ ውርርድ አልተቀየረም: ሁሉም ስፒን የ`/games/slot_13/round/start` + `/action` ሰርቨር ዙር ነው (`kdm_royalbags.js` ድልድይ)። ሪሎች፣ አሸናፊ መስመሮች፣ free spins፣ ክፍያ እና ሂሳብ የሰርቨሩ ናቸው።
- ከdemo ያልገቡ (ሐሰተኛ ስለሆኑ): localStorage ሂሳብ፣ ራንደም ሪሎች፣ ሐሰተኛ GRAND/MAJOR/MINOR/MINI jackpot፣ "Pick a Bag" ቦነስ፣ "7 ተከታታይ = +5 free spins"፣ ነጻ Hourly/Daily/Welcome ቦነስ፣ የውሸት Ranking። ሰሌዳዎቹ የሰርቨሩን paytable ያሳያሉ (5 SEVENS / 5 DIAMONDS / 5 CROWNS / FREE SPINS)። "bar" ምልክት በሰርቨር ሒሳብ ውስጥ ስለሌለ በሪሎች ላይ አይውልም።
- ፋይሎች: `royalbags/index.html`፣ `royalbags/assets/plate.webp` + `s_bar.webp` (አዲስ)፣ `kdm_mini_app.py` (whitelist)፣ `index.html` (cache v=20261201)።
## ተፈትሿል
`royalbags_regression_test.py` 0 FAIL (600 እውነተኛ ዙሮች፣ ገንዘብ ይጠበቃል)፤ `tools_g8/rb_browser_check.py` landscape + portrait ሁሉም OK፣ JS ስህተት የለም።
## አልተፈተነም
በእውነተኛ Telegram/ሰርቨር ላይ ስፒን፣ Render/Docker build፣ ሙሉ `release_self_check.py`።
