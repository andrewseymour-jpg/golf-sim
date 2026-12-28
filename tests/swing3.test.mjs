// Hard swings must not be turned down as "too slow" (Andrew, Dec 28, air swing with the camera): fast downswings,
// hands lost or blurred through the ball, dropped frames, a pause at the top, a slow takeaway. Soft chips still count,
// a truly slow swing is still "too slow", and hands lost for good give the true reason.
//   node tests/swing3.test.mjs
import { createSwingDetector } from '../js/swing.js';
const A = 16 / 9;
function body(p, noise) {
  const R = () => (Math.random() - 0.5) * 2 * noise;
  const cx = 0.5 * A, shY = 0.36, hipY = 0.56;
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.95 }));
  const set = (i, x, y, v = 0.95) => lm[i] = { x: (x + R()) / A, y: y + R(), visibility: v };
  set(0, cx, shY - 0.11); set(11, cx + 0.065, shY); set(12, cx - 0.065, shY); set(23, cx + 0.05, hipY); set(24, cx - 0.05, hipY);
  set(27, cx + 0.06, 0.93); set(28, cx - 0.06, 0.93);
  const [hx, hy] = p.hands, ev = p.elbowVis ?? 0.95;
  set(13, (cx + hx) / 2 + 0.02, (shY + hy) / 2, ev); set(14, (cx + hx) / 2 - 0.02, (shY + hy) / 2, ev);
  set(15, hx + 0.006, hy, p.handVis ?? 0.95); set(16, hx - 0.006, hy, p.handVis ?? 0.95);
  return { lm, wl: null, aspect: A };
}
const cx = 0.5 * A, cy = 0.38, r = 0.34;
const arc = th => [cx + r * Math.sin(th), cy + r * Math.cos(th)];
// drop(t): true for frames the camera never delivered; lost(t): true for frames where the body tracker lost the hands
function run(seq, { fps = 30, noise = 0.003, drop = () => false, lost = null } = {}) {
  const ev = []; const det = createSwingDetector(e => ev.push(e), {});
  let t = 0;
  for (const step of seq) for (let u = 0; u < step.dur; u += 1 / fps) {
    if (!drop(t)) { let b = step.at(u / step.dur, u); const l = lost && lost(t); if (l) b = l === 'none' ? { none: true } : { ...b, handVis: 0.1, elbowVis: 0.1 }; det.feed({ t, ...(b.none ? { lm: null, wl: null, aspect: A } : body(b, noise)) }); }
    t += 1 / fps;
  }
  return { sw: ev.filter(e => e.type === 'swing'), rj: ev.filter(e => e.type === 'reject') };
}
const still = (dur, hands = arc(0)) => ({ dur, at: () => ({ hands }) });
const TOP = -2.8;
function swing({ back = 0.9, pause = 0, down = 0.26, top = TOP, lostAt = null, lostFor = 0, none = false } = {}) {
  const T0 = 1.2 + back + pause;
  return [
    still(1.2),
    { dur: back, at: u => ({ hands: arc(top * (1 - Math.cos(u * Math.PI)) / 2) }) },
    ...(pause ? [{ dur: pause, at: u => ({ hands: arc(top + 0.06 * Math.sin(u * 5)) }) }] : []),
    { dur: down, at: (u, s) => { const th = top * (1 - u * u), lost = lostAt != null && Math.abs(u - lostAt) < lostFor / down / 2; return lost ? (none ? { none: true } : { hands: arc(th), handVis: 0.1, elbowVis: 0.1 }) : { hands: arc(th) }; } },
    { dur: 0.8, at: u => ({ hands: arc(-top * 1.05 * Math.sin(Math.min(1, u * 2) * Math.PI / 2)) }) },
    still(1.5, arc(-top * 1.05))
  ];
}
let bad = 0;
const check = (name, res, want, also = () => true) => {
  const ok = res.sw.length === want && also(res);
  if (!ok) bad++;
  const s = res.sw[0];
  console.log((ok ? 'ok ' : 'BAD') + '  ' + name.padEnd(62), 'swings', res.sw.length, 'rejects', res.rj.map(x => x.reason).join(',') || '-', s ? `speed ${s.handSpeed.toFixed(1)} down ${s.downswing.toFixed(2)} pace ${s.downPace.toFixed(1)}` : '');
};
const noSlow = res => !res.rj.some(x => x.reason === 'slow');
// should count
check('hard swing, 0.2 s down', run(swing({ down: 0.2 })), 1);
check('hard swing, 0.16 s down, 60 fps', run(swing({ down: 0.16 }), { fps: 60 }), 1);
check('hard swing, hands blurred through the ball (0.12 s)', run(swing({ down: 0.22, lostAt: 0.95, lostFor: 0.12 })), 1, noSlow);
check('hard swing, body lost through the ball (0.15 s)', run(swing({ down: 0.22, lostAt: 0.95, lostFor: 0.15, none: true })), 1, noSlow);
check('hard swing, camera drops every other frame on the way down', run(swing({ down: 0.22 }), { drop: t => t > 2.1 && t < 2.4 && Math.round(t * 30) % 2 === 0 }), 1, noSlow);
check('hard swing, uneven frames (15 to 30 fps)', run(swing({ down: 0.24 }), { fps: 30, drop: t => Math.sin(t * 13) > 0.4 }), 1, noSlow);
check('pause at the top (0.9 s), then a hard downswing', run(swing({ pause: 0.9, down: 0.22 })), 1);
check('long pause at the top (1.6 s), then a hard downswing', run(swing({ pause: 1.6, down: 0.22 })), 1);
// hands lost from halfway down until they are already up in the follow-through (impact at 1.2 + 0.9 + 0.24 s)
check('hard swing, hands lost from halfway down into the finish', run(swing({ down: 0.24 }), { lost: t => t > 2.27 && t < 2.47 ? 'blur' : null }), 1, noSlow);
check('hard swing, body lost from halfway down into the finish', run(swing({ down: 0.24 }), { lost: t => t > 2.27 && t < 2.47 ? 'none' : null }), 1, noSlow);
check('hard swing, hands lost from the top to the finish (0.3 s)', run(swing({ down: 0.24 }), { lost: t => t > 2.13 && t < 2.43 ? 'blur' : null }), 1, noSlow);
check('hard swing, hands lost far too long (0.6 s): "lost sight", not "too slow"', run(swing({ down: 0.24 }), { lost: t => t > 2.2 && t < 2.8 ? 'blur' : null }), 0, res => noSlow(res) && res.rj.some(x => x.reason === 'blur'));
check('slow takeaway (2.4 s) and a pause (0.8 s), then a hard downswing', run(swing({ back: 2.4, pause: 0.8, down: 0.22 })), 1);
check('soft chip', run(swing({ top: -1.0, back: 0.7, down: 0.45 })), 1);
check('soft chip with a pause at the top', run(swing({ top: -1.0, back: 0.7, pause: 0.6, down: 0.45 })), 1);
// should not count, with the true reason
check('truly slow downswing (1.7 s), "too slow"', run(swing({ back: 2.0, down: 1.7 })), 0, res => res.rj.some(x => x.reason === 'slow'));
check('hands lost all the way down, never back: "lost sight", not "too slow"', run([...swing({ down: 0.22 }).slice(0, 2), { dur: 3, at: () => ({ none: true }) }]), 0, noSlow);
console.log(bad ? bad + ' FAILED' : 'all passed');
process.exit(bad ? 1 : 0);
