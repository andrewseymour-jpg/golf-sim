// Hole design check for a course: robot rounds on a safe line (auto-aim) and a bold line (straight at the target,
// over any corner), a map of every hole, and the shape numbers the design guide asks for.
//   node tools/design.mjs <course id | gen:seed:holes> [out.json]
// Writes JSON for tools/mapsheet.py (which draws the sheet) and prints one line a hole.
import { buildHole, worldEnv, aimPoint, YD } from '../js/course.js';
import { COURSES, generateCourse } from '../js/courses.js';
if (process.env.EXTRA) await import(process.env.EXTRA);
import { flight, bounceRoll } from '../js/physics.js';
import fs from 'fs';
const arg = process.argv[2] || 'margaree';
const c = arg.startsWith('gen:') ? generateCourse(+arg.split(':')[1], +arg.split(':')[2] || 18) : COURSES.find(x => x.id === arg);
if (!c) { console.error('no course', arg); process.exit(1); }
// club speeds (m/s), launch (deg), spin (rpm) for a decent hitter; a short hitter is 0.82 of the speed
const BAG = [['D', 59, 13, 3000], ['3W', 55, 12, 3800], ['5i', 50, 13, 5000], ['7i', 45, 17, 6500], ['9i', 40, 21, 8000], ['PW', 37, 25, 9000]];
const calm = { height: () => 0, inBounds: () => true };
const carry = cl => -flight({ speed: cl[1], launch: cl[2], back: cl[3] }, { x: 0, y: 0, z: 0 }, 0, calm).land.z;
// the bold line off the tee: of the points on the line of play that a full drive could carry to (straight over any
// corner), the one that leaves the shortest shot in without going wet, out or into sand or trees
function linePts(H) { const L = H.playLine, pts = []; let acc = 0; for (let i = 0; i < L.length - 1; i++) { const l = Math.hypot(L[i + 1][0] - L[i][0], L[i + 1][1] - L[i][1]); for (let s = 0; s < l; s += 3) pts.push([L[i][0] + (L[i + 1][0] - L[i][0]) * s / l, L[i][1] + (L[i + 1][1] - L[i][1]) * s / l, acc + s]); acc += l; } return pts; }
function boldTee(H, env, cl, carryD) {
  let best = null;
  for (const q of linePts(H)) {
    const ch = Math.hypot(q[0], q[1]); if (ch < carryD * 0.85 || ch > carryD * 1.12) continue;
    for (const off of [-22, -15, -8, -4, 0, 4, 8, 15, 22]) {
      const a = Math.atan2(q[0], q[1]) + off / ch, scale = Math.min(1, ch / carryD);
      const f = flight({ speed: cl[1] * Math.sqrt(scale), launch: cl[2], back: cl[3] }, { x: 0, y: H.height(0, 0), z: 0 }, a, env), r = bounceRoll(f, env);
      if (r.result === 'water' || r.result === 'ob' || r.result === 'lava' || f.out) continue;
      const sf = H.surface(r.end.x, -r.end.z); if (sf === 'sand') continue;
      const left = Math.hypot(H.pin.x - r.end.x, H.pin.d + r.end.z) + (sf === 'rough' || sf === 'native' ? 25 : 0);
      if (!best || left < best.left) best = { left, a, scale };
    }
  }
  return best;
}
function play(H, k, bold) {
  const env = worldEnv(H); if (c.air) { env.g = 9.81 * c.air.g; env.rho = 1.2 * c.air.rho; }
  const AIR = c.air ? { g: 9.81 * c.air.g, rho: 1.2 * c.air.rho } : {};
  const carry = cl => -flight({ speed: cl[1], launch: cl[2], back: cl[3] }, { x: 0, y: 0, z: 0 }, 0, { ...calm, ...AIR }).land.z;
  const _e = 0, clubs = BAG.map(cl => [cl[0], cl[1] * k, cl[2], cl[3]]), dist = clubs.map(carry);
  let x = 0, d = 0, n = 0, wet = 0; const path = [[0, 0]]; let afterTee = null;
  while (n < 12) {
    const s = H.surface(x, d), toPin = Math.hypot(H.pin.x - x, H.pin.d - d);
    if (s === 'green' || s === 'fringe') { n += toPin < 1.5 ? 1 : 2; break; }
    if (toPin < 25) { n += 3; break; }
    let ci = clubs.length - 1; for (let q = clubs.length - 1; q >= 0; q--) if (dist[q] * 1.05 >= toPin) { ci = q; break; } else ci = 0;
    if (n > 0 && ci === 0 && s !== 'tee') ci = 1;
    let tgt = toPin <= dist[ci] * 1.1 ? [H.pin.x, H.pin.d] : aimPoint(H, x, d, dist[ci] * 1.045);
    let head = Math.atan2(tgt[0] - x, tgt[1] - d), scale = Math.min(1, Math.hypot(tgt[0] - x, tgt[1] - d) / dist[ci] * 1.02);
    if (bold && n === 0 && toPin > dist[0] * 1.1) { const bt = boldTee(H, env, clubs[0], dist[0]); if (bt) { head = bt.a; scale = bt.scale; ci = 0; } }
    let cl = clubs[ci];
    let f = flight({ speed: cl[1] * Math.sqrt(Math.min(1, scale)), launch: cl[2], back: cl[3] }, { x, y: H.height(x, d), z: -d }, head, env), r = bounceRoll(f, env);
    // a sensible player lays up short of water rather than hitting into it: the safe line tries less club
    if (!(bold && n === 0) && (r.result === 'water' || r.result === 'ob' || r.result === 'lava' || f.out)) for (const k of [0.9, 0.8, 0.7, 0.6, 0.5]) {
      const f2 = flight({ speed: cl[1] * Math.sqrt(Math.min(1, scale) * k), launch: cl[2], back: cl[3] }, { x, y: H.height(x, d), z: -d }, head, env), r2 = bounceRoll(f2, env);
      if (!(r2.result === 'water' || r2.result === 'ob' || r2.result === 'lava' || f2.out)) { f = f2; r = r2; break; }
    }
    n++;
    if (r.result === 'water' || r.result === 'ob' || f.out || r.result === 'lava') { n++; wet++; path.push([r.end.x, -r.end.z, 'w']); x = (x + r.end.x) / 2; d = (d - r.end.z) / 2; path.push([x, d]); if (n === 2 && afterTee == null) afterTee = Math.hypot(H.pin.x - x, H.pin.d - d); continue; }
    x = r.end.x; d = -r.end.z; path.push([x, d]);
    if (n === 1) afterTee = Math.hypot(H.pin.x - x, H.pin.d - d);
  }
  return { n, wet, path, afterTee: afterTee == null ? 0 : afterTee / YD };
}
const out = { id: c.id, name: c.name, holes: [] };
const weak = [];
let sum = { par: 0, safe: 0, bold: 0, shortSafe: 0, straight: 0, p45: 0, dog: 0, big: 0 };
c.holes.forEach((spec, i) => {
  const H = buildHole(spec, spec.style || c.style, i + 1, (c.seed || 1) * 1000 + (i + 1));
  const turns = (spec.legs || []).map(l => l[1]), maxT = Math.max(0, ...turns.map(Math.abs));
  const safe = play(H, 1.05, false), bold = play(H, 1.05, true), short = play(H, 0.85, false), shortBold = play(H, 0.85, true);
  sum.par += spec.par; sum.safe += safe.n; sum.bold += bold.n; sum.shortSafe += short.n;
  if (spec.par > 3) { sum.p45++; if (maxT < 8) sum.straight++; else sum.dog++; if (maxT >= 38) sum.big++; }
  // the map: surfaces every 2.5 m over the hole's box
  const b = H.box, step = 2.5, nx = Math.ceil((b.x1 - b.x0) / step), nd = Math.ceil((b.d1 - b.d0) / step), K = { rough: 0, fairway: 1, first: 1, tee: 2, green: 3, fringe: 4, sand: 5, water: 6, ob: 7, native: 8, path: 9, lava: 10, ice: 6 };
  const grid = []; for (let j = 0; j < nd; j++) { let row = ''; for (let q = 0; q < nx; q++) row += String.fromCharCode(97 + (K[H.surface(b.x0 + (q + 0.5) * step, b.d0 + (j + 0.5) * step)] ?? 0)); grid.push(row); }
  out.holes.push({ no: i + 1, par: spec.par, yd: spec.yd, name: spec.name || '', note: spec.note || '', box: b, step, grid,
    trees: H.trees.map(t => [+t.x.toFixed(1), +t.d.toFixed(1), +t.r.toFixed(1), t.special ? 1 : 0]), line: H.line, pin: [H.pin.x, H.pin.d],
    safe: safe.path, bold: bold.path, res: { safe: safe.n, bold: bold.n, short: short.n, shortBold: shortBold.n, safeWet: safe.wet, boldWet: bold.wet, shortWet: short.wet, safeLeft: +safe.afterTee.toFixed(0), boldLeft: +bold.afterTee.toFixed(0) }, maxT });
  // a risk-and-reward hole: the bold line must pay at least 25 yards, or a stroke
  const risky = spec.par > 3 && ((spec.hz || []).some(z => z.t === 'corner' || (z.t === 'stand' && z.isle) || (z.t === 'ocean' && z.to != null && z.off < 0)) || maxT >= 38);
  const split = (spec.hz || []).some(z => z.t === 'stand' && z.isle);
  const pays = bold.n < safe.n || safe.afterTee - bold.afterTee >= (split ? 15 : 25);   // a split fairway pays in angle as much as yards
  if (risky && !pays) weak.push(i + 1);
  out.holes[out.holes.length - 1].risky = risky; out.holes[out.holes.length - 1].pays = pays;
  console.log(`${risky ? (pays ? '+' : '!') : ' '}${String(i + 1).padStart(2)} par ${spec.par} ${String(spec.yd).padStart(3)} yd  turn ${String(Math.round(maxT)).padStart(3)}  safe ${safe.n}${safe.wet ? '(' + safe.wet + 'w)' : '   '} bold ${bold.n}${bold.wet ? '(' + bold.wet + 'w)' : '   '} short ${short.n}${short.wet ? '(' + short.wet + 'w)' : '   '}  left after tee: safe ${safe.afterTee.toFixed(0)} bold ${bold.afterTee.toFixed(0)} yd  ${spec.name || ''}`);
});
console.log(`bold line pays less than 25 yd on: ${weak.join(', ') || 'none'}`);
console.log(`${c.name}: par ${sum.par}, safe ${sum.safe}, bold ${sum.bold}, short hitter ${sum.shortSafe}; par 4s and 5s: ${sum.p45}, straight ${sum.straight}, doglegs ${sum.dog} (sharp ${sum.big})`);
if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(out));
