# Boom - አዲስ ዲዛይን + እውነተኛ ውርርድ (Boom Game tile)

ዲዛይን: `Lucky-Birr-BoomGame` demo (ሌሊት ሰማይ፣ ቦምብ የያዘ ሮኬት፣ ከተማ፣ ማባዣ ግራፍ፣ All Bets / My Bets፣ Bet Amount + Auto Cashout + Place Bet / Cash Out) በ`boom_game/` ውስጥ በተለየ same-origin frame ይሰራል (Crash `crash_game/` ጋር ተመሳሳይ ዘዴ)።
የድሮው 3x3 የቁጥር (pool) Boom ገጽ (`page-boom`) አሁን ይህንን frame ያሳያል። ሎቢ ውስጥ ያለው "Boom Game" ካርድ አልተቀየረም፤ ሲከፈት አዲሱ ጌም ይመጣል።

## እውነተኛ ውርርድ
ሁሉም ነገር በነባሩ live crash engine (`live_engine_v1.py`) በሰርቨር ይወሰናል፤ Boom የራሱ ቁልፍ አለው: `boomcrash` (API: `/api/live/boomcrash/*`)።
- ዙሩ ለሁሉም ተጫዋች አንድ ነው (በየ60 ሰከንድ፣ 15 ሰ ውርርድ ክፍት)። የመከስከሻ ነጥቡ ከመከስከሱ በፊት ለclient አይላክም።
- ሂሳብ = እውነተኛ wallet። `+` ቁልፍ የሳይቱን Wallet ገጽ ይከፍታል። Ranking -> Leaderboard ገጽ፣ Bonuses -> Invite ገጽ፣ Menu ውስጥ "Exit to lobby"።
- ውርርድ min/max፣ house edge (RTP)፣ ጌሙን ማብራት/ማጥፋት: በadmin cabinet ውስጥ "💣 Boom" (`boomcrash`) ከሌሎች ጌሞች ጋር በተመሳሳይ ይቆጣጠራል። ተጫዋቾቹ ታሪክ (game_history)፣ ክፍያ እና ledger በ`boomcrash` ስም ይመዘገባሉ።
- Cancel Bet: ውርርድ ገና ክፍት ሲሆን ብቻ (ከበረራ በፊት) ያስመልሳል፤ አንድ ጊዜ ብቻ።
- ውርርድ ከተዘጋ በኋላ Place Bet ቢጫኑ ለቀጣዩ ዙር ይሰለፋል ("Bet queued") እና ውርርድ ሲከፈት በራሱ ይቀመጣል፤ "Cancel Next Bet" ያነሳዋል።
- Auto Cashout: ውርርዱ ሲቀመጥ ከእሱ ጋር ለሰርቨሩ ይላካል (1.01-100)፤ ከዚያ በኋላ ለዚያ ውርርድ ተቆልፏል። ሰርቨሩ ያሳወቀው ማባዣ ግቡን ሲደርስ ወዲያው ይታያል፣ ገንዘቡ በዙሩ ማብቂያ ወደ wallet ይገባል።
- Auto Play: ከእያንዳንዱ ዙር በኋላ በተመሳሳይ መጠን ራሱ ይጫወታል (ሂሳብ ሲያንስ ወይም ስህተት ሲመጣ ይቆማል)።
- All Bets = የቅርብ እውነተኛ አሸናፊዎች (ከሰርቨር `top`) + የራስዎ ውርርድ፤ ቁጥሩ = በዙሩ ውስጥ ያሉ እውነተኛ ተጫዋቾች። My Bets = በዚህ ክፍለ ጊዜ የራስዎ ውጤቶች።

## ከdemo የተወገደው (ሐሰተኛ ስለነበሩ)
የውሸት ሂሳብ 2,450 እና `+1,000 (demo)`፣ የውሸት ተጫዋቾች (User8745፣ Abebe_21 ...)፣ ራንደም crash point፣ ሐሰተኛ Ranking/daily-bonus ዝርዝር፣ ቦት አሸናፊዎች፣ Google Fonts እና telegram-web-app.js (CSP ስለሚከለክል፤ የሳይቱ Montserrat ፊደል ተጠቅሟል)።
የ3x3 pool ጌም ሰርቨር ኮድ (`/api/games/boom/*`፣ `webapp_boom_rounds`) አልተነካም፤ አሁን ከማያ ገጹ ብቻ ተወግዷል፣ ማንም አይደርስበትም። ሲፈልጉ ወደ ድሮው ለመመለስ `index.html` ውስጥ `kdm_boom_game.js` ን ያስወግዱ።

## ማስታወሻ (ምስላዊ)
ማባዣው በስልኩ ላይ ከሰርቨር ሰዓት በተሰላ ቀመር ይታያል፤ ሰርቨሩ ከመከስከሱ በፊት ባለው ጥቂት ሚሊሰከንዶች ማያው ከእውነተኛው ነጥብ ትንሽ ሊያልፍ ይችላል። Cash Out ሲጫኑ ዋጋውን እና አሸናፊነቱን ሁልጊዜ ሰርቨሩ ይወስናል (ከተከሰከሰ "crashed" ይመልሳል)።

## ፋይሎች
`boom_game/` (index.html, style.css, adapter.js, config.js, game.js)፣ `kdm_boom_game.js` (ድልድይ)፣ `index.html` (script tag + admin ዝርዝር)፣ `kdm_mini_app.py` (public ፋይል ዝርዝር + promo ዝርዝር)፣ `live_engine_v1.py` (`boomcrash` ቁልፍ)፣ `webapp_api.py` (engine/ስም)፣ `app.js` (win alias)፣ ሙከራዎች: `boom_game_regression_test.py`, `boom_game_ui_test.js`, `boom_game_adapter_test.js`።

## ተፈትሿል
`boom_game_regression_test.py` -> BOOM_GAME_REGRESSION=PASS (ፋይሎች/whitelist፣ ዲሞ ቅሪት የለም፣ ሂሳብ ከሰርቨር ብቻ፣ `boomcrash` RTP 95%፣ cancel አንድ ጊዜ ብቻ)፤ `boom_game_ui_test.js` (ቁልፎች ሁሉ በሰርቨር በኩል፣ ወረፋ፣ ሂሳብ ማነስ፣ cash-out) PASS፤ `boom_game_adapter_test.js` (በሰርቨር ማስመሰያ) PASS፤ `crash_game_regression_test.py`፣ `crash_live_regression_test.py`፣ `api_path_audit.py` PASS።
## አልተፈተነም
በእውነተኛ አሳሽ/Telegram ላይ ምስላዊ ማየት (እዚህ አሳሽ የለም)፣ Render/Docker build፣ በእውነተኛ ገንዘብ ላይ ሙከራ። ከመልቀቅዎ በፊት በስልክ አንድ ዙር ይሞክሩ።
