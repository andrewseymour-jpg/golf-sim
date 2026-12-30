// Golf poker (second version, Dec 30): the table, the deal, do-overs, the walls, the hands, a ball's points adding up
// to the hand, and that aiming at a wall is no better than aiming at a card.
//   node tests/poker.test.mjs
import * as P from '../js/poker.js';
let f = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) f++; };
const YD = 0.9144, C9 = 122 * YD, T = P.tableOf(C9);
ok(Math.abs(T.front - 25 * YD) < 0.01, `the first row starts 25 yards out (${(T.front / YD).toFixed(1)})`);
ok(C9 > T.back - T.cell && C9 < T.back, `a full 9 iron lands in the back row (${(C9 / YD).toFixed(0)} yd, back row ${((T.back - T.cell) / YD).toFixed(0)} to ${(T.back / YD).toFixed(0)})`);
ok(P.ON_TABLE === 35 && P.COLS * P.ROWS === 35, '35 cards on the table');
const cl = P.cellOf(2, 3, T); ok(Math.abs((cl.x1 - cl.x0) - (cl.d1 - cl.d0)) < 1e-9, 'the cards are square');
// the deal: the same seed, the same table; 52 different cards between table and deck
const a = P.deal(1000), b = P.deal(1000), c2 = P.deal(1001);
ok(a.table.join() === b.table.join(), 'the same seed deals the same table');
ok(a.table.join() !== c2.table.join(), 'another seed deals another table');
ok(new Set(a.table.concat(a.deck)).size === 52 && a.table.length === 35, 'a full deck: 35 on the table, 17 to come');
// every landing past the front line gets a card, seams too
let none = 0;
for (let x = -T.wallX; x <= T.wallX; x += 0.7) for (let d = T.front; d <= T.wallD; d += 0.7) { const s = P.spotAt(x, d, T); if (s.short || s.slot < 0 || s.slot >= 35) none++; }
ok(none === 0, 'every landing on the table gets a card, the seams and the rail too');
ok(P.spotAt(0, T.front - 1, T).short, 'a ball short of the first row is short');
// do-over: short with no wall; short after a wall takes the front row
const st = { cards: [], ...P.deal(7) };
ok(P.playBall(st, { x: 0, d: 10 }, T, false).redo === true && st.cards.length === 0, 'short of the cards: a do-over, no ball used');
const w = P.playBall(st, { x: 0, d: 10 }, T, true); ok(w && w.card && w.row === 0, 'short after hitting a wall: the nearest front-row card');
// the card under the ball is taken, and the next card of the deck takes its place
const st2 = { cards: [], ...P.deal(9) }, slot = 2 * P.COLS + 1, want = st2.table[slot], next = st2.deck[0], cc = P.cellOf(1, 2, T);
const r = P.playBall(st2, { x: cc.x, d: cc.d }, T, false);
ok(P.idOf(r.card) === want && st2.table[slot] === next, `the card under the ball is taken (${P.cardName(r.card)}) and the deck fills its spot`);
// the walls: past a side or the back, pointing back in; none between the tee and the table
ok(P.wallAt(T.wallX + 0.1, 10, -50, T).nx < -0.8 && P.wallAt(-T.wallX - 0.1, 30, -50, T).nx > 0.8 && P.wallAt(T.wallX + 0.1, 60, -50, T), 'side walls push back in, at any height');
ok(P.wallAt(0, 50, -(T.wallD + 0.1), T).nz > 0.8, 'the back wall pushes back in');
ok(!P.wallAt(0, 1, -50, T) && !P.wallAt(T.wallX + 5, 1, 2, T), 'no wall on the table or behind the tee');
// hands
const c = (rk, l) => ({ row: P.RANKS.indexOf(rk), lane: l });
const H = cs => P.handName(P.bestHand(cs));
ok(H([c('K', 0), c('K', 1), c('3', 2)]) === 'Pair of kings', H([c('K', 0), c('K', 1), c('3', 2)]));
ok(H([c('5', 0), c('6', 1), c('7', 2), c('8', 3), c('9', 0), c('2', 1), c('2', 2)]) === 'Straight to the 9', 'the best five of seven: a straight');
ok(P.bestHand(['10', 'J', 'Q', 'K', 'A'].map(rk => c(rk, 3))).score === 7462, 'royal flush is the best hand (7462)');
// points add up to the hand, never negative, no card twice
let bad = 0, sumBad = 0;
for (let t = 0; t < 2000; t++) {
  const s = { cards: [], ...P.deal(t) }; let sum = 0, n = 0;
  while (n < 7) { const q = P.playBall(s, { x: (Math.random() - 0.5) * 2 * T.wallX, d: T.front + Math.random() * (T.wallD - T.front) }, T, false); if (q.pts < 0) bad++; sum += q.pts; n++; }
  if (sum !== P.bestHand(s.cards).score) sumBad++; if (new Set(s.cards.map(P.idOf)).size !== 7) sumBad++;
}
ok(!bad && !sumBad, `7 balls: no ball loses points, no card twice, the balls add up to the hand (${bad}, ${sumBad})`);
ok(P.isV2Post([1, 2, 3, 4, 5, 6, 7, 0]) && !P.isV2Post([1, 2, 3, 4, 5, 6, 7]), 'this version posts 8 entries, the first version 7');
console.log(f ? f + ' FAILED' : 'all passed');
