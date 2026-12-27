// The green's slope arrow points the way a putt breaks, and the pace help asks for more uphill and less downhill.
// Checked against the putt itself on tilted planes at several headings. Run: node tests/slope.test.mjs
import { putt, puttSpeed, setConditions } from '../js/physics.js';
import { greenSlopeAt, puttClimb } from '../js/slope.js';
import { makePutt } from '../js/shot.js';
import { buildHole, worldEnv } from '../js/course.js';
import { COURSES } from '../js/courses.js';
setConditions({});
const plane = (a, b) => {
  const height = (x, z) => a * x + b * z;
  return { height, surface: () => 'green', inBounds: () => true, tree: () => null, rock: () => null, pads: [], cup: null, gust: null,
    slope: (x, z) => ({ gx: (height(x + 0.25, z) - height(x - 0.25, z)) / 0.5, gz: (height(x, z + 0.25) - height(x, z - 0.25)) / 0.5 }) };
};
let bad = 0; const fail = m => { bad++; console.log('FAIL', m); };
for (const h of [0, 0.7, -1.2, 2.4, Math.PI]) for (const [a, b] of [[0.03, 0], [-0.03, 0], [0, 0.03], [0, -0.03], [0.02, -0.02]]) {
  const env = plane(a, b), start = { x: 0, y: 0, z: 0 }, D = 6;
  const pin = { x: Math.sin(h) * D, d: Math.cos(h) * D }, ball = { x: 0, d: 0 };
  const gs = greenSlopeAt(env, ball, pin, h);
  // straight at the hole: which way does the ball end up, ahead and to the right of the line?
  const r = putt(puttSpeed(D), h, start, env), e = r.pts[r.pts.length - 1];
  const dx = e.x - start.x, dd = -(e.z - start.z), right = dx * Math.cos(h) - dd * Math.sin(h);
  const arrowRight = Math.sin(gs.ang);
  if (Math.abs(right) > 0.05 && Math.sign(right) !== Math.sign(arrowRight)) fail(`h ${h} plane ${a},${b}: ball breaks ${right > 0 ? 'right' : 'left'} ${right.toFixed(2)} m, arrow points ${arrowRight > 0 ? 'right' : 'left'}`);
  // pace help: the ideal pace from makePutt with this slope reaches about the hole
  const climb = puttClimb(env, start, h, D), sh = makePutt({ handSpeed: 0.1, kbPutt: false }, { assist: 'medium', puttFactor: 1 }, D, climb);
  const r2 = putt(sh.ideal, h, start, env), e2 = r2.pts[r2.pts.length - 1], run = Math.hypot(e2.x - start.x, e2.z - start.z);
  if (Math.abs(climb) > 0.01 && (run < D * 0.7 || run > D * 1.6)) fail(`h ${h} plane ${a},${b}: climb ${climb.toFixed(3)}, ideal pace rolls ${run.toFixed(2)} m for a ${D} m putt`);
}
// real greens: from a few spots round each hole, putt straight at it; where it breaks clearly, the arrow agrees
let real = 0, checked = 0;
for (const c of COURSES) c.holes.forEach((spec, hi) => {
  const H = buildHole(spec, c.style, hi + 1), env = worldEnv(H); if (!H.pin) return; env.cup = null;
  for (const a of [0, 1.6, 3.1, 4.7]) {
    const R = Math.min(5, Math.min(H.green.rx, H.green.rd) * 0.6), ball = { x: H.pin.x + Math.sin(a) * R, d: H.pin.d + Math.cos(a) * R };
    if (H.surface(ball.x, ball.d) !== 'green') continue;
    const h = Math.atan2(H.pin.x - ball.x, H.pin.d - ball.d), gs = greenSlopeAt(env, ball, H.pin, h); if (!gs || gs.pct < 0.6) continue;
    const start = { x: ball.x, y: H.height(ball.x, ball.d), z: -ball.d }, r = putt(puttSpeed(R), h, start, env), e = r.pts[r.pts.length - 1];
    // where the ball is as it passes the hole's distance (or stops), to the side of the line
    let pt = e; for (const q of r.pts) if (Math.hypot(q.x - start.x, q.z - start.z) >= R) { pt = q; break; }
    const dx = pt.x - start.x, dd = -(pt.z - start.z), right = dx * Math.cos(h) - dd * Math.sin(h);
    if (Math.abs(right) < 0.15 || Math.abs(Math.sin(gs.ang)) < 0.25) continue;
    checked++;
    if (Math.sign(right) !== Math.sign(Math.sin(gs.ang))) { real++; if (real < 6) fail(`${c.name} ${hi + 1}: breaks ${right > 0 ? 'right' : 'left'} ${right.toFixed(2)} m, arrow ${gs.ang.toFixed(2)}`); }
  }
});
console.log(`real greens: ${checked} breaking putts checked, ${real} with the arrow the wrong way`);
console.log(bad ? bad + ' failed' : 'all passed');
