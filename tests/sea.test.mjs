// The sea plays where it is drawn, at every tide (Andrew, Dec 29: on Skull Cove's Low Tide a shallow bay read as water
// but was drawn as dry land). On every coastal hole, at low, middle and high tide: where play counts the sea, the
// ground is under the sea's one level (H.seaLevel, which the picture draws); where it doesn't, the ground is above it
// (beaches, flats bared by the tide, a sand bar). Also: nothing but water sits under the open sea sheet below.
// Run: node tests/sea.test.mjs
import { COURSES, generateCourse } from '../js/courses.js';
import { buildHole } from '../js/course.js';
let fails = 0, holes = 0, spots = 0;
const courses = [...COURSES, ...[[1, 9], [2, 18], [3, 9], [4, 18], [77, 9]].map(([s, n]) => generateCourse(s, n))];
for (const c of courses) {
  if (c.range) continue;
  c.holes.forEach((spec, i) => {
    if (!spec.hz || !spec.hz.some(z => z.t === 'ocean')) return;
    for (const tide of [-1, 0, 1]) {
      const H = buildHole({ ...spec, _no: i + 1, _tide: tide }, c.style, i + 1, (c.seed || 1) * 1000 + i + 1); holes++;
      if (H.seaLevel == null) continue;
      const oz = H.sides.filter(z => z.kind === 'ocean'), lv = H.seaLevel;
      const past = (x, d) => { const pr = H.project(x, d); let w = -Infinity; for (const z of oz) { if (pr.s < z.s0 || pr.s > z.s1) continue; const e = H.shore(z, pr.s); if (e) w = Math.max(w, pr.l * z.side - e.a); } return w; };
      const bad = [];
      for (let x = H.box.x0; x <= H.box.x1; x += 3) for (let d = H.box.d0; d <= H.box.d1; d += 3) {
        const sf = H.surface(x, d); if (sf === 'ob') continue;
        const w = past(x, d); if (w < -8) continue;
        const h = H.height(x, d); spots++;
        if (sf === 'water' && w > 1 && h > lv + 0.02) bad.push(`${sf} at (${x.toFixed(0)}, ${d.toFixed(0)}) stands ${(h - lv).toFixed(2)} m above the sea: drawn dry, plays wet`);
        // (the water is drawn from the shore out, with the open sea sheet 0.6 m under its level past that)
        const drawnWet = (w > -2 && h < lv - 0.02) || h < lv - 0.62;
        if (sf !== 'water' && w < -0.3 && drawnWet) bad.push(`${sf} at (${x.toFixed(0)}, ${d.toFixed(0)}) is ${(lv - h).toFixed(2)} m under the sea: drawn wet, plays dry`);
      }
      if (bad.length) { fails++; console.log(`FAIL ${c.name} ${i + 1} at ${tide < 0 ? 'high' : tide > 0 ? 'low' : 'middle'} tide: ${bad.length} spots, e.g. ${bad[0]}`); }
    }
  });
}
console.log(`${holes} coastal holes and tides, ${spots} spots by the sea checked`);
console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
