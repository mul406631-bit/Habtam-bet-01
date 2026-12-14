/* Book of Dunes -> Tolo Birr bridge. All outcomes/balance come from the server through window.parent.__bodHost. */
(function () {
  var P = window.parent, H = P && P.__bodHost, C = window.BOOK_CONFIG;
  if (!H) { document.body.innerHTML = '<p style="color:#fff;padding:24px">Open Book of Dunes from the Tolo Birr lobby.</p>'; throw new Error('no host'); }
  var b = H.boot;
  C.bets = b.bets; C.chips = b.chips; C.defaultBet = b.defaultBet; C.maxBet = b.maxBet; C.table = b.table;
  C.tierSym = { a: 'ruby', b: 'ankh', c: 'scarab', d: 'mask', e: 'eye' };
  C.tierName = { a: 'RUBIES', b: 'ANKHS', c: 'SCARABS', d: 'MASKS', e: 'EYES' };
  var tg = P.Telegram && P.Telegram.WebApp;
  window.Telegram = { WebApp: { HapticFeedback: tg && tg.HapticFeedback, safeAreaInset: tg && tg.safeAreaInset, contentSafeAreaInset: tg && tg.contentSafeAreaInset, onEvent: function (e, f) { try { tg && tg.onEvent(e, f); } catch (_) {} } } };
  window.BookAdapter = { demo: false, getBalance: H.balance, spin: H.spin, recent: H.recent, openWallet: H.openWallet, exit: H.exit };
})();
