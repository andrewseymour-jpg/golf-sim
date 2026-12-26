// Themed obstacles and ice: a drive at a snowman bounces off it, a ball on a frozen pond skates on
import { buildHole, worldEnv, YD, PROPS } from '../js/course.js';
import { COURSES } from '../js/courses.js';
import { flight, bounceRoll } from '../js/physics.js';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const C = COURSES.find(c => c.id === 'holly');
ok(C && C.holes.length === 9, 'Christmas course has 9 holes');
C.holes.forEach((sp, i) => {
  const H = buildHole(sp, C.style, i + 1);
  for (const p of H.props) { if (p.lift < 0) continue; const s = H.surface(p.x, p.d); if (s === 'green' || s === 'water' || s === 'ice' || s === 'sand') { ok(false, `hole ${i + 1} ${p.kind} sits on ${s}`); } }
});
let H = buildHole(C.holes[0], C.style, 1), env = worldEnv(H);
const sm = H.props[0], head = Math.atan2(sm.x, sm.d);
let hits = 0;
for (let sp = 60; sp <= 72; sp += 0.5) { const f = flight({ speed: sp, launch: 11, back: 2600, dir: head * 180 / Math.PI, curve: 0 }, { x: 0, y: H.height(0, 0) + 0.02, z: 0 }, 0, env); if (f.rockT && f.rockT.length && -f.land.z < sm.d) hits++; }
ok(hits > 0, `a drive straight at the snowman bounces back off it (${hits} of 25 speeds)`);
H = buildHole(C.holes.find(h => h.name === 'The Skating Pond'), C.style, 2); env = worldEnv(H);
const f = flight({ speed: 36, launch: 24, back: 6500, dir: 0, curve: 0 }, { x: 0, y: H.height(0, 0) + 0.02, z: 0 }, 0, env);
const r = bounceRoll(f, env), end = r.pts[r.pts.length - 1];
ok(H.surface(f.land.x, -f.land.z) === 'ice' && (-end.z - -f.land.z) > 25, `a ball landing on the frozen pond skates on (${((-end.z + f.land.z) / YD).toFixed(0)} yd)`);

// the other themed courses: nothing solid sits on a green, in water or sand, or in the middle of the fairway's
// safe route; a twister throws a ball about; quicksand counts as water; Mars air carries further
for (const id of ['fossil', 'skull', 'hollow', 'mars', 'twister']) {
  const T = COURSES.find(c => c.id === id);
  ok(T && T.holes.length === 9, `${id}: 9 holes`);
  let bad = 0, tw = 0, qs = 0;
  T.holes.forEach((sp, i) => {
    const Hh = buildHole(sp, T.style, i + 1);
    for (const p of Hh.props) { if (PROPS[p.kind].deco || p.lift < 0) continue; const s = Hh.surface(p.x, p.d); if (s === 'green' || s === 'water' || s === 'ice' || (s === 'sand' && !Hh.ponds.some(w => w.island))) { bad++; console.log(`   ${id} ${i + 1} ${p.kind} on ${s}`); } }
    tw += (Hh.twisters || []).length; qs += sp.hz.filter(z => z.t === 'quick').length;
    for (const w of Hh.twisters || []) if (Math.hypot(w.x - Hh.pin.x, w.d - Hh.pin.d) < 40) { bad++; console.log(`   ${id} ${i + 1} twister next to the green`); }
  });
  ok(bad === 0, `${id}: no solid obstacle on a green, water or sand, no twister by a green`);
  if (id === 'twister') ok(tw >= 6 && qs >= 6, `twister course has ${tw} twisters and ${qs} quicksand pits`);
}
{
  const T = COURSES.find(c => c.id === 'twister'), Hh = buildHole(T.holes[0], T.style, 1), e = worldEnv(Hh), w = Hh.twisters[0];
  const dirTo = Math.atan2(w.x, w.d) * 180 / Math.PI, start = { x: 0, y: Hh.height(0, 0) + 0.02, z: 0 };
  let moved = 0, lifted = 0;
  for (let sp = 64; sp <= 74; sp += 1) {
    const sh = { speed: sp, launch: 11, back: 2600, dir: dirTo, curve: 0 };
    const a = flight(sh, start, 0, e), b = flight(sh, start, 0, { ...e, gust: null });
    if (a.twisted) lifted++;
    if (Math.hypot(a.land.x - b.land.x, a.land.z - b.land.z) > 8) moved++;
  }
  ok(lifted > 0 && moved > 0, `a drive through the twister gets thrown about (${lifted} lifted, ${moved} moved more than 8 m)`);
  const TQ = T.holes.find(h => h.name === 'Quicksand'), H2 = buildHole(TQ, T.style, 2), q = TQ.hz.find(z => z.t === 'quick');
  let qx = null; for (let x = -40; x <= 40 && qx === null; x += 0.5) for (let d = 100; d <= 170; d += 0.5) if (H2.surface(x, d) === 'water') { qx = [x, d]; break; }
  ok(q && qx, 'quicksand counts as water (penalty)');
}
{
  const M = COURSES.find(c => c.id === 'mars'), Hh = buildHole(M.holes[0], M.style, 1), e = worldEnv(Hh);
  ok(M.air && M.air.g < 1, 'Mars has lower gravity');
  const sh = { speed: 70, launch: 11, back: 2600, dir: 0, curve: 0 }, start = { x: 0, y: Hh.height(0, 0) + 0.02, z: 0 };
  const earth = -flight(sh, start, 0, e).land.z, mars = -flight(sh, start, 0, { ...e, g: 9.81 * M.air.g, rho: 1.2 * M.air.rho }).land.z;
  ok(mars > earth * 1.4, `the same drive carries ${(earth / YD).toFixed(0)} yd on Earth, ${(mars / YD).toFixed(0)} yd on Mars`);
}

// tropical courses: a drive that lands in the lava rock is lost (one stroke and a drop), the ocean inlets are
// carried, beaches are sand, and no tree, palm or prop stands in the water or the lava
{
  const LP = COURSES.find(c => c.id === 'lavapoint'), Hl = buildHole(LP.holes[0], LP.style, 1), el = worldEnv(Hl);
  let lost = 0, n = 0;
  const lv = Hl.lavas[0], aim = Math.atan2(lv.x, lv.d) * 180 / Math.PI;
  for (let sp = 60; sp <= 76; sp += 1) { const f = flight({ speed: sp, launch: 12, back: 2600, dir: aim, curve: 0 }, { x: 0, y: Hl.height(0, 0) + 0.02, z: 0 }, 0, el); if (f.out) continue; const r = bounceRoll(f, el); n++; if (r.result === 'lava') lost++; }
  ok(lost > 0, `a long drive into the lava field on Lava Point 1 is lost in the rock (${lost} of ${n} speeds)`);
  for (const id of ['lavapoint', 'corallagoon', 'hiddencove']) {
    const Cc = COURSES.find(c => c.id === id); let bad = 0, sand = 0;
    Cc.holes.forEach((sp, i) => { const Hh = buildHole(sp, Cc.style, i + 1); for (const t of Hh.trees) { const s = Hh.surface(t.x, t.d); if (s === 'water' || s === 'lava') bad++; } for (const z of Hh.sides) if (z.beach) sand++; });
    ok(bad === 0 && Cc.group === 'tropical', `${Cc.name}: no tree stands in the water or the lava (${bad}), ${sand} beaches`);
  }
}
console.log(fails ? 'FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
