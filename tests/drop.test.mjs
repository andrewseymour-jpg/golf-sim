// A ball that goes into water (a creek, a pond, the sea at any tide) or lava is dropped on dry, playable ground, clear
// of the water as it is drawn, never nearer the hole than where it went in. On every hole with water this fires
// shots into it from the tee and from the fairway and checks where each one is dropped; it also counts how often the
// old way (the last point of the flight not in the water) left the ball in water as drawn.
// Run: node tests/drop.test.mjs
import { COURSES } from '../js/courses.js';
import { buildHole, worldEnv, dropNear, wetSeen } from '../js/course.js';
import { flight, bounceRoll } from '../js/physics.js';
let fails = 0, holes = 0, shots = 0, oldBad = 0, backs = 0;
const HAZ = new Set(['water', 'lava']);
for (const c of COURSES) {
  if (c.range) continue;
  c.holes.forEach((spec, i) => {
    for (const tide of [0, 1, -1]) {
      if (tide && !(c.style === 'sea' || c.style === 'tropic' || c.backdrop === 'sea')) continue;
      const H = buildHole({ ...spec, _no: i + 1, ...(tide ? { _tide: tide } : {}) }, c.style, i + 1, (c.seed || 1) * 1000 + i + 1), env = worldEnv(H);
      // water in reach of play: points within 45 m of the line of play
      const wet = [];
      for (let x = H.box.x0; x <= H.box.x1; x += 4) for (let d = H.box.d0; d <= H.box.d1; d += 4) { if (!HAZ.has(H.surface(x, d))) continue; const p = H.project(x, d); if (Math.abs(p.l) < 45 && p.s > 25 && p.s < H.total + 10) wet.push({ x, d }); }
      if (!wet.length) continue;
      holes++;
      const froms = [{ x: 0, d: 0 }];
      // a spot on the fairway part way down, short of the water
      for (let s = H.total * 0.5; s > 30; s -= 10) { const pt = H.along(s); if (pt && H.surface(pt.x, pt.d) === 'fairway') { froms.push(pt); break; } }
      const pick = wet.filter((_, k) => k % Math.max(1, Math.floor(wet.length / 4)) === 0).slice(0, 4);
      for (const from of froms) for (const tgt of pick) {
        const dx = tgt.x - from.x, dd = tgt.d - from.d, L = Math.hypot(dx, dd); if (L < 15 || L > 260) continue;
        const h = Math.atan2(dx, dd), start = { x: from.x, y: H.height(from.x, from.d) + 0.03, z: -from.d };
        let lo = 10, hi = 85, f = null, r = null;
        for (let it = 0; it < 14; it++) { const sp = (lo + hi) / 2; f = flight({ speed: sp, launch: 16, dir: 0, back: 4200, side: 0 }, start, h, env); const c2 = Math.hypot(f.land.x - start.x, f.land.z - start.z); if (c2 < L) lo = sp; else hi = sp; }
        r = f.out ? null : bounceRoll(f, env);
        if (!r || (r.result !== 'water' && r.result !== 'lava')) continue;
        shots++;
        const path = [...f.pts, ...r.pts].map(q => ({ x: q.x, d: -q.z }));
        // the old way
        let o = from; for (const q of path) { const s2 = H.surface(q.x, q.d); if (s2 !== 'water' && s2 !== 'ob' && s2 !== 'lava') o = q; }
        if (wetSeen(H, o.x, o.d)) oldBad++;
        const dr = dropNear(H, path, from, H.pin);
        const why = [];
        if (wetSeen(H, dr.x, dr.d)) why.push('in the water as drawn');
        for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; if (wetSeen(H, dr.x + Math.cos(a) * 1.8, dr.d + Math.sin(a) * 1.8)) { why.push('within 2 m of water'); break; } }
        const sf = H.surface(dr.x, dr.d); if (['sand', 'green', 'water', 'lava', 'ob', 'ice'].includes(sf)) why.push('on ' + sf);
        if (dr.back) backs++;
        const E = dr.from; if (!dr.back && Math.hypot(dr.x - H.pin.x, dr.d - H.pin.d) < Math.hypot(E.x - H.pin.x, E.d - H.pin.d) - 0.1) why.push('nearer the hole');
        if (why.length) { fails++; if (fails < 25) console.log(`FAIL ${c.name} ${i + 1}${tide ? ' tide ' + tide : ''}: drop (${dr.x.toFixed(1)}, ${dr.d.toFixed(1)}) ${why.join(', ')}`); }
      }
    }
  });
}
console.log(`${holes} holes with water, ${shots} shots into it; the old drop was in water as drawn ${oldBad} times; ${backs} played again from where they were hit`);
console.log(fails ? `${fails} drops wrong` : 'all drops clear of the water');
process.exit(fails ? 1 : 0);
