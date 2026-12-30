// Golf poker's rules: every landing gets a card, the hands, and a ball's points adding up to the hand.
//   node tests/poker.test.mjs
import * as P from '../js/poker.js';
let f = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) f++; };
const D = 205;
// every landing gets a card
let none = 0; for (let x = -300; x <= 300; x += 3) for (let d = -20; d <= 330; d += 3) { const c = P.cardAt(x, d, D); if (!(c.lane >= 0 && c.lane <= 3 && c.row >= 0 && c.row <= 12)) none++; }
ok(none === 0, 'every landing anywhere gets a card');
ok(P.cardAt(0, 15, D).row === 0, 'a topped ball 15 m out is a 2');
const k = P.cardAt(-10, D, D); ok(P.RANKS[k.row] === 'K' && P.SUITS[k.lane] === '♥', `a full drive just left of centre is the king of hearts (${P.cardName(k)})`);
ok(P.cardAt(0, D * 1.12, D).row === 12, 'past a great drive is an ace');
ok(P.cardAt(Math.tan(40 * Math.PI / 180) * 150, 150, D).row < P.cardAt(Math.tan(20 * Math.PI / 180) * 150, 150, D).row, 'a wild ball far off to the side gets a lower card');
// hands
const c = (r, l) => ({ row: P.RANKS.indexOf(r), lane: l });
const H = cs => P.handName(P.bestHand(cs));
ok(H([c('K', 0), c('K', 1), c('3', 2)]) === 'Pair of kings', H([c('K', 0), c('K', 1), c('3', 2)]));
ok(H([c('Q', 0), c('Q', 1), c('7', 2), c('7', 3), c('2', 0)]) === 'Queens and 7s', H([c('Q', 0), c('Q', 1), c('7', 2), c('7', 3), c('2', 0)]));
ok(H([c('5', 0), c('6', 1), c('7', 2), c('8', 3), c('9', 0), c('2', 1), c('2', 2)]) === 'Straight to the 9', 'straight in seven cards');
ok(H(['2', '5', '9', 'J', 'K'].map(r => c(r, 1))) === 'Hearts flush', 'flush');
ok(P.bestHand(['10', 'J', 'Q', 'K', 'A'].map(r => c(r, 3))).score === 1000, 'royal flush is 1000');
// points add up to the hand, never negative
let bad = 0, sumBad = 0;
for (let t = 0; t < 3000; t++) { const cards = []; let sum = 0; for (let b = 0; b < 7; b++) { const r = P.playBall(cards, { x: (Math.random() - 0.5) * 200, d: Math.random() * 280 }, D); if (r.pts < 0) bad++; sum += r.pts; cards.push(r.card); } if (sum !== P.bestHand(cards).score) sumBad++; if (new Set(cards.map(q => q.lane * 13 + q.row)).size !== 7) sumBad++; }
ok(!bad && !sumBad, `7 balls: no ball loses points, no card twice, the balls add up to the hand (${bad}, ${sumBad})`);
const taken = P.playBall([c('9', 1)], { x: -5, d: P.cellOf(1, 7, D).r0 + 3 }, D);
ok(taken.moved && P.cardName(taken.card) === '8♥', `landing on a card you hold gives the next lower one (${P.cardName(taken.card)})`);
console.log(f ? f + ' FAILED' : 'all passed');
