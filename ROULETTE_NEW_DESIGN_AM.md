# Roulette (ሩሌት) - አዲስ ዲዛይን + እውነተኛ ውርርድ

ዲዛይን: `AddisRoulette` demo (Addis Casino፣ ቀይ ቀሚስ የለበሰችው ጀግና፣ ወርቃማ ROULETTE ርዕስ፣ ባለ ዘውድ ጎማ፣ አረንጓዴ ጠረጴዛ፣ ቺፖች 10/25/50/100/500፣ Game History፣ Clear / Remove / Rebet / SPIN) እንደተላከው ነው የተቀመጠው። ያው `plate.jpg` ስዕል፣ ያው ጎማ፣ ያው ጠረጴዛ፣ ያው አኒሜሽን። በ`roulette_stage/` ውስጥ በተለየ same-origin frame ይሰራል (Meda Fortune / Top Fire 5 ጋር ተመሳሳይ ዘዴ)። ከሎቢ "Roulette" ካርድ ይከፈታል፤ ስልክ ላይ እንደ demo ወደ ጎን ይዞራል።

እውነተኛ ውርርድ: እያንዳንዱ SPIN ተራ የሰርቨር ዙር ነው `/games/roulette/round/start` + `/action`። ቁጥሩን፣ ክፍያውን እና ሂሳቡን ሰርቨሩ ይወስናል፤ ጎማው ሰርቨሩ የመለሰውን ቁጥር ብቻ ያሳያል (ኳሱ በትክክል በዚያ ኪስ ላይ ያርፋል)። ጎማው እየዞረ ሳለ ስክሪኑ stake የተቀነሰበትን ሂሳብ ያሳያል፤ ጎማው ሲቆም እውነተኛው wallet ይታያል። "You won" = የሰርቨሩ ክፍያ (ሰርቨሩ በአሁኑ house edge ያሰላዋል)።

የሰርቨር ሞተር አልተነካም: American roulette (0 እና 00 = 38 ኪሶች)፣ **በአንድ ዙር አንድ ውርርድ ብቻ**፣ ቁጥር 36x / dozen እና column 3x / ሌሎች 2x (stake ጨምሮ)፣ 0 ወይም 00 ሲመጣ የውጭ ውርርዶች ይጠፋሉ። `webapp_api.py`, `new_games_math.py`, `realtime_engine_v3.py` ከተላከው ዚፕ ጋር ባይት በባይት አንድ ናቸው።

ከdemo የተቀየረው (ሰርቨሩ የሚፈልገው ወይም ሐሰተኛ ስለነበር):
- የdemo ራንደም ቁጥር (`Math.random`)፣ ሐሰተኛ ሂሳብ (1,250) እና "+" ሲጫን 1,000 የሚጨምረው ተወግዷል። "+" አሁን Wallet ይከፍታል።
- ጎማ: 37 ኪስ (አንድ 0) -> 38 ኪስ (0 እና 00፣ ሰርቨሩ የሚጠቀምበት American ቅደም ተከተል)። ጠረጴዛው ላይ ያለው አረንጓዴ የ"0" ክፍል በሁለት ተከፍሏል: ከላይ-ቀኝ **0**፣ ከታች-ግራ **00** (ያው አረንጓዴ፣ ያው ነጭ ፊደል)። ሰርቨሩ 00ን ይደግፋል፤ ያለዚያ 00 ሲመጣ የሚወራረድበት ቦታ አይኖርም ነበር።
- ብዙ ቦታ ላይ ውርርድ -> **በአንድ ዙር አንድ ቦታ**: ሌላ ቦታ ሲነኩ ቺፖቹ ወደዚያ ይዘዋወራሉ ("One bet per round · moved to ..."); በያው ቦታ ላይ መንካት ቺፕ ይጨምራል። Clear / Remove (የመጨረሻውን ቺፕ መመለስ) / Rebet (ያለፈውን ውርርድ መድገም) እንደበፊቱ ይሰራሉ።
- ሐሰተኛው "Players" ቁጥር (322 እና በራሱ የሚቀያየር) ተወግዷል (እውነተኛ ምንጭ የለውም)፤ ቦታው ባዶ ነው።
- ሐሰተኛው መነሻ Game History (16, 33, 21, 4, 27) ተወግዷል። ዝርዝሩ ከእውነተኛ ውጤቶች ይሞላል (መተግበሪያው እስከተከፈተ ድረስ ይቆያል፤ 00 እንደ "00" ይታያል)።
- ቺፖች እና Spin ከሰርቨሩ min/max stake ጋር ይሰራሉ (ከmax በላይ ቺፕ ደብዛዛ፣ ድምሩ ከmin በታች ሲሆን Spin ጠፍቷል)። ከሂሳብ በላይ ሲነኩ "Not enough balance"።
- ☰ ምናሌ: ህጎች (English + አማርኛ መስመር)፣ Wallet፣ Back to lobby፣ የመጨረሻው ዙር ማረጋገጫ (commit + server seed)።
- ዲዛይኑ ከተጫነ በሚፈጠር ችግር (frame አልተጫነም) የድሮው Roulette ስክሪን (`kdm_roulette.js`) ይከፈታል።

ፋይሎች: `roulette_stage/` (index.html, style.css, game.js, assets/plate.jpg)፣ `kdm_roulette_stage.js` (ድልድይ)፣ `index.html` (አንድ script tag)፣ `kdm_mini_app.py` (public ፋይል ዝርዝር)፣ `roulette_stage_regression_test.py`፣ `roulette_e2e_browser_test.py`፣ `tools_g8/rt_browser_check.py` + `rt_mock_host.html`።

## ተፈትሿል
- `roulette_stage_regression_test.py` PASS (41): ፋይሎች ይቀርባሉ፣ hook በቦታው ነው፣ stage የራሱ ውጤት/ክፍያ የለውም፣ የdemo ቅሪት የለም፤ ለሁሉም 50 ቦታዎች (38 ቁጥሮች ከ00 ጋር፣ 3 dozen፣ 3 column፣ 6 የውጭ ውርርድ) ዲዛይኑ የሚልከው bet = ጠረጴዛው የሚያሳየው፤ 700 እውነተኛ ዙሮች በእውነተኛ routes: መለያ/ቀለም/ክፍያ = የጠረጴዛ ብዜት x የሰርቨር payout_scale (0 ልዩነት)፣ ገንዘብ በእያንዳንዱ ዙር ይጠበቃል፣ ሁሉም 38 ኪሶች ወጥተዋል፣ ልክ ያልሆኑ ውርርዶች ይከለከላሉ።
- `roulette_e2e_browser_test.py` PASS (52): እውነተኛ Flask ሰርቨር + እውነተኛ መተግበሪያ + እውነተኛ wallet በheadless Chromium (ስልክ 390x844)፤ ከሎቢ `goToPage('roulette')` ይከፈታል፣ 6 እውነተኛ ዙሮች (ቀይ፣ ቁጥር 17፣ 2nd 12፣ 00፣ column 1፣ odd): በእያንዳንዱ ዙር አንድ የሰርቨር ዙር ብቻ፣ stake አንድ ጊዜ ይወሰዳል፣ በስክሪኑ ያለው ሂሳብ = በdatabase ያለው wallet፣ ጎማው የቆመበት ቁጥር = ሰርቨሩ የመዘገበው ቁጥር፣ ክፍያ = ብዜት x scale፣ ምናሌ > Back to lobby ሎቢ ይመልሳል፣ JS ስህተት የለም፣ ሁሉም ፋይሎች ይጫናሉ።
- `tools_g8/rt_browser_check.py` PASS (33 x ሁለት: ስልክ 390x844 እና ሰፊ 1100x760) ከሙከራ host ጋር: 16 ዓይነት ቦታዎች ትክክለኛውን bet ይልካሉ (00 = number 37)፣ አንድ ቦታ ብቻ፣ ኳሱ በሰርቨሩ ቁጥር ኪስ ላይ ያርፋል፣ ሂሳቡ የሰርቨሩን ይከተላል፣ ስህተት ሲፈጠር ቺፖች ይቀራሉ ሂሳቡም አይለወጥም፣ Remove / Clear / Rebet / "+" / ምናሌ / Back to lobby ይሰራሉ።
- `new_games_regression_test.py` (roulette 36/38 በሁሉም ውርርድ)፣ `medafortune_regression_test.py`፣ `coin_hen5_regression_test.py` አሁንም PASS፤ `api_path_audit.py` UNMATCHED=0።

## አልተፈተነም / ማወቅ ያለብዎት
- **በአንድ ዙር አንድ ቦታ ብቻ**: demo ብዙ ቦታ ላይ በአንድ ጊዜ ማወራረድ ይፈቅድ ነበር፤ የሰርቨሩ ሞተር ግን በዙር አንድ ውርርድ ነው የሚቀበለው (ሞተሩን ላለመንካት ተብሎ እንደዚያው ተተወ)። ብዙ ቦታ ላይ በአንድ Spin ማወራረድ ከፈለጉ የሰርቨር ሞተሩ መቀየር አለበት፤ ይህ የክፍያ ሎጂክ ለውጥ ስለሆነ ሳይጠየቅ አልተደረገም።
- `release_self_check.py` ሙሉ ሩጫ (በራስዎ ማሽን ያሩጡት)፤ በእውነተኛ Telegram ላይ ስፒን (እዚህ Telegram የለም)፤ ድምጽ እና ንዝረት በስልክ፤ Render/Docker build፤ ደካማ ኔትወርክ።
- ዲዛይኑ ስልክ ላይ ወደ ጎን ይዞራል (landscape stage)፣ እንደ demo። ከመልቀቅዎ በፊት በስልክ ጥቂት ስፒን ይሞክሩ።
- የሎቢው Roulette ካርድ ስዕል አልተቀየረም (የጠየቁት በጨዋታው ውስጥ ያለውን ዲዛይን ነው)።
