# Safari King - አዲስ ዲዛይን + እውነተኛ ውርርድ (slot_09)

ዲዛይን: `lucky-birr-safari-king` demo (አንበሳው፣ Recent Winners፣ JACKPOT ሰሌዳ፣ 5x3 ሪል ከመብራት ጋር፣ Your Balance / Free Spins፣ Bet Amount፣ Spin / Auto Play / Max Bet / Exit) በ`safariking/` ውስጥ በተለየ same-origin frame ይሰራል (Royal Coin 5 / Mather Hen ጋር ተመሳሳይ ዘዴ)። ከሎቢ "Safari King" (slot_09) ካርድ ይከፈታል። የሎቢው ሽፋን ስዕል አልተነካም።

እውነተኛ ውርርድ: እያንዳንዱ ስፒን የሰርቨር ዙር ነው `/games/slot_09/round/start` + `/action` (slot_math.py: 5x3፣ 10 መስመሮች፣ Wild፣ Scatter + 8 free spins x2)። ሪሎቹን፣ አሸናፊ መስመሮችን፣ free spins እና ክፍያን ሰርቨሩ ይወስናል፤ ዲዛይኑ የተመለሰውን ብቻ ይሳላል። ሂሳብ = እውነተኛ wallet።

ምልክቶች (ሰርቨር -> ስዕል): a ዜብራ, b ቀጭኔ, c አውራሪስ, d ዝሆን, e SEVEN (ከፍተኛ), W wild = አንበሳ (ሪል 2-4 ብቻ), S scatter = ዘውድ (3+ = free spins)። Diamond, BAR, ዛፍ የሚታዩት ሪሎች እየተሽከረከሩ ሳሉ ብቻ ነው (ሰርቨሩ እነዚህ ምልክቶች የሉትም)።

ከdemo የተቀየረው (ሐሰተኛ ወይም ሰርቨር የሌለው ስለነበር):
- demo የራሱ ራንደም ውጤት፣ 5 መስመር፣ የራሱ paytable፣ ሎካል ሂሳብ (2,450)፣ "+" demo credit (+1,000)፣ "Daily bonus" መቀበያ፣ የውሸት Ranking፣ የውሸት አሸናፊዎች ("Player123"፣ "Winner12"...) ተወግደዋል።
- በራሱ የሚጨምር ሐሰተኛ JACKPOT ቁጥር (100,000+) -> JACKPOT ሰሌዳ = የሰርቨር ከፍተኛ ሽልማት (5 SEVENS) x አሁን ያለው bet። 5 SEVENS ሲመጣ "JACKPOT" ማሳያ ይታያል።
- "5 አንበሶች = jackpot" እና 3/4/5 ዘውድ = 8/12/20 free spins የሰርቨር ህግ አይደለም -> ሰርቨሩ እንደሚለው: 3+ ዘውድ = 8 free spins, ሁሉም መስመር አሸናፊነት x2።
- Max Bet ከዚህ በኋላ ወዲያውኑ አይሽከረከርም (bet ብቻ ያስቀምጣል) - በስህተት ትልቅ ገንዘብ እንዳይወራረድ። ሪሎቹን መንካት ስፒን አይጀምርም፤ Spin ቁልፍ / Space ብቻ።
- "+" -> Wallet, Ranking -> leaderboard, Home/Exit -> ሎቢ, Recent Winners = እውነተኛ `/wins/recent`, Bonuses = የሰርቨር free spins መግለጫ, Menu = Sound / Turbo / Time check / Paytable (የሰርቨር ሰንጠረዥ x bet) / History / Wallet / ሎቢ።
- Auto Play ቢበዛ 25 ስፒን ነው (5 / 10 / 25)፤ ትልቅ አሸናፊነት (>= 20x)፣ ሂሳብ ሲያንስ፣ ስህተት ሲፈጠር ወይም ገጹ ሲደበቅ ይቆማል። ስህተት ሲፈጠር ሂሳቡ ከሰርቨር ይስተካከላል።
- የ15 ደቂቃ "Time check" (ተጫዋቹን የሚያስታውስ) እንደ ሌሎቹ አዳዲስ ጨዋታዎች አለ።
- የdemo ስህተት: በትልቅ አሸናፊነት ጊዜ HUD እንዲደበዝዝ የሚደረገው CSS ደንብ የተሳሳተ ቦታ ይሰጥ ነበር -> ተስተካክሏል (ቁጥሮቹ ብቻ ይደበዝዛሉ)።

ፋይሎች: `safariking/` (index.html, style.css, game.js, assets/)፣ `kdm_safariking.js` (ድልድይ)፣ `kdm_slot.js` (slot_09 hook)፣ `index.html` (script tag)፣ `kdm_mini_app.py` (public ፋይል ዝርዝር)፣ `safariking_regression_test.py`፣ `safariking_e2e_browser_test.py`፣ `tools_g8/sk_browser_check.py` + `sk_mock_host.html`።
ሂሳብ፣ RTP፣ house edge፣ wallet እና ክፍያ አልተነኩም (`slot_math.py`, `webapp_api.py`, `realtime_engine_v3.py` አልተቀየሩም)።

## ማስታወሻ
JACKPOT ሰሌዳው የሰርቨሩን ሰንጠረዥ x bet ያሳያል። ሰርቨሩ በአንድ ዙር የሚከፍለው ከ`MAX_ROUND_PAYOUT_ETB` መብለጥ አይችልም - በከፍተኛ bet ላይ ሰሌዳው ከዚህ ገደብ በላይ ሊያሳይ ይችላል (ሌሎቹ አዳዲስ slot ጨዋታዎችም እንዲሁ ናቸው)።

## ተፈትሿል
- `safariking_regression_test.py` PASS (75): በእውነተኛ routes 600 ዙር፣ ድልድዩ የሚያሳያቸው መጠኖች = የሰርቨር ክፍያ (ልዩነት <= 0.01)፣ ገንዘብ በእያንዳንዱ ዙር ይጠበቃል፣ free spins በአንድ ዙር ውስጥ፣ ዲዛይኑ ምንም የራሱ ውጤት የለውም፣ የፍሬሙ እና የድልድዩ ምልክት ካርታ አንድ ነው።
- `safariking_e2e_browser_test.py` PASS (31): እውነተኛ Flask ሰርቨር + እውነተኛ መተግበሪያ + እውነተኛ wallet በheadless Chromium፤ ከሎቢ `slot_09` ይከፈታል፣ 8 እውነተኛ ዙሮች፣ ከእያንዳንዱ ዙር በኋላ በስክሪኑ ላይ ያለው ሂሳብ = በdatabase ያለው wallet፣ stake አንድ ጊዜ ብቻ ይወሰዳል፣ Menu > ሎቢ ይሰራል፣ JS ስህተት የለም፣ ሁሉም ፋይሎች ይጫናሉ።
- `tools_g8/sk_browser_check.py` PASS (ሁለት ስክሪን መጠኖች: ስልክ 390x844 እና ሰፊ 1100x760) ከሙከራ host ጋር: ትክክለኛ bet ይላካል፣ ሪሎች የሰርቨሩን grid በትክክል ያሳያሉ፣ free spins ተጨማሪ bet አይወስዱም፣ የ Free Spins ቆጣሪ ይቀንሳል፣ ስህተት ሂሳቡን ይመልሳል፣ Stop / Auto Play / Max Bet / ሁሉም ቁልፎች / paytable / አሰሳ ይሰራሉ።
## አልተፈተነም
በእውነተኛ Telegram ላይ ስፒን (እዚህ Telegram የለም)፤ ድምጽ እና ንዝረት በስልክ፤ Render/Docker build፤ `release_self_check.py` ሙሉ ሩጫ (እባክዎ በራስዎ ማሽን ያሩጡት)። ከመልቀቅዎ በፊት በስልክ ጥቂት ስፒን ይሞክሩ።
