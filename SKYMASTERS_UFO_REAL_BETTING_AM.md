# Sky Masters — አዲሱ UFO ዲዛይን + እውነተኛ betting

**ምን ተቀየረ:** በሎቢው ውስጥ ያለው **Sky Masters** ካርድ አሁን አዲሱን UFO ጨዋታ (ዲዛይኑ እንዳለ) ይከፍታል። ሰርቨሩ አልተለወጠም —
የተለመደው ሞተር (`live_engine_v1.py` → `/api/live/skymasters/*`) ነው የሚሠራው። RTP፣ house edge፣ wallet፣ ክፍያ ምንም አልተነካም።

## ማን ምን ያደርጋል
- **ሰርቨር:** የጋራ ዙር ሰዓት (60 ሰከንድ: 15 ሰከንድ betting + በረራ)፣ የተደበቀ crash ነጥብ፣ ስቴክ መቀነስ፣ cash-out እና ክፍያ። ተጫዋቹ crash ነጥቡን ማየት አይችልም።
- **ፍሬም (`skymasters_ufo/`):** UFO ትዕይንቱን ብቻ ይስላል፤ Bet / Cancel / Cash out ወደ ሰርቨር ይልካል። ሚዛኑ ከ `/profile` (እውነተኛ wallet) ነው።
- **`kdm_skymasters_ufo.js`:** `setupAviator` ሲጠራ skin `skymasters` ከሆነ UFO ስክሪኑን ይከፍታል፤ ሌሎች aviator skins (High Flyer፣ Aviator ...) አልተነኩም።

## ከ demo ጋር ያሉ ልዩነቶች (ሐሰተኛ ነገር የለም)
- Demo wallet / "Reset demo balance" / demo top-up / daily bonus ተወግደዋል። **+** እና Bonuses → ወደ እውነተኛው Wallet ገጽ ይወስዳሉ። Menu ውስጥ "Back to Lobby" ተጨምሯል።
- **Live Players:** ሐሰተኛ ተጫዋቾች ተወግደዋል። በዚህ ዙር cash-out ያደረጉ እውነተኛ ተጫዋቾች (masked `***NN`) እና አንተ ይታያሉ።
- **Leaderboard:** የዚህ ዙር እውነተኛ ከፍተኛ cash-outs ብቻ (ሐሰተኛ ስሞች የሉም)።
- Stake min/max ከሰርቨር cabinet limits ይመጣል።
- Betting ዝግ ሲሆን BET ይጫኑ → ለቀጣዩ ዙር **ይሰለፋል** (ገንዘብ የሚቀነሰው ዙሩ ሲከፈት ብቻ)። Crash በኋላ "Next round in Ns" ይታያል።
- **Auto cash-out:** ሰርቨሩ በትክክለኛው ማባዣ ይከፍላል። Cancel: betting ክፍት ሲሆን ሙሉ refund።
- My Bets = በዚህ መሣሪያ ላይ የተመዘገቡ እውነተኛ ውጤቶች።

## ፋይሎች (የተቀየሩት ብቻ)
`skymasters_ufo/` (index.html, css, js/{config,live_adapter,audio,app}.js, assets) · `kdm_skymasters_ufo.js` · `index.html` (script tag, ከ kdm_highflyer_balloon.js በኋላ) · `kdm_mini_app.py` (static whitelist) · `skymasters_ufo_e2e_browser_test.py`

## ሙከራ
- `skymasters_ufo_e2e_browser_test.py` → **PASS 20/20** (እውነተኛ Flask + እውነተኛ wallet: bet፣ cancel refund፣ manual cash-out፣ queued bet + auto 1.2x፣ wallet = start − staked + paid፣ demo ቃል የለም፣ Bonuses/Back to Lobby ይሠራሉ፣ ምንም JS error የለም)
- `crash_live_regression_test.py` → PASS
