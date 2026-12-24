// Any stick: the game takes whatever is swung to reach the floor. The same hand motion, with the hands held
// further above the floor (a short stick held high), reads as a faster club head; without the feet in view the
// reading is left alone; and nothing about the stick itself can stop a swing being read.
import { createSwingDetector } from '../js/swing.js';
const A = 16 / 9;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
function body(p, ankY, ankVis) {
  const cx = 0.5 * A, shY = 0.3, hipY = 0.5, shW = 0.13 * (p.shW ?? 1), hipW = 0.1 * (p.hipW ?? 1);
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.95 }));
  const set = (i, x, y, v = 0.95) => lm[i] = { x: x / A, y, visibility: v };
  set(0, cx, shY - 0.11); set(11, cx + shW / 2, shY); set(12, cx - shW / 2, shY); set(23, cx + hipW / 2, hipY); set(24, cx - hipW / 2, hipY);
  set(27, cx + 0.06, ankY, ankVis); set(28, cx - 0.06, ankY, ankVis);
  const [hx, hy] = p.hands;
  set(13, (cx + hx) / 2 + 0.02, (shY + hy) / 2); set(14, (cx + hx) / 2 - 0.02, (shY + hy) / 2);
  set(15, hx + 0.006, hy); set(16, hx - 0.006, hy);
  return { lm, aspect: A };
}
const cx = 0.5 * A, cy = 0.3, r = 0.26, arc = th => [cx + r * Math.sin(th), cy + r * Math.cos(th)];
function swing(ankY, ankVis = 0.95) {
  const ev = [], det = createSwingDetector(e => ev.push(e)); let t = 0; const th0 = -160 * Math.PI / 180;
  const seq = [{ dur: 1.2, at: () => ({ hands: arc(0) }) }, { dur: 0.9, at: u => ({ hands: arc(th0 * (1 - Math.cos(u * Math.PI)) / 2), shW: 1 - 0.5 * u }) },
    { dur: 0.28, at: u => ({ hands: arc(th0 * (1 - u * u)), shW: 0.5 + 0.45 * u, hipW: 0.6 }) }, { dur: 0.8, at: u => ({ hands: arc(-th0 * 1.05 * Math.sin(Math.min(1, u * 2) * Math.PI / 2)), shW: 0.95, hipW: 0.6 }) }, { dur: 2, at: () => ({ hands: arc(-th0 * 1.05) }) }];
  for (const st of seq) for (let u = 0; u < st.dur; u += 1 / 60) { det.feed({ t, ...body(st.at(u / st.dur), ankY, ankVis) }); t += 1 / 60; }
  return ev.find(e => e.type === 'swing');
}
// hands at address 0.26 below the shoulders (1.3 torso lengths); floor 0.24, 0.3 or 0.4 below the hands (1.2, 1.5, 2 torso lengths)
const low = swing(0.80), mid = swing(0.86), high = swing(0.96), nofeet = swing(0.86, 0.1);
ok(low && mid && high && nofeet, 'the swing is read whatever the stick and wherever the floor is');
ok(high.handSpeed > mid.handSpeed && mid.handSpeed > low.handSpeed, `hands further above the floor read as a faster club head (${low.handSpeed.toFixed(1)} < ${mid.handSpeed.toFixed(1)} < ${high.handSpeed.toFixed(1)})`);
ok(Math.abs(mid.leverScale - (1.3 + 1.5) / 1.3 / 2.1) < 0.03, `a normal address reads close to a real club (scale ${mid.leverScale.toFixed(2)})`);
ok(nofeet.leverScale === 1, 'without the feet in view the speed is left as measured');
console.log(fails ? 'FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
