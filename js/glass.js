// Glass field (Andrew's practice game, Dec 29): the whole landing area is paved with pastel glass blocks. The ball
// lands on them and skips on across them like a stone on a pond, lighting up each block it touches. Each colour is
// worth its own points, more of the high ones further out; a multiplier block multiplies every block the ball touches
// after it on that shot, and a ball block gives one more ball. A block pays once a game for each player (after that it
// is spent: clear glass), so a high score is a plan of different shots, not one good shot repeated.
//
// The layout looks random but is built round a handful of "routes": a multiplier on a spot a real shot can land on,
// with the high blocks lying where that shot's skips will touch down. The routes are evened out so several plans
// score about the same, and no single shot or club wins it. Pure code (no THREE, no DOM): the simulation in tests
// uses it as is.
import { weekNo } from './week.js?v=ebb5fb7fd5';

// (Andrew, Dec 29 after playing it: bigger tiles, a deeper field) 11 by 50 tiles of 7.5 m, out to 384 m; the warehouse's
// far wall stands at WALL
export const GF = { cell: 7.5, cols: 11, rows: 50, x0: -41.25, d0: 9, top: 0.16 };
export const WALL = 405;
GF.x1 = GF.x0 + GF.cell * GF.cols; GF.d1 = GF.d0 + GF.cell * GF.rows;
// pastel glass, low to high
// neon, low to high (the warehouse, Dec 29): six colours that stay easy to tell apart on a phone
export const TIERS = [
  { v: 5, c: '#8f9cff' },    // periwinkle
  { v: 10, c: '#3dff8a' },   // green
  { v: 20, c: '#3f86ff' },   // blue
  { v: 40, c: '#b066ff' },   // purple
  { v: 80, c: '#ff8a3d' },   // orange
  { v: 150, c: '#ffd83d' }   // gold
];
export const SPECIAL = {
  x2: { c: '#ff4fae', m: 2, label: '×2' },
  x3: { c: '#ff2f55', m: 3, label: '×3' },
  ball: { c: '#ffffff', label: '+1' },
  // a boost tile: no points, never spent; it speeds the ball up and pops it back into the air (once each a shot, three
  // at most a shot, so it can't chain forever)
  boost: { c: '#2ef2e0', label: '»' }
};
export const BOOST = { keep: 1.3, up: 8.5, max: 3, vmax: 32 };
export const BALLS = 8;
// a block hit comes back after this many more shots of the same player (half lit after the first)
export const COME_BACK = 2;

export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function tileAt(x, d) {
  if (x < GF.x0 || x >= GF.x1 || d < GF.d0 || d >= GF.d1) return -1;
  return Math.floor((d - GF.d0) / GF.cell) * GF.cols + Math.floor((x - GF.x0) / GF.cell);
}
export const tileX = i => GF.x0 + GF.cell * (i % GF.cols + 0.5);
export const tileD = i => GF.d0 + GF.cell * (Math.floor(i / GF.cols) + 0.5);

// ---- the skip: from where the ball meets the glass, bounce after bounce along its line, then a short slide ----
// land: { x, y, z } on the glass top; vel: the ball's velocity there; ground(x, d): the ground under the glass.
// Returns the path (times from the landing), the blocks touched in order, and where it stops.
const E = 0.55, KEEP = 0.86, GR = 9.81, SLIDE = 5.5, GRASS = 4.5;
export function skip(land, vel, ground, F = null) {
  const pts = [], hits = [], events = [], boosted = new Set();
  let x = land.x, z = land.z, vx = vel.x, vz = vel.z, vy = vel.y, t = 0;
  // a boost tile under the ball: faster along the ground and up in the air again
  const boostAt = i => {
    if (!F || i < 0 || !F.tiles[i] || F.tiles[i].sp !== 'boost' || boosted.has(i) || boosted.size >= BOOST.max) return false;
    boosted.add(i);
    let k = BOOST.keep; const vh = Math.hypot(vx, vz); if (vh * k > BOOST.vmax) k = BOOST.vmax / Math.max(1e-6, vh);
    vx *= k; vz *= k; events.push({ t, kind: 'boost', i, speed: vh * k });
    return true;
  };
  const topAt = (x, z) => ground(x, -z) + (tileAt(x, -z) >= 0 ? GF.top : 0);
  let y = topAt(x, z) + 0.02;
  const touch = i => { if (i >= 0 && (!hits.length || hits[hits.length - 1].i !== i)) { hits.push({ i, t }); events.push({ t, kind: 'glass', i, speed: Math.hypot(vx, vy, vz) }); } };
  let onGlass = tileAt(x, -z) >= 0;
  for (let n = 0; n < 24 && onGlass; n++) {
    const ti = tileAt(x, -z);
    touch(ti);
    vy = -vy * E; vx *= KEEP; vz *= KEEP;
    if (boostAt(ti)) vy = Math.max(vy, BOOST.up);
    if (vy < 0.7) break;
    const T = 2 * vy / GR, steps = Math.max(4, Math.ceil(T / 0.04)), y0 = y;
    const x1 = x + vx * T, z1 = z + vz * T, y1 = topAt(x1, z1) + 0.02;
    for (let k = 1; k <= steps; k++) {
      const u = k / steps, tt = T * u;
      pts.push({ x: x + vx * tt, y: y0 + vy * tt - 0.5 * GR * tt * tt + (y1 - y0) * u, z: z + vz * tt, t: t + tt });
    }
    x = x1; z = z1; y = y1; t += T;
    // the far wall: it bounces back off it and drops
    if (-z > WALL - 0.5) { z = -(WALL - 0.5); vz = Math.abs(vz) * 0.25; vx *= 0.5; events.push({ t, kind: 'wall', speed: Math.abs(vz) * 4 }); }
    onGlass = tileAt(x, -z) >= 0;
    if (!onGlass) { events.push({ t, kind: 'bounce', surf: 'fairway', speed: Math.abs(vy) * 2 }); }
  }
  // the slide: slick glass, then the floor if it runs off the field; a boost tile met on the slide sends it skipping again
  const dt = 0.05;
  pts.push({ x, y, z, t, sx: vx, sz: vz });
  for (let guard = 0; guard < 4; guard++) {
    let vh = Math.hypot(vx, vz), again = false;
    const ux = vh > 1e-6 ? vx / vh : 0, uz = vh > 1e-6 ? vz / vh : 0;
    while (vh > 0.05) {
      const on = tileAt(x, -z) >= 0, a = on ? SLIDE : GRASS;
      const step = Math.min(dt, vh / a);
      x += ux * (vh * step - 0.5 * a * step * step); z += uz * (vh * step - 0.5 * a * step * step);
      vh -= a * step; t += step;
      if (-z > WALL - 0.5) { z = -(WALL - 0.5); vh = 0; events.push({ t, kind: 'wall', speed: 3 }); }
      const i = tileAt(x, -z); if (i >= 0) touch(i);
      y = topAt(x, z) + 0.02;
      vx = ux * vh; vz = uz * vh;
      pts.push({ x, y, z, t, sx: vx, sz: vz });
      if (i >= 0 && boostAt(i)) { again = true; break; }
    }
    if (!again) break;
    // up again: a hop or two along from the boost
    vy = BOOST.up;
    for (let n = 0; n < 12; n++) {
      const T = 2 * vy / GR, steps = Math.max(4, Math.ceil(T / 0.04)), y0 = y;
      const x1 = x + vx * T, z1 = z + vz * T, y1 = topAt(x1, z1) + 0.02;
      for (let k = 1; k <= steps; k++) { const u = k / steps, tt = T * u; pts.push({ x: x + vx * tt, y: y0 + vy * tt - 0.5 * GR * tt * tt + (y1 - y0) * u, z: z + vz * tt, t: t + tt }); }
      x = x1; z = z1; y = y1; t += T;
      if (-z > WALL - 0.5) { z = -(WALL - 0.5); vz = Math.abs(vz) * 0.25; vx *= 0.5; events.push({ t, kind: 'wall', speed: Math.abs(vz) * 4 }); }
      const ti = tileAt(x, -z); if (ti < 0) { events.push({ t, kind: 'bounce', surf: 'fairway', speed: vy }); break; }
      touch(ti);
      vy = vy * E; vx *= KEEP; vz *= KEEP;
      if (boostAt(ti)) vy = Math.max(vy, BOOST.up);
      if (vy < 0.7) break;
    }
    pts.push({ x, y, z, t, sx: vx, sz: vz });
  }
  return { pts, hits, events, end: { x, y, z }, result: 'stop', glass: true, boosts: boosted.size };
}

// the points for one shot's touches: blocks spent earlier pay nothing; a multiplier counts for what comes after it
export function scoreShot(F, hits, spent) {
  let mult = 1, pts = 0, balls = 0;
  const list = [], seen = new Set();
  for (const h of hits) {
    if (seen.has(h.i)) continue; seen.add(h.i);
    const b = F.tiles[h.i];
    if (b.sp === 'boost') { list.push({ i: h.i, v: 0, boost: true, keep: true, t: h.t }); continue; }
    if (spent && spent.has(h.i)) { list.push({ i: h.i, v: 0, spent: true, t: h.t }); continue; }
    if (b.sp === 'x2' || b.sp === 'x3') { mult = Math.min(12, mult * SPECIAL[b.sp].m); list.push({ i: h.i, v: 0, m: mult, t: h.t }); continue; }
    if (b.sp === 'ball') { balls++; list.push({ i: h.i, v: 0, ball: true, t: h.t }); continue; }
    const v = b.v * mult; pts += v; list.push({ i: h.i, v, t: h.t });
  }
  return { pts, balls, mult, list };
}

// ---- the field ----
// LAND: what a clean straight shot looks like when it meets the glass (carry, then the velocity there), measured from
// the game's own flights for full and part swings across the bag. The layout uses it to place each route's blocks.
export const LAND = [
  [11, 11.7, -5.9], [23, 16.8, -7.1], [39, 20.9, -8.4], [44, 19.9, -8.5], [60, 23.8, -9.6], [75, 18.5, -12],
  [86, 25.6, -10.6], [98, 18.5, -13.7], [105, 19.2, -13.4], [115, 26.2, -11.6], [128, 18, -16.2], [137, 18.3, -16.1],
  [147, 18.9, -16], [158, 20, -15.7], [177, 20.7, -16.3], [186, 21.2, -16.3], [196, 22.5, -15.9], [212, 23.9, -16.8]
];
// the path a straight shot to (x, d) would skip on a flat field
function routeHits(x, d, vh, vy, F) {
  const L = Math.hypot(x, d) || 1, fx = x / L, fd = d / L;
  const r = skip({ x, y: GF.top, z: -d }, { x: fx * vh, y: vy, z: -fd * vh }, () => 0, F);
  return r.hits.map(h => h.i);
}
// smooth random patches, so the low and middle colours sit in natural looking drifts, not salt and pepper
function patchNoise(R) {
  const g = [], gw = 6, gh = 14;
  for (let i = 0; i < gw * gh; i++) g.push(R() * 2 - 1);
  return (c, r) => {
    const u = c / (GF.cols - 1) * (gw - 1), v = r / (GF.rows - 1) * (gh - 1), i0 = Math.floor(u), j0 = Math.floor(v), fu = u - i0, fv = v - j0;
    const at = (i, j) => g[Math.min(gh - 1, j) * gw + Math.min(gw - 1, i)];
    const s = q => q * q * (3 - 2 * q);
    return (at(i0, j0) * (1 - s(fu)) + at(i0 + 1, j0) * s(fu)) * (1 - s(fv)) + (at(i0, j0 + 1) * (1 - s(fu)) + at(i0 + 1, j0 + 1) * s(fu)) * s(fv);
  };
}
export function makeField(seed) {
  const R = rng(seed * 2654435761 + 97);
  const N = GF.cols * GF.rows, tiles = [];
  const pn = patchNoise(R);
  for (let i = 0; i < N; i++) {
    const c = i % GF.cols, r = Math.floor(i / GF.cols), u = r / (GF.rows - 1);
    const side = Math.abs(c - (GF.cols - 1) / 2) / ((GF.cols - 1) / 2);
    // low near the tee, higher further out, a little lower at the far sides; patches and a pinch of salt on top
    let m = 0.25 + 2.9 * Math.pow(u, 0.85) - 0.5 * side * side + 0.9 * pn(c, r) + (R() - 0.5) * 1.2;
    const tier = Math.max(0, Math.min(4, Math.round(m)));
    tiles.push({ tier, v: TIERS[tier].v, sp: null });
  }
  // the boost tiles: scattered through the middle and far field, none touching another
  const used = new Set(), routes = [];
  const Fz = { tiles };
  for (let k = 0, tries = 0; k < 11 && tries < 400; tries++) {
    const r = 4 + Math.floor(R() * (GF.rows - 12)), c = Math.floor(R() * GF.cols), i = r * GF.cols + c;
    if (tiles[i].sp) continue;
    let clash = false; for (let dr = -2; dr <= 2; dr++) for (let dc = -1; dc <= 1; dc++) { const j = (r + dr) * GF.cols + c + dc; if (j >= 0 && j < N && tiles[j] && tiles[j].sp === 'boost') clash = true; }
    if (clash) continue;
    tiles[i] = { tier: -1, v: 0, sp: 'boost' }; k++;
  }
  const near = i => { const c = i % GF.cols, r = Math.floor(i / GF.cols); for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const cc = c + dc, rr = r + dr; if (cc >= 0 && cc < GF.cols && rr >= 0 && rr < GF.rows && used.has(rr * GF.cols + cc)) return true; } return false; };
  // carries spread through the bag: a short one, middle ones, long ones
  const bands = [[45, 75], [75, 105], [100, 130], [125, 155], [150, 180], [175, 205], [60, 200]];
  for (let b = 0; b < bands.length; b++) {
    for (let tries = 0; tries < 60; tries++) {
      const [lo, hi] = bands[b], carry = lo + R() * (hi - lo);
      const row = LAND.reduce((a, q) => Math.abs(q[0] - carry) < Math.abs(a[0] - carry) ? q : a);
      const ang = (R() - 0.5) * 2 * 11 * Math.PI / 180, x = Math.sin(ang) * carry, d = Math.cos(ang) * carry;
      const hs = routeHits(x, d, row[1] * (0.95 + R() * 0.1), row[2], Fz).filter(i => tiles[i].sp !== 'boost');
      if (hs.length < 4 || hs.some(near)) continue;
      // the first touch is the multiplier; the hops after it are the prize; the slide's blocks stay as they were
      const hops = hs.slice(1, 6);
      routes.push({ carry, x, d, land: hs[0], hops, all: hs, mult: b >= 4 ? 'x3' : 'x2' });
      for (const i of hs) used.add(i);
      break;
    }
  }
  for (const rt of routes) {
    tiles[rt.land] = { tier: -1, v: 0, sp: rt.mult };
    rt.hops.forEach((i, k) => { const t = k < 3 ? 5 - (k === 2 ? 1 : 0) : 3 + (k === 3 ? 1 : 0); tiles[i] = { tier: t, v: TIERS[t].v, sp: null }; });
  }
  // even the routes out: each pays about the same (a long route's x3 against a short route's extra hops)
  const worth = rt => { const m = SPECIAL[rt.mult].m; return rt.all.slice(1).reduce((a, i) => a + (tiles[i].v || 0), 0) * m; };
  const goal = 2000;
  for (const rt of routes) {
    for (let it = 0; it < 30; it++) {
      const w = worth(rt); if (Math.abs(w - goal) / goal < 0.08) break;
      const cand = rt.all.slice(1).filter(i => !tiles[i].sp);
      if (!cand.length) break;
      if (w > goal) { const i = cand.reduce((a, j) => tiles[j].tier > tiles[a].tier ? j : a); if (tiles[i].tier <= 1) break; tiles[i].tier--; }
      else { const i = cand.reduce((a, j) => tiles[j].tier < tiles[a].tier ? j : a); if (tiles[i].tier >= 5) break; tiles[i].tier++; }
      for (const i of cand) tiles[i].v = TIERS[tiles[i].tier].v;
    }
  }
  // two of the routes also carry an extra ball, on a hop part way along
  const withBall = routes.slice().sort(() => R() - 0.5).slice(0, 2);
  for (const rt of withBall) { const i = rt.hops[Math.min(rt.hops.length - 1, 3)]; if (i != null) tiles[i] = { tier: -1, v: 0, sp: 'ball' }; }
  // a few loose gold blocks deep in the field, and a couple of lone multipliers, so the routes don't stand out
  for (let k = 0; k < 6; k++) { const r = Math.floor(GF.rows * (0.55 + R() * 0.45)), c = Math.floor(R() * GF.cols), i = Math.min(N - 1, r * GF.cols + c); if (!used.has(i) && !tiles[i].sp) tiles[i] = { tier: 5, v: 150, sp: null }; }
  // more lone ×2 blocks (Andrew, Dec 29), spread down the field
  for (let k = 0, tries = 0; k < 8 && tries < 200; tries++) { const r = Math.floor(GF.rows * (0.08 + R() * 0.84)), c = Math.floor(R() * GF.cols), i = r * GF.cols + c; if (!used.has(i) && !near(i) && !tiles[i].sp) { tiles[i] = { tier: -1, v: 0, sp: 'x2' }; used.add(i); k++; } }
  return { seed, tiles, routes: routes.map(r => ({ carry: Math.round(r.carry), x: Math.round(r.x * 10) / 10, d: Math.round(r.d * 10) / 10, land: r.land, mult: r.mult })) };
}

// the wind for each ball of a game, the same for everyone who plays that game (so a turn is fair): from calm to a
// stiff breeze, from anywhere, shifting from one ball to the next
export function windFor(seed, ball, max = 6) {
  const R = rng(seed * 7919 + ball * 104729 + 13);
  const sp = Math.pow(R(), 0.8) * max, dir = R() * Math.PI * 2;
  return { speed: sp, dir, base: sp, baseDir: dir };
}
// one field a week for the leaderboard: the week's number, counted from Monday, December 28, 2026, and changing at
// midnight on Monday in Halifax, with the golf challenge (week.js; it changed at midnight UTC until Dec 31)
export function weekSeed(now = Date.now()) { return weekNo(now); }
