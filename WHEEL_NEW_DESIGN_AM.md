# Lucky Wheel — አዲስ ዲዛይን (lucky-wheel demo) + እውነተኛ ቤት

- ዲዛይን: kdm_wheel.js + kdm_wheel_stage.css + wheel_art/ (አስተናጋጅ፣ የሚያበሩ አምፖሎች፣ ወርቃማ ርዕስ፣ Spin Now)። የላይኛው logo "Lucky Birr" ተብሎ ተቀይሯል።
- ጎማው (disc) ከሰርቨሩ እውነተኛ የ20 ዘርፍ ዝርዝር ይሳላል — በጎማው ላይ የሚታየው ቁጥር ሁሉ እውነተኛው ክፍያ ነው (demo ውስጥ የነበሩ 1000/500… ሐሰተኛ ቁጥሮች የሉም)። ሰርቨር ከሚልከው `prizes` ጋር በየዙሩ እንደገና ይፈተሻል።
- ክፍያ: /api/games/wheel/round/start + /action ← እውነተኛ ሂሳብ። ሰርቨሩ ዘርፉን ይመርጣል (webapp_api.py, 20 እኩል ዕድል ያላቸው ዘርፎች፣ RTP በadmin ይቀየራል)፤ ጎማው የሚያሳየው ውጤቱን ብቻ ነው።
- ተወግዷል: ሐሰተኛ balance፣ ሐሰተኛ "Players Online (734)" ዝርዝር፣ ሐሰተኛ jackpot (10,000)። አሁን: "My Spins" = የራስዎ ዙሮች፣ "Recent Winners" = /wins/recent (እውነተኛ)፣ "Jackpot Prize" = bet × ከፍተኛው multiplier።
- ቁልፎች: Home/Logo → ሎቢ፣ Ranking → leaderboard፣ Bonuses/Wallet → wallet፣ Profile → profile፣ ☰ → menu (Paytable, How to play, Ranking, Deposit, Sound)፣ Game Info = እውነተኛ paytable + RTP + provably-fair seed።
- ፋይሎች: kdm_wheel.js, kdm_wheel_stage.css, wheel_art/* (በ kdm_mini_app.py whitelist እና index.html ውስጥ ተጨምረዋል)። backend / API / RTP አልተነካም።
- ተፈትኗል: ሞክ ሰርቨር ባለው headless Chromium (ስልክ portrait + landscape): bet ይቀነሳል፣ ክፍያ ይጨመራል፣ x0 ዙር፣ Game Info፣ ምንም JS error የለም። Live Telegram እና እውነተኛ ሰርቨር ላይ አልተፈተነም።
