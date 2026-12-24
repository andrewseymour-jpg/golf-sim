// Themed obstacles and ice: a drive at a snowman bounces off it, a ball on a frozen pond skates on
import { buildHole, worldEnv, YD } from '../js/course.js';
import { COURSES } from '../js/courses.js';
import { flight, bounceRoll } from '../js/physics.js';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const C = COURSES.find(c => c.id === 'holly');
ok(C && C.holes.length === 9, 'Christmas course has 9 holes');
C.holes.forEach((sp, i) => {
  const H = buildHole(sp, C.style, i + 1);
  for (const p of H.props) { const s = H.surface(p.x, p.d); if (s === 'green' || s === 'water' || s === 'ice' || s === 'sand') { ok(false, `hole ${i + 1} ${p.kind} sits on ${s}`); } }
});
let H = buildHole(C.holes[0], C.style, 1), env = worldEnv(H);
const sm = H.props[0], head = Math.atan2(sm.x, sm.d);
let hits = 0;
for (let sp = 60; sp <= 72; sp += 0.5) { const f = flight({ speed: sp, launch: 11, back: 2600, dir: head * 180 / Math.PI, curve: 0 }, { x: 0, y: H.height(0, 0) + 0.02, z: 0 }, 0, env); if (f.rockT && f.rockT.length && -f.land.z < sm.d) hits++; }
ok(hits > 0, `a drive straight at the snowman bounces back off it (${hits} of 25 speeds)`);
H = buildHole(C.holes[1], C.style, 2); env = worldEnv(H);
const f = flight({ speed: 36, launch: 24, back: 6500, dir: 0, curve: 0 }, { x: 0, y: H.height(0, 0) + 0.02, z: 0 }, 0, env);
const r = bounceRoll(f, env), end = r.pts[r.pts.length - 1];
ok(H.surface(f.land.x, -f.land.z) === 'ice' && (-end.z - -f.land.z) > 25, `a ball landing on the frozen pond skates on (${((-end.z + f.land.z) / YD).toFixed(0)} yd)`);
console.log(fails ? 'FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
