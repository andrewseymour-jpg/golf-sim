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
import * as PR from './pokerrank.js?v=7a819badc8';
export const SUITS = ['♠', '♥', '♦', '♣'];
export const SUIT_NAME = PR.SUIT_NAME;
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

// ---- hands: real poker rules (js/pokerrank.js, Dec 30), with the hand's class (1 to 7462) as its points ----
// the best five of up to nine cards (fewer than five: the best of what there is)
export function bestHand(cards) {
  if (!cards.length) return { cat: -1, name: 'No cards yet', score: 0, cards: [], key: [-1] };
  return PR.bestFive(cards);
}
// a hand said the way players say it: "Three aces, king high", "Kings and 7s, ace high", "Hearts flush, ace high"
export const handName = h => PR.nameOf(h);
// the hand as the weekly board takes it: nine numbers that add up to its place in poker order and carry its five cards
export function postShots(cards) { const h = bestHand(cards); return h.cards.length === 5 ? PR.encodeHand(h) : null; }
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
