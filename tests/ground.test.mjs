// Bounce, roll, wind and the cup. Run: node tests/ground.test.mjs
import { flight, bounceRoll, putt, setConditions, CUP_R, puttSpeed, rollDist, turfBounce, GROUND } from '../js/physics.js';
setConditions({});
const Y = 1.0936; let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails++; };
const flat = (surf = 'fairway', wind = null) => ({ height: () => 0, surface: () => surf, slope: () => ({ gx: 0, gz: 0 }), inBounds: () => true, cup: null, wind });
const shot = (sp, la, bk, env) => { const f = flight({ speed: sp, launch: la, dir: 0, back: bk, side: 0 }, { x: 0, y: 0, z: 0 }, 0, env); return { f, r: bounceRoll(f, env) }; };
const run = ({ f, r }) => (f.land.z - r.end.z) * Y;
const hop = ({ r }) => Math.max(...r.pts.map(p => p.y));

// 1) landings on a flat fairway, normal conditions (TrackMan tour averages: driver 275 carry 296 total)
const D = shot(74.5, 10.9, 2690, flat()), A = shot(59, 12.5, 2700, flat()), I7 = shot(53.6, 16.3, 7100, flat()), PW = shot(45.8, 24.2, 9300, flat());
check(run(D) > 14 && run(D) < 26, `tour driver runs ${run(D).toFixed(1)} yd (15 to 25)`);
check(hop(D) > 0.8 && hop(D) < 1.6, `tour driver's first hop ${hop(D).toFixed(2)} m (0.8 to 1.6)`);
check(run(A) > 15 && run(A) < 32, `amateur driver runs ${run(A).toFixed(1)} yd (15 to 32)`);
check(run(I7) > 2 && run(I7) < 8, `tour 7 iron runs ${run(I7).toFixed(1)} yd (2 to 8)`);
check(run(PW) > -1 && run(PW) < 3.5, `tour wedge runs ${run(PW).toFixed(1)} yd (-1 to 3.5)`);
const hops = r => r.events.filter(e => e.kind === 'bounce').length;
check(hops(D.r) <= 5, `tour driver bounces ${hops(D.r)} times before it rolls (5 at most)`);
// rough grabs it
const DR = shot(74.5, 10.9, 2690, { ...flat('rough'), surface: () => 'rough' });
check(run(DR) < 9 && hop(DR) < 0.7, `tour driver into rough runs ${run(DR).toFixed(1)} yd, hops ${hop(DR).toFixed(2)} m`);
// greens hold an iron
const IG = { f: I7.f, r: bounceRoll(I7.f, flat('green')) };
check(run(IG) > 0 && run(IG) < 5, `tour 7 iron on the green runs ${run(IG).toFixed(1)} yd (0 to 5)`);
// an everyday golfer's lower iron still pitches and stops on a green, rather than running over it
// (USGA R22-01, mid-handicap men, 6 iron: 112 mph, 12.1 degrees, 4835 rpm, 145 carry and 162 total on the fairway)
{
  const fw = (sp, la, bk) => { const f = flight({ speed: sp, launch: la, dir: 0, back: bk, side: 0 }, { x: 0, y: 0, z: 0 }, 0, flat()); return { f, r: bounceRoll(f, flat('green')) }; };
  const U6 = fw(50.2, 12.1, 4835), H4 = fw(52.8, 13, 4500), CH = fw(15, 30, 2500);
  check(run(U6) > 8 && run(U6) < 24, `everyday 6 iron on the green runs ${run(U6).toFixed(1)} yd (8 to 24; it ran 47 before)`);
  check(run(H4) > 6 && run(H4) < 20, `everyday hybrid on the green runs ${run(H4).toFixed(1)} yd (6 to 20)`);
  check(run(CH) > 9 && run(CH) < 22, `a running chip on the green runs ${run(CH).toFixed(1)} yd (9 to 22)`);
  // landing just short and bounding on: the green slows a ball that arrives faster than any putt
  const edge = L => ({ ...flat(), surface: (x, z) => (-z < L ? 'fairway' : 'green') });
  const f4 = flight({ speed: 48, launch: 13, dir: 0, back: 4153, side: 0 }, { x: 0, y: 0, z: 0 }, 0, flat());
  const r4 = bounceRoll(f4, edge(-f4.land.z + 8)), run4 = (f4.land.z - r4.end.z) * Y;
  check(run4 > 15 && run4 < 40, `hybrid landing 8 m short of the green runs ${run4.toFixed(1)} yd (15 to 40; it ran 70 before)`);
}

// a single bounce never adds energy (moving plus spinning), whatever comes in, on any surface and slope
{
  let worst = 0, seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 20000; i++) {
    const surf = ['fairway', 'green', 'rough', 'first', 'fringe', 'native', 'path'][i % 7];
    const sp = 1 + rnd() * 35, a = (5 + rnd() * 80) * Math.PI / 180, h = rnd() * 6.28, S0 = (rnd() * 1.6 - 0.5) * sp;
    const v = { x: sp * Math.cos(a) * Math.sin(h), y: -sp * Math.sin(a), z: -sp * Math.cos(a) * Math.cos(h) };
    const S = { x: -S0 * Math.sin(h), z: S0 * Math.cos(h) };
    let nx = (rnd() - 0.5) * 0.3, nz = (rnd() - 0.5) * 0.3; const l = Math.hypot(nx, 1, nz);
    const b = turfBounce(v, S, { x: nx / l, y: 1 / l, z: nz / l }, GROUND[surf]);
    const ein = 0.5 * sp * sp + 0.2 * (S.x ** 2 + S.z ** 2), eout = 0.5 * (b.v.x ** 2 + b.v.y ** 2 + b.v.z ** 2) + 0.2 * (b.S.x ** 2 + b.S.z ** 2);
    worst = Math.max(worst, eout / ein);
  }
  check(worst <= 1.0001, `20,000 random bounces: the most energy any kept is ${(worst * 100).toFixed(1)}% of what came in`);
}

// 2) wind, 15 mph (6.7 m/s at 10 m). Headwind hurts more than a tailwind helps; a tailwind doesn't make it run forever
for (const [n, sp, la, bk] of [['tour driver', 74.5, 10.9, 2690], ['driver 59 m/s', 59, 12.5, 2700], ['tour 7 iron', 53.6, 16.3, 7100]]) {
  const c = shot(sp, la, bk, flat()), h = shot(sp, la, bk, flat('fairway', { x: 0, z: 6.7 })), t = shot(sp, la, bk, flat('fairway', { x: 0, z: -6.7 }));
  const cc = -c.f.land.z, hh = -h.f.land.z, tt = -t.f.land.z;
  check(hh < cc && tt > cc && (cc - hh) > (tt - cc), `${n}: carry ${(hh * Y).toFixed(0)} / ${(cc * Y).toFixed(0)} / ${(tt * Y).toFixed(0)} yd into, calm, down the wind`);
  check(run(t) < 55, `${n}: runs ${run(t).toFixed(0)} yd down a 15 mph wind (under 55)`);
}
// spin: less backspin flies lower and runs more; more backspin climbs and stops
{
  const lo = shot(59, 11.3, 1566, flat()), mid = shot(59, 12.5, 2700, flat()), hi = shot(59, 12.5, 3726, flat());
  check(run(lo) > run(mid) && run(mid) > run(hi), `driver run with low / normal / high spin: ${run(lo).toFixed(0)} / ${run(mid).toFixed(0)} / ${run(hi).toFixed(0)} yd`);
}

// 3) the green: stimpmeter and putts
check(Math.abs(rollDist(1.83) - 3.05) < 0.05, `stimpmeter ball rolls ${(rollDist(1.83) / 0.3048).toFixed(1)} ft on a medium green (10)`);
for (const d of [1, 3, 8, 15, 25]) { const r = putt(puttSpeed(d), 0, { x: 0, y: 0, z: 0 }, flat('green')); check(Math.abs(-r.end.z - d) < 0.05 + d * 0.004, `a putt hit for ${d} m stops at ${(-r.end.z).toFixed(2)} m`); }

// 4) the hole. Fastest speed that still drops, by how far off centre (Penner and Holmes: about 1.6 m/s dead centre)
const genv = (slx = 0, slz = 0, flagIn = false) => ({ height: (x, z) => slx * x + slz * z, surface: () => 'green', slope: () => ({ gx: slx, gz: slz }), inBounds: () => true, cup: { x: 0, z: -5 }, flagIn });
const cap = b => { let best = 0; for (let v = 0.2; v < 3.5; v += 0.02) { const s0 = Math.sqrt(v * v + 2 * 0.6 * 0.8); if (putt(s0, 0, { x: b, y: 0, z: -4.2 }, genv()).result === 'holed') best = v; } return best; };
const c0 = cap(0), c3 = cap(0.03), c6 = cap(0.065);
check(c0 > 1.4 && c0 < 2.0, `dead centre drops up to ${c0.toFixed(2)} m/s`);
check(c3 < c0 && c3 > 0.5, `3 cm off centre drops up to ${c3.toFixed(2)} m/s`);
check(c6 === 0, `6.5 cm off centre never drops (${c6.toFixed(2)})`);
// lots of putts on slopes: nothing below the green outside the hole, no stopping over the hole, nothing jumps
let bad = 0, n = 0, holed = 0, rims = 0;
for (const slx of [0, 0.02, -0.03]) for (const slz of [0, 0.02, -0.02]) for (const d of [0.3, 0.8, 2, 4]) for (let a = -2; a <= 2; a += 0.5) for (const k of [0.6, 0.9, 1, 1.15, 1.5, 2.2]) {
  const E = genv(slx, slz), st = { x: 0, y: 0, z: -5 + d }; st.y = E.height(st.x, st.z);
  const r = putt(puttSpeed(d) * k, a * Math.PI / 180 * (d < 1 ? 3 : 1), st, E); n++;
  if (r.result === 'holed') holed++; if (r.events.some(e => e.kind === 'rim')) rims++;
  for (let i = 1; i < r.pts.length; i++) {
    const p = r.pts[i], q = r.pts[i - 1];
    if (![p.x, p.y, p.z].every(isFinite)) { bad++; break; }
    if (Math.hypot(p.x, p.z + 5) > CUP_R + 0.001 && p.y < E.height(p.x, p.z) - 0.002) { bad++; break; }
    if (p.t > q.t + 1e-3 && Math.hypot(p.x - q.x, p.z - q.z) / (p.t - q.t) > puttSpeed(d) * k + 0.5) { bad++; break; }
  }
  const er = Math.hypot(r.end.x, r.end.z + 5);
  if (r.result === 'stop' && er < CUP_R) bad++;
  if (r.result === 'holed' && (er > CUP_R || r.end.y > E.height(0, -5) - 0.05)) bad++;
}
check(bad === 0, `${n} putts on flat and sloping greens: ${holed} holed, ${rims} touched the rim, ${bad} problems`);
// chips: the flagstick helps a ball that would race past (Pelz), and nothing gets stuck on it
let hin = 0, hout = 0;
for (let i = 0; i < 300; i++) {
  const sp = 8 + (i % 20) * 0.2, la = 35 + (i % 7) * 3, dir = ((i * 7919) % 100 - 50) / 100 * 1.2;
  const f = flight({ speed: sp, launch: la, dir, back: 3000 }, { x: 0, y: 0, z: 0 }, 0, flat('green'));
  const f2 = { ...f, land: { x: f.land.x, y: 0, z: -5 + 0.2 + (i % 9) * 0.25 } };
  const a = bounceRoll(f2, genv(0, 0, true)), b = bounceRoll(f2, genv(0, 0, false));
  if (a.result === 'holed') hin++; if (b.result === 'holed') hout++;
  if (a.pts[a.pts.length - 1].t > 30) bad++;
}
check(hin >= hout && bad === 0, `300 chips at the hole: ${hin} in with the flag in, ${hout} with it out`);
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
