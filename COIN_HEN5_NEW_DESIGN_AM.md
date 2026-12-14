# Coin Hen 5 - new design + real betting (slot_30)

Design: coin-hen-5 demo (hen, title, 7 symbols, jackpot-style tiles, recent winners, chips, Auto, Max Bet, Spin) in `coin_hen5/` (isolated frame, same pattern as Book of Dunes).
Real betting: every spin is a normal server round `/games/slot_30/round/start` + `/action` (slot_math.py: 5x3, 10 lines, Wild, Scatter + 8 free spins x2). The stage only draws what the server returned; it has no random result, local balance, local paytable, fake jackpot or fake winners.

Symbols (server -> art): a chick, b corn, c barn, d red 7, e coin (top), W wild hen, S egg nest (scatter, 3+ = free spins).
Changed from the demo (because they were fake): the 4 jackpot tiles now show real paytable multiples from the server table (tap = paytable); Recent Winners = real `/wins/recent`; balance = real wallet; "+" opens Wallet; new back button; Ranking opens the leaderboard; free-spin counter badge.

Files: coin_hen5/ (index.html, style.css, game.js, assets/), kdm_coin_hen5.js (bridge), kdm_slot.js (slot_30 hook), index.html (script tag), kdm_mini_app.py (public file list),
coin_hen5_regression_test.py. Also fixed: kdm_book_of_dunes.js was missing from the public file list, so Book of Dunes could not load its bridge (it silently fell back to the plain slot).
Math, RTP, house edge, wallet and payments are untouched.
