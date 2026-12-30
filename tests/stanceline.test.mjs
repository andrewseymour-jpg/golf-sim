// Stance aiming, the line for one shot (Dec 30): made-up players whose resting angle to the camera is off by 5, 10,
// 20 and 40 degrees either way, with a webcam's jitter: walking in and settling never move the line, it starts at
// the target, a turn from there moves it and it locks once still, and stepping away starts straight again.
import { createStanceLine, stanceAim } from '../js/stance.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const gauss = R => Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(2 * Math.PI * R());
for (const off of [5, -5, 10, -10, 20, -20, 40, -40]) {
  const R = rng(1000 + off * 7), L = createStanceLine((t, b) => stanceAim(t, b, 'normal'));
  let t = 0, maxIn = 0, maxSq = 0; const fr = 1 / 15, j = () => gauss(R) * 1.2 + (R() < 0.03 ? (R() - 0.5) * 8 : 0);   // webcam: 1.2 deg, the odd 4 deg spike
  // walking in, turned every which way, then standing, then settling at address
  for (let k = 0; k < 45; k++, t += fr) maxIn = Math.max(maxIn, Math.abs(L.step(t, off + 30 * Math.sin(k / 6) + j(), k < 25 ? 'nobody' : 'idle')));
  for (let k = 0; k < 15; k++, t += fr) maxIn = Math.max(maxIn, Math.abs(L.step(t, off + (15 - k) * 0.6 + j(), 'address')));
  for (let k = 0; k < 45; k++, t += fr) maxSq = Math.max(maxSq, Math.abs(L.step(t, off + j(), 'address')));
  ok(maxIn === 0 && maxSq === 0, `resting ${off > 0 ? '+' : ''}${off}: walking in and settling leave the line straight, and it starts at the target (largest ${Math.max(maxIn, maxSq).toFixed(1)})`);
  // turn 15 degrees right of the target (the turn reading goes down for an aim to the right: aimFrom), hold still
  let a = 0; for (let k = 0; k < 40; k++, t += fr) a = L.step(t, off - Math.min(15, k * 1.5) + j(), 'address');
  ok(a > 6 && a < 10 && L.locked, `resting ${off}: then turned 15 degrees right, the line follows to ${a.toFixed(1)} and locks once still`);
  let lo = a, hi = a; for (let k = 0; k < 60; k++, t += fr) { const v = L.step(t, off - 15 + j() * 1.5, 'address'); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  ok(hi - lo < 1e-9, `resting ${off}: locked, the jitter of a webcam moves it not at all (${lo.toFixed(2)} to ${hi.toFixed(2)})`);
  for (let k = 0; k < 30; k++, t += fr) a = L.step(t, off + 10 + j(), 'address');
  ok(a < -2, `resting ${off}: a clear turn the other way moves it again (${a.toFixed(1)})`);
  // step out of view, come back standing differently: straight again
  for (let k = 0; k < 25; k++, t += fr) L.step(t, null, 'nobody');
  let m2 = 0; for (let k = 0; k < 40; k++, t += fr) m2 = Math.max(m2, Math.abs(L.step(t, off + 12 + j(), 'address')));
  ok(m2 === 0, `resting ${off}: stepping away and setting up again starts straight (${m2.toFixed(1)})`);
}
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
