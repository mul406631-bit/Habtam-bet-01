# Coin Flip - አዲስ ዲዛይን + እውነተኛ ውርርድ

ዲዛይን: `Lucky-Birr-CoinFlip` (አስተናጋጇ፣ 3D ሳንቲም፣ Heads/Tails፣ Flip፣ Recent Results) በ`coinflip_game/` ውስጥ በተለየ same-origin frame ይሰራል። ከሎቢ "Coin Flip" ካርድ ይከፈታል (`kdm_coinflip_game.js`)።
እውነተኛ ውርርድ: እያንዳንዱ Flip የሰርቨር ዙር ነው `/games/coinflip/round/start` (stake + choice) + `/action`። Heads/Tails 50/50 በሰርቨር ይወሰናል፤ ትክክለኛ ምርጫ = ውርርድ x2 x (1 - house edge)። Stage ሰርቨሩ የመለሰውን ብቻ ያሳያል፤ ራንደም፣ የውሸት ሂሳብ፣ ranking ወይም bonus የለውም።
ከdemo የተቀየረው: practice credits (2,450) ተወግዷል፤ ሂሳብ = እውነተኛ wallet፣ "+" = Wallet፣ Ranking = leaderboard፣ Recent Results = የተጫዋቹ እውነተኛ ታሪክ፣ Bonuses -> Info (ብዜት፣ RTP፣ min/max)፣ አዲስ Back።
ማስታወሻ: የቀድሞው "Coin Flip" ካርድ (`coinstreak`, ተከታታይ + Cash Out) በዚህ ተተክቷል፤ የሰርቨር ኤንጂኑ አልተሰረዘም።
ፋይሎች: `coinflip_game/`, `kdm_coinflip_game.js`, `index.html` (script tag), `kdm_mini_app.py` (public ፋይሎች), `coinflip_game_regression_test.py`።
ሂሳብ፣ RTP፣ house edge፣ wallet እና ክፍያ አልተነኩም።
