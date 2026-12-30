// Golf poker's hands by real poker rules: 7462 classes; close hands in the right order (three aces with a king over
// three aces with a queen, two flushes, two pair with different fifth cards, the five-high straight lowest); the best
// five of seven picked by those rules; a posted hand that the board's own total ranks rightly, carrying its five cards;
// an older post named only as far as its total can tell.
import * as R from '../js/pokerrank.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const RK = { 2: 0, 3: 1, 4: 2, 5: 3, 6: 4, 7: 5, 8: 6, 9: 7, 10: 8, J: 9, Q: 10, K: 11, A: 12 }, SU = { s: 0, h: 1, d: 2, c: 3 };
const C = t => t.split(' ').map(x => ({ row: RK[x.slice(0, -1)], lane: SU[x.slice(-1)] }));
const H = t => R.bestFive(C(t));
ok(R.CLASSES() === 7462, `7462 classes of hand (${R.CLASSES()})`);
ok(H('As Ks Qs Js 10s').score === 7462 && H('7s 5h 4d 3c 2s').score === 1, 'a royal flush is the best (7462), 7-5-4-3-2 the least (1)');
const pairs = [
  ['As Ad Ac Kh 2d', 'As Ad Ac Qh Jd', 'three aces, king high, beats three aces, queen high'],
  ['Ah 9h 7h 5h 3h', 'Kd Qd Jd 9d 7d', 'an ace-high flush beats a king-high flush'],
  ['Ah 9h 7h 5h 3h', 'Ad 9d 7d 5d 2d', 'flushes go to the last card: A 9 7 5 3 beats A 9 7 5 2'],
  ['Kh Kd 7s 7c As', 'Kh Kd 7s 7c Qs', 'two pair, the fifth card decides: ace over queen'],
  ['Kh Kd 7s 7c 2s', 'Kh Kd 6s 6c As', 'kings and 7s beat kings and 6s whatever the fifth card'],
  ['6h 5d 4s 3c 2h', '5h 4d 3s 2c Ah', 'a six-high straight beats the five-high (ace low) straight'],
  ['2h 2d 2s Kc Kh', 'Ah Ad As Kc Qh', 'any full house beats three of a kind'],
  ['Qh Qd 9s 5c 3h', 'Qs Qc 9h 5d 2h', 'a pair goes to the last kicker']
];
for (const [a, b, m] of pairs) { const x = H(a), y = H(b); ok(x.score > y.score && R.cmpKey(x.key, y.key) > 0, `${m} (${x.score} over ${y.score})`); }
ok(H('As Ad Ac Kh 2d').score === H('Ah Ac Ad Ks 2c').score, 'the same hand in other suits is a tie');
// the best five of seven keeps the king beside three aces, not the queen
const b7 = H('As Ad Ac Qh Kd 3s 2c');
ok(R.nameOf(b7) === 'Three aces, king high' && b7.cards.length === 5 && b7.cards.map(c => c.row + 2).join() === '14,14,14,13,12', `best five of seven: ${R.nameOf(b7)} (${b7.cards.map(c => c.row + 2).join(' ')})`);
ok(R.nameOf(H('Kh Kd 7s 7c As')) === 'Kings and 7s, ace high' && R.nameOf(H('Ah 9h 7h 5h 3h')) === 'Hearts flush, ace high' && R.nameOf(H('5h 4d 3s 2c Ah')) === 'Straight to the 5', 'names: ' + ['Kh Kd 7s 7c As', 'Ah 9h 7h 5h 3h', '5h 4d 3s 2c Ah'].map(t => R.nameOf(H(t))).join(' · '));
ok(H('5h 4d 3s 2c Ah').cards.map(c => c.row + 2).join() === '5,4,3,2,14', 'the five-high straight reads 5 4 3 2 A');
// posting: nine numbers of 0 to 1000 that add up to the class (plus 300) and carry the five cards
let bad = 0, n = 0;
for (let i = 0; i < 4000; i++) {
  const deck = []; for (let l = 0; l < 4; l++) for (let r = 0; r < 13; r++) deck.push({ row: r, lane: l });
  for (let j = deck.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [deck[j], deck[k]] = [deck[k], deck[j]]; }
  const h = R.bestFive(deck.slice(0, 7)), e = R.encodeHand(h); n++;
  if (!e || e.length !== 9 || e.some(v => v < 0 || v > 1000 || !Number.isInteger(v)) || e.reduce((a, b) => a + b, 0) !== h.score + R.POST_ADD) { bad++; continue; }
  const d = R.decodeHand(e); if (!d || d.score !== h.score || R.nameOf(d) !== R.nameOf(h)) bad++;
}
const top = R.encodeHand(H('As Ks Qs Js 10s'));
ok(!bad && top && top.reduce((a, b) => a + b, 0) === 7462 + R.POST_ADD, `${n} random hands post as nine numbers the board takes, and come back the same (${bad} wrong; a royal flush posts ${top})`);
// the week's board: poker order, shared places for true ties, older posts named only as far as they can be
const post = t => ({ nickname: t, shots: R.encodeHand(H(t)), played: '2026-12-30' });
const rows = R.rankRows([post('As Ad Ac Qh Jd'), post('Kh Kd 7s 7c As'), post('As Ad Ac Kh 2d'), post('Ah Ac Ad Ks 2c'),
  { nickname: 'old', shots: [100, 100, 100, 100, 100, 100, 214, 0], score: 314 + 400 - 400, played: '2026-12-30' }]);
ok(rows.map(r => r.place).join() === '1,1,3,4,5' && /Three aces, king high/.test(R.nameOf(rows[0].hand)), 'the board: ' + rows.map(r => r.place + '. ' + (r.hand.old ? r.hand.name : R.nameOf(r.hand))).join(' · '));
const old = R.fromOldScore(300 + 12 * 7 + 5);
ok(old.name === 'Three aces', `an older post's total shows only what it can tell: "${old.name}"`);
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
