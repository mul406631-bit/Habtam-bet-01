# Bingo — አዲሱ ዲዛይን + እውነተኛ betting

የላክኸው Bingo ዲዛይን (አስተናጋጇ ልጅ፣ የኳስ ማሽን፣ BINGO ካርድ፣ Payout Table) እንዳለ ተይዟል፤ አሁን ግን ሁሉም ነገር በ server ይወሰናል። Demo ውስጥ የነበረው የውሸት ሒሳብ ተወግዷል።

## ምን ይሆናል (እውነተኛ ዙር)
1. PLAY ሲነካ stake ከ wallet ይቀነሳል → server ካርዱን ይሰጣል፣ 40 ኳሶችን ያወጣል፣ ብዙ ሰልፍ (line) እንደተሞላ ይቆጥራል፣ ይከፍላል (`/games/bingo/round/start` + `/action`)።
2. ስክሪኑ የ server ኳሶችን ቅደም ተከተል ብቻ ይደግማል። PLAY በጨዋታ ጊዜ **SKIP** ይሆናል (ቀሪዎቹን ኳሶች ወዲያው ያሳያል)። ⚡ Turbo ፈጣን ነው።
3. ክፍያ = የ server `payout`። Balance ከ `/profile` (wallet) ነው።

## ከ demo የተለወጠው
- Jackpot 100,000 (ውሸት) → **MAX WIN** (stake × ከፍተኛ ማባዣ፣ በ payout cap የተገደበ)።
- Payout Table → እውነተኛው የ server ሠንጠረዥ (1–7+ lines፣ house edge የተካተተ፤ በእያንዳንዱ ዙር ይታደሳል)።
- Lucky ball ×2፣ win-streak +10%፣ Any Line/4 Corners/X ንድፎች → ተወግደዋል (የ demo ብቻ ነበሩ)።
- Quick Pick → **Max Bet** (ካርዱን server ስለሚሰጥ መምረጥ አያስፈልግም)። Auto Play እውነተኛ bet ይደግማል (ሒሳብ ሲያልቅ ይቆማል)። Clear = ካርዱን ያጸዳል።
- ስም/ፊደል ከ Telegram profile፣ ምንዛሬ ETB፣ + ቁልፍ → Wallet፣ ‹ → Lobby፣ ℹ️ → ደንብ + proof።

## የተነኩ ፋይሎች
- አዲስ: `kdm_bingo_stage.js`, `kdm_bingo_stage.css`, `bingo_art/` (bg.jpg, host.png, Poppins-Bold.ttf — Google Fonts ስለማይፈቀድ በራሳችን የተጫነ)፣ `bingo_stage_regression_test.py`
- `index.html` (css + js ተያይዘዋል፣ ከ `kdm_bingo.js` በኋላ)
- `kdm_mini_app.py` (አዲሶቹ ፋይሎች በ `MINI_PUBLIC_ASSETS` ተመዝግበዋል — ያለዚያ 404)
- `webapp_api.py` — በ `/games/bingo/settings` ላይ ማሳያ-ብቻ መስኮች ተጨመሩ (`bingo_table`, `bingo_draws`, `max_round_payout`)። **ሒሳብ/RTP/ክፍያ አልተነካም።**

## ፈተና
- `bingo_stage_regression_test.py` PASS (60 እውነተኛ ዙሮች፡ payout = stake × table፣ balance ልዩነት = payout − stake፣ የካርድ/ኳስ/ሰልፍ መረጃ ከ server ጋር ይስማማል፣ ፋይሎች ተመዝግበዋል)።
- `new_games_regression_test.py`, `buffalo_regression_test.py`, `launch_blocker_regression_test.py`, `realtime_path_regression_test.py`, `playwin_fixes_regression_test.py` PASS።
- Headless Chromium ከእውነተኛው server ጋር: 40 ዙሮች — የስክሪኑ ሰልፎች ከ server ሰልፎች ጋር ሁልጊዜ እኩል፣ wallet ሒሳብ ከ server ጋር እኩል፤ ስህተት (ሒሳብ አልበቃም / server ውድቅ) ንጹህ መልእክት፤ Auto Play፣ Back፣ ስልክ (portrait → 90° ዞሮ ሙሉ ስክሪን) ተፈትኗል።

## ማስታወሻ
- Bingo አሁንም 40 ኳስ ነው (demo 20 ነበር) — ሒሳቡ እንዳይቀየር። ዙሩ ~20 ሰከንድ፣ Turbo ~8፣ SKIP ወዲያው።
- ከዚህ በፊት እንደነበረው በ production ከመልቀቅህ በፊት በስልክ (Telegram) አንድ ጊዜ ሞክር፤ አድሚን ውስጥ Bingo min/max stake እና house edge እንደ ቀድሞው ይሰራል።
