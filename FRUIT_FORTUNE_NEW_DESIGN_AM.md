# Fruit Fortune - አዲስ ዲዛይን + እውነተኛ ውርርድ (slot_12 "Fruity Fortune")

ዲዛይን: `fruit-fortune` demo (አስተናጋጇ፣ የወርቅ ርዕስ፣ የሚሽከረከሩ ሪሎች፣ ማርኬ መብራቶች፣ Recent Winners፣ 4 የሽልማት ሰሌዳዎች፣ chips፣ Auto Play፣ Max Bet፣ Spin) በ`fruit_fortune/` ውስጥ በተለየ same-origin frame ይሰራል (Coin Hen 5 / Book of Dunes ጋር ተመሳሳይ ዘዴ)።
እውነተኛ ውርርድ: እያንዳንዱ ስፒን ተራ የሰርቨር ዙር ነው `/games/slot_12/round/start` + `/action` (slot_math.py: 5x3፣ 10 መስመሮች፣ Wild፣ Scatter + 8 free spins x2)። Stage የሚያሳየው ሰርቨሩ የመለሰውን ብቻ ነው፤ ራንደም ውጤት፣ የውሸት ሂሳብ፣ የውሸት paytable፣ የውሸት jackpot ወይም የውሸት አሸናፊዎች የሉትም።

ምልክቶች (ሰርቨር -> ስዕል): a cherry, b orange, c grapes, d melon, e seven (ከፍተኛ), W wild = ደወል (bell, ሪል 2-4 ብቻ), S scatter = BAR ("FREE" ምልክት ጋር፣ 3+ = free spins)። lemon.png ጥቅም ላይ አይውልም (ሰርቨሩ 5 ምልክት + W + S ብቻ ስላለው)።

ከdemo የተቀየረው (ሐሰተኛ ስለነበሩ):
- የዲሞ adapter (ሂሳብ 2,450፣ ራንደም ሪሎች፣ 5 መስመሮች፣ የናሙና paytable) ተወግዷል። ሂሳብ = እውነተኛ wallet፣ "+" Wallet ገጽን ይከፍታል፣ አዲስ back button።
- 4ቱ ሰሌዳዎች (GRAND/MAJOR/MINOR/MINI ሐሰተኛ ቁጥሮች) አሁን የሰርቨር paytable ብዜቶች ናቸው: 5 SEVENS, 5 MELONS, 5 SCATTERS, FREE SPINS (ጠቅ = paytable)።
- Recent Winners = እውነተኛ `/wins/recent`። Ranking = leaderboard። Bonuses = የfree spins መግለጫ።
- Free spins ቆጣሪ ባጅ ታክሏል፤ እያንዳንዱ free spin በሰርቨሩ የተሰጠ ውጤት ነው።

ፋይሎች: `fruit_fortune/` (index.html, style.css, game.js, assets/), `kdm_fruit_fortune.js` (ድልድይ)፣ `kdm_slot.js` (slot_12 hook)፣ `index.html` (script tag)፣ `kdm_mini_app.py` (public ፋይል ዝርዝር)፣ `fruit_fortune_regression_test.py`።
ሂሳብ፣ RTP፣ house edge፣ wallet እና ክፍያ አልተነኩም።

## ተፈትሿል
`fruit_fortune_regression_test.py` PASS (23 ቼኮች)፤ `coin_hen5_regression_test.py` አሁንም PASS። በheadless Chromium ከሙከራ host ጋር ተሳለ: idle፣ ስፒን፣ ማቆም፣ አሸናፊ ሴሎች፣ free-spins ባጅ፣ wallet፣ tiles፣ ስህተት የለም።
## አልተፈተነም
በእውነተኛ ሰርቨር/Telegram ላይ ስፒን (እዚህ ሰርቨር የለም)፣ Render/Docker build፣ በእውነተኛ ገንዘብ። ከመልቀቅዎ በፊት በስልክ ጥቂት ስፒን ይሞክሩ።
ማስታወሻ: lobby ውስጥ የጨዋታው ስም አሁንም "Fruity Fortune" (🍌) ነው፤ ወደ "Fruit Fortune" መቀየር ከፈለጉ ንገሩኝ።
