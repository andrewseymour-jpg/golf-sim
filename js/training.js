// Swing Training (the plan of Dec 29 and 30, part 3): what a session asks for, in what order, and what it says at the
// end. The screen and the camera are in main.js; this file is only the plan and the sums, so it can be checked alone.
//
// A session: the stance first (square, then a little left and a little right), then the player's choice of 15, 30 or
// 50 swings: full swings, half swings and chips (half of them short chips, which teach what about 25% power looks like,
// half a little longer), with 30 second blocks between them. In a "not a swing" block the game calls out moves (walk
// out and back, sit and stand, waggle, stretch, mime a drink) and anything it takes for a swing is learned as a
// mistake. In a "mix it up" block the player moves around and swings when they like, and the game asks about anything
// it took for a swing. Every try at an asked swing counts as a swing, however slow or short; the player keeps it or
// redoes it.
export const TIERS = {
  15: { full: 7, half: 4, chip: 4, blocks: 1 },
  30: { full: 14, half: 8, chip: 8, blocks: 2 },
  50: { full: 22, half: 14, chip: 14, blocks: 3 }
};
export const ASK = {
  full: 'A full swing',
  half: 'A half swing',
  chip: 'A short chip',
  pitch: 'A little chip'
};
export const BLOCK_SECONDS = 30, MOVE_SECONDS = 6;
export const MOVES = ['Walk out and back in', 'Sit down, then stand', 'Waggle the club', 'Stretch your arms up', 'Mime a drink',
  'Bend down to tee up', 'Look behind you'];

// a small steady shuffle, so a session's order is the same each time it is checked
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// the session's steps, in order: { kind: 'full' | 'half' | 'chip' | 'pitch' } for a swing, { block: 'not' | 'mix' }
export function plan(tier, seed = 7) {
  const T = TIERS[tier] || TIERS[15], R = rng(seed);
  const chips = [];
  for (let i = 0; i < T.chip; i++) chips.push(i % 2 ? 'pitch' : 'chip');
  // three full swings first, so the game knows this player's full swing before it asks for the smaller ones
  const first = Array.from({ length: Math.min(3, T.full) }, () => 'full');
  const rest = [...Array(T.full - first.length).fill('full'), ...Array(T.half).fill('half'), ...chips];
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const swings = [...first, ...rest].map(kind => ({ kind }));
  // the blocks go evenly between the swings, never first: not a swing, then mix it up, then not a swing again
  const kinds = ['not', 'mix', 'not'], out = [];
  const every = swings.length / (T.blocks + 1);
  let next = 1;
  swings.forEach((s, i) => {
    out.push(s);
    if (next <= T.blocks && i + 1 >= Math.round(every * next) && i + 1 < swings.length) { out.push({ block: kinds[(next - 1) % kinds.length] }); next++; }
  });
  while (next <= T.blocks) { out.push({ block: kinds[(next - 1) % kinds.length] }); next++; }
  return out;
}
export const swingsIn = steps => steps.filter(s => s.kind).length;

// the median of the numbers given (null for none)
export function median(xs) { const v = xs.filter(x => typeof x === 'number' && isFinite(x)).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; }

// What the session learned, from what was kept. kept: [{ kind, speed, rise, tempo, counted }], where counted says the
// reader took it as a swing on its own (before training let every try count). falseMoves: moves in the blocks the
// reader took for a swing; askedNo: swings in "mix it up" the player said weren't; missed: asked swings the reader
// never saw at all, which the player moved past with Missed it.
export function sums(kept, falseMoves, askedNo = 0, missed = 0) {
  const by = k => kept.filter(s => s.kind === k);
  const full = by('full'), half = by('half'), chip = by('chip'), pitch = by('pitch');
  const swings = kept.length + missed, caught = kept.filter(s => s.counted).length;
  return {
    swings, caught, missed, falseMoves: falseMoves + askedNo,
    fullSpeeds: full.map(s => s.speed).filter(v => v > 0),
    fullRise: median(full.map(s => s.rise)), halfRise: median(half.map(s => s.rise)),
    chipRise: median(chip.map(s => s.rise)), pitchRise: median(pitch.map(s => s.rise)),
    tempo: median(full.map(s => s.tempo))
  };
}
// the one line at the end ("I now read 28 of your 30 swings, and none of your other moves")
export function endLine(s) {
  const moves = s.falseMoves === 0 ? 'none of your other moves' : s.falseMoves === 1 ? 'one of your other moves as a swing' : `${s.falseMoves} of your other moves as swings`;
  return `I read ${s.caught} of your ${s.swings} swings by myself, and ${moves}. I've learned from all of them.`;
}
