# Crash - አዲስ ዲዛይን + እውነተኛ ውርርድ (crash tile)

ዲዛይን: `crash` demo (ሌሊት ሰማይ፣ ሮኬት፣ "Crash" ርዕስ፣ ዘውድ፣ Recent Bets፣ Bet Amount + Auto Cashout + Place Bet/Cash Out) በ`crash_game/` ውስጥ በተለየ same-origin frame ይሰራል (Aviator `avx/` ጋር ተመሳሳይ ዘዴ)።
እውነተኛ ውርርድ: ሁሉም ነገር በነባሩ live engine (`live_engine_v1.py`, `/api/live/crash/*`) በሰርቨር ይወሰናል። ዙሩ ለሁሉም ተጫዋች አንድ ነው (በየ60 ሰከንድ፣ 15 ሰ ውርርድ)። የመከስከሻ ነጥቡ ከመከስከሱ በፊት ለclient አይላክም። ሂሳብ፣ RTP፣ house edge፣ ክፍያ አልተነኩም።

## ከdemo የተቀየረው (ሐሰተኛ ስለነበሩ)
- የዲሞ adapter (የውሸት ሂሳብ 12,450፣ የውሸት ተጫዋቾች Player_xxx፣ ራንደም crash point፣ +1,000 demo፣ Reset demo balance፣ ሐሰተኛ daily bonus) ተወግዷል።
- ሂሳብ = እውነተኛ wallet። Wallet ውስጥ Deposit/Withdraw የሳይቱን Wallet ገጽ ይከፍታል። Rewards የleaderboard / invite ገጾችን ይከፍታል።
- Recent Bets = እውነተኛ አሸናፊዎች (ከሰርቨር `top`)፣ Online = በዙሩ ውስጥ ያሉ እውነተኛ ተጫዋቾች ብዛት።
- ብራንድ YemilBet -> Luck_Birr። ወደ ሎቢ ለመመለስ: Menu ውስጥ "Exit to lobby"።
- ውርርድ min/max ከሰርቨር (admin cabinet limits) ይመጣል። Auto Cashout ከ1.01 እስከ 100 (ሰርቨር ገደብ) እና ውርርዱ ሲቀመጥ ይቆለፋል (ሰርቨሩ ያስተናግደዋል)።

## አዲስ ባህሪ በሰርቨር
`POST /api/live/<game>/crash-cancel` - ገና ውርርድ ክፍት ሲሆን (የመጨረሻው 1 ሰከንድ ሳይደርስ) "Cancel Bet" ያስመልሳል። አንድ ጊዜ ብቻ ይመልሳል፣ ከበረራ በኋላ አይቻልም። የstake እና የrefund ledger ረድፎች `..._live_void` / `..._live_voidback` ይሆናሉ፣ ስለዚህ ተሰርዞ የተመለሰ ውርርድ turnover ወይም house-result ሪፖርት አያጎድፍም።

## ባህሪ
- ውርርድ ከተዘጋ በኋላ (መከስከስ በኋላ ወይም በረራ ላይ) Place Bet ቢጫኑ ለቀጣዩ ዙር ይሰለፋል (queued) እና ውርርድ ሲከፈት በራሱ ይቀመጣል።
- Auto cashout: ሰርቨሩ ያሳወቀው multiplier ወደ target ሲደርስ ወዲያው "Auto cashed" ይታያል (አሸናፊነቱ ያኔ እርግጠኛ ነው)፣ ገንዘቡ በዙሩ ማብቂያ ወደ wallet ይገባል።
- ከመከስከስ በኋላ ~3.5 ሰ ፍንዳታው ይታያል፣ ከዚያ "Next round in" ቆጠራ ወደ ቀጣዩ በረራ።

## ፋይሎች
`crash_game/` (index.html, css/style.css, js/adapter.js, config.js, app.js, audio.js, assets/), `kdm_crash_game.js` (ድልድይ፣ skin "crash")፣ `index.html` (script tag)፣ `kdm_mini_app.py` (public ፋይል ዝርዝር)፣ `live_engine_v1.py` (crash-cancel)፣ `crash_game_regression_test.py`።
የድሮው Crash ስክሪን (`kdm_live_crash.js` + `kdm_skin_crash.js`) ፋይሎች ተቀምጠዋል (Aviator/Rocket/Jet ይጠቀሙባቸዋል)፤ አሁን ለ`crash` tile አይታዩም።

## ተፈትሿል
`crash_game_regression_test.py` -> CRASH_GAME_REGRESSION=PASS (ፋይሎች/whitelist፣ ዲሞ ቅሪት የለም፣ cancel አንድ ጊዜ ብቻ ይመልሳል፣ ከበረራ በኋላ ይከለክላል)፤ `crash_live_regression_test.py` PASS፤ adapter በሰርቨር ማስመሰያ (bet/cancel/auto/cashout/queue/late/insufficient) ተፈትኗል።
## አልተፈተነም
በእውነተኛ አሳሽ/Telegram ላይ ምስላዊ ማየት (እዚህ አሳሽ የለም)፣ Render/Docker build፣ በእውነተኛ ገንዘብ ላይ ሙከራ። ከመልቀቅዎ በፊት በስልክ አንድ ዙር ይሞክሩ።
