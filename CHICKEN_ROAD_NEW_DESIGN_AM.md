# Chicken Road - አዲስ ዲዛይን + እውነተኛ ውርርድ

በLobby ውስጥ ያለው "Chicken Road" (page `chicken`) አሁን የchickenroad.zip ዲዛይን ይከፍታል፤ ውርርዱ ግን ልክ እንደበፊቱ እውነተኛ ነው።

## እውነተኛ የሆነው
- ቦርሳ፣ ውርርድ መቀነስ፣ እያንዳንዱ መዝለል (hop)፣ ማባዣዎች እና ክፍያ በሙሉ በሰርቨር ይወሰናል (`/api/games/chicken/round/start`, `/action`). ፍሬንቱ ስዕል ብቻ ነው።
- 4 የአደጋ ደረጃዎች (Easy / Medium / Hard / Hardcore) - ከሰርቨር RTP የሚሰሉ 15 ማባዣዎች።
- ዙር በመሃል ቢቋረጥ (reload) ተመሳሳይ ድንጋይ ላይ ይቀጥላል።
- ዙር ላይ እያለ ወደ Lobby/Wallet መውጣት ይከለከላል።
- "Recent Wins" ከ`/api/wins/recent` (እውነተኛ)። የዴሞው ሐሰተኛ "Players Online" እና "Jackpot" እና "Reset demo balance" ተወግደዋል። "Max Win" = ውርርድ x ከፍተኛ ማባዣ።

## ፋይሎች
- `chickenroad_live/` - አዲሱ ዲዛይን (ስሙ KDM -> Lucky Birr)
- `kdm_chickenroad_live.js` - Lobby ካርዱን ከአዲሱ ስክሪን ጋር ያገናኛል (index.html ውስጥ ተጨምሯል)
- `kdm_mini_app.py` - የፋይል ዝርዝር (whitelist) ተጨምሯል
- `chickenroad_live_e2e_browser_test.py` - እውነተኛ Flask + ቦርሳ ፈተና (ALL PASS)
