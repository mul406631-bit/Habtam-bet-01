# High Flyer — አዲሱ Balloon ዲዛይን + እውነተኛ betting

**ምን ተቀየረ:** በሎቢው ውስጥ ያለው **High Flyer** ካርድ አሁን አዲሱን Balloon ጨዋታ (ዲዛይኑ እንዳለ) ይከፍታል። ሰርቨሩ ግን አልተለወጠም —
የተለመደው የ High Flyer ሞተር (`live_engine_v1.py` → `/api/live/highflyer/*`) ነው የሚሠራው።

## ማን ምን ያደርጋል
- **ሰርቨር:** የጋራ ዙር ሰዓት (60 ሰከንድ: 15 ሰከንድ betting + በረራ)፣ የተደበቀ crash ነጥብ፣ ስቴክ መቀነስ፣ cash-out እና ክፍያ። ተጫዋቹ crash ነጥቡን ማየት አይችልም።
- **ፍሬም (`highflyer_balloon/`):** ፊኛውን ብቻ ይስላል፤ Bet / Cancel / Cash out ወደ ሰርቨር ይልካል። ሚዛኑ ከ `/profile` (እውነተኛ wallet) ነው።
- **`kdm_highflyer_balloon.js`:** `setupAviator` ሲጠራ skin `highflyer` ከሆነ Balloon ስክሪኑን ይከፍታል፤ ሌሎች aviator skins አልተነኩም።

## ከ demo ጋር ያሉ ልዩነቶች (ሐሰተኛ ነገር የለም)
- Demo wallet / "Reset demo balance" / demo top-up / daily bonus ተወግደዋል። **+** እና Bonuses → ወደ እውነተኛው Wallet ገጽ ይወስዳሉ። Drawer ውስጥ "Back to Lobby" ተጨምሯል።
- **Live Players:** ሐሰተኛ ተጫዋቾች ተወግደዋል። አሁን በዚህ ዙር cash-out ያደረጉ እውነተኛ ተጫዋቾች (masked `***NN`) እና አንተ (ME) ይታያሉ። ለዚህ `crash-state` ላይ `round_wins` መስክ ተጨምሯል (ተጨማሪ ብቻ፤ ነባር መስኮች አልተቀየሩም)።
- Stake min/max ከሰርቨር cabinet limits ይመጣል (chips በዚያ ይጣራሉ)።
- Betting ዝግ ሲሆን (በረራ/crash ላይ) BET ይጫኑ → ለቀጣዩ ዙር **ይሰለፋል** (ገንዘብ የሚቀነሰው ዙሩ ሲከፈት ብቻ)። Crash ከተደረገ በኋላ "Next round in Ns" ይታያል።
- **Auto cash-out:** ሰርቨሩ በትክክለኛው ማባዣ ይከፍላል (ክፍት ባይሆንም crash ላይ ይከፈላል)።
- Cancel: betting ክፍት ሲሆን ሙሉ refund።
- My Bets = በዚህ መሣሪያ ላይ የተመዘገቡ እውነተኛ ውጤቶች።

## ፋይሎች
`highflyer_balloon/` (index.html, css, js/{config,live_adapter,audio,app}.js, assets) · `kdm_highflyer_balloon.js` · `index.html` (script tag) · `kdm_mini_app.py` (static whitelist) · `live_engine_v1.py` (`round_wins`) · `highflyer_balloon_e2e_browser_test.py`

## ሙከራ
- `highflyer_balloon_e2e_browser_test.py` → **PASS 15/15** (እውነተኛ Flask + እውነተኛ wallet: bet፣ cancel refund፣ manual cash-out፣ queued bet + auto 1.2x፣ wallet = start − staked + paid፣ ምንም JS error የለም)
- `crash_live_regression_test.py` → PASS
