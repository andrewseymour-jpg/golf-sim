// Thousands of landings on every green of every course: no bounce may gain energy, turn oddly or jump.
// Run: node tests/greens.test.mjs
import { buildHole, worldEnv } from '../js/course.js';
import { COURSES, generateCourse } from '../js/courses.js';
import { flight, bounceRoll, setConditions, CUP_R, G } from '../js/physics.js';
setConditions({});
const list = [...COURSES, ...[1, 2, 3, 4].map(s => generateCourse(s, 18))];
let n = 0, bad = { energy: 0, turn: 0, jump: 0, under: 0, stuck: 0 }; const ex = [];
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// energy per kilogram: moving, spinning (a ball's spin holds 2/5 of its rolling energy) and height
const energy = (p, q, dt) => { const vx = (p.x - q.x) / dt, vy = (p.y - q.y) / dt, vz = (p.z - q.z) / dt; return { k: 0.5 * (vx * vx + vy * vy + vz * vz) + 0.2 * ((p.sx || 0) ** 2 + (p.sz || 0) ** 2), h: G * p.y }; };
for (const c of list) c.holes.forEach((spec, hi) => {
  const H = buildHole(spec, c.style, hi + 1), env = worldEnv(H); if (!H.pin) return;
  for (let k = 0; k < 60; k++) {
    // a ball coming down somewhere on the green, from wedges to long irons, with and without spin
    const ang = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * Math.min(H.green.rx, H.green.rd) * 0.9;
    const lx = H.green.x + Math.cos(ang) * rr, ld = H.green.d + Math.sin(ang) * rr;
    const sp = 8 + rnd() * 22, la = 20 + rnd() * 35, back = rnd() < 0.15 ? 0 : Math.min(10000, (250 + rnd() * 250) * sp), head = Math.atan2(H.pin.x - lx, H.pin.d - ld) + (rnd() - 0.5) * 0.5;
    const f0 = flight({ speed: sp, launch: la, back }, { x: 0, y: 0, z: 0 }, head, { height: () => -1e9, inBounds: () => true });
    void f0;
    const v = sp * 0.75, dang = (la + 8) * Math.PI / 180;
    const f = { land: { x: lx, y: env.height(lx, -ld), z: -ld }, vel: { x: v * Math.cos(dang) * Math.sin(head), y: -v * Math.sin(dang), z: -v * Math.cos(dang) * Math.cos(head) }, back: back * 0.8 };
    env.flagIn = rnd() < 0.7;
    const r = bounceRoll(f, env); n++;
    const P = r.pts; let why = '';
    for (let i = 2; i < P.length; i++) {
      const a = P[i - 2], b = P[i - 1], p = P[i], d1 = b.t - a.t, d2 = p.t - b.t;
      if (d1 < 1e-3 || d2 < 1e-3) continue;
      const rho = Math.hypot(p.x - H.pin.x, -p.z - H.pin.d);
      const nearCup = rho < CUP_R + 0.06;
      // energy (kinetic + height) may only fall, give or take the sampling
      const E1 = energy(b, a, d1), E2 = energy(p, b, d2), gain = (E2.k + E2.h) - (E1.k + E1.h);
      const atHit = r.events.some(e => e.t > a.t - 0.01 && e.t < p.t + 0.01);
      if (!nearCup && !atHit && gain > 0.06 * E1.k + 0.3) { why = why || `energy +${gain.toFixed(2)} J/kg on ${E1.k.toFixed(1)} at t ${p.t.toFixed(2)}`; bad.energy++; }
      // a jump: moving further in one step than its speed allows
      const v1 = Math.hypot(b.x - a.x, b.z - a.z) / d1, v2 = Math.hypot(p.x - b.x, p.z - b.z) / d2;
      if (v2 > Math.max(v1 * 1.5 + 0.8, 2)) { why = why || `jump ${v1.toFixed(2)}->${v2.toFixed(2)} m/s at t ${p.t.toFixed(2)}`; bad.jump++; }
      // a sharp turn on the ground away from the cup and with no slope to explain it
      if (!nearCup && v1 > 0.6 && v2 > 0.6) {
        const c1 = ((b.x - a.x) * (p.x - b.x) + (b.z - a.z) * (p.z - b.z)) / (v1 * v2 * d1 * d2);
        if (c1 < 0.5 && !r.events.some(e => Math.abs(e.t - b.t) < 0.02)) { why = why || `turn at t ${p.t.toFixed(2)}`; bad.turn++; }
      }
      if (!nearCup && rho > CUP_R && p.y < env.height(p.x, p.z) - 0.01) { why = why || 'under the green'; bad.under++; }
    }
    if (P[P.length - 1].t > 40) { bad.stuck++; why = why || 'never stopped'; }
    if (why && ex.length < 12) ex.push(`${c.name} ${hi + 1}: ${why} (speed ${v.toFixed(1)}, ${(la + 8).toFixed(0)}°, ${Math.round(back)} rpm) -> ${r.result}`);
  }
});
console.log('landings', n, JSON.stringify(bad));
ex.forEach(e => console.log('  ', e));
const total = Object.values(bad).reduce((a, b) => a + b, 0);
console.log(total ? 'FAILED' : 'all passed'); process.exit(total ? 1 : 0);
