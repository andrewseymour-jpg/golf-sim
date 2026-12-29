// hand controls: one raised hand held at each spot sets off that spot once (aim keeps stepping while held); a full
// swing, a putt, waggles, standing with the arms down and both hands raised never set anything off
import { createSwingDetector } from '../js/swing.js';
import { createZoneReader } from '../js/zones.js';
import { swingSeq, puttSeq, waggleSeq, handAt, standing, still, play, arc, body, A, cx } from './synth.mjs';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
function run(seq, putt = false) {
  const fired = []; let state = 'nobody';
  const det = createSwingDetector(e => { if (e.type === 'state') state = e.state; }, { putt });
  const z = createZoneReader({ onFire: (id, rep) => fired.push(rep ? id + '+' : id) });
  play(seq, f => { det.feed(f); z.feed(f.t, f.lm, f.aspect, state); });
  return { fired, state };
}
for (const [side, spot, want] of [['L', 'out', 'outL'], ['R', 'out', 'outR'], ['L', 'high', 'highL'], ['R', 'high', 'highR'], ['L', 'top', 'top'], ['R', 'top', 'top']]) {
  const r = run([standing(1.5), handAt(side, spot, 1.0), standing(1)]);
  ok(r.fired[0] === want && r.fired.filter(f => !f.endsWith('+')).length === 1, `${side === 'L' ? 'left' : 'right'} hand ${spot}: ${want} once (${r.fired.join(' ') || 'nothing'})`);
}
{ const r = run([standing(1.5), handAt('L', 'out', 2.4), standing(1)]); ok(r.fired[0] === 'outL' && r.fired.filter(f => f === 'outL+').length >= 2, `holding a hand out keeps stepping the aim (${r.fired.join(' ')})`); }
{ const r = run([standing(1.5), handAt('R', 'high', 0.45), standing(1)]); ok(r.fired.length === 0, `a hand that only passes through a spot sets nothing off (${r.fired.join(' ') || 'nothing'})`); }
// both hands up and apart: "Not a swing", only once held 1.2 s; hands together overhead (a stretch) never
{ const r = run([standing(1.5), { dur: 0.9, at: () => ({ hands: [0, 0], left: [1.0, 0.1], right: [0.78, 0.1] }) }, standing(1)]); ok(r.fired.length === 0, `both hands up for a moment sets nothing off (${r.fired.join(' ') || 'nothing'})`); }
{ const r = run([standing(1.5), { dur: 2.4, at: () => ({ hands: [0, 0], left: [1.0, 0.1], right: [0.78, 0.1] }) }, standing(1)]); ok(r.fired.join(' ') === 'both', `both hands up held: Not a swing, once (${r.fired.join(' ') || 'nothing'})`); }
{ const r = run([standing(1.5), { dur: 2.0, at: () => ({ hands: [0, 0], left: [0.9, 0.08], right: [0.88, 0.08] }) }, standing(1)]); ok(r.fired.length === 0, `hands together overhead (a stretch) sets nothing off (${r.fired.join(' ') || 'nothing'})`); }
for (const [name, seq, putt] of [['a full swing', swingSeq(), false], ['a fast full swing', swingSeq({ speed: 1.4 }), false], ['a short pitch', swingSeq({ top: -90, back: 0.7 }), false], ['a putt', puttSeq(), true], ['waggles at address', waggleSeq(4), false],
  ['standing still at address for a while', [still(6)], false], ['standing with the arms down', [standing(5)], false], ['swinging straight after standing up', [standing(1.5), ...swingSeq()], false],
  ['a one-handed finish, other arm hanging', [...swingSeq().slice(0, 4), { dur: 2.0, at: () => ({ hands: [0, 0], left: arc(160 * Math.PI / 180 * 1.05), right: [cx - 0.085, 0.62] }) }, standing(1)], false],
  ['a one-handed finish held high', [...swingSeq().slice(0, 4), { dur: 2.0, at: () => ({ hands: [0, 0], left: arc(160 * Math.PI / 180 * 1.05), right: [arc(160 * Math.PI / 180 * 1.05)[0] + 0.12, 0.45] }) }, standing(1)], false]]) {
  let worst = 0;
  for (let k = 0; k < 6; k++) { const r = run(seq, putt); worst = Math.max(worst, r.fired.length); }
  ok(worst === 0, `${name} never sets off a spot (6 runs)`);
}

// ---- a raised arm as people really hold it: from either shoulder, at many angles, for different bodies, camera
// heights and amounts of shake, with the hand near or past the top of the picture and lost for a moment now and then
function rng(seed) { let x = seed >>> 0; return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; }
// one hand on its arm: ang from straight up (0) to straight out (90), negative leans in over the head
function armSeq(side, ang, { dur = 1.4, reach = 1.2, shW = 1, scale = 1, shift = 0, squash = 1, noise = 0.004, drop = 0, seed = 1 } = {}) {
  const R = rng(seed), u = 0.2, shY = 0.36, out = side === 'L' ? 1 : -1;
  const sh = [cx + out * 0.13 * shW / 2, shY];
  const hand = [sh[0] + out * reach * u * Math.sin(ang * Math.PI / 180), sh[1] - reach * u * Math.cos(ang * Math.PI / 180)];
  const rest = [cx - out * 0.085, 0.62];
  const p = side === 'L' ? { hands: [0, 0], left: hand, right: rest, shW } : { hands: [0, 0], right: hand, left: rest, shW };
  const steps = [];
  for (const [d, pose] of [[0.8, { hands: [0, 0], left: [cx + 0.085, 0.62], right: [cx - 0.085, 0.62], shW }], [dur, p], [0.8, { hands: [0, 0], left: [cx + 0.085, 0.62], right: [cx - 0.085, 0.62], shW }]]) steps.push({ dur: d, pose });
  const frames = []; let t = 0;
  for (const st of steps) for (let k = 0; k < st.dur * 30; k++) {
    const f = body(st.pose, noise, R);
    for (const q of f.lm) { const x = q.x * A; q.x = (cx + (x - cx) * scale) / A; q.y = 0.6 + (q.y - 0.6) * scale * squash + shift; if (q.y < 0) q.visibility = 0.2; }
    if (drop && R() < drop) { f.lm[15].visibility = 0.25; f.lm[16].visibility = 0.25; }
    frames.push({ t, ...f }); t += 1 / 30;
  }
  return frames;
}
function runFrames(frames) {
  const fired = []; let state = 'nobody';
  const det = createSwingDetector(e => { if (e.type === 'state') state = e.state; });
  const z = createZoneReader({ onFire: (id, rep) => fired.push(rep ? id + '+' : id) });
  for (const f of frames) { det.feed(f); z.feed(f.t, f.lm, f.aspect, state); }
  return fired.filter(x => !x.endsWith('+'));
}
{
  let n = 0, good = 0, wrong = [];
  for (const side of ['L', 'R']) for (const ang of [-30, -15, -5, 0, 5, 10, 15, 18]) for (const body2 of [{ shW: 0.8, scale: 0.75 }, { shW: 1, scale: 1 }, { shW: 1.3, scale: 1.25 }])
    for (const cam of [{ shift: 0, squash: 1 }, { shift: -0.08, squash: 0.9 }, { shift: 0.05, squash: 1.1 }]) for (const noise of [0.003, 0.009]) {
      const r = runFrames(armSeq(side, ang, { ...body2, ...cam, noise, seed: ++n }));
      if (r.length === 1 && r[0] === 'top') good++; else wrong.push(`${side}${ang}° s${body2.scale} cam${cam.shift} → ${r.join(' ') || 'nothing'}`);
    }
  ok(good === n, `an arm raised straight up (or leaning in) from either shoulder sets off the top spot once: ${good} of ${n}${wrong.length ? ' (' + wrong.slice(0, 4).join('; ') + ')' : ''}`);
}
{
  let n = 0, good = 0, wrong = [];
  for (const side of ['L', 'R']) for (const [ang, want] of [[35, 'high'], [45, 'high'], [58, 'high'], [80, 'out'], [95, 'out'], [105, 'out']]) for (const scale of [0.8, 1, 1.2]) for (const noise of [0.003, 0.009]) {
    const r = runFrames(armSeq(side, ang, { scale, noise, seed: 500 + ++n }));
    if (r.length === 1 && r[0] === want + side) good++; else wrong.push(`${side}${ang}° → ${r.join(' ') || 'nothing'}`);
  }
  ok(good === n, `arms up and out, and straight out, set off draw/fade and aim, once each: ${good} of ${n}${wrong.length ? ' (' + wrong.slice(0, 4).join('; ') + ')' : ''}`);
}
{
  // the hand past the top of the picture (the camera set low or close): the raised elbow stands in
  let good = 0, n = 0;
  for (const side of ['L', 'R']) for (const shift of [-0.14, -0.19]) { n++; const fr = armSeq(side, 3, { shift, seed: 900 + n }); const r = runFrames(fr); const cropped = fr.some(f => f.lm[side === 'L' ? 15 : 16].y < 0); if (cropped && r.length === 1 && r[0] === 'top') good++; }
  ok(good === n, `a raised hand cut off by the top of the picture still sets off the top spot: ${good} of ${n}`);
}
{
  // the hand lost for a frame or two now and then: the hold carries on
  let good = 0; for (let k = 0; k < 10; k++) { const r = runFrames(armSeq(k % 2 ? 'L' : 'R', 5, { drop: 0.12, seed: 1200 + k })); if (r.length === 1 && r[0] === 'top') good++; }
  ok(good === 10, `with the hand lost in about 1 frame in 8, the top spot still fills and fires: ${good} of 10`);
}
{
  // a hand held on the border between straight up and draw/fade sets off one spot, never both
  let bad = 0; for (let k = 0; k < 12; k++) { const r = runFrames(armSeq(k % 2 ? 'L' : 'R', 19 + (k % 6), { noise: 0.008, seed: 1500 + k, dur: 2.2 })); if (r.length > 1) bad++; }
  ok(bad === 0, `a hand on the border between straight up and draw/fade never sets off both (${bad} of 12 did)`);
}

console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
