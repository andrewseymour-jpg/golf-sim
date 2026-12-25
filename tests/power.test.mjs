// Soft and slow swings: how hard you swing sets the power smoothly from a soft chip to full (no step, no pull back
// toward full on a deliberately soft swing), slow controlled swings count at low frame rates too, waggles and
// raised hands still don't, and the shot is ready soon after impact.
import { createSwingDetector } from '../js/swing.js';
import { makeShot, defaultPlayer, clubById, expectedClubSpeed, swingFactor, lever } from '../js/shot.js';
import { swingSeq, waggleSeq, handAt, standing, play } from './synth.mjs';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const P = defaultPlayer(), C7 = clubById('7i');
const base = { tempo: 3, backswing: 0.9, downswing: 0.3, rise: 1.6, full: true, early: 0.2, handDip: 0, lift: 0, headLift: 0, sway: 0, handLead: 0, shOpen: 0.9, hipOpen: 0.6, pathDeg: 0, seen: 1 };
const norm = expectedClubSpeed(P, C7) / (swingFactor(P) * lever(P, C7));   // the hand speed of this player's normal 7 iron
// ---- power from speed ----
let prev = null, worstJump = 0, mono = true; const rows = [];
for (let r = 0.25; r <= 1.25 + 1e-9; r += 0.01) {
  const sh = makeShot({ ...base, handSpeed: norm * r, full: r > 0.7 }, C7, P, 'fairway', null);
  if (prev) { worstJump = Math.max(worstJump, Math.abs(sh.power - prev.power)); if (sh.power < prev.power - 1e-9) mono = false; }
  prev = sh; rows.push([r, sh.power]);
}
ok(mono && worstJump < 0.02, `power rises smoothly with swing speed, with no step (biggest change for a 1% faster swing: ${(worstJump * 100).toFixed(1)}%)`);
const at = r => rows.find(x => Math.abs(x[0] - r) < 0.005)[1];
ok(Math.abs(at(0.5) - 0.5) < 0.02 && Math.abs(at(0.7) - 0.7) < 0.02, `a soft swing keeps its softness: 50% speed gives ${Math.round(at(0.5) * 100)}% power, 70% gives ${Math.round(at(0.7) * 100)}%`);
ok(Math.abs(at(0.96) - 1) < 0.03 && Math.abs(at(1.04) - 1) < 0.03, `small wobbles in a normal swing even out: 96% and 104% speed give ${Math.round(at(0.96) * 100)}% and ${Math.round(at(1.04) * 100)}%`);
// ---- the detector: strengths, slow swings and frame rates ----
function run(seq, fps) {
  const ev = []; let tEv = null; const det = createSwingDetector(e => { ev.push(e); if (e.type === 'swing') tEv = curT; }); let curT = 0;
  play(seq, f => { curT = f.t; det.feed(f); }, { fps });
  const sw = ev.find(e => e.type === 'swing');
  return { sw, rej: ev.filter(e => e.type === 'reject').map(e => e.reason), lag: sw ? tEv - sw.tImpact : null };
}
for (const fps of [30, 20, 15]) {
  const got = [];
  for (const top of [-60, -80, -100, -120, -140, -160]) {
    const r = run(swingSeq({ top, back: 0.9 * Math.max(0.6, -top / 160) }), fps); got.push(r);
  }
  const hs = got.map(r => r.sw ? r.sw.handSpeed : 0);
  ok(got.every(r => r.sw), `${fps} fps: swings from a short chip to full all count (${got.map(r => r.sw ? 'yes' : r.rej.join('/') || 'no').join(', ')})`);
  ok(hs.every((v, i) => i === 0 || v > hs[i - 1]), `${fps} fps: a longer swing reads faster (${hs.map(v => v.toFixed(1)).join(' < ')})`);
  const slow = [run(swingSeq({ down: 0.6 }), fps), run(swingSeq({ down: 0.9, back: 1.1 }), fps), run(swingSeq({ top: -90, back: 0.8, down: 0.75 }), fps)];
  ok(slow.every(r => r.sw), `${fps} fps: slow, controlled swings count (${slow.map(r => r.sw ? 'yes ' + r.sw.handSpeed.toFixed(1) : r.rej.join('/')).join(', ')})`);
  const lags = got.concat(slow).filter(r => r.sw).map(r => r.lag);
  ok(Math.max(...lags) < 0.3, `${fps} fps: the shot is ready within ${Math.round(Math.max(...lags) * 1000)} ms of impact (was 500 ms or more)`);
  const no = [run(waggleSeq(4), fps), run([standing(1.5), handAt('L', 'out', 1.2), standing(1)], fps), run([standing(1.5), handAt('R', 'high', 1.2), standing(1)], fps)];
  ok(no.every(r => !r.sw), `${fps} fps: waggles and raised hands still never count as swings`);
}
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
