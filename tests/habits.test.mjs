// Habits: made-up golfers, each with their own way of swinging, play many rounds' worth of swings. For each, the
// share of real swings that count with the standard limits, and with what the game learns about them as they
// play (habits.js). Also: no-swing moves never count with the learned limits, someone else swinging in front of the
// camera is kept out of a player's habits, a mulligan after an odd shot closes the limits back, power doesn't
// drift with easy swings, and the limits never go past their bounds.
import { createSwingDetector } from '../js/swing.js';
import { learnAccepted, learnRejected, learnMulligan, limitsFor, describe, STD, BOUND, newHabits } from '../js/habits.js';
import { autoCalibrate, defaultPlayer } from '../js/shot.js';
import { body, arc, cx, swingSeq, waggleSeq, handAt, standing } from './synth.mjs';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const addr = arc(0);
const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const settleIn = (dur = 0.8) => ({ dur, at: u => ({ hands: lerp([cx + 0.085, 0.62], addr, Math.min(1, u * 1.4)) }) });
const drift = (dur, amp) => ({ dur, at: (u, s) => ({ hands: [addr[0] + amp * Math.sin(s * 2.1), addr[1] + amp * 0.5 * Math.sin(s * 3.3)] }) });
const standUp = (dur = 0.8) => ({ dur, at: u => ({ hands: [0, 0], left: lerp(addr, [cx + 0.085, 0.62], u), right: lerp(addr, [cx - 0.085, 0.62], u) }) });
const walkOff = { dur: 1.2, at: u => ({ cx: cx + 0.3 * u, hands: [0, 0], left: [cx + 0.3 * u + 0.085, 0.62], right: [cx + 0.3 * u - 0.085, 0.62] }) };
// someone else: broader shoulders and shorter legs
const other = seq => seq.map(s => ({ ...s, at: (u, x) => { const q = s.at(u, x); return { ...q, shW: (q.shW ?? 1) * 1.45 }; } }));

// each golfer: a function that makes one swing's steps, with this swing's own variation
const GOLFERS = {
  'steady, ordinary tempo': R => [standing(0.5), settleIn(), drift(0.8 + R(), 0.004), ...swingSeq({ back: 0.85 + 0.2 * R(), down: 0.28 + 0.06 * R() }).slice(1)],
  'slow and smooth': R => [standing(0.5), settleIn(), drift(1.5 + R(), 0.004), ...swingSeq({ back: 1.4 + 0.4 * R(), down: 1.05 + 0.5 * R() }).slice(1)],
  'short backswing, slow arms': R => [standing(0.5), settleIn(), drift(0.6, 0.004), ...swingSeq({ back: 0.5 + 0.1 * R(), down: 0.6 + 0.28 * R(), top: -130 }).slice(1)],
  'stops at impact (short finish)': R => [standing(0.5), settleIn(), drift(0.9, 0.004), ...swingSeq({ back: 0.9, down: 0.3 + 0.05 * R(), finish: 0.18 + 0.2 * R() }).slice(1)],
  'never still, swings at once': R => [standing(0.5), settleIn(0.5), drift(0.35 + 0.3 * R(), 0.016), ...swingSeq({ back: 0.8 + 0.2 * R(), down: 0.28 }).slice(1)],
  'waggles three times first': R => [standing(0.5), settleIn(), ...waggleSeq(3).slice(1), drift(0.5, 0.004), ...swingSeq({ back: 1.0, down: 0.32 + 0.05 * R() }).slice(1)]
};
// play swings one after another into one detector; with learn on, the limits follow the player's habits
function session(make, n, seed, { learn = false, p = null, fps = 30, noise = 0.006, drop = 0.04, extra = null } = {}) {
  const R = rng(seed); const P = p || { habits: newHabits() };
  let t = 0, counted = 0, per = [];
  let got = false;
  const det = createSwingDetector(e => {
    if (e.type === 'swing') { got = true; if (learn) learnAccepted(P, e, t); }
    if (e.type === 'reject' && learn) learnRejected(P, e, t, det.options);
  });
  if (learn) det.setOptions(limitsFor(P));
  for (let i = 0; i < n; i++) {
    got = false;
    const seq = extra ? extra(make(R)) : make(R);
    for (const st of seq) for (let u = 0; u < st.dur;) {
      const f = body(st.at(u / st.dur, u), noise, R);
      if (R() < drop) { f.lm[15].visibility = 0.3; f.lm[16].visibility = 0.3; }
      det.feed({ t, ...f });
      const dt = (1 / fps) * (0.8 + 0.4 * R()); t += dt; u += dt;
    }
    if (got) counted++;
    per.push(got ? 1 : 0);
    if (learn) det.setOptions(limitsFor(P));
  }
  return { rate: counted / n, per, P };
}
const pct = x => Math.round(x * 100) + '%';
console.log('golfer                          standard   learning: first 15   after 15   last 30');
let sumStd = 0, sumLate = 0, rows = 0;
for (const [name, make] of Object.entries(GOLFERS)) {
  for (const fps of [30, 15]) {
    const std = session(make, 60, 11 + fps, { fps });
    const lr = session(make, 60, 11 + fps, { fps, learn: true });
    const first = lr.per.slice(0, 15).reduce((a, b) => a + b, 0) / 15, after = lr.per.slice(15).reduce((a, b) => a + b, 0) / 45, last = lr.per.slice(30).reduce((a, b) => a + b, 0) / 30;
    console.log(`${(name + ' @' + fps).padEnd(34)}${pct(std.rate).padStart(6)}   ${pct(first).padStart(16)}   ${pct(after).padStart(8)}   ${pct(last).padStart(7)}`);
    sumStd += std.rate; sumLate += last; rows++;
    ok(last >= std.rate - 0.04, `${name} @${fps} fps: learning doesn't lose swings (${pct(std.rate)} to ${pct(last)})`);
    const L = limitsFor(lr.P);
    for (const k of Object.keys(STD)) ok(L[k] >= Math.min(STD[k], BOUND[k]) - 1e-9 && L[k] <= Math.max(STD[k], BOUND[k]) + 1e-9, `${name} @${fps}: ${k} ${L[k]} stays within ${STD[k]} to ${BOUND[k]}`);
    if (fps === 30) GOLFERS[name].learned = lr.P;
  }
}
console.log(`all golfers: standard ${pct(sumStd / rows)}, after learning ${pct(sumLate / rows)}`);
ok(sumLate / rows >= 0.9, 'after learning, at least 90% of real swings count across all golfers');
ok(sumLate / rows > sumStd / rows + 0.05, 'learning catches more swings than the standard limits');
// no-swing moves with the most loosened limits never count
{
  const loosest = {};
  for (const g of Object.values(GOLFERS)) { const L = limitsFor(g.learned); for (const k of Object.keys(L)) loosest[k] = k.startsWith('min') || k === 'stillTime' ? Math.min(loosest[k] ?? 9, L[k]) : Math.max(loosest[k] ?? 0, L[k]); }
  const moves = {
    'standing about': () => [standing(4)],
    'waggles, then stand up and walk off': (i) => [standing(0.5), settleIn(), ...waggleSeq(2 + i % 4).slice(1), standUp(0.5 + 0.1 * (i % 5)), i % 2 ? walkOff : standing(1)],
    'hand controls': () => [standing(1), handAt('L', 'out'), standing(1), handAt('R', 'high'), standing(1), handAt('L', 'top'), standing(1)],
    'teeing up (hands straight down and up)': () => [standing(0.6), { dur: 1.2, at: u => ({ hands: [cx + 0.01, 0.6 + 0.3 * Math.sin(u * Math.PI)] }) }, standing(1)],
    'stretching up': () => [standing(0.6), settleIn(), drift(0.8, 0.004), { dur: 1.4, at: u => ({ hands: [addr[0], addr[1] - 0.6 * Math.sin(u * Math.PI)] }) }, standing(1)]
  };
  for (const [m, make] of Object.entries(moves)) {
    let swings = 0;
    for (const fps of [30, 15]) {
      const R = rng(7 + fps); let t = 0;
      const det = createSwingDetector(e => { if (e.type === 'swing') swings++; }); det.setOptions(loosest);
      for (let i = 0; i < 12; i++) for (const st of make(i)) for (let u = 0; u < st.dur;) { det.feed({ t, ...body(st.at(u / st.dur, u), 0.008, R) }); const dt = 1 / fps; t += dt; u += dt; }
    }
    ok(swings === 0, `with the loosest learned limits, ${m} never counts (${swings})`);
  }
}

// someone else swinging in front of the camera is kept out of the player's habits
{
  const g = GOLFERS['slow and smooth'];
  const P = JSON.parse(JSON.stringify(g.learned));
  const before = limitsFor(P), out0 = P.habits.out;
  session(R => [standing(0.5), settleIn(), drift(0.6, 0.004), ...swingSeq({ back: 0.45, down: 0.18 }).slice(1)], 12, 5, { learn: true, p: P, extra: other });
  ok(P.habits.out - out0 >= 9, `a different person's 12 quick swings: ${P.habits.out - out0} kept out`);
  const after = limitsFor(P);
  ok(Math.abs(after.maxDown - before.maxDown) < 0.05, `their swings don't pull the player's slow-swing limit back (${before.maxDown} to ${after.maxDown})`);
}

// a mulligan right after an odd shot closes the limits back a step; after a normal shot it changes nothing
{
  const P = JSON.parse(JSON.stringify(GOLFERS['slow and smooth'].learned));
  const L0 = limitsFor(P);
  const h = P.habits, n0 = h.recent.length, last = h.lastT || 0;
  // a normal-looking swing then a mulligan
  learnAccepted(P, { backswing: 1.55, downswing: 1.25, rise: 1.6, follow: 1.4, settle: 2, waggles: 0, shape: h.recent[0].shape, legs: h.recent[0].legs }, last + 20);
  learnMulligan(P, last + 25);
  ok(P.habits.recent.length === Math.min(40, n0 + 1) && limitsFor(P).maxDown === L0.maxDown, 'a mulligan after a normal swing is just a bad shot: nothing changes');
  // an odd one: a very slow downswing that only counted because the limit was opened
  learnAccepted(P, { backswing: 1.5, downswing: 1.62, rise: 1.6, follow: 1.4, settle: 2, waggles: 0, shape: h.recent[0].shape, legs: h.recent[0].legs }, last + 40);
  learnMulligan(P, last + 44);
  const L1 = limitsFor(P);
  ok(L1.maxDown < L0.maxDown, `a mulligan after an odd, very slow swing closes the slow-swing limit a step (${L0.maxDown} to ${L1.maxDown})`);
}

// power doesn't drift: after the first 8 full swings set the scale, 30 easy full-length swings move it under 8%
{
  let p = defaultPlayer();
  for (let i = 0; i < 8; i++) p = autoCalibrate(p, { full: true, handSpeed: 11 + (i % 3) * 0.3 }, null);
  const f8 = p.factor;
  for (let i = 0; i < 30; i++) p = autoCalibrate(p, { full: true, handSpeed: 7 }, null);
  ok(p.factor / f8 < 1.08, `30 easy swings move the power scale by ${Math.round((p.factor / f8 - 1) * 100)}% (under 8%)`);
}

// the plain-words view
{
  const d = describe(GOLFERS['slow and smooth'].learned);
  console.log('  what I\'ve learned (slow and smooth):\n   - ' + d.lines.concat(d.changed).join('\n   - ') + '\n   ' + d.facts);
  ok(d.changed.some(x => /slower swing/.test(x)), 'the view says slower swings now count');
  const w = describe(GOLFERS['waggles three times first'].learned);
  console.log('  waggles three times first:\n   - ' + w.lines.concat(w.changed).join('\n   - '));
  ok(w.lines.some(x => /waggle/.test(x) && /about [34] times/.test(x)), 'the view counts the waggles');
}
console.log(fails ? `${fails} FAILED` : 'all habits checks pass');
process.exit(fails ? 1 : 0);
