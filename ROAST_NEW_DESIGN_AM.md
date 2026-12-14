# Chicken Roast — አዲስ ዲዛይን (chicken-roast demo) + እውነተኛ ቤት

- ዲዛይን: kdm_roast.js + kdm_roast_stage.css + roast_art/ (3D ዶሮ በእሳት ላይ፣ 5 ሳህኖች 1.5x/2x/3x/5x/10x)
- ሎጂክ: roast_math.py — ሰርቨሩ ሳህኑን ይመርጣል (ወይም ዶሮው ይቃጠላል)። RTP በትክክል 95% (1900/2000)
- ክፍያ: /api/games/roast/round/start + /action ← እውነተኛ ሂሳብ፤ የጃክፖት ቁጥሮች ሐሰተኛ አይደሉም፣ bet × እውነተኛ multiplier ናቸው
- three.js r128 ከ cdnjs ይጫናል (CSP ፈቅዷል)፤ ኢንተርኔት ከሌለ ጠፍጣፋ ዶሮ ይታያል
