// No tee, fairway, green, fringe or bunker sits below the water beside it, on every hole of every course and a few
// made-up ones. It checks the same levels the picture uses (H.pondLevel, H.sideLevel, H.farSeaLevel in course.js):
// the far-off sea on a coastal course, the sea or a lake along the side of a hole, and each pond (island greens too).
// Run: node tests/water.test.mjs
import { COURSES, generateCourse } from '../js/courses.js';
import { buildHole, pondK } from '../js/course.js';
let fails = 0, holes = 0, spots = 0;
const PLAY = new Set(['tee', 'fairway', 'green', 'fringe', 'sand']);
const courses = [...COURSES, ...[[1, 9], [2, 18], [3, 9], [4, 18], [77, 9]].map(([s, n]) => generateCourse(s, n))];
for (const c of courses) {
  if (c.range) continue;
  c.holes.forEach((spec, i) => {
    const H = buildHole({ ...spec, _no: i + 1 }, c.style, i + 1, (c.seed || 1) * 1000 + i + 1); holes++;
    const sides = H.sides.filter(z => z.kind === 'ocean' || z.kind === 'water');
    // the sea sheet under everything: at the lowest level of any water beside the hole, or the far-off sea
    let sea = Infinity;
    for (const z of sides.filter(q => q.kind === 'ocean')) { const steps = Math.max(2, Math.ceil((z.s1 - z.s0) / 3)); for (let k = 0; k <= steps; k++) { const s = Math.min(H.total + 20, z.s0 + (z.s1 - z.s0) * k / steps), v = H.sideLevel(z, s); if (v != null) sea = Math.min(sea, v); } }
    // (the picture draws it on a coastal course, or where the sea is beside the hole)
    // (a hole whose sea has one level, H.seaLevel, draws the open sea 0.6 m under it, past the water drawn by the shore)
    const seaSheet = H.seaLevel != null ? H.seaLevel - 0.6 : isFinite(sea) ? sea - 0.05 : (c.backdrop === 'sea' ? H.farSeaLevel() : -Infinity);
    const bad = [];
    for (let x = H.box.x0; x <= H.box.x1; x += 3) for (let d = H.box.d0; d <= H.box.d1; d += 3) {
      const sf = H.surface(x, d); if (!PLAY.has(sf)) continue;
      const h = H.height(x, d); spots++;
      if (h < seaSheet + 0.05) { bad.push(`${sf} at (${x.toFixed(0)}, ${d.toFixed(0)}) ${h.toFixed(1)} m is under the sea sheet ${seaSheet.toFixed(1)} m`); continue; }
      const p = H.project(x, d);
      for (const z of sides) {
        if (p.s < z.s0 - 4 || p.s > z.s1 + 4) continue;
        const e = H.shore(z, Math.max(z.s0, Math.min(z.s1, p.s))); if (!e) continue;
        const l = p.l * z.side, inStrip = z.kind === 'ocean' ? l > e.a - 1.5 : l > e.a - 3 && l < e.b + 3;
        // a sandy beach runs down to the sea, so beach sand at the water's edge is fine
        const beach = sf === 'sand' && z.kind === 'ocean' && z.beach && l > e.a - z.beach - 1;
        const lv = inStrip && !beach ? H.sideLevel(z, p.s) : null;
        if (lv != null && h < lv + 0.05) bad.push(`${sf} at (${x.toFixed(0)}, ${d.toFixed(0)}) ${h.toFixed(1)} m is under the ${z.kind} beside it at ${lv.toFixed(1)} m`);
      }
      for (const w of H.ponds) {
        if (w.ice || w.bounce) continue;
        const c2 = Math.cos(w.rot || 0), s2 = Math.sin(w.rot || 0), dx = x - w.x, dd = d - w.d, u = dx * c2 - dd * s2, v = dx * s2 + dd * c2;
        if ((u / w.rx) ** 2 + (v / w.rd) ** 2 > 1) continue;   // (the sliver past the edge is under the sandy bank)
        if (w.sh && pondK(x, d, w) > 1.32) continue;   // a shaped pond's water stops at its own outline (a bite out of the ellipse is dry land)
        const lv = H.pondLevel(w);
        if (h < lv + 0.05) bad.push(`${sf} at (${x.toFixed(0)}, ${d.toFixed(0)}) ${h.toFixed(1)} m is under the pond at ${lv.toFixed(1)} m`);
      }
    }
    if (bad.length) { fails++; console.log(`FAIL ${c.name} ${i + 1}: ${bad.length} spots, e.g. ${bad[0]}`); }
  });
}
console.log(`${holes} holes, ${spots} spots of tee, fairway, green, fringe and sand checked`);
console.log(fails ? `${fails} holes failed` : 'all passed'); process.exit(fails ? 1 : 0);
