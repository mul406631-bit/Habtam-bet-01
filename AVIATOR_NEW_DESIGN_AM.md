# Aviator - አዲስ ዲዛይን (Luck_Birr ቀይ አውሮፕላን፣ ሁለት ውርርድ ፓነል)

የ Aviator tile ማያ በአዲሱ `aviator_.zip` ዲዛይን (Bet 1 + Bet 2፣ ቀይ አውሮፕላን፣ Previous Rounds፣ ታች ምናሌ) ተተክቷል። ዲዛይኑ እንዳለ ነው፤ ሁሉም ውርርድ እውነተኛ ነው (ከእውነተኛ ሒሳብ ይቀነሳል/ይጨመራል)። Crash tile እና ሌሎች (High Flyer, Sky Masters, Jet) አልተነኩም።

## ፋይሎች
- `kdm_aviator_pro.js` - የ `setupAviator` ማያን በ iframe (`avx/play.html`) ይተካል (v=20261206)
- `avx/` - play.html, style.css, app.js, audio.js, config.js, assets/ (plane.png, Montserrat.ttf)
- `avx/adapter.js` - ከሰርቨር live engine ጋር ያገናኛል። UI Bet 1 = ሰርቨር slot `A`፣ Bet 2 = slot `B`
- `kdm_mini_app.py` - የ avx ፋይሎች በ MINI_PUBLIC_ASSETS ተመዝግበዋል (የድሮው crown/crown2/trophy ተወግደዋል)

## እውነተኛ endpoints (live_engine_v1.py)
`GET /live/aviator/crash-state` · `POST crash-bet {slot,stake,auto}` · `POST cashout {slot}` · `POST crash-cancel {slot}`

## አልተነካም
ሂሳብ፣ crash point፣ RTP፣ የክፍያ ኮድ፣ `live_engine_v1.py`። ሁሉም ውጤት ከሰርቨር ነው የሚመጣው።

## ባህሪ
- ሁለት ራሱን የቻለ ውርርድ (A እና B)፤ እያንዳንዳቸው Cash Out ይችላሉ።
- ውርርድ መሰረዝ (CANCEL) የሚቻለው የውርርድ ጊዜ ሳይዘጋ ብቻ ነው፤ stake ሙሉ ይመለሳል (`crash-cancel`)። በረራ ከጀመረ አይቻልም።
- በረራ ላይ BET ሲነካ ወደ ቀጣዩ ዙር ይሰለፋል ("next round"); ዙሩ ሲከፈት በራሱ ይገባል።
- Auto cash-out ውርርድ ሲቀመጥ ይወሰናል (ሰርቨሩ ይፈጽማል)።
- Wallet (+) ገንዘብ አይጨምርም፤ እውነተኛውን Deposit ቁልፍ ይከፍታል። Demo "Reset balance" እና "Daily bonus" ተወግደዋል።
- min/max ውርርድ ከሰርቨር cabinet ገደብ ይመጣል።

## ተፈትሿል
- JS syntax (node --check) ሁሉም ፋይሎች
- የ adapter ሎጂክ ከሰርቨር ጋር በሚመሳሰል mock: Bet A+B ማስቀመጥ፣ መሰረዝ+refund፣ Cash Out፣ queue፣ ኪሳራ፣ አለመጠን ሒሳብ፣ topUp ገንዘብ አለመጨመሩ - 16/16 ተሳክቷል
## አልተፈተነም
በ browser ውስጥ ማየት (ይህ አካባቢ ብሮውዘር የለውም)፣ እውነተኛ Telegram/ሰርቨር፣ Docker/Render build፣ `release_self_check.py`።
