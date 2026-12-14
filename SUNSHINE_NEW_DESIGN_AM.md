# Sunshine Fruits - ዲዛይኑ እንደነበረ + እውነተኛ ውርርድ (slot_15)

ዲዛይን: `sunshine-fruits` demo (ፀሐይዋ፣ ልጅቷ፣ ወርቃማ ርዕስ፣ የሚሽከረከሩ ሪሎች፣ ማርኬ መብራቶች፣ Recent Winners፣ 4 የሽልማት ሰሌዳዎች፣ chips፣ Auto Play፣ Max Bet፣ Spin) በ`sunshine/` ውስጥ በተለየ same-origin frame ይሰራል (Royal Bags / Olympus ጋር ተመሳሳይ ዘዴ)። ከሎቢ \"Sunshine Fruits\" (slot_15) ካርድ ይከፈታል። ስዕሎቹ፣ አኒሜሽኑና አቀማመጡ አልተነኩም።

እውነተኛ ውርርድ: እያንዳንዱ ስፒን ተራ የሰርቨር ዙር ነው `/games/slot_15/round/start` + `/action` (slot_math.py: 5x3፣ 10 መስመሮች፣ Wild፣ Scatter + 8 free spins x2)። ሪሎቹን፣ አሸናፊ መስመሮችን፣ free spins እና ክፍያን ሰርቨሩ ይወስናል፤ ዲዛይኑ የተመለሰውን ብቻ ይሳላል። ሂሳብ = እውነተኛ wallet።

ምልክቶች (ሰርቨር -> ስዕል): a ቼሪ, b ብርቱካን, c ወይን, d ሐብሐብ, e ቀይ 7 (ከፍተኛ), W wild = ዶሮዋ (ሪል 2-4 ብቻ), S scatter = ደወል (3+ = free spins)። ሎሚ ሰርቨሩ ስለማያውቀው በሚሽከረከሩ ሪሎች ላይ ለማደብዘዣ ብቻ ይታያል።

ከdemo የተቀየረው (ሐሰተኛ ወይም ሰርቨር የሌለው ስለነበር):
- የdemo ራንደም ሪሎች፣ 5 መስመሮች፣ የናሙና paytable፣ ሐሰተኛ ሂሳብ (2,450) ተወግደዋል። ሂሳብ፣ ውጤት፣ ክፍያ ሁሉ ከሰርቨር ነው።
- GRAND/MAJOR/MINOR/MINI ሐሰተኛ jackpot ሰሌዳዎች (በራሳቸው ይጨምሩ ነበር) -> የሰርቨር paytable በአሁኑ bet: 5 SEVENS፣ 5 MELONS፣ 5 GRAPES፣ FREE SPINS (ጠቅ = paytable)።
- ሐሰተኛ Recent Winners -> እውነተኛ `/wins/recent` (ባዶ ከሆነ \"No big wins yet\")። ስሞች ደህንነታቸው ተጠብቆ ይታያሉ።
- ሐሰተኛ Ranking -> የሎቢ leaderboard። Bonuses = free spins መግለጫ። \"+\" -> Wallet። አዲስ ☰ ምናሌ (Paytable / How to play / Fullscreen / Wallet / Back to lobby)።
- Free spins: ሰርቨሩ 8 ይሰጣል፣ ድሎች x2፣ ተጨማሪ bet አይወሰድም፤ ማያው \"FREE SPIN n / 8\" ያሳያል።
- Bet = የሰርቨሩ ደረጃዎች (min/max stake ይከበራል)። Max Bet = ሂሳብዎ የሚፈቅደው ከፍተኛ bet። Auto Play ቢበዛ 25 ስፒን፤ ሂሳብ ሲያንስ፣ ስህተት ሲፈጠር ወይም ገጹ ሲደበቅ ይቆማል። ስህተት ሲፈጠር ሂሳቡ ከሰርቨር ይስተካከላል። ስፒኑ እየተሽከረከረ ሲነካ በፍጥነት ብቻ ያቆማል (አዲስ ውርርድ አይጀምርም)።
- የtelegram.org ውጫዊ script ተወግዷል (Caddy CSP)፤ Telegram ከሎቢው ይወሰዳል። በምናሌው ውስጥ inline onclick የለም።

ፋይሎች: `sunshine/` (index.html, style.css, game.js, assets/)፣ `kdm_sunshine.js` (ድልድይ)፣ `kdm_slot.js` (slot_15 hook)፣ `index.html` (script tag)፣ `kdm_mini_app.py` (public ፋይል ዝርዝር)፣ `sunshine_regression_test.py`፣ `tools_g8/ss_browser_check.py` + `ss_mock_host.html`።
ሂሳብ፣ RTP፣ house edge፣ wallet እና ክፍያ አልተነኩም (`slot_math.py`, `webapp_api.py`, `realtime_engine_v3.py` አልተቀየሩም)።

## ተፈትሿል
- `sunshine_regression_test.py` PASS: በእውነተኛ routes 600 ዙር፣ ድልድዩ የሚያሳያቸው መጠኖች = የሰርቨር ክፍያ (ልዩነት 0.01)፣ ገንዘብ በእያንዳንዱ ዙር ይጠበቃል፣ free spins በአንድ ዙር ውስጥ (11 ዙሮች)፣ ሁሉም ፋይሎችና ስዕሎች ይቀርባሉ፣ ዲዛይኑ ምንም የራሱ ውጤት የለውም።
- `tools_g8/ss_browser_check.py` PASS (46፣ ስልክ 390x844 እና ሰፊ 1100x760) በheadless Chromium ከሙከራ host ጋር: ትክክለኛ bet ይላካል፣ ሪሎች የሰርቨሩን grid ያሳያሉ፣ ድል = የሰርቨር መጠን፣ free spins አንድ stake ብቻ፣ ስህተት ሂሳቡን ይመልሳል፣ chips / + / − / Max / Auto / ምናሌ / paytable / Wallet / Ranking / Back ይሰራሉ፣ JS ስህተት የለም።
- `olympus_`, `royalbags_`, `fruit_fortune_regression_test.py` አሁንም PASS፤ `api_path_audit.py` UNMATCHED=0።
## አልተፈተነም
`release_self_check.py` ሙሉ ሩጫ (በራስዎ ማሽን ያሩጡት)፤ በእውነተኛ Telegram/ሰርቨር ላይ ስፒን፤ ድምጽ እና ንዝረት በስልክ፤ Render/Docker build። ከመልቀቅዎ በፊት በስልክ ጥቂት ስፒን ይሞክሩ።
