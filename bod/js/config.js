/* =====================================================================
   Book of Dunes — configuration + backend adapter
   ---------------------------------------------------------------------
   FRONTEND VISUAL LAYER ONLY.
   Reel results, wins, jackpots and balance are decided by your backend.
   The built-in "demo" adapter below exists only so the visuals can be
   previewed offline (random reels, local fake balance). Replace it by
   defining window.BookAdapter BEFORE this script, or assign it later.

   Adapter contract (all methods return Promises)
     getBalance()  -> { balance }
     spin(bet)     -> {
        grid:    [[sym,sym,sym] x 5]        // grid[col][row], row 0 = top
        wins:    [{ line, symbol, count, amount, cells:[[col,row],...], tag? }]
        win:     total credited this spin
        balance: balance AFTER the spin
        jackpot: 'MINI'|'MINOR'|'MAJOR'|'GRAND'   (optional)
     }
     claimBonus()  -> { amount, balance }       (optional)
     topUp(n)      -> { balance }               (optional, demo only)
   ===================================================================== */
window.BOOK_CONFIG = {
  gameName: 'Book of Dunes',
  currency: 'ETB',
  startBalance: 2450,
  bets: [1, 2, 5, 10, 20, 50, 100, 200, 500],
  defaultBet: 10,
  chips: [1, 5, 10, 50, 100],
  maxBet: 500,
  jackpots: { GRAND: 500000, MAJOR: 100000, MINOR: 50000, MINI: 20000 },
  cols: 5, rows: 3,
  // id, image, wild/scatter flags, demo weights and demo pay multipliers (x line stake)
  symbols: [
    { id: 'ruby',     img: 'assets/img/sym_ruby.png',     w: 18, pay: [0, 0, 2, 5, 15] },
    { id: 'sapphire', img: 'assets/img/sym_sapphire.png', w: 0, pay: [0, 0, 2, 5, 15] },
    { id: 'ankh',     img: 'assets/img/sym_ankh.png',     w: 14, pay: [0, 0, 3, 8, 25] },
    { id: 'pyramid',  img: 'assets/img/sym_pyramid.png',  w: 0, pay: [0, 0, 3, 8, 25] },
    { id: 'cat',      img: 'assets/img/sym_cat.png',      w: 11, pay: [0, 0, 4, 10, 40] },
    { id: 'scarab',   img: 'assets/img/sym_scarab.png',   w: 9,  pay: [0, 0, 5, 15, 60] },
    { id: 'mask',     img: 'assets/img/sym_mask.png',     w: 6,  pay: [0, 0, 8, 25, 100] },
    { id: 'eye',      img: 'assets/img/sym_eye.png',      w: 5,  pay: [0, 0, 10, 40, 200] },
    { id: 'book',     img: 'assets/img/sym_book.png',     w: 5,  pay: [0, 0, 0, 0, 0], wild: true, scatter: [0, 0, 2, 10, 50] }
  ],
  paylines: [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2]]
};

