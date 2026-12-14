# Chicken Road v3 (አዲስ ዲዛይን)

በነባሩ `chicken2` ጌም (ሰርቨር-ወሳኝ ሎጂክ) ላይ የላቫ-እርሻ ዲዛይኑ ተተክቷል።

ፋይሎች
- `kdm_chicken2.js` – አዲሱ ክላይንት (ሎጂክ አልተቀየረም፤ ዝላይ/Cash Out ሁሉ በሰርቨር ይወሰናል)
- `chicken_road_v3.css` – ዲዛይኑ (ሁሉም ስታይል በ `#page-chicken2` ስር ብቻ፤ ሌሎች ጌሞችን አይነካም)
- `cr3_*.svg / cr3_bg.jpg` – ምስሎች
- `kdm_mini_app.py` – አዲሶቹ ፋይሎች በ MINI_PUBLIC_ASSETS ውስጥ ተመዝግበዋል (አለዚያ production ላይ 404 ይሆናሉ)
- `index.html` – CSS link ተጨምሯል

ከማጣቀሻ ኮዱ የተለወጡ ነገሮች
- 6 ድንጋይ → 7 ዝላይ (ሰርቨሩ 7 ደረጃ ነው)፤ 6 ድንጋዮች እየተንሸራተቱ ይታያሉ
- ማባዣዎች ከሰርቨር RTP ይሰላሉ (1.32x/1.78x... በፎቶው ላይ ምሳሌ ብቻ ነበሩ)
- Calm/Rush መምረጫ ተጨምሯል (ሰርቨሩ ይፈልገዋል)
- "Players Online (487)" እና "Jackpot 25,000" የሐሰት ቁጥሮች ነበሩ → "Recent Wins" (እውነተኛ /wins/recent) እና "MAX WIN" (እውነተኛ ከፍተኛ ማባዣ)
- Auto Stop = ማባዣው ላይ ሲደርስ በራሱ Cash Out፤ Auto/Stop = ዙሩን በራስ መጫወት/ማቆም
- ሚዛን ከእውነተኛ ፕሮፋይል ይመጣል፤ ‹ ተጭነው ወደ Lobby ይመለሳሉ
