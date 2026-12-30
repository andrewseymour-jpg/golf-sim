// Golf poker (Andrew, Dec 29): the range is laid out as a deck of cards, and every ball you hit gets one.
// "Cards big enough that every hit gets a card, but bad hits get bad cards (a 2 is close right off the tee)".
// "There should be no space to land and not get a card".
//
// Four lanes, one per suit, side by side across the range, fanning out from the tee (so a lane is a direction):
// spades on the far left, then hearts, diamonds, and clubs on the far right. The two outer lanes reach as far out to
// the side as a ball can go. Down each lane the cards climb from 2 just off the tee to the ace at the far end, and
// the ace's card runs on for ever, so every landing is on a card. Where a card is, is where the ball first lands
// (its carry), not where it rolls to, so the bounce never decides it.
// The rows are measured against the player's own driver carry, so a short hitter and a long hitter play the same game:
// the king is about a full drive, the ace past a great one.
// Each card can be taken once: a ball that lands on a card already taken gets the next lower one in that lane that
// is still there (or the next higher, at the bottom).
// Seven balls; the best five-card hand of the seven counts. Each ball scores what it adds to the best hand so far,
// so the balls' points add up to the hand's score.
export const SUITS = ['♠', '♥', '♦', '♣'];
export const SUIT_NAME = ['spades', 'hearts', 'diamonds', 'clubs'];
export const RED = [false, true, true, false];
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const BALLS = 7;
// where each row starts, as a share of the player's driver carry (the 2 starts at the tee)
export const ROW_AT = [0, 0.16, 0.24, 0.31, 0.38, 0.45, 0.52, 0.60, 0.68, 0.77, 0.86, 0.96, 1.08];
// the lanes' edges, in degrees from the middle of the range (+ = right): the inner two are 6 degrees wide each
export const LANE_EDGE = [-6, 0, 6];
// how the cards are painted: the outer lanes from 6 to 22 degrees out; past the paint a ball drops a card
// for every SIDE_STEP more (a wild shot off to the side gets a low card, never none)
export const OUTER = 22, SIDE_DROP = 22, SIDE_STEP = 5;
export const NEAR = 6;   // the 2s start this far from the tee (a ball that lands nearer still gets a 2)
export const ACE_END = 1.22;
export const laneSpan = l => [[-OUTER, -6], [-6, 0], [0, 6], [6, OUTER]][l];
// a card's patch of ground: angles in degrees and distances in metres from the tee
export function cellOf(lane, row, driver) {
  const D = Math.max(60, driver), [a0, a1] = laneSpan(lane);
  return { a0, a1, r0: Math.max(NEAR, ROW_AT[row] * D), r1: (row < 12 ? ROW_AT[row + 1] : ACE_END) * D };
}
export function rowOf(carry, driver) {
  const f = carry / Math.max(60, driver);
  let r = 0; for (let i = 0; i < ROW_AT.length; i++) if (f >= ROW_AT[i]) r = i;
  return r;
}
export function laneOf(angleDeg) { let l = 0; for (const e of LANE_EDGE) if (angleDeg >= e) l++; return l; }
// the card for a landing (x across, d down the range, metres from the tee)
export function cardAt(x, d, driver) {
  const carry = Math.hypot(x, d), ang = Math.atan2(x, Math.max(0.01, d)) * 180 / Math.PI;
  if (d <= 0.5) return { lane: x < 0 ? 0 : 3, row: 0 };
  let row = rowOf(carry, driver); const a = Math.abs(ang);
  if (a > SIDE_DROP) row = Math.max(0, row - Math.ceil((a - SIDE_DROP) / SIDE_STEP));
  return { lane: laneOf(ang), row };
}
const id = (lane, row) => lane * 13 + row;
// the card actually taken from a lane (taken: a set of ids already gone)
export function takeCard(lane, row, taken) {
  for (let r = row; r >= 0; r--) if (!taken.has(id(lane, r))) return { lane, row: r, id: id(lane, r), lower: r !== row };
  for (let r = row + 1; r < 13; r++) if (!taken.has(id(lane, r))) return { lane, row: r, id: id(lane, r), lower: false, higher: true };
  return null;
}
export const cardName = c => RANKS[c.row] + SUITS[c.lane];

// ---- hands ----
const CAT = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush', 'Royal flush'];
const BASE = [0, 100, 200, 300, 400, 500, 600, 700, 800, 1000];
// a five-card hand: { cat, name, score } (score at most 1000, a royal flush exactly 1000)
function five(cs) {
  const v = cs.map(c => c.row + 2).sort((a, b) => b - a), suits = new Set(cs.map(c => c.lane));
  const cnt = {}; for (const x of v) cnt[x] = (cnt[x] || 0) + 1;
  const groups = Object.entries(cnt).map(([r, n]) => [+r, n]).sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const flush = suits.size === 1 && cs.length === 5;
  const uniq = [...new Set(v)];
  let straightHi = 0;
  if (uniq.length === 5) { if (uniq[0] - uniq[4] === 4) straightHi = uniq[0]; else if (uniq.join() === '14,5,4,3,2') straightHi = 5; }
  let cat;
  if (straightHi && flush) cat = straightHi === 14 ? 9 : 8;
  else if (groups[0][1] === 4) cat = 7;
  else if (groups[0][1] === 3 && groups[1] && groups[1][1] >= 2) cat = 6;
  else if (flush) cat = 5;
  else if (straightHi) cat = 4;
  else if (groups[0][1] === 3) cat = 3;
  else if (groups[0][1] === 2 && groups[1] && groups[1][1] === 2) cat = 2;
  else if (groups[0][1] === 2) cat = 1;
  else cat = 0;
  if (cat === 9) return { cat, name: CAT[cat], score: 1000, hi: 14, lo: 13, suit: cs[0].lane };
  const p = straightHi || groups[0][0], s = straightHi ? 2 : (groups[1] ? groups[1][0] : 2);
  return { cat, name: CAT[cat], score: BASE[cat] + (p - 2) * 7 + Math.floor((s - 2) / 2), hi: p, lo: s, suit: flush ? cs[0].lane : -1 };
}
// the best five of up to nine cards (fewer than five: the best of what there is)
export function bestHand(cards) {
  if (!cards.length) return { cat: -1, name: 'No cards yet', score: 0, cards: [] };
  if (cards.length <= 5) { const h = five(cards); return { ...h, cards: cards.slice() }; }
  let best = null;
  const n = cards.length, pick = [];
  const rec = (i) => {
    if (pick.length === 5) { const h = five(pick.map(k => cards[k])); if (!best || h.score > best.score) best = { ...h, cards: pick.map(k => cards[k]) }; return; }
    for (let k = i; k < n; k++) { pick.push(k); rec(k + 1); pick.pop(); }
  };
  rec(0);
  return best;
}

// a hand said the way players say it: "Pair of kings", "Queens and 7s", "Straight to the 9", "Hearts flush"
const WORD = { 11: ['jack', 'jacks'], 12: ['queen', 'queens'], 13: ['king', 'kings'], 14: ['ace', 'aces'] };
const one = v => WORD[v] ? WORD[v][0] : String(v), many = v => WORD[v] ? WORD[v][1] : v + 's', cap = t => t.charAt(0).toUpperCase() + t.slice(1);
export function handName(h) {
  if (!h || h.cat < 0) return 'No cards yet';
  switch (h.cat) {
    case 0: return cap(one(h.hi)) + ' high';
    case 1: return 'Pair of ' + many(h.hi);
    case 2: return cap(many(h.hi)) + ' and ' + many(h.lo);
    case 3: return 'Three ' + many(h.hi);
    case 4: return 'Straight to the ' + one(h.hi);
    case 5: return cap(SUIT_NAME[h.suit]) + ' flush';
    case 6: return cap(many(h.hi)) + ' full of ' + many(h.lo);
    case 7: return 'Four ' + many(h.hi);
    case 8: return 'Straight flush to the ' + one(h.hi);
    default: return 'Royal flush';
  }
}
// one ball's card for a player: where it landed, then the next lower card in that lane they haven't got
// (cards: what they hold so far); points is what the card adds to their best hand
export function playBall(cards, land, driver) {
  const at = cardAt(land.x, land.d, driver), taken = new Set(cards.map(c => c.lane * 13 + c.row));
  const c = takeCard(at.lane, at.row, taken);
  if (!c) return null;
  const before = bestHand(cards).score, after = bestHand(cards.concat([c]));
  return { card: { lane: c.lane, row: c.row }, landed: at, moved: c.row !== at.row, pts: after.score - before, hand: after };
}
