// Golf poker, second version (Andrew, Dec 30): a short game with one club, the 9 iron, played on a giant felt card
// table. "Cards should be from say 25 yards to 150 yards (or whatever the top end range of the club is). Shots too short
// are a do-over. Full power shots hit the back row. Cards could be random, and it should be whatever card the ball hits,
// not where it rolls to." "In this format the cards shouldn't be so skewed, they should be more square in size."
// "Let's have anything wide or long hit an imaginary wall and bounce back in."
//
// The table: 35 square cards, 5 across and 7 deep, face up, dealt from a deck shuffled by the game's seed (so every
// player in a game, and everyone on the same weekly board, sees the same deal). The first row starts 25 yards out and
// the back row ends a little past the player's own full 9 iron, so a full swing lands in the back row. The card is the
// one under the ball where it first comes down (after a bounce off a wall, if it hit one), not where it rolls to, and
// the seams between cards count as the nearest card. A ball that comes down short of the first row is a do-over and
// doesn't use up a ball, unless it hit a wall first: then it takes the nearest front-row card. When a card is taken, the
// next card of the deck takes its place, so every spot always has a card.
// The walls: an invisible wall of any height along the sides and the back of the table. A ball bounces off it and back
// in, harder hits further back, so aiming at a wall is a gamble, not a way to pick a card.
// Seven balls; the best five-card hand of the seven counts (the game works it out). Each ball scores what it adds to
// the best hand so far, so the balls' points add up to the hand's score.
export const SUITS = ['♠', '♥', '♦', '♣'];
export const SUIT_NAME = ['spades', 'hearts', 'diamonds', 'clubs'];
export const RED = [false, true, true, false];
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const BALLS = 7, COLS = 5, ROWS = 7, ON_TABLE = COLS * ROWS;
export const CLUB = '9i';
export const FRONT = 25 * 0.9144;            // the first row starts 25 yards out (metres)
export const BACK_PAST = 1.06;               // the back row ends this share past a full 9 iron's carry
export const GAP = 0.06;                     // the felt showing between cards, a share of a card (it counts as the nearest card)
export const WALL_OUT = 2.5;                 // the walls stand this far outside the cards (metres), on the table's rail
export const WALL_E = 0.55;                  // how much of its speed into the wall a ball keeps coming back, on average
// Scores posted by this version carry one more entry (a 0) after the seven balls, so the weekly board can tell them
// from the first version's (seven entries) without a change on the server. The total is the same.
export const POST_MARK = 0;
export const isV2Post = shots => Array.isArray(shots) && shots.length === BALLS + 1;

// the table for a player whose full 9 iron carries `carry` metres: everything in metres from the tee, x across
// (+ right), d down the range
export function tableOf(carry) {
  const back = Math.max(FRONT + 40, Math.max(60, carry) * BACK_PAST), cell = (back - FRONT) / ROWS, half = cell * COLS / 2;
  return { front: FRONT, back, cell, half, wallX: half + WALL_OUT, wallD: back + WALL_OUT };
}
// a card's spot: col 0 is the far left, row 0 the front
export function cellOf(col, row, T) {
  const x0 = -T.half + col * T.cell, d0 = T.front + row * T.cell;
  return { x0, x1: x0 + T.cell, d0, d1: d0 + T.cell, x: x0 + T.cell / 2, d: d0 + T.cell / 2, gap: T.cell * GAP };
}
// the spot under a landing; short: in front of the first row
export function spotAt(x, d, T) {
  const col = Math.max(0, Math.min(COLS - 1, Math.floor((x + T.half) / T.cell)));
  const row = Math.max(0, Math.min(ROWS - 1, Math.floor((d - T.front) / T.cell)));
  return { col, row, slot: row * COLS + col, short: d < T.front };
}
// the walls, for the ball's flight and roll: the side or back face a point is past, as the face's normal (pointing
// back in), or null. Only past the front line (no wall between the tee and the table).
export function wallAt(x, y, z, T) {
  const d = -z;
  if (d < 0) return null;
  let nx = 0, nz = 0, wall = '';
  if (x > T.wallX) { nx = -1; wall = 'right'; } else if (x < -T.wallX) { nx = 1; wall = 'left'; } else if (d > T.wallD) { nz = 1; wall = 'back'; } else return null;
  // a lively wall: each spot on it throws the ball back a little differently, in how much of its speed it keeps and
  // in which way it comes off, so the same hard shot at the wall doesn't come back to the same card
  const h = k => { const s = Math.sin(Math.round(x * 3) * 12.9898 + Math.round(y * 3) * 78.233 + Math.round(z * 3) * 37.719 + k * 4.1) * 43758.5453; return s - Math.floor(s); };
  const turn = (h(1) - 0.5) * 1.1, up = (h(2) - 0.5) * 0.5, c = Math.cos(turn), s = Math.sin(turn);
  const tx = nx * c - nz * s, tz = nx * s + nz * c, l = Math.hypot(tx, up, tz);
  return { nx: tx / l, ny: up / l, nz: tz / l, e: WALL_E * (0.45 + 1.1 * h(3)), wall };
}

// the deck, shuffled by the seed (cards are { lane: suit, row: rank }, id = suit * 13 + rank)
function rnd(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function deal(seed) {
  const R = rnd(seed * 7 + 91), deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  return { table: deck.slice(0, ON_TABLE), deck: deck.slice(ON_TABLE) };
}
export const cardOf = id => ({ lane: Math.floor(id / 13), row: id % 13 });
export const idOf = c => c.lane * 13 + c.row;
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
// one ball for a player (st: { cards, table, deck }): the card where it came down, taken off the table and replaced
// from the deck. land: { x, d } where the ball first came down; walled: it hit a wall on the way.
// Returns { redo } for a short ball that hit no wall, or { card, slot, pts, hand, walled }.
export function playBall(st, land, T, walled) {
  const at = spotAt(land.x, land.d, T);
  if (at.short && !walled) return { redo: true };
  const id = st.table[at.slot];
  if (id == null) return null;
  const card = cardOf(id), before = bestHand(st.cards).score;
  st.cards.push(card);
  st.table[at.slot] = st.deck.length ? st.deck.shift() : null;
  const hand = bestHand(st.cards);
  return { card, slot: at.slot, col: at.col, row: at.row, pts: hand.score - before, hand, walled: !!walled };
}
