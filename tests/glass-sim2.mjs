// The glass field strategy simulation: random, long-only, irons-only and planned players over many fields, with the
// wind changing each ball and the players misjudging it a little, and their own small misses of power and aim.
//   node tests/glass-sim.mjs fields=16 wind=5 strats=random,longOnly,ironsOnly,planner,safe,woods,multFirst
//   (sp= power error share, sa= aim error in degrees, k= how much of the wind the player allows for)
import { flight } from '/home/claude/golf-sim/js/physics.js?v=1';
import { GF, makeField, skip, scoreShot, tileAt, windFor, BALLS, rng } from '/home/claude/golf-sim/js/glass.js?v=1';
import fs from 'fs';
const T = JSON.parse(fs.readFileSync(new URL('./glass-table.json', import.meta.url)));
const ground = () => 0;
const env0 = { height: (x, z) => (tileAt(x, -z) >= 0 ? GF.top : 0), inBounds: () => true, wind: null, tree: null };
const start = { x: 0, y: 0.03, z: 0 };
// candidates: each table row, flown with no wind, and with a unit tail and cross wind (for the planner's linear model)
const W0 = 4;
const cands = T.map(r => {
  const f = flight(r.shot, start, 0, env0), ft = flight(r.shot, start, 0, { ...env0, wind: { x: 0, z: -W0 } }), fc = flight(r.shot, start, 0, { ...env0, wind: { x: W0, z: 0 } });
  return { ...r, land: f.land, vel: f.vel, dT: { lx: (ft.land.x - f.land.x) / W0, lz: (ft.land.z - f.land.z) / W0, vx: (ft.vel.x - f.vel.x) / W0, vz: (ft.vel.z - f.vel.z) / W0, vy: (ft.vel.y - f.vel.y) / W0 }, dC: { lx: (fc.land.x - f.land.x) / W0, lz: (fc.land.z - f.land.z) / W0, vx: (fc.vel.x - f.vel.x) / W0, vz: (fc.vel.z - f.vel.z) / W0, vy: (fc.vel.y - f.vel.y) / W0 } };
});
const rot = (x, z, a) => ({ x: x * Math.cos(a) - z * Math.sin(a), z: x * Math.sin(a) + z * Math.cos(a) });
// heading a (radians, + = right): x right, z forward negative. A point (x, z) in the shot frame turns by a.
function predict(c, a, wind, k, pScale = 1) {
  // wind relative to the shot: tail = along travel, cross = to the right
  let lx = c.land.x, lz = c.land.z * pScale, vx = c.vel.x, vy = c.vel.y, vz = c.vel.z;
  if (wind && k) {
    const tail = wind.speed * Math.cos(wind.dir - a) * k, cross = wind.speed * Math.sin(wind.dir - a) * k;
    lx += c.dT.lx * tail + c.dC.lx * cross; lz += c.dT.lz * tail + c.dC.lz * cross;
    vx += c.dT.vx * tail + c.dC.vx * cross; vz += c.dT.vz * tail + c.dC.vz * cross; vy += c.dT.vy * tail + c.dC.vy * cross;
  }
  const L = rot(lx, lz, a), V = rot(vx, vz, a);
  return { land: { x: L.x, y: GF.top, z: L.z }, vel: { x: V.x, y: vy, z: V.z } };
}
function outcome(F, spent, pr) {
  if (tileAt(pr.land.x, -pr.land.z) < 0) return { pts: 0, balls: 0, hits: [] };
  const s = skip(pr.land, pr.vel, ground, F), sc = scoreShot(F, s.hits, spent);
  return { pts: sc.pts, balls: sc.balls, hits: s.hits };
}
const AIMS = []; for (let d = -13; d <= 13.001; d += 0.5) AIMS.push(d * Math.PI / 180);
const BALLV = 900;   // what an extra ball is worth to a planner
function chooseShot(F, spent, wind, P, R, filter, risk = 0) {
  let best = [];
  for (const c of cands) { if (filter && !filter(c)) continue; for (const a of AIMS) { const o = outcome(F, spent, predict(c, a, wind, P.kSeen)); const v = o.pts + o.balls * BALLV; best.push({ c, a, v }); } }
  best.sort((p, q) => q.v - p.v); best = best.slice(0, 60);
  // the plan that holds up to small mistakes: averaged over a few of the player's own misses
  let top = null;
  for (const b of best) {
    let sum = 0, sq = 0; const n = 10;
    for (let s = 0; s < n; s++) { const pe = 1 + gauss(R) * P.sp, ae = gauss(R) * P.sa; const o = outcome(F, spent, predict(b.c, b.a + ae, wind, P.kSeen, pe)); const v = o.pts + o.balls * BALLV; sum += v; sq += v * v; }
    const m = sum / n, sd = Math.sqrt(Math.max(0, sq / n - m * m)), ev = m - risk * sd;
    if (!top || ev > top.ev) top = { ...b, ev };
  }
  return top;
}
function gauss(R) { let u = 0; for (let i = 0; i < 6; i++) u += R(); return (u - 3) / Math.sqrt(0.5); }
// the real shot: the player's power and aim errors, the real wind
function execute(F, spent, c, a, wind, P, R) {
  const pe = 1 + gauss(R) * P.sp, ae = gauss(R) * P.sa;
  const shot = { ...c.shot, speed: c.shot.speed * Math.sqrt(pe) };
  const w = wind && wind.speed > 0.05 ? { x: wind.speed * Math.sin(wind.dir), z: -wind.speed * Math.cos(wind.dir) } : null;
  const f = flight(shot, start, a + ae, { ...env0, wind: w });
  const lt = tileAt(f.land.x, -f.land.z);
  if (lt < 0) return { pts: 0, balls: 0, hits: [] };
  const s = skip(f.land, f.vel, ground, F), sc = scoreShot(F, s.hits, spent);
  return { pts: sc.pts, balls: sc.balls, hits: s.hits };
}
const STRATS = {
  random: (F, spent, wind, P, R) => ({ c: cands[Math.floor(R() * cands.length)], a: (R() - 0.5) * 24 * Math.PI / 180 }),
  longOnly: (F, spent, wind, P, R) => chooseShot(F, spent, wind, P, R, c => c.id === 'D' && c.p === 1),
  ironsOnly: (F, spent, wind, P, R) => chooseShot(F, spent, wind, P, R, c => /i$/.test(c.id) && c.p >= 0.7),
  planner: (F, spent, wind, P, R) => chooseShot(F, spent, wind, P, R),
  safe: (F, spent, wind, P, R) => chooseShot(F, spent, wind, P, R, null, 0.8),
  multFirst: (F, spent, wind, P, R) => { const ok = []; F.tiles.forEach((t, i) => { if ((t.sp === 'x2' || t.sp === 'x3') && !spent.has(i)) ok.push(i); });
    if (!ok.length) return chooseShot(F, spent, wind, P, R);
    let best = null; for (const c of cands) for (const a of AIMS) { const pr = predict(c, a, wind, P.kSeen), i = tileAt(pr.land.x, -pr.land.z); if (!ok.includes(i)) continue; const o = outcome(F, spent, pr); if (!best || o.pts > best.v) best = { c, a, v: o.pts }; }
    return best || chooseShot(F, spent, wind, P, R); },
  // the same three planned shots over and over (tiles come back after two more shots)
  rotate3: (F, spent, wind, P, R) => { const m = (F.__rot = F.__rot || { list: [], i: 0 });
    if (m.list.length < 3) { const pk = chooseShot(F, spent, wind, P, R); m.list.push(pk); m.i++; return pk; }
    return m.list[m.i++ % 3]; },
  rotate2: (F, spent, wind, P, R) => { const m = (F.__rot2 = F.__rot2 || { list: [], i: 0 });
    if (m.list.length < 2) { const pk = chooseShot(F, spent, wind, P, R); m.list.push(pk); m.i++; return pk; }
    return m.list[m.i++ % 2]; },
  deep: (F, spent, wind, P, R) => chooseShot(F, spent, wind, P, R, c => c.carry > 150),
  woods: (F, spent, wind, P, R) => chooseShot(F, spent, wind, P, R, c => /W|D|H/.test(c.id)),
};
function play(seed, strat, P, windMax, R) {
  const F = makeField(seed), spent = new Set(), back = new Map();
  let balls = BALLS, total = 0, n = 0; const picks = [];
  while (n < balls && n < 14) {
    const wind = windMax > 0 ? windFor(seed, n, windMax) : null;
    const pick = STRATS[strat](F, spent, wind, P, R);
    const o = execute(F, spent, pick.c, pick.a, wind, P, R);
    total += o.pts; balls += o.balls; picks.push(pick.c.id + '@' + (pick.a * 180 / Math.PI).toFixed(0) + ':' + o.pts);
    if (REGEN) { for (const [i, k] of [...back]) { if (k + 1 >= REGEN) { back.delete(i); spent.delete(i); } else back.set(i, k + 1); } }
    for (const h of o.hits) if (!spent.has(h.i)) { spent.add(h.i); if (REGEN && F.tiles[h.i].sp !== 'ball') back.set(h.i, 0); }
    n++;
  }
  return { total, n, picks };
}
const args = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')));
const REGEN = +(args.regen || 0), SHOW = !!args.show;
const fields = +(args.fields || 12), windMax = +(args.wind || 0);
const P = { sp: +(args.sp || 0.035), sa: +(args.sa || 1.2) * Math.PI / 180, kSeen: +(args.k || 0.7) };
const strats = (args.strats || 'random,longOnly,ironsOnly,planner').split(',');
const res = {};
for (const st of strats) { const v = []; for (let s = 0; s < fields; s++) { const R = rng(s * 31 + 7); const g = play(1000 + s, st, P, windMax, R); v.push(g.total); if (SHOW && s < 2) console.log(st, g.total, g.picks.join(' ')); } const m = v.reduce((a, b) => a + b, 0) / v.length, sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); res[st] = { mean: Math.round(m), sd: Math.round(sd), min: Math.min(...v), max: Math.max(...v) }; }
console.log(JSON.stringify({ windMax, P: args, res }));
