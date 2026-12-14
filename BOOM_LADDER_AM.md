# Boom Ladder (አዲስ ዲዛይን፣ እውነተኛ ውርርድ)

- ጌም: `tower` ገጽ (ስሙ "Boom Ladder")። ዲዛይኑ በ canvas: `kdm_boom.js`, `kdm_boom.css`, `boom_art/*` (4 ምስሎች)።
- ሰርቨር: `realtime_engine_v3.py` -- አዲስ ደረጃ `ladder` (BOOMLADDER_PS)። እያንዳንዱ ደረጃ በሰርቨር ይወሰናል (round/start -> action step -> action cashout)።
- ማባዣዎች 2x / 5x / 12x / 25x / 50x / 100x = RTP / (ወደዚያ ደረጃ የመድረስ ዕድል)፤ RTP በ house edge ቅንብር (95%)።
- ተጫዋቹ ግብ ደረጃ ይመርጣል፤ CLIMB ሲጫን ደረጃ በደረጃ ይወጣል፤ ግቡ ላይ ራስ-ሰር Cash Out፤ ቦምብ ከተመታ ውርርዱ ይጠፋል። ከመሃል CASH OUT ይቻላል።
- ቀሪ ሂሳብ፣ Bet ገደብ (min/max) እና ክፍያ ሁሉ ከሰርቨር ይመጣሉ። ገጹ ቢዘጋ ወይም ቢቋረጥ ያልተጠናቀቀ ዙር ተመልሶ ይቀጥላል።
- ማስታወሻ: በስዕሉ ላይ ያሉት MINI/MINOR/MAJOR/GRAND ቁጥሮች ማሳያ ብቻ ናቸው፤ jackpot አይከፈልም (backend jackpot pool የለም)።
- ሙከራ: `ROAD_GAME=tower PYTHONPATH=. python3 chicken_road_regression_test.py` -> PASS
