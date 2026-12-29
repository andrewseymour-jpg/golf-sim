// Address: how often a real setup gets to a counted swing, with shaky tracking at 10 to 30 frames a second and
// fidgety setups (walking in, settling, waggles, a re-grip or shuffle, hands dropping out of view now and then, a
// swing started before "ready" showed), and that walking about, teeing up, picking up the ball, hand controls and
// waggles alone still never count. Prints the rates; fails if a real setup is accepted less than 90% of the time or
// a no-swing move ever counts.
import { createSwingDetector } from '../js/swing.js';
import { body, arc, cx, cy, r, swingSeq, waggleSeq, handAt, standing, still } from './synth.mjs';
// LIMITS=short: the limits of a player whose own full swing is compact (a calibrated swing to about the waist)
const LIMITS = process.env.LIMITS === 'short' ? { minRiseFull: 0.58 } : process.env.LIMITS === 'loose' ? { maxBack: 3.4, maxDown: 1.7, minTempo: 0.5, minFollow: 0.4, stillSpread: 0.17, stillTime: 0.3 } : {};
const DET = process.env.DETECTOR ? await import(process.env.DETECTOR) : { createSwingDetector };
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
// play steps with shaky points, a few frames where the hands drop out of view, and an uneven frame rate
function run(seq, fps, seed, { noise = 0.008, drop = 0.06 } = {}) {
  const R = rng(seed); let swings = 0, rej = [];
  const det = DET.createSwingDetector(e => { if (e.type === 'swing') swings++; if (e.type === 'reject') rej.push(e.reason); }, LIMITS);
  let t = 0;
  for (const st of seq) for (let u = 0; u < st.dur;) {
    const p = st.at(u / st.dur, u); const f = body(p, noise, R);
    if (R() < drop) { f.lm[15].visibility = 0.3; f.lm[16].visibility = 0.3; }
    det.feed({ t, ...f });
    const dt = (1 / fps) * (0.8 + 0.4 * R()); t += dt; u += dt;
  }
  return { swings, rej };
}
const addr = arc(0);
const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const walkIn = { dur: 1.2, at: u => ({ cx: cx - 0.3 + 0.3 * u, hands: [0, 0], left: [cx - 0.3 + 0.3 * u + 0.085, 0.62], right: [cx - 0.3 + 0.3 * u - 0.085, 0.62] }) };
const settle = (from, dur = 0.8) => ({ dur, at: u => ({ hands: lerp(from, addr, Math.min(1, u * 1.4)) }) });
const drift = (dur, amp) => ({ dur, at: (u, s) => ({ hands: [addr[0] + amp * Math.sin(s * 2.1), addr[1] + amp * 0.5 * Math.sin(s * 3.3)] }) });
const regrip = { dur: 0.9, at: u => ({ hands: [addr[0] + 0.06 * Math.sin(u * Math.PI), addr[1] - 0.03 * Math.sin(u * Math.PI)] }) };
const shuffle = { dur: 1.0, at: u => ({ cx: cx + 0.05 * u, hands: [addr[0] + 0.05 * u, addr[1]] }) };
const after = (k = 0.05) => swingSeq().slice(1).map(s => ({ ...s, at: (u, x) => { const q = s.at(u, x); return { ...q, cx: cx + k, hands: [q.hands[0] + k, q.hands[1]] }; } }));
const SETUPS = {
  'walk in, settle, swing': [walkIn, settle([cx + 0.085, 0.62]), drift(0.9, 0.004), ...swingSeq().slice(1)],
  'settle with a waggle, swing': [standing(0.8), settle([cx + 0.085, 0.62]), ...waggleSeq(2).slice(1), drift(0.6, 0.004), ...swingSeq().slice(1)],
  're-grip, then swing': [standing(0.6), settle([cx + 0.085, 0.62]), drift(0.7, 0.003), regrip, drift(0.5, 0.003), ...swingSeq().slice(1)],
  'shuffle the feet, then swing': [standing(0.6), settle([cx + 0.085, 0.62]), drift(0.7, 0.003), shuffle, ...after(0.05)],
  'never quite still, then swing': [standing(0.6), settle([cx + 0.085, 0.62]), drift(1.2, 0.012), ...swingSeq().slice(1)],
  'quick setup, swing at once': [standing(0.5), settle([cx + 0.085, 0.62], 0.5), drift(0.25, 0.003), ...swingSeq().slice(1)],
  'a half swing': [standing(0.6), settle([cx + 0.085, 0.62]), drift(0.7, 0.003), ...swingSeq({ top: -80, speed: 0.8, back: 0.8 }).slice(1)],
  'a little chip': [standing(0.6), settle([cx + 0.085, 0.62]), drift(0.7, 0.003), ...swingSeq({ top: -45, speed: 0.6, back: 0.6, finish: 0.8 }).slice(1)],
  'a hard, quick swing': [standing(0.6), settle([cx + 0.085, 0.62]), drift(0.6, 0.003), ...swingSeq({ speed: 1.5, back: 0.7 }).slice(1)],
  'a compact full swing (to the waist)': [standing(0.6), settle([cx + 0.085, 0.62]), drift(0.7, 0.003), ...swingSeq({ top: -58, speed: 0.9, back: 0.9 }).slice(1)],
  'hands held higher at address': [standing(0.6), { dur: 1.2, at: () => ({ hands: [addr[0], addr[1] - 0.06] }) }, ...swingSeq({}).slice(1).map(s => ({ ...s, at: (u, x) => { const q = s.at(u, x); return { ...q, hands: [q.hands[0], q.hands[1] - 0.06 * (1 - Math.min(1, Math.abs(q.hands[1] - cy) / r))] }; } }))]
};
const SIT = { shY: 0.50, hipY: 0.74 };
// from sitting to standing: shoulders and hips rise together, the hands go from one spot to another
const standUp = (dur, h0, h1) => ({ dur, at: u => { const e = (1 - Math.cos(u * Math.PI)) / 2; return { shY: 0.50 - 0.14 * e, hipY: 0.74 - 0.18 * e, hands: lerp(h0, h1, e) }; } });
const NOSWING = {
  'walking about': [standing(0.5), { dur: 4, at: (u, s) => ({ cx: cx - 0.3 + 0.6 * u, hands: [0, 0], left: [cx - 0.3 + 0.6 * u + 0.085 + 0.04 * Math.sin(s * 6), 0.62], right: [cx - 0.3 + 0.6 * u - 0.085 - 0.04 * Math.sin(s * 6), 0.62] }) }],
  'teeing up the ball': [standing(0.6), { dur: 1.2, at: u => ({ shY: 0.36 + 0.3 * Math.sin(u * Math.PI), hands: [cx + 0.1, 0.62 + 0.28 * Math.sin(u * Math.PI)] }) }, standing(1.0)],
  'picking up the ball': [standing(0.6), { dur: 1.0, at: u => ({ shY: 0.36 + 0.32 * Math.sin(u * Math.PI / 2), hands: [cx + 0.05, 0.62 + 0.3 * Math.sin(u * Math.PI / 2)] }) }, { dur: 1.0, at: u => ({ shY: 0.68 - 0.32 * u, hands: [cx + 0.05, 0.92 - 0.55 * u] }) }, standing(1)],
  'hand controls': [standing(0.8), handAt('L', 'out', 1.2), standing(0.5), handAt('R', 'high', 1.2), standing(0.5), handAt('L', 'top', 1.2), standing(0.5)],
  'waggles only': [standing(0.5), settle([cx + 0.085, 0.62]), ...waggleSeq(5).slice(1)],
  // sitting at the desk, standing up from it, sitting back down (Andrew, Dec 29: "I was standing up from typing to
  // you here, and the game thought I was swinging"); sitting, the hips are low and the legs folded
  'sitting, typing': [{ dur: 4, at: (u, t) => ({ ...SIT, hands: [cx + 0.01 * Math.sin(t * 9), 0.66 + 0.006 * Math.sin(t * 13)] }) }],
  'standing up from typing': [{ dur: 2, at: (u, t) => ({ ...SIT, hands: [cx + 0.01 * Math.sin(t * 9), 0.66] }) }, standUp(1.2, [cx, 0.66], [cx, 0.5]), { dur: 0.3, at: u => ({ hands: [0, 0], left: [cx + 0.085 * u, 0.5 + 0.12 * u], right: [cx - 0.085 * u, 0.5 + 0.12 * u] }) }, standing(1.5)],
  'standing up, hands together, then a big stretch': [{ dur: 1.5, at: () => ({ ...SIT, hands: [cx, 0.66] }) }, standUp(1.0, [cx, 0.66], [cx, 0.6]), still(1.0, [cx, 0.6]),
    { dur: 0.8, at: u => ({ hands: [cx - 0.02 * u, 0.6 - 0.48 * Math.sin(u * Math.PI / 2)] }) }, { dur: 0.3, at: u => ({ hands: [cx - 0.02, 0.12 + 0.5 * u * u] }) }, still(1.5, [cx - 0.02, 0.62])],
  'standing up, a long pause, then a stretch to the side': [{ dur: 1.5, at: () => ({ ...SIT, hands: [cx, 0.66] }) }, standUp(1.0, [cx, 0.66], [cx, 0.6]), still(2.5, [cx, 0.6]),
    { dur: 0.9, at: u => ({ hands: [cx - 0.25 * Math.sin(u * Math.PI / 2), 0.6 - 0.4 * Math.sin(u * Math.PI / 2)] }) }, { dur: 0.35, at: u => ({ hands: [cx - 0.25 + 0.25 * u, 0.2 + 0.42 * u] }) }, still(1.5, [cx, 0.62])],
  'pushing up off the knees': [{ dur: 1.5, at: () => ({ ...SIT, hands: [cx, 0.72] }) }, standUp(1.0, [cx, 0.72], [cx, 0.62]), still(1.5, [cx, 0.62])],
  'set up, then sit down instead': [standing(0.6), settle([cx + 0.085, 0.62], 0.6), still(0.8, addr), { dur: 1.0, at: u => { const e = (1 - Math.cos(u * Math.PI)) / 2; return { shY: 0.36 + 0.14 * e, hipY: 0.56 + 0.18 * e, hands: lerp(addr, [cx, 0.68], e) }; } }, { dur: 2, at: () => ({ ...SIT, hands: [cx, 0.68] }) }],
  'waving hello': [standing(0.5), { dur: 2.5, at: (u, t) => ({ hands: [0, 0], left: [cx + 0.18 + 0.06 * Math.sin(t * 9), 0.2], right: [cx - 0.085, 0.62] }) }, standing(0.8)],
  'reaching up to a shelf, then down': [standing(0.5), { dur: 0.6, at: u => ({ hands: [0, 0], left: [cx + 0.05, 0.62 - 0.55 * Math.sin(u * Math.PI / 2)], right: [cx - 0.085, 0.62] }) }, still(0.4, [0, 0], { left: [cx + 0.05, 0.07], right: [cx - 0.085, 0.62] }), { dur: 0.35, at: u => ({ hands: [0, 0], left: [cx + 0.05, 0.07 + 0.55 * u * u], right: [cx - 0.085, 0.62] }) }, standing(1.0)],
  'talking with both hands': [standing(0.5), { dur: 4, at: (u, t) => ({ hands: [0, 0], left: [cx + 0.1 + 0.07 * Math.sin(t * 5), 0.5 + 0.08 * Math.sin(t * 7)], right: [cx - 0.1 - 0.07 * Math.sin(t * 6 + 1), 0.5 + 0.08 * Math.sin(t * 4)] }) }],
  'handoff: one walks off, the next walks in and sets up': [standing(0.6), { dur: 1.2, at: u => ({ cx: cx + 0.6 * u, hands: [0, 0], left: [cx + 0.6 * u + 0.085, 0.62], right: [cx + 0.6 * u - 0.085, 0.62] }) }, walkIn, settle([cx + 0.085, 0.62]), still(2.0, addr), standing(1.0)],
  'standing and chatting': [standing(0.5), { dur: 4, at: (u, s) => ({ hands: [0, 0], left: [cx + 0.12 + 0.05 * Math.sin(s * 2), 0.5 + 0.06 * Math.sin(s * 3)], right: [cx - 0.12, 0.6] }) }]
};
const FPS = [10, 15, 20, 30], SEEDS = 6;
const TRACK = { steady: { noise: 0.006, drop: 0.04 }, shaky: { noise: 0.014, drop: 0.15 }, rough: { noise: 0.02, drop: 0.3 } };
let all = 0, got = 0;
for (const [tn, tr] of Object.entries(TRACK)) {
  let a2 = 0, g2 = 0;
  console.log(`  -- ${tn} tracking (points shake by about ${Math.round(tr.noise * 1000) / 10}% of the picture, hands lost in ${Math.round(tr.drop * 100)}% of frames)`);
  for (const [name, seq] of Object.entries(SETUPS)) {
    const per = FPS.map(fps => { let n = 0; for (let k = 0; k < SEEDS; k++) n += run(seq, fps, k * 97 + fps, tr).swings >= 1 ? 1 : 0; return n; });
    a2 += FPS.length * SEEDS; g2 += per.reduce((a, b) => a + b, 0);
    console.log(`  ${name.padEnd(32)} ${per.map((n, i) => `${FPS[i]}fps ${n}/${SEEDS}`).join('  ')}`);
  }
  console.log(`  ${tn}: real setups counted ${g2} of ${a2} (${Math.round(100 * g2 / a2)}%)`); all += a2; got += g2;
}
console.log(`  all: real setups counted ${got} of ${all} (${Math.round(100 * got / all)}%)`);
let wrong = 0, tries = 0;
for (const [name, seq] of Object.entries(NOSWING)) {
  let n = 0; for (const tr of Object.values(TRACK)) for (const fps of FPS) for (let k = 0; k < SEEDS; k++) { tries++; n += run(seq, fps, k * 31 + fps, tr).swings; }
  wrong += n; console.log(`  ${name.padEnd(32)} counted as a swing ${n} times in ${FPS.length * SEEDS * 3}`);
}
ok(got / all >= 0.9, `a real setup gets its swing counted ${Math.round(100 * got / all)}% of the time (shaky tracking, 10 to 30 fps)`);
ok(wrong === 0, `moves that aren't swings never count (${wrong} in ${tries})`);
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
