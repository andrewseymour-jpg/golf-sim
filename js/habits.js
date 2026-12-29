// What the game learns about each golfer's swing, kept on their profile as p.habits.
// It watches the swings it reads (how long they settle over the ball, how many waggles, how long the backswing
// and downswing take, how far they follow through, how still their hands are at address) and sets that player's
// own swing limits from them, inside safe bounds, so a slow, smooth or short swing that is normal for them counts.
// It never touches power: how hard a swing hits only changes with calibration (or by at most a quarter of 1% a swing, in shot.js).
//
// Rules it keeps:
// - Learns gently: the newest swings count most, and nothing moves until it has seen a few.
// - A swing that was turned down and then followed soon by a similar swing that counted was a real swing the limits
//   were too tight for, so the limits open a little toward it ("near misses").
// - A shot followed straight away by a mulligan, when it was odd for this player, is taken as a false read: it is
//   dropped, and the limits it opened close back a step.
// - Swings that look like another person (different body proportions) or are wildly unlike this player's usual are
//   kept out.
// - Every limit stays between the game's standard value and a hard bound.

export const STD = { maxBack: 2.6, maxDown: 1.25, minTempo: 0.75, minFollow: 0.55, stillSpread: 0.12, stillTime: 0.4 };
// the furthest each limit may go for any player
export const BOUND = { maxBack: 3.4, maxDown: 1.7, minTempo: 0.5, minFollow: 0.4, stillSpread: 0.17, stillTime: 0.3 };
const KEEP = 40, NEAR_KEEP = 12, NEED = 5;

const clamp = (v, a, b) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), v));
export function newHabits() { return { v: 1, recent: [], near: [], pending: [], out: 0, falseN: 0, caught: 0, seen: 0, missed: 0 }; }
export function habitsOf(p) { if (!p.habits || p.habits.v !== 1) p.habits = newHabits(); return p.habits; }

// weighted percentile: newer samples weigh more (the last 10 count about twice as much as the 10 before)
function wpct(list, key, q) {
  const xs = list.map((s, i) => ({ v: s[key], w: Math.pow(0.93, list.length - 1 - i) })).filter(x => typeof x.v === 'number' && isFinite(x.v));
  if (!xs.length) return null;
  xs.sort((a, b) => a.v - b.v);
  const tot = xs.reduce((m, x) => m + x.w, 0);
  let acc = 0;
  for (const x of xs) { acc += x.w; if (acc >= q * tot) return x.v; }
  return xs[xs.length - 1].v;
}
const med = (list, key) => wpct(list, key, 0.5);

// a sample from a swing event (or a reject event) of the detector
function sample(e, t) {
  return { t, tBack: e.backswing, tDown: e.downswing, tempo: e.backswing / Math.max(0.03, e.downswing), rise: e.rise, follow: e.follow,
    settle: e.settle, waggles: e.waggles, spread: e.addrSpread, shape: e.shape, legs: e.legs };
}
// is this swing like this player? (body proportions, and timing not wildly off once we know them)
function likeThem(h, s) {
  const r = h.recent;
  if (r.length < NEED) return true;
  const sh = med(r, 'shape'), lg = med(r, 'legs');
  if (s.shape && sh && Math.abs(s.shape / sh - 1) > 0.22) return false;
  if (s.legs && lg && Math.abs(s.legs / lg - 1) > 0.2) return false;
  const b = med(r, 'tBack'), d = med(r, 'tDown');
  if (b && s.tBack && Math.abs(Math.log(s.tBack / b)) > Math.log(2.4)) return false;
  if (d && s.tDown && Math.abs(Math.log(s.tDown / d)) > Math.log(2.4)) return false;
  return true;
}

// a swing the detector accepted. t: seconds (any clock, the same one for rejects and mulligans)
export function learnAccepted(p, e, t) {
  if (!e || e.putt || e.keyboard || !(e.backswing > 0)) return p;
  const h = habitsOf(p), s = sample(e, t);
  h.seen++;
  h.falseN = Math.max(0, h.falseN - 0.05);   // an old false read matters less with every good swing since
  // near misses waiting for proof: a similar swing that counted soon after shows they were real swings
  for (const n of h.pending) if (t - n.t < 25 && t >= n.t && similar(n, s)) { h.near.push(n); h.caught++; n.used = true; }
  h.pending = h.pending.filter(n => !n.used && t - n.t < 25);
  h.near = h.near.slice(-NEAR_KEEP);
  if (!likeThem(h, s) || lyingDown(s)) { h.out++; return p; }
  h.recent.push(s); h.recent = h.recent.slice(-KEEP);
  h.lastT = t;
  return p;
}
// read from a body that wasn't standing (a bed taken for a person, Andrew, Dec 28): never the player's swing
const lyingDown = s => s.legs != null && s.legs < 1.0;
// two swings alike: the same sort of backswing length, and timing within half again of each other
function similar(a, b) {
  if (!a.tBack || !b.tBack) return false;
  return Math.abs(Math.log(a.tBack / b.tBack)) < Math.log(1.6) && (!a.tDown || !b.tDown || Math.abs(Math.log(a.tDown / b.tDown)) < Math.log(1.6))
    && (a.rise == null || b.rise == null || Math.abs(a.rise - b.rise) < 0.7);
}
// a swing the detector turned down (reason: slow, tempo, no-follow); only near misses, a little past a limit, are kept
export function learnRejected(p, e, t, lim = STD) {
  if (!e || !(e.backswing > 0) || !['slow', 'tempo', 'no-follow'].includes(e.reason)) return p;
  if (e.legs != null && e.legs < 1.0) return p;
  const h = habitsOf(p), s = sample(e, t);
  h.missed++;
  const near = (e.reason === 'slow' && ((e.downswing && e.downswing < BOUND.maxDown * 1.05 && e.downswing > lim.maxDown) || (e.backswing > lim.maxBack && e.backswing < BOUND.maxBack * 1.05)))
    || (e.reason === 'tempo' && s.tempo >= BOUND.minTempo * 0.95)
    || (e.reason === 'no-follow' && (s.follow || 0) >= BOUND.minFollow * 0.9);
  if (!near || e.slowDown) return p;   // a downswing that never arrived isn't one to learn from
  s.reason = e.reason;
  h.pending.push(s); h.pending = h.pending.slice(-6);
  return p;
}
// the player took a mulligan (or undo) right after a shot: if that swing was odd for them, it was a false read
export function learnMulligan(p, t) {
  const h = habitsOf(p), last = h.recent[h.recent.length - 1];
  if (!last || t - last.t > 12) return p;
  const r = h.recent.slice(0, -1);
  const odd = r.length >= NEED && (
    Math.abs(Math.log(last.tBack / med(r, 'tBack'))) > Math.log(1.5) || Math.abs(Math.log(last.tDown / med(r, 'tDown'))) > Math.log(1.5) ||
    last.tDown > STD.maxDown || last.tempo < STD.minTempo || (last.follow != null && last.follow < STD.minFollow));
  if (!odd) return p;      // a mulligan after a normal-looking swing is just a bad shot
  h.recent.pop(); h.falseN++; h.falseAll = (h.falseAll || 0) + 1;
  return p;
}
// the player said the last read was not a swing at all ("Not a swing", Andrew, Dec 29): a certain false read. The
// swing it came from is dropped, matched by when it was learned (learnT), so a read that was kept out anyway never
// takes a real earlier swing with it; and the limits it may have opened close back a step
export function learnNotSwing(p, t, learnT) {
  const h = habitsOf(p);
  if (learnT != null) { const i = h.recent.findIndex(s => Math.abs(s.t - learnT) < 1e-6); if (i >= 0) h.recent.splice(i, 1); }
  h.falseN++; h.falseAll = (h.falseAll || 0) + 1; h.notSwing = (h.notSwing || 0) + 1;
  return p;
}
// the player said a real swing was missed ("Missed my swing"): a near miss the reader turned down in the last
// 20 seconds (a little past one of this player's limits, inside the hard bounds) was a real swing after all, so the
// limits open a little toward it, as when a similar swing counts soon after. True when there was one to learn from.
export function learnMissed(p, t) {
  const h = habitsOf(p);
  const n = h.pending.filter(q => !q.used && t - q.t <= 20 && t >= q.t).pop();
  if (!n) return false;
  n.used = true; h.near.push(n); h.near = h.near.slice(-NEAR_KEEP); h.caught++; h.missedSaid = (h.missedSaid || 0) + 1;
  h.pending = h.pending.filter(q => !q.used);
  return true;
}
export function resetHabits(p) { p.habits = newHabits(); return p; }

// this player's own limits
// how long a backswing has to be to count as this player's full one: the standard for most, and for a player whose own
// full swing is short (a calibrated compact swing, Andrew's father-in-law, Dec 29) a share of their own
export function fullRiseMin(p) { const fr = p && p.fullRise; return fr && fr < 1.3 ? Math.round(clamp(0.72 * fr, 0.42, 1.0) * 1000) / 1000 : 1.0; }
// the value that at least NEAR_AGREE near misses reach (dir -1: the largest values loosen, 1: the smallest), or 0
const NEAR_AGREE = 3;
// how far the still moment at address can open: a little shakier and a little shorter than the standard, not to the bounds
const STILL_CAP = { spread: 0.145, time: 0.35 };
function agree(vals, dir) { if (vals.length < NEAR_AGREE) return 0; const s = vals.slice().sort((a, b) => (a - b) * dir); return s[NEAR_AGREE - 1]; }
export function limitsFor(p) {
  const h = p && p.habits && p.habits.v === 1 ? p.habits : null;
  const L = { ...STD, minRiseFull: fullRiseMin(p) };
  if (!h) return L;
  // (swings read from a body lying down, kept before that was checked, are left out)
  const r = h.recent.filter(s => !lyingDown(s)), all = r.concat(h.near.filter(s => !lyingDown(s)));
  if (r.length + h.near.length < NEED) return L;
  // false reads close the opened limits back toward the standard: each recent one by a quarter
  const k = clamp(1 - 0.25 * h.falseN, 0, 1);
  const open = (key, learned) => { if (learned == null) return; const v = clamp(learned, STD[key], BOUND[key]); L[key] = STD[key] + (v - STD[key]) * k; };
  // (Andrew, Dec 29: more false swings lately.) A near miss opens a limit only once several agree: the third
  // loosest of them sets it, so one odd move, or one press of "Missed my swing" on something that wasn't, can't
  // loosen it on its own.
  open('maxBack', Math.max(wpct(r, 'tBack', 0.95) * 1.3 || 0, agree(h.near.filter(n => n.tBack > STD.maxBack).map(n => n.tBack * 1.08), -1)));
  open('maxDown', Math.max(wpct(r, 'tDown', 0.95) * 1.3 || 0, agree(h.near.filter(n => n.reason === 'slow').map(n => n.tDown * 1.08), -1)));
  open('minTempo', Math.min(wpct(all, 'tempo', 0.05) * 0.85 || 9, agree(h.near.filter(n => n.reason === 'tempo').map(n => n.tempo * 0.93), 1) || 9));
  // (an accepted swing's follow-through is only measured until it is long enough, so only near misses teach this one)
  const nf = h.near.filter(n => n.reason === 'no-follow' && n.follow > 0);
  { const v = agree(nf.map(n => n.follow * 0.92), 1); if (v) open('minFollow', v); }
  const sp = wpct(r, 'spread', 0.75); if (sp != null) open('stillSpread', Math.min(STILL_CAP.spread, sp * 1.2));
  const st = med(r, 'settle'); if (st != null && st < 0.9) open('stillTime', STILL_CAP.time);
  for (const key of Object.keys(L)) L[key] = Math.round(L[key] * 1000) / 1000;
  return L;
}

// what the game has learned, in plain words, for the player setup screen
export function describe(p) {
  const h = p && p.habits && p.habits.v === 1 ? p.habits : null;
  if (!h || h.recent.length < 3) return { lines: ['Nothing yet. After a few swings with the camera, this shows how you set up and swing.'], changed: [] };
  const r = h.recent, s1 = n => (Math.round(n * 10) / 10).toFixed(1);
  const lines = [];
  const st = med(r, 'settle'), wg = med(r, 'waggles'), b = med(r, 'tBack'), d = med(r, 'tDown'), rise = med(r, 'rise');
  if (st != null) lines.push(st < 0.6 ? 'You start your swing almost as soon as you are over the ball.' : `You settle over the ball for about ${s1(st)} seconds before you start back.`);
  if (wg != null) lines.push(wg < 0.5 ? 'You don\'t usually waggle first.' : `You usually waggle ${Math.round(wg) === 1 ? 'once' : 'about ' + Math.round(wg) + ' times'} before you go.`);
  if (b && d) lines.push(`Your backswing takes about ${s1(b)} seconds and your downswing about ${s1(d)}: a tempo of about ${Math.round(b / d)} to 1.`);
  if (p.fullRise && p.fullRise < 1.3) lines.push('Your full swing is a compact one, and the game measures your shots against it.');
  else if (rise != null) lines.push(rise >= 1.8 ? 'Your full backswing goes high, above your head.' : rise >= 1.2 ? 'Your full backswing reaches about shoulder height.' : 'Your swings are mostly shorter, part swings.');
  const L = limitsFor(p), changed = [];
  if (L.maxDown > STD.maxDown + 0.02 || L.maxBack > STD.maxBack + 0.05) changed.push('Your slower swings count, so I allow a slower swing than the standard.');
  if (L.minTempo < STD.minTempo - 0.02) changed.push('Your downswing can be close to as long as your backswing and still count.');
  if (L.minFollow < STD.minFollow - 0.02) changed.push('A shorter follow-through than usual still counts for you.');
  if (L.stillSpread > STD.stillSpread + 0.005) changed.push('Your hands can move a little at address and I still call you ready.');
  if (L.stillTime < STD.stillTime - 0.02) changed.push('I call you ready a moment sooner, because you don\'t wait long over the ball.');
  if (!changed.length && r.length + h.near.length >= NEED) changed.push('Your swing fits the standard limits, so I haven\'t needed to change anything.');
  const facts = `Swings read: ${h.seen}.${h.caught ? ` Swings I missed and then learned to catch: ${h.caught}.` : ''}${h.out ? ` Left out as odd or as someone else: ${h.out}.` : ''}${h.falseAll ? ` Shots you took back that I'd read wrongly: ${h.falseAll}.` : ''}`;
  return { lines, changed, facts };
}
