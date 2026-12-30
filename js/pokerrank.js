// Golf poker's hands ranked by real poker rules (Dec 30; Andrew: the board should be "sorted by best poker hand").
// Every five-card hand falls in one of 7462 classes, from 7-5-4-3-2 of mixed suits (1) to a royal flush (7462); two
// hands of the same class are a true tie. The class number is the hand's points, so points and hands never disagree.
// A card is { row, lane }: row 0 is a 2 and row 12 an ace; lane is the suit.
const CAT = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush', 'Royal flush'];

// the hand's key: its kind, then the ranks that decide it, most important first
// (pairs and sets before single cards, higher first; a straight by its top card, the five-high straight as a 5)
export function keyOf(ranks, flush) {
  const v = ranks.slice().sort((a, b) => b - a);
  const cnt = {}; for (const x of v) cnt[x] = (cnt[x] || 0) + 1;
  const groups = Object.entries(cnt).map(([r, n]) => [+r, n]).sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const order = []; for (const [r, n] of groups) for (let i = 0; i < n; i++) order.push(r);
  let straightHi = 0;
  if (groups.length === 5) { if (v[0] - v[4] === 4) straightHi = v[0]; else if (v.join() === '14,5,4,3,2') straightHi = 5; }
  let cat;
  if (straightHi && flush) cat = straightHi === 14 ? 9 : 8;
  else if (groups[0][1] === 4) cat = 7;
  else if (groups[0][1] === 3 && groups[1] && groups[1][1] === 2) cat = 6;
  else if (flush) cat = 5;
  else if (straightHi) cat = 4;
  else if (groups[0][1] === 3) cat = 3;
  else if (groups[0][1] === 2 && groups[1] && groups[1][1] === 2) cat = 2;
  else if (groups[0][1] === 2) cat = 1;
  else cat = 0;
  return straightHi ? [cat, straightHi] : [cat, ...order];
}
export function cmpKey(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}
// every class, weakest first, once
let TABLE = null, LIST = null;
function table() {
  if (TABLE) return TABLE;
  const keys = new Map();
  const add = (ranks, flush) => { const k = keyOf(ranks, flush); keys.set(k.join(','), k); };
  const r = [];
  const rec = (start, left) => {
    if (left === 0) { const cnt = {}; for (const x of r) cnt[x] = (cnt[x] || 0) + 1; if (Object.values(cnt).some(n => n > 4)) return; add(r, false); if (Object.keys(cnt).length === 5) add(r, true); return; }
    for (let x = start; x <= 14; x++) { r.push(x); rec(x, left - 1); r.pop(); }
  };
  rec(2, 5);
  const list = [...keys.values()].sort(cmpKey);
  LIST = list; TABLE = new Map(list.map((k, i) => [k.join(','), i + 1]));
  return TABLE;
}
export const CLASSES = () => table().size;
// fewer than five cards: the points of the weakest full hand that starts the same way (a pair of kings with two cards
// to come scores as the lowest pair of kings), so each ball's points still add up as the hand grows
function partial(key) {
  table();
  let lo = 0, hi = LIST.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (cmpKey(LIST[m], key) >= 0) hi = m; else lo = m + 1; }
  return lo + 1;
}
// a five-card hand: { cat, name, key, score (1 to 7462), cards (best first) }
export function rankFive(cs) {
  const flush = cs.length === 5 && new Set(cs.map(c => c.lane)).size === 1;
  const key = keyOf(cs.map(c => c.row + 2), flush);
  const score = cs.length === 5 ? table().get(key.join(',')) : cs.length ? partial(key) : 0;
  return { cat: key[0], name: CAT[key[0]], key, score, cards: orderCards(cs, key), suit: flush ? cs[0].lane : -1 };
}
// the cards in the order that reads the hand: the pair, set or four together, highest first, then the rest high to low;
// a straight from its top card (the five-high straight with its ace last)
export function orderCards(cs, key) {
  const rank = c => c.row + 2;
  const cnt = {}; for (const c of cs) cnt[rank(c)] = (cnt[rank(c)] || 0) + 1;
  const out = cs.slice().sort((a, b) => (cnt[rank(b)] - cnt[rank(a)]) || (rank(b) - rank(a)) || (a.lane - b.lane));
  if (key && (key[0] === 4 || key[0] === 8) && key[1] === 5) { const ace = out.filter(c => rank(c) === 14); return out.filter(c => rank(c) !== 14).concat(ace); }
  return out;
}
// the best five of up to nine cards (fewer than five: what there is, scored 0 until there are five)
export function bestFive(cards) {
  if (cards.length <= 5) return rankFive(cards);
  let best = null; const n = cards.length, pick = [];
  const rec = i => {
    if (pick.length === 5) { const h = rankFive(pick.map(k => cards[k])); if (!best || cmpKey(h.key, best.key) > 0) best = h; return; }
    for (let k = i; k < n; k++) { pick.push(k); rec(k + 1); pick.pop(); }
  };
  rec(0);
  return best;
}

// ---- names ----
const WORD = { 11: ['jack', 'jacks'], 12: ['queen', 'queens'], 13: ['king', 'kings'], 14: ['ace', 'aces'] };
const one = v => WORD[v] ? WORD[v][0] : String(v), many = v => WORD[v] ? WORD[v][1] : v + 's', cap = t => t.charAt(0).toUpperCase() + t.slice(1);
export const SUIT_NAME = ['spades', 'hearts', 'diamonds', 'clubs'];
// "Three aces, king high", "Kings and 7s, ace high", "Hearts flush, ace high", "Straight to the 9"
export function nameOf(h) {
  if (!h || h.cat == null || h.cat < 0 || !h.key) return 'No cards yet';
  const k = h.key, five = h.cards && h.cards.length === 5;
  const hiTail = v => v ? `, ${one(v)} high` : '';
  switch (h.cat) {
    case 0: return cap(one(k[1])) + ' high';
    case 1: return 'Pair of ' + many(k[1]) + (five ? hiTail(k[3]) : '');
    case 2: return cap(many(k[1])) + ' and ' + many(k[3]) + (five ? hiTail(k[5]) : '');
    case 3: return 'Three ' + many(k[1]) + (five ? hiTail(k[4]) : '');
    case 4: return 'Straight to the ' + one(k[1]);
    case 5: return cap(SUIT_NAME[h.suit] || '') + ' flush, ' + one(k[1]) + ' high';
    case 6: return cap(many(k[1])) + ' full of ' + many(k[4]);
    case 7: return 'Four ' + many(k[1]) + (five ? hiTail(k[5]) : '');
    case 8: return 'Straight flush to the ' + one(k[1]);
    default: return 'Royal flush';
  }
}

// ---- a posted hand, inside the weekly board's rules (Dec 30) ----
// The board takes 5 to 9 whole numbers of 0 to 1000 a score, adds them up for the total and keeps each nickname's best
// total. A hand posts as nine numbers: the first five each carry one of its cards (the number's remainder over 52)
// and the nine add up to its class plus 300 (room for the cards' own numbers in the weakest hands), so the board's own
// total orders hands by poker rules, and the five cards come back with it. The first version posted seven numbers, the second eight; this one posts nine, so they can be told apart.
export const POST_LEN = 9, POST_ADD = 300;
export const cardCode = c => c.lane * 13 + c.row;
export const cardFrom = n => ({ lane: Math.floor(n / 13), row: n % 13 });
export function encodeHand(h) {
  const cards = h.cards.slice(0, 5), out = [];
  let left = h.score + POST_ADD - cards.reduce((a, c) => a + cardCode(c), 0);
  if (left < 0) return null;
  for (const c of cards) { const code = cardCode(c), k = Math.min(Math.floor((1000 - code) / 52), Math.floor(left / 52)); out.push(code + 52 * k); left -= 52 * k; }
  for (let i = 0; i < POST_LEN - 5; i++) { const v = Math.min(1000, left); out.push(v); left -= v; }
  return left === 0 ? out : null;
}
export function decodeHand(shots) {
  if (!Array.isArray(shots) || shots.length !== POST_LEN) return null;
  const cards = shots.slice(0, 5).map(v => cardFrom(v % 52));
  const h = rankFive(cards), total = shots.reduce((a, b) => a + b, 0);
  return h.score + POST_ADD === total ? h : null;   // a post that doesn't add up to its own cards is left unnamed
}
// what the second version's total (its old 0 to 1000 points) can still say: the kind of hand and its main rank, never
// a guess at a kicker, a second pair or a suit it can't tell
const BASE = [0, 100, 200, 300, 400, 500, 600, 700, 800, 1000];
export function fromOldScore(score) {
  score = +score || 0;
  if (score >= 1000) return { cat: 9, key: [9, 14], name: 'Royal flush', old: true, score: 7462 };
  const cat = Math.max(0, Math.min(8, Math.floor(score / 100))), hi = Math.floor((score - BASE[cat]) / 7) + 2;
  const name = [cap(one(hi)) + ' high', 'Pair of ' + many(hi), cap(many(hi)) + ' up', 'Three ' + many(hi), 'Straight to the ' + one(hi), 'Flush, ' + one(hi) + ' high', cap(many(hi)) + ' full', 'Four ' + many(hi), 'Straight flush to the ' + one(hi)][cat];
  // (its points: the weakest hand of that kind, on the same 1 to 7462 scale as a new post)
  return { cat, key: [cat, hi], name, old: true, score: partial([cat, hi]) };
}
// a board row's hand: exact from a nine-number post, as far as it goes from an older one
export function rowHand(r) {
  if (Array.isArray(r.shots) && r.shots.length === POST_LEN) { const h = decodeHand(r.shots); if (h) return h; }
  if (Array.isArray(r.shots) && r.shots.length === 8) return fromOldScore(r.score);
  return null;
}
// the week's rows in poker order (best first), with shared places for hands that are equal as far as both can tell
export function rankRows(rows) {
  const list = rows.map(r => ({ ...r, hand: rowHand(r) })).filter(r => r.hand);
  list.sort((a, b) => cmpKey(b.hand.key, a.hand.key) || (a.played < b.played ? -1 : a.played > b.played ? 1 : 0));
  let place = 0;
  list.forEach((r, i) => { if (i === 0 || cmpKey(list[i - 1].hand.key, r.hand.key) !== 0) place = i + 1; r.place = place; });
  return list;
}
