import { flight, bounceRoll, putt } from '../js/physics.js';
const env = { height: () => 0, surface: () => 'fairway', slope: () => ({ gx: 0, gz: 0 }), inBounds: () => true, cup: null };
const yd = m => (m / 0.9144).toFixed(0);
const cases = [
  ['tour driver 167mph 10.9deg 2686', 74.7, 10.9, 2686],
  ['amateur driver 132mph 13 3000', 59, 13, 3000],
  ['tour 7i 120mph 16.3 7097', 53.6, 16.3, 7097],
  ['amateur 7i 100mph 18 6500', 44.7, 18, 6500],
  ['PW 102mph 24 9300', 45.6, 24, 9300],
];
for (const [n, sp, la, bk] of cases) {
  const f = flight({ speed: sp, launch: la, dir: 0, back: bk, side: 0 }, { x: 0, y: 0, z: 0 }, 0, env);
  const r = bounceRoll(f, env);
  console.log(n, 'carry', yd(-f.land.z), 'total', yd(-r.end.z), 'apex', yd(f.apex), 'x', f.land.x.toFixed(1));
}
const fs = flight({ speed: 59, launch: 13, dir: 0, back: 3000, side: 600 }, { x: 0, y: 0, z: 0 }, 0, env);
console.log('slice side+600 lands x', fs.land.x.toFixed(1), '(should be + right)');
const genv = { ...env, surface: () => 'green' };
for (const s of [1, 2, 3]) { const p = putt(s, 0, { x: 0, y: 0, z: 0 }, genv); console.log('putt', s, 'm/s rolls', (-p.end.z).toFixed(2), 'm'); }
