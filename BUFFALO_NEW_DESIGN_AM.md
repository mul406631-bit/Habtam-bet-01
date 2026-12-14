# Buffalo Plains - አዲስ ዲዛይን + እውነተኛ betting

ተቀየረ: kdm_buffalo.js (እንደገና ተጻፈ), kdm_buffalo_stage.css (አዲስ), buffalo_art/ (አዲስ - ምስሎች), index.html (css መስመር + version), kdm_mini_app.py (MINI_PUBLIC_ASSETS ውስጥ አዲሶቹ ፋይሎች ብቻ ተጨመሩ - ያለዚያ ሰርቨሩ 404 ይመልሳል).
አልተነካም: buffalo_math.py, realtime_engine_v3.py, webapp_api.py, ሂሳብ፣ RTP፣ house edge፣ wallet.

እውነተኛ betting: እያንዳንዱ ዙር /api/games/buffalo/round/start + /action (ሰርቨር) ነው። ሪሎቹን፣ ways፣ free spins (8/12/20, x2) እና ክፍያን ሰርቨሩ ይወስናል፤ ዲዛይኑ የሚመለሰውን ብቻ ይሳላል። ሂሳቡ ከ /profile ነው (አካባቢያዊ ሐሰተኛ ሂሳብ የለም)።
ሐሰተኛ ነገር የለም: Recent Winners = /api/wins/recent (እውነተኛ)፣ ቀኝ ያሉት 4 ሳጥኖች = የሰርቨር ክፍያ ሰንጠረዥ ከፍተኛ x5 ክፍያ በአሁኑ bet።
Ranking -> leaderboard ገጽ፣ + -> wallet ገጽ፣ ‹ -> lobby፣ ☰ -> paytable + የመጨረሻ ዙር proof።
በስልክ ቁም (portrait) ሲሆን መድረኩ 90° ይዞራል (ስልኩን ወደ ጎን ያዙ)።
ሙከራ: buffalo_regression_test.py PASS, release_self_check.py PASS; UI በሰርቨር-አምሳያ ተፈትኗል (አሸናፊ፣ ተሸናፊ፣ Stampede Bonus፣ Skip፣ Auto፣ ስህተት፣ መውጣት)።
