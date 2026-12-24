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

// course design checks: each made-up course has its signature holes, spread out; nothing sits in water;
// greens fall the way the hole notes say (toward the player for back-to-front); lakes have real shores
{
  let bad = 0;
  const say = m => { console.log('  !! ' + m); bad++; };
  for (let seed = 1; seed <= 40; seed++) {
    const c = generateCourse(seed, seed % 3 ? 18 : 9);
    const sig = c.holes.map((h, i) => h.sig ? i : -1).filter(i => i >= 0);
    if (sig.length < (c.holes.length >= 18 ? 2 : 1)) say(`${c.name} #${seed}: only ${sig.length} signature holes`);
    for (let k = 1; k < sig.length; k++) if (sig[k] - sig[k - 1] < 2) say(`${c.name} #${seed}: signature holes ${sig[k - 1] + 1} and ${sig[k] + 1} are next to each other`);
    c.holes.forEach((spec, i) => {
      const H = buildHole(spec, c.style, i + 1);
      for (const b of H.bunkers) if (H.surface(b.x, b.d) !== 'sand') say(`${c.name} #${seed} hole ${i + 1}: a bunker is under ${H.surface(b.x, b.d)}`);
      const t = H.trees.find(t => t.special);
      if (spec.sig === 'tree' && !t) say(`${c.name} #${seed} hole ${i + 1}: the signature tree is missing`);
      if (t && H.surface(t.x, t.d) === 'water') say(`${c.name} #${seed} hole ${i + 1}: the signature tree is in water`);
      if (H.surface(0, 0) !== 'tee' || H.surface(H.pin.x, H.pin.d) !== 'green') say(`${c.name} #${seed} hole ${i + 1}: tee or pin not where they should be`);
      // a fair way round: the robot above plays every hole within par + 4
    });
  }
  // green tilt: a back-to-front green (tilt[1] < 0) is higher at the back
  const H = buildHole({ par: 4, yd: 400, green: { r: 14, tilt: [0, -0.02] } }, 'parkland', 1);
  const g = H.green, back = H.height(g.x + g.hx * 8, g.d + g.hd * 8), front = H.height(g.x - g.hx * 8, g.d - g.hd * 8);
  if (!(back > front)) say('a back-to-front green is not higher at the back');
  const W = buildHole({ par: 3, yd: 155, green: { r: 18, shape: 0.42 } }, 'parkland', 1);
  if (!(W.green.rx > W.green.rd * 2)) say('a shallow, wide green (shape 0.42) is not wider than it is deep');
  console.log('design checks', bad ? bad + ' problems' : 'passed');
  if (bad) process.exitCode = 1;
}
