import { buildHole, worldEnv, aimPoint, YD } from '../js/course.js';
import { COURSES, generateCourse, RANGE } from '../js/courses.js';
import { flight, bounceRoll, putt } from '../js/physics.js';
const all = [...COURSES, RANGE, ...[1, 2, 3, 4, 5, 6, 7, 8].map(s => generateCourse(s, s % 2 ? 9 : 18))];
// simple robot: club distances (carry m) for a decent amateur, aims at the play line
const clubs = [['D', 59, 13, 3000], ['3W', 55, 12, 3800], ['5i', 50, 13, 5000], ['7i', 45, 17, 6500], ['9i', 40, 21, 8000], ['PW', 37, 25, 9000]];
let problems = 0;
for (const c of all) {
  let strokes = 0, par = 0; const t0 = Date.now();
  c.holes.forEach((spec, i) => {
    const H = buildHole(spec, c.style, i + 1);
    const env = worldEnv(H);
    const teeS = H.surface(0, 0), pinS = H.pin ? H.surface(H.pin.x, H.pin.d) : 'none';
    if (teeS !== 'tee' || (!c.range && pinS !== 'green')) { console.log('  !! ', c.name, i + 1, 'tee', teeS, 'pin', pinS); problems++; }
    if (c.range) return;
    // play the hole
    let x = 0, d = 0, n = 0, res = '';
    while (n < 12) {
      const s = H.surface(x, d);
      const toPin = Math.hypot(H.pin.x - x, H.pin.d - d);
      if (s === 'green' || s === 'fringe') { n += toPin < 1.5 ? 1 : 2; res = 'holed'; break; }
      if (toPin < 25) { n += 3; res = 'chip'; break; }
      // pick club
      let ci = clubs.length - 1; const want = toPin;
      const dist = clubs.map(cl => { const f = flight({ speed: cl[1], launch: cl[2], back: cl[3] }, { x: 0, y: 0, z: 0 }, 0, { height: () => 0, inBounds: () => true }); return -f.land.z; });
      for (let k = clubs.length - 1; k >= 0; k--) if (dist[k] * 1.05 >= want) { ci = k; break; } else ci = 0;
      if (n > 0 && ci === 0) ci = 1;
      const cl = clubs[ci];
      let tgt = toPin <= dist[ci] * 1.1 ? [H.pin.x, H.pin.d] : aimPoint(H, x, d, dist[ci]);
      const head = Math.atan2(tgt[0] - x, tgt[1] - d);
      const scale = Math.min(1, toPin / dist[ci]);
      const f = flight({ speed: cl[1] * Math.sqrt(scale), launch: cl[2], back: cl[3] }, { x, y: H.height(x, d), z: -d }, head, env);
      const r = bounceRoll(f, env);
      n++;
      if (r.result === 'water' || r.result === 'ob' || f.out) { n++; res += r.result || 'out'; x = (x + r.end.x) / 2; d = (d - r.end.z) / 2; continue; }
      x = r.end.x; d = -r.end.z;
    }
    strokes += n; par += spec.par;
    if (n > spec.par + 4) { console.log('  !! hard hole', c.name, i + 1, 'par', spec.par, 'robot', n, res); problems++; }
  });
  console.log(c.name, c.holes.length + ' holes', c.range ? '' : 'par ' + par + ' robot ' + strokes, (Date.now() - t0) + 'ms');
}
console.log('problems', problems);
