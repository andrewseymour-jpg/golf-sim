// Ball flight, bounce and roll. World units are metres and seconds.
// Axes: +x is right of the target line, +y is up, -z is forward (toward the target).

export const G = 9.81;
const G0 = G;
const RHO = 1.2;          // air density
const R = 0.02135;        // ball radius
const M = 0.04593;        // ball mass
const AREA = Math.PI * R * R;
export const CUP_R = 0.054;

// Surfaces: restitution, how much speed a bounce keeps, rolling slow-down (m/s^2)
export const SURF = {
  tee:     { e: 0.38, keep: 0.62, roll: 1.7 },
  fairway: { e: 0.36, keep: 0.62, roll: 1.75 },
  fringe:  { e: 0.30, keep: 0.55, roll: 1.0 },
  green:   { e: 0.28, keep: 0.62, roll: 0.477 },
  first:   { e: 0.3, keep: 0.55, roll: 2.3 },
  rough:   { e: 0.22, keep: 0.42, roll: 3.2 },
  native:  { e: 0.15, keep: 0.3, roll: 5.5 },
  sand:    { e: 0.06, keep: 0.12, roll: 9.0 },
  mud:     { e: 0.04, keep: 0.1, roll: 11.0 },   // the Fundy's red mud flats: the ball sits down where it lands
  path:    { e: 0.5, keep: 0.75, roll: 0.9 },
  ice:     { e: 0.45, keep: 0.93, roll: 0.22 },
  bounce:  { e: 0.8, keep: 0.9, roll: 1.2 },
  water:   { e: 0, keep: 0, roll: 99 },
  lava:    { e: 0.5, keep: 0.6, roll: 3.0 },
  ob:      { e: 0.2, keep: 0.4, roll: 3.2 }
};
const BASE_SURF = JSON.parse(JSON.stringify(SURF));

// Course conditions. firm: 'soft' | 'normal' | 'firm' (how much the ball bounces and runs out)
// greens: 'slow' | 'medium' | 'fast' (about 8, 10 and 12 on the stimpmeter)
// constant part of the green's rolling resistance; with its drag these roll a stimpmeter ball 8, 10 and 12 feet
export const GREEN_ROLL = { slow: 0.615, medium: 0.477, fast: 0.386 };
export function setConditions({ firm = 'normal', greens = 'medium' } = {}) {
  setGroundFirmness(firm);
  const k = { soft: { keep: 0.8, roll: 1.25, e: 0.85 }, normal: { keep: 1, roll: 1, e: 1 }, firm: { keep: 1.16, roll: 0.82, e: 1.12 } }[firm] || { keep: 1, roll: 1, e: 1 };
  for (const name of Object.keys(BASE_SURF)) {
    const b = BASE_SURF[name], s = SURF[name];
    const ground = ['tee', 'fairway', 'first', 'fringe', 'green', 'rough', 'native'].includes(name);
    s.keep = ground ? Math.min(0.9, b.keep * k.keep) : b.keep;
    s.e = ground ? Math.min(0.6, b.e * k.e) : b.e;
    s.roll = ground && name !== 'green' ? b.roll * k.roll : b.roll;
  }
  SURF.green.roll = GREEN_ROLL[greens] || GREEN_ROLL.medium;
  SURF.fringe.roll = BASE_SURF.fringe.roll * (SURF.green.roll / GREEN_ROLL.medium) * (firm === 'firm' ? 0.9 : firm === 'soft' ? 1.15 : 1);
}
export const greenRoll = () => SURF.green.roll;
// how far a putt rolls on a flat green from speed v, and the speed that rolls it d metres
// A ball that bounds onto a green from the fairway, or comes down off a pitch, faster than a long putt skids and
// skips over the surface and slows much faster than a putt does: above FAST.v0 extra drag grows with the excess.
// Putts never get it (a putt is a ball rolling cleanly from the start). Without it, an approach landing just short
// bounded onto the green at 10 m/s and ran 60 yards.
export const FAST = { v0: 3.2, k: 2.5 };
export function fastDrag(s, v) { return (s === 'green' || s === 'fringe') && v > FAST.v0 ? FAST.k * (v - FAST.v0) : 0; }
export function rollDist(v, s = 'green') { const a = SURF[s].roll, c = ROLLDRAG[s] || 0; return c < 1e-6 ? v * v / (2 * a) : (v - (a / c) * Math.log(1 + c * v / a)) / c; }
export function puttSpeed(d, s = 'green') { let lo = 0, hi = 20; for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (rollDist(m, s) < d) lo = m; else hi = m; } return (lo + hi) / 2; }

const rpmToRad = rpm => rpm * 2 * Math.PI / 60;

// Lift and drag for a dimpled ball, from the spin ratio S = r*w/v. Fitted so tour averages come out right
// (TrackMan PGA Tour: driver 275 yd carry and 32 yd high, 7 iron 172 and 32, pitching wedge 136 and 29).
function coeffs(v, w) {
  const S = v > 0.5 ? (R * w) / v : 0;
  const cl = Math.min(0.3, 0.58 * Math.pow(S, 0.55));
  const cd = 0.19 + 0.34 * Math.min(S, 0.5);
  return { cl, cd };
}

// shot: { speed (m/s), launch (deg up), dir (deg, + right), back (rpm), side (rpm, + curves right) }
// start: {x,y,z}, heading: radians of the aim line (0 = -z, + turns right)
// env.wind: {x, z} in m/s, the way the air moves (measured about 10 m up; it is lighter near the ground)
// the kick a curling ball takes on landing: the sidespin left on it, as a sideways speed at the grass (m/s, + = to
// the right of travel). A keyboard shape counts its steady curl the same way. Small sidespin (what a camera reading
// can wobble by) and short shots get none, so chips by the hole are not thrown about.
export const KICK = { k: 1.5, max: 6 };
function landKick(sideRpm, curlA, carry) {
  const K = globalThis.__kick || KICK;
  const reach = Math.max(0, Math.min(1, (carry - 30) / 80));
  if (curlA) return Math.sign(curlA) * Math.min(K.max, Math.abs(curlA) * K.k) * reach;
  const s = Math.abs(sideRpm) - 400;
  return s > 0 ? Math.sign(sideRpm) * Math.min(K.max, s * 0.0011 * K.k / 1.5) * reach : 0;
}
// how much of that kick each surface takes: firm fairways the most, soft greens and long grass much less, sand none
const KICK_SURF = { tee: 1, fairway: 1, path: 1, ice: 1, first: 0.7, fringe: 0.45, green: 0.3, rough: 0.45, native: 0.25, sand: 0, mud: 0, bounce: 0.6, lava: 0.4, ob: 0.4 };

export function flight(shot, start, heading, env) {
  const la = shot.launch * Math.PI / 180, az = heading + (shot.dir || 0) * Math.PI / 180;
  const fx = Math.sin(az), fz = -Math.cos(az);          // horizontal unit vector of travel
  let vx = shot.speed * Math.cos(la) * fx, vz = shot.speed * Math.cos(la) * fz, vy = shot.speed * Math.sin(la);
  let x = start.x, y = start.y, z = start.z;
  const back = shot.back || 0, side = shot.side || 0, curlA = shot.curlA || 0;
  let w = rpmToRad(Math.hypot(back, side));
  const tilt = Math.atan2(side, back);
  const dt = 1 / 240;
  const pts = [{ x, y, z, t: 0 }];
  let t = 0, apex = y, treeHits = 0, treeCool = 0, treeT = null, rockT = null, wallT = null, twisted = false, mooseT = null;
  const wx0 = env.wind ? env.wind.x || 0 : 0, wz0 = env.wind ? env.wind.z || 0 : 0;
  // a course can change the air: lower gravity and thinner air (the Mars course)
  const g = env.g || G, rho = env.rho || RHO;
  for (let i = 0; i < 240 * 20; i++) {
    // air speed: the ball's speed through the moving air
    // wind is lighter near the ground: the usual open-country profile, speed ∝ height^(1/7), given at 10 m
    const wk = wx0 || wz0 ? Math.pow(Math.max(1, y - start.y + 1) / 10, 0.143) : 0;
    const rx = vx - wx0 * wk, ry = vy, rz = vz - wz0 * wk;
    const v = Math.hypot(rx, ry, rz);
    const { cl, cd } = coeffs(v, w);
    const q = 0.5 * rho * AREA * v * v / M;
    // Spin axis: backspin axis = cross(travel, up) = (-dz, 0, dx); side spin (+ = curves right) tilts it toward -up
    const hl = Math.hypot(rx, rz) || 1, dx = rx / hl, dz = rz / hl;
    const ax_ = -dz * Math.cos(tilt), ay_ = -Math.sin(tilt), az_ = dx * Math.cos(tilt);
    // lift direction = axis x v, normalised
    let lx = ay_ * rz - az_ * ry, ly = az_ * rx - ax_ * rz, lz = ax_ * ry - ay_ * rx;
    const ll = Math.hypot(lx, ly, lz) || 1;
    lx /= ll; ly /= ll; lz /= ll;
    const ax = -q * cd * rx / (v || 1) + q * cl * lx;
    const ay = -g - q * cd * ry / (v || 1) + q * cl * ly;
    const az2 = -q * cd * rz / (v || 1) + q * cl * lz;
    vx += ax * dt; vy += ay * dt; vz += az2 * dt;
    // a keyboard shot shape (curlA, m/s², + = toward the right of travel): the ball bends across its line at a
    // steady rate, so it can start well out and curl right back, as big as an arcade game wants it
    if (curlA) { vx += curlA * -dz * dt; vz += curlA * dx * dt; }
    // a whirlwind on the course: it lifts and swings the ball round as it passes through
    if (env.gust) { const gu = env.gust(x, y, z); if (gu) { vx += gu.x * dt; vy += gu.y * dt; vz += gu.z * dt; twisted = true; } }
    x += vx * dt; y += vy * dt; z += vz * dt;
    w *= Math.exp(-dt / 22);
    t += dt;
    if (y > apex) apex = y;
    // trees: a trunk is hard and the ball ricochets off it at the angle it came in; the crown is
    // leaves and branches, which slow the ball the deeper it goes, and now and then a branch takes it
    // and sends it off down, sideways or back. A ball that only clips the edge can come through.
    if (env.tree) {
      const tr = env.tree(x, y, z);
      if (tr && typeof tr === 'object' && tr.part) {
        const hh = (a, b) => { const s2 = Math.sin(a * 12.9898 + b * 78.233 + t * 37.719) * 43758.5453; return s2 - Math.floor(s2); };
        // env.tree works in x, d (d = -z): turn its normal into x, z
        const nx = tr.nx, nz = -tr.nd;
        if (tr.part === 'trunk') {
          const vn = vx * nx + vz * nz;
          if (vn < 0 && treeCool <= 0) {
            const sp = Math.hypot(vx, vy, vz), e = 0.42 + 0.12 * hh(x, z) - Math.min(0.15, sp / 300);
            const tx = vx - vn * nx, tz = vz - vn * nz;
            vx = tx * 0.72 - e * vn * nx; vz = tz * 0.72 - e * vn * nz; vy *= 0.7;
            // bark is rough: a little scatter up or down
            vy += (hh(z, x) - 0.6) * Math.abs(vn) * 0.35;
            w *= 0.35; treeHits++; treeCool = 24; (treeT || (treeT = [])).push(t);
          }
        } else {
          const sp = Math.hypot(vx, vy, vz), ds = sp * dt;
          // leaves: drag that grows with depth (pines are thicker)
          const dens = (tr.pine ? 0.16 : 0.11) * (0.25 + tr.depth);
          const slow = Math.exp(-dens * ds);
          vx *= slow; vy *= slow; vz *= slow; w *= Math.exp(-0.25 * dens * ds);
          // branches: the chance of hitting one is per metre travelled, more likely near the middle
          const pHit = (tr.pine ? 0.42 : 0.22) * (0.2 + tr.depth * tr.depth * 1.6) * ds;
          if (treeCool <= 0 && hh(x, y) < pHit) {
            // a branch faces any way, but it can only push back against the ball's travel
            let bx = hh(y, x) * 2 - 1, by = hh(x + 1, y) * 2 - 1.2, bz = hh(z, y) * 2 - 1;
            const bl = Math.hypot(bx, by, bz) || 1; bx /= bl; by /= bl; bz /= bl;
            let vn = vx * bx + vy * by + vz * bz;
            if (vn > 0) { bx = -bx; by = -by; bz = -bz; vn = -vn; }
            const e = 0.25 + 0.2 * hh(z + 2, x), keepT = 0.45 + 0.25 * hh(x + 3, z);
            const tx = vx - vn * bx, ty = vy - vn * by, tz = vz - vn * bz;
            vx = tx * keepT - e * vn * bx; vy = ty * keepT - e * vn * by; vz = tz * keepT - e * vn * bz;
            w *= 0.4; treeHits++; treeCool = 40; (treeT || (treeT = [])).push(t);
          }
        }
      } else if (tr && treeCool <= 0) {
        // older tree lookups with no detail: knock it down
        vx *= -0.2; vz *= -0.2; vy = Math.min(vy, 0) * 0.3; treeHits++; treeCool = 30; (treeT || (treeT = [])).push(t);
      }
    }
    treeCool--;
    // rocks are hard: the ball rebounds off the face it hits
    if (env.rock) {
      // env.t0 is the course clock when the shot starts, so a moving thing (the moose) is where it will be then
      const rk = env.rock(x, y, z, env.t0 != null ? env.t0 + t : null);
      if (rk) {
        const vn = vx * rk.nx + vy * rk.ny + vz * rk.nz;
        if (vn < 0) {
          const e = rk.e != null ? rk.e : 0.55, tx = vx - vn * rk.nx, ty = vy - vn * rk.ny, tz = vz - vn * rk.nz;
          vx = tx * 0.8 - e * vn * rk.nx; vy = ty * 0.8 - e * vn * rk.ny; vz = tz * 0.8 - e * vn * rk.nz; w *= 0.5;
          (rockT || (rockT = [])).push(t); treeHits++; if (rk.wall) (wallT || (wallT = [])).push(t); if (rk.moose) (mooseT || (mooseT = [])).push(t);
        }
        x += rk.nx * 0.03; y += rk.ny * 0.03; z += rk.nz * 0.03;
      }
    }
    if (i % 4 === 3) pts.push({ x, y, z, t });
    const gh = env.height(x, z);
    if (y <= gh && vy < 0) {
      y = gh;
      pts.push({ x, y, z, t });
      return { pts, land: { x, y, z }, vel: { x: vx, y: vy, z: vz }, spin: w * 60 / (2 * Math.PI), back: treeHits ? 0 : back * Math.exp(-t / 22), kick: treeHits ? 0 : landKick(side * Math.exp(-t / 22), curlA, Math.hypot(x - start.x, z - start.z)), t, apex: apex - start.y, treeHits, treeT, rockT, wallT, twisted, mooseT };
    }
    if (!env.inBounds(x, z) && y < gh + 40) {
      return { pts, land: { x, y, z }, vel: { x: vx, y: vy, z: vz }, out: true, t, apex: apex - start.y };
    }
  }
  return { pts, land: { x, y, z }, vel: { x: vx, y: vy, z: vz }, t, apex: apex - start.y };
}

// ---------- the ground: how the ball bounces and rolls on each surface ----------
// Each bounce follows Penner's model of a golf ball landing on turf ("The run of a golf ball", Can. J. Phys. 80, 2002):
// the turf gives under the ball, so it bounces off the front wall of the small crater it makes, which is tilted back
// toward it by  θc = 15.4° (v / 18.6 m/s)(θ / 44.4°).  Steep, fast landings lose most of their run; shallow ones skip on.
// Restitution falls with the speed into the ground, e = 0.510 - 0.0375 vn + 0.000903 vn² (0.12 above 20 m/s), and
// friction either slows the contact point while it slips, or (most landings) the ball leaves the ground rolling.
// e: scale on that restitution, mu: sliding friction, crater: scale on the crater angle (soft turf gives more),
// jit: how bumpy it is (tilt of the normal, radians)
export const GROUND = {
  tee:     { e: 0.5,  mu: 0.40, crater: 0.95,  jit: 0.02,  grip: 1,   grass: 0 },
  fairway: { e: 0.5,  mu: 0.40, crater: 0.95, jit: 0.02,  grip: 1,   grass: 0 },
  first:   { e: 0.45, mu: 0.45, crater: 0.9,  jit: 0.04,  grip: 0.85, grass: 0.03, drag: 3, keep: 0.85 },
  fringe:  { e: 0.95, mu: 0.42, crater: 1.1,  jit: 0.012, grip: 1,   grass: 0, soak: 0.018 },
  green:   { e: 0.65, mu: 0.6, crater: 1.35,  jit: 0.0,   grip: 1,   grass: 0, soak: 0.025 },
  rough:   { e: 0.3,  mu: 0.55, crater: 0.8,  jit: 0.07,  grip: 0.5, grass: 0.07, drag: 7, keep: 0.6 },
  native:  { e: 0.25, mu: 0.7,  crater: 0.8,  jit: 0.11,  grip: 0.35, grass: 0.16, drag: 12, keep: 0.42 },
  sand:    { e: 0.25, mu: 0.8,  crater: 2.6,  jit: 0.03,  grip: 0.3, grass: 0, plug: 21 },
  mud:     { e: 0.18, mu: 1.0,  crater: 3.0,  jit: 0.04,  grip: 0.25, grass: 0, plug: 15 },
  path:    { e: 0.66, mu: 0.25, crater: 0.1,  jit: 0.03,  grip: 0.6, grass: 0, hard: true, v0: 60 },
  // a frozen pond: hard and slick, the ball skips and skates across it
  ice:     { e: 0.55, mu: 0.06, crater: 0.05, jit: 0.006, grip: 0.25, grass: 0, hard: true, v0: 60 },
  // springy ground (a trampoline, a jelly, a bounce pad): most of the fall comes back up
  bounce:  { e: 0.88, mu: 0.2, crater: 0.02, jit: 0.01, grip: 0.5, grass: 0, hard: true, v0: 80 },
  ob:      { e: 0.3,  mu: 0.55, crater: 0.8,  jit: 0.07,  grip: 0.5, grass: 0.07, drag: 7, keep: 0.6 },
  lava:    { e: 0.6,  mu: 0.5,  crater: 0.05, jit: 0.2,   grip: 0.5, grass: 0, hard: true, v0: 60 }
};
// rolling: constant resistance plus grass drag that grows with speed (m/s² and 1/s). Long grass grabs a fast ball,
// so a ball that skips on at speed still dies in the rough; greens are close to constant, which is what a stimpmeter measures.
export const ROLLDRAG = { tee: 1.5, fairway: 1.5, first: 1.2, fringe: 0.3, green: 0.06, rough: 1.4, native: 2.4, sand: 3, mud: 3.6, path: 0.05, ice: 0.01, bounce: 1.2, water: 0, ob: 1.4, lava: 2 };
export const TUNE = { hopMin: 0.6 };
let HOP_MIN = 0.6;
export function setHopMin(v) { HOP_MIN = v; }
function pennerE(v) { return v > 20 ? 0.12 : Math.max(0.12, 0.51 - 0.0375 * v + 0.000903 * v * v); }
const BASE_GROUND = JSON.parse(JSON.stringify(GROUND));
export function setGroundFirmness(firm) {
  const k = { soft: { e: 0.9, crater: 1.3, soak: 1.25 }, normal: { e: 1, crater: 1, soak: 1 }, firm: { e: 1.08, crater: 0.75, soak: 0.7 } }[firm] || { e: 1, crater: 1, soak: 1 };
  for (const n of Object.keys(BASE_GROUND)) {
    const soft = !BASE_GROUND[n].hard && n !== 'sand';
    GROUND[n].e = BASE_GROUND[n].e * (soft ? k.e : 1); GROUND[n].crater = BASE_GROUND[n].crater * (soft ? k.crater : 1);
    if (BASE_GROUND[n].soak) GROUND[n].soak = BASE_GROUND[n].soak * k.soak;
  }
}
// a little random bump for each bounce; seeded so a replayed shot bounces the same
let bumpSeed = 1;
const bump = () => { bumpSeed = (bumpSeed * 16807) % 2147483647; return bumpSeed / 2147483647 - 0.5; };

// One bounce off the ground. v: velocity, S: the spin as a "rolling velocity" (the speed the ball would have if it
// rolled true with this spin: backspin points backward), n: ground normal. Returns the new v and S.
export function turfBounce(v, S, n, Q) {
  const vh = Math.hypot(v.x, v.z), sp = Math.hypot(v.x, v.y, v.z);
  let nx = n.x, ny = n.y, nz = n.z;
  const vin = -(v.x * nx + v.y * ny + v.z * nz);          // speed into the ground
  if (vin <= 0) return { v, S, e: 0, vin: 0 };
  // crater: tilt the normal back toward where the ball came from
  const ang = Math.asin(Math.min(1, vin / Math.max(1e-6, sp)));      // landing angle above the ground, radians
  const thc = Q.hard ? 0 : (15.4 * Math.PI / 180) * (sp / 18.6) * (ang / (44.4 * Math.PI / 180)) * Q.crater;
  if (thc > 0 && vh > 1e-4) {
    const c = Math.cos(Math.min(thc, 0.75)), s = Math.sin(Math.min(thc, 0.75));
    const bx = -v.x / vh, bz = -v.z / vh;                 // horizontal unit pointing back along the travel
    nx = nx * c + bx * s; ny = ny * c; nz = nz * c + bz * s;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
  }
  const vn = v.x * nx + v.y * ny + v.z * nz;              // negative
  const tx = v.x - vn * nx, ty = v.y - vn * ny, tz = v.z - vn * nz;
  // long grass sits between the ball and the ground and takes the bite out of the spin
  const g = Q.grip == null ? 1 : Q.grip;
  const Sgx = S.x * g, Sgz = S.z * g;
  const sn = Sgx * nx + Sgz * nz;
  const stx = Sgx - sn * nx, sty = -sn * ny, stz = Sgz - sn * nz;
  const e = Q.hard ? Q.e / (1 + -vn / Q.v0) : Math.min(0.62, Q.e * pennerE(-vn));
  // slip of the contact point
  const ux = tx - stx, uy = ty - sty, uz = tz - stz, u = Math.hypot(ux, uy, uz);
  const P = (1 + e) * -vn;                                 // normal impulse per mass
  let ox, oy, oz, Sx, Sz;
  if (u < 1e-6 || Q.mu * P * 3.5 >= u) {
    // friction is enough to make it roll as it leaves: keeps angular momentum about the contact point
    ox = tx - u * (2 / 7) * (u ? ux / u : 0); oy = ty - u * (2 / 7) * (u ? uy / u : 0); oz = tz - u * (2 / 7) * (u ? uz / u : 0);
    Sx = ox; Sz = oz;
  } else {
    const f = Q.mu * P, k = f / u;
    ox = tx - ux * k; oy = ty - uy * k; oz = tz - uz * k;
    Sx = stx + ux * k * 2.5; Sz = stz + uz * k * 2.5;
  }
  // a green is soft, watered turf: a ball that pitches into it hard leaves a pitch mark and loses much of its
  // forward speed there, more the harder it comes down. Without this a lower, amateur-height iron (landing at
  // 30 to 36 degrees) left the first bounce at 9 m/s and ran 40 yards over a green that it rolls 15 on a fairway.
  if (Q.soak) { const kh = Math.max(0.4, 1 - Q.soak * vin); ox *= kh; oz *= kh; Sx *= kh; Sz *= kh; }
  // long grass soaks up part of what is left (rough and native); short turf keeps it all
  const kp = Q.keep == null ? 1 : Q.keep;
  // the grass also scuffs some spin off the cover on every landing, more the softer the landing is
  const sc = Math.max(0.55, Math.min(0.92, 0.55 + vin / 40));
  if (Sx * ox + Sz * oz < 0) { Sx *= sc; Sz *= sc; }
  return { v: { x: (ox - e * vn * nx) * kp, y: (oy - e * vn * ny) * kp, z: (oz - e * vn * nz) * kp }, S: { x: Sx * kp, z: Sz * kp }, e, vin: -vn };
}

// After landing: bounces then roll, until the ball stops, finds water, the cup or leaves the course.
// env: { height(x,z), surface(x,z), slope(x,z) -> {gx,gz}, inBounds(x,z), cup: {x,z} | null, flagIn }
// The ball is either in the air between hops, sliding (spin not matching its speed yet: backspin checking it,
// or a skid), or rolling true. Points come out at 240 Hz around every contact and 60 Hz otherwise, each with s:
// the rolling velocity, so the drawn ball can turn the way it really spins.
export function bounceRoll(f, env) {
  // the hole's size for this shot: env.cupScale scales the hole and the ball in it together (Dec 30: the hole that
  // is drawn is the hole that catches the ball, and both keep one size); 1 is a real hole
  const csk = env.cupScale || 1, CRk = CUP_R * csk, RBk = R * csk;
  const G = env.g || G0;
  const pts = [], events = [];
  let { x, y, z } = f.land;
  let vx = f.vel.x, vy = f.vel.y, vz = f.vel.z;
  bumpSeed = 1 + Math.abs(Math.round(x * 131 + z * 71)) % 100000;
  const vh0 = Math.hypot(vx, vz) || 1;
  const wb = rpmToRad(f.back || 0) * R;
  let Sx = -wb * vx / vh0, Sz = -wb * vz / vh0;           // backspin: rolls "backward"
  const dt = 1 / 240;
  let t = 0, bounces = 0, plugged = false, skips = 0, mode = env.forceRoll ? 'roll' : 'air', lastVy = 0;
  if (mode === 'roll') { Sx = vx; Sz = vz; y = env.height(x, z); }
  const cup = env.cup ? { x: env.cup.x, z: env.cup.z, y: env.height(env.cup.x, env.cup.z) } : null;
  const flagIn = !!(cup && env.flagIn);
  let dense = 6, cupState = null;
  const push = () => pts.push({ x, y, z, t, sx: Sx, sz: Sz });
  push();
  for (let i = 0; i < 240 * 45; i++) {
    const s = env.surface(x, z);
    // lava rock: the ball is lost in it (one stroke, a drop), after one hard clatter
    if (s === 'lava' && mode !== 'cup' && y <= env.height(x, z) + 0.05) { events.push({ t, kind: 'lava', surf: 'lava', speed: Math.hypot(vx, vy, vz) }); push(); return { pts, end: { x, y: env.height(x, z), z }, result: 'lava', events }; }
    if (s === 'water' && mode !== 'cup') {
      const sp = Math.hypot(vx, vy, vz), ang = sp > 0 ? Math.asin(Math.min(1, Math.abs(vy) / sp)) : 1;
      if (mode === 'air' && vy < 0 && sp > 18 && ang < 0.16 && skips < 3) { vy = -vy * 0.35; vx *= 0.72; vz *= 0.72; skips++; events.push({ t, kind: 'skip', surf: 'water', speed: sp }); y = env.height(x, z) + 0.01; }
      else { events.push({ t, kind: 'splash', surf: 'water', speed: sp }); push(); return { pts, end: { x, y: env.height(x, z), z }, result: 'water', events }; }
    }
    if (!env.inBounds(x, z)) { push(); return { pts, end: { x, y, z }, result: 'ob', events }; }
    // near the cup: a finer step that knows about the hole, its rim and the flagstick
    let nearCup = false;
    if (cup && (s === 'green' || s === 'fringe') && y < cup.y + 0.6) {
      const rho = Math.hypot(x - cup.x, z - cup.z);
      if (rho < CRk + RBk + 0.03 || (flagIn && rho < 0.0125 + RBk + 0.03)) {
        nearCup = true;
        const st = { x, y, z, vx, vy, vz, mode, Sx: mode === 'roll' ? vx : Sx, Sz: mode === 'roll' ? vz : Sz };
        const res = cupStep(st, cup, flagIn, dt, events, t, env);
        ({ x, y, z, vx, vy, vz } = st);
        mode = st.mode; Sx = st.Sx; Sz = st.Sz; t += dt; dense = 24; push();
        if (res === 'holed' || res === 'rest') {
          // let it settle at the bottom for the picture
          if (res === 'holed') {
            for (let k = 0; k < 120 && st.y > cup.y - 0.1 + 1e-4; k++) { cupStep(st, cup, false, dt, events, t, env, true); ({ x, y, z, vx, vy, vz } = st); t += dt; if (k % 2) push(); }
            push();
            return { pts, end: { x, y, z }, result: 'holed', events };
          }
          break;
        }
        continue;
      }
    }
    if (!nearCup && mode === 'cup') mode = 'air';
    const P = SURF[s] || SURF.rough, Gd = GROUND[s] || GROUND.rough;
    if (env.rock) {
      const rk = env.rock(x, y + 0.02, z, env.t0 != null ? env.t0 + (f.t || 0) + t : null);
      if (rk) {
        const vn = vx * rk.nx + vy * rk.ny + vz * rk.nz;
        if (vn < 0) {
          const e = 0.55, tx = vx - vn * rk.nx, ty = vy - vn * rk.ny, tz = vz - vn * rk.nz;
          vx = tx * 0.8 - e * vn * rk.nx; vy = ty * 0.8 - e * vn * rk.ny; vz = tz * 0.8 - e * vn * rk.nz;
          events.push({ t, kind: rk.moose ? 'moose' : rk.wall ? 'wall' : 'rock', surf: 'rock', speed: -vn });
          if (vy > 0.6) mode = 'air'; else vy = Math.max(0, vy);
          dense = 24;
        }
        x += rk.nx * 0.04; z += rk.nz * 0.04; if (mode === 'air') y += Math.max(0, rk.ny) * 0.04;
      }
    }
    if (mode === 'air') {
      vy -= G * dt;
      // skimming through long grass slows it
      if (Gd.grass && y - env.height(x, z) < Gd.grass) { const k = Math.exp(-Gd.drag * dt); vx *= k; vz *= k; }
      x += vx * dt; y += vy * dt; z += vz * dt;
      const gh = env.height(x, z);
      if (y <= gh && vy < 0) {
        y = gh;
        const s2 = env.surface(x, z), Q = GROUND[s2] || GROUND.rough;
        if (s2 === 'water') continue;
        const sl = env.slope(x, z);
        let nx = -sl.gx + bump() * Q.jit, ny = 1, nz = -sl.gz + bump() * Q.jit;
        const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
        const vinN = -(vx * nx + vy * ny + vz * nz);
        if (Q.plug && vinN > Q.plug) { plugged = true; events.push({ t, kind: 'bounce', surf: s2, speed: vinN }); push(); break; }
        // sidespin: the first bounce (and a little of the second) kicks it on the way it was curling
        if (f.kick && !env.noKick && bounces < 2) { const hv = Math.hypot(vx, vz) || 1, kk = f.kick * (KICK_SURF[s2] != null ? KICK_SURF[s2] : 0.6) * (bounces ? 0.5 : 1); Sx += kk * -vz / hv; Sz += kk * vx / hv; }
        const b = turfBounce({ x: vx, y: vy, z: vz }, { x: Sx, z: Sz }, { x: nx, y: ny, z: nz }, Q);
        vx = b.v.x; vy = b.v.y; vz = b.v.z; Sx = b.S.x; Sz = b.S.z;
        events.push({ t, kind: 'bounce', surf: s2, speed: b.vin });
        bounces++;
        y = gh + 1e-4;
        dense = 24;
        // a hop lower than a few millimetres is just the ball settling onto the grass
        const up = vx * nx + vy * ny + vz * nz;
        if (up < HOP_MIN || bounces > 10) {
          vx -= up * nx; vy -= up * ny; vz -= up * nz;
          mode = 'ground'; y = env.height(x, z); lastVy = vy;
        }
      }
    } else {
      // on the ground: sliding until the spin matches the speed, then rolling true
      const sl = env.slope(x, z);
      const gx = -sl.gx * G, gz = -sl.gz * G;          // pull down the slope (full g for sliding, 5/7 rolling)
      let sp = Math.hypot(vx, vz);
      const ux = vx - Sx, uz = vz - Sz, u = Math.hypot(ux, uz);
      const res = P.roll + (ROLLDRAG[s] || 0) * sp + (env.forceRoll ? 0 : fastDrag(s, sp));     // rolling resistance
      if (mode !== 'roll' && u > 0.03) {
        mode = 'slide';
        const fa = Gd.mu * G;                            // sliding friction on grass
        const kx = ux / u, kz = uz / u;
        vx += (gx - kx * fa) * dt; vz += (gz - kz * fa) * dt;
        Sx += kx * fa * 2.5 * dt; Sz += kz * fa * 2.5 * dt;
        // resistance still acts on a sliding ball, a little
        sp = Math.hypot(vx, vz); if (sp > 1e-6) { const d = Math.min(sp, res * 0.5 * dt); vx -= vx / sp * d; vz -= vz / sp * d; }
        const u2x = vx - Sx, u2z = vz - Sz;
        if (u2x * ux + u2z * uz <= 0) { mode = 'roll'; Sx = vx; Sz = vz; }
      } else {
        mode = 'roll';
        const ax = gx * 5 / 7, az = gz * 5 / 7, pull = Math.hypot(ax, az);
        if (sp < 0.012 && pull < P.roll * 1.15) { vx = 0; vz = 0; break; }
        let hx = sp > 1e-4 ? vx / sp : (pull > 0 ? ax / pull : 0), hz = sp > 1e-4 ? vz / sp : (pull > 0 ? az / pull : 0);
        vx += ax * dt; vz += az * dt;
        const sp2 = Math.hypot(vx, vz), d = res * dt;
        if (sp2 <= d) {
          // resistance can stop it, but never pushes it backwards
          if (pull < P.roll * 1.15) { vx = 0; vz = 0; Sx = 0; Sz = 0; break; }
          vx = ax * dt * 0.5; vz = az * dt * 0.5;
        } else { vx -= vx / sp2 * d; vz -= vz / sp2 * d; }
        void hx; void hz;
        Sx = vx; Sz = vz;
      }
      x += vx * dt; z += vz * dt;
      const gNew = env.height(x, z), vyG = (gNew - y) / dt;
      // over a crest the ground falls away faster than gravity can pull the ball down: it takes off
      if (Math.hypot(vx, vz) > 2 && i > 1 && gNew < y + lastVy * dt - 0.5 * G * dt * dt - 0.0015) {
        mode = 'air'; vy = lastVy; y = y + lastVy * dt; dense = 24;
      } else { y = gNew; lastVy = vyG; }
    }
    t += dt;
    if (dense > 0) { dense--; push(); } else if (i % 4 === 0) push();
  }
  y = env.height(x, z);
  pts.push({ x, y, z, t, sx: 0, sz: 0 });
  return { pts, end: { x, y, z }, result: env.surface(x, z) === 'water' ? 'water' : 'stop', events, plugged };
}

// The hole: 4.25 in (108 mm) across, 4 in deep, and a flagstick an inch across when it is in.
// The ball's centre is tracked here; it is held up by the green, by the rim edge (it can pivot over it, ride the lip
// round or be thrown off line) and by the cup's wall. A ball whose centre drops well below the rim is in.
// A ball over the hole with nothing under it just falls, which is what makes fast putts hop the hole and slow ones drop.
const CUP_DEPTH = 0.102, POLE_R = 0.0125;
function cupStep(st, cup, flagIn, dt, events, t, env, settling) {
  const csk = env.cupScale || 1, CRk = CUP_R * csk, RBk = R * csk;
  const n = 12, h = dt / n;
  let out = null;
  for (let k = 0; k < n; k++) {
    st.vy -= G * h;
    let cx = st.x - cup.x, cz = st.z - cup.z, rho = Math.hypot(cx, cz);
    let onGreen = false;
    // rolling resistance while something holds it up
    if (st.mode !== 'air' && st.mode !== 'cup') {
      const sp = Math.hypot(st.vx, st.vz), d = (SURF.green.roll + ROLLDRAG.green * sp) * h;
      if (sp <= d) { st.vx = 0; st.vz = 0; } else { st.vx -= st.vx / sp * d; st.vz -= st.vz / sp * d; }
    }
    st.x += st.vx * h; st.y += st.vy * h; st.z += st.vz * h;
    cx = st.x - cup.x; cz = st.z - cup.z; rho = Math.hypot(cx, cz);
    const ux = rho > 1e-7 ? cx / rho : 1, uz = rho > 1e-7 ? cz / rho : 0;
    const gy = env.height(st.x, st.z);
    // the green around the hole
    if (rho >= CRk && st.y <= gy) {
      st.y = gy; onGreen = true;
      if (st.vy < -0.6) { st.vy = -st.vy * 0.3; st.mode = 'air'; events.push({ t, kind: 'bounce', surf: 'green', speed: -st.vy / 0.3 }); }
      else { st.vy = 0; st.mode = 'roll'; st.Sx = st.vx; st.Sz = st.vz; }
    } else if (rho < CRk && st.mode !== 'cup') st.mode = 'cup';
    // the rim edge, a circle at the top of the hole
    const cy = st.y + RBk, pr = rho - CRk, dy = cy - cup.y, dist = Math.hypot(pr, dy);
    if (dist < RBk && dist > 1e-7 && !(onGreen && pr > 0)) {
      const nr = pr / dist, ny = dy / dist;
      const push = RBk - dist;
      st.x += ux * nr * push; st.z += uz * nr * push; st.y += ny * push;
      const vr = st.vx * ux + st.vz * uz, vn = vr * nr + st.vy * ny;
      if (vn < 0) {
        const e = -vn > 0.6 ? 0.1 : 0;
        if (-vn > 0.25 && !settling) events.push({ t, kind: 'rim', surf: 'green', speed: -vn });
        const j = -(1 + e) * vn;
        st.vx += ux * nr * j; st.vz += uz * nr * j; st.vy += ny * j;
        // friction on the edge: a ball with topspin climbs the far lip (this is what spits out firm putts),
        // keeping its angular momentum about the contact like any rolling impact
        const tr = ny, ty = -nr;                          // up the edge, in the radial-vertical plane
        const vrN = st.vx * ux + st.vz * uz, vt = vrN * tr + st.vy * ty;
        const Sr = st.Sx * ux + st.Sz * uz, slip = vt - Sr;
        const dvt = Math.abs(slip) * (2 / 7) <= 0.3 * j ? -(2 / 7) * slip : -Math.sign(slip) * 0.3 * j;
        st.vx += ux * tr * dvt; st.vz += uz * tr * dvt; st.vy += ty * dvt;
        const nSr = Sr + (dvt * -2.5);
        st.Sx += ux * (nSr - Sr); st.Sz += uz * (nSr - Sr);
        // rubbing on the lip costs a little speed
        st.vx *= 1 - 0.6 * h; st.vz *= 1 - 0.6 * h;
      }
    }
    // the wall of the cup
    if (cy < cup.y && rho > CRk - RBk) {
      const vr = st.vx * ux + st.vz * uz;
      st.x = cup.x + ux * (CRk - RBk); st.z = cup.z + uz * (CRk - RBk);
      if (vr > 0) { st.vx -= ux * vr * 1.3; st.vz -= uz * vr * 1.3; st.vx *= 0.8; st.vz *= 0.8; }
    }
    // the flagstick
    if (flagIn && st.y < cup.y + 2.13) {
      const rr = POLE_R + RBk;
      if (rho < rr) {
        const vr = st.vx * ux + st.vz * uz;
        st.x = cup.x + ux * rr; st.z = cup.z + uz * rr;
        if (vr < 0) {
          if (vr < -0.15 && !settling) events.push({ t, kind: 'pin', surf: 'pin', speed: -vr });
          st.vx -= ux * vr * 1.15; st.vz -= uz * vr * 1.15;      // the stick gives and soaks up most of the hit
          st.vx *= 0.7; st.vz *= 0.7; st.vy = Math.min(st.vy, 0);
        }
      }
    }
    // the bottom
    if (st.y < cup.y - CUP_DEPTH) {
      st.y = cup.y - CUP_DEPTH;
      if (st.vy < -0.4 && !settling) events.push({ t, kind: 'cup', surf: 'green', speed: -st.vy });
      st.vy = Math.abs(st.vy) * 0.12; st.vx *= 0.4; st.vz *= 0.4;
    }
    if (!settling && cy < cup.y - 0.5 * RBk && rho < CRk) out = 'holed';
    // wedged between the flagstick and the edge with part of it below the surface: that counts as holed (Rule 13.2c)
    if (!settling && flagIn && rho < POLE_R + RBk + 0.004 && st.y < cup.y - 0.004 && Math.hypot(st.vx, st.vz) < 0.2) out = 'holed';
  }
  if (out) {
    if (!events.some(e => e.kind === 'drop')) events.push({ t, kind: 'drop', surf: 'green', speed: Math.hypot(st.vx, st.vz) });
    return out;
  }
  if (st.mode === 'roll' && Math.hypot(st.vx, st.vz) < 0.008) {
    // at rest beside the hole (or hanging on the lip)
    return 'rest';
  }
  return null;
}

// Putts start rolling at once
export function putt(speed, heading, start, env) {
  const vx = speed * Math.sin(heading), vz = -speed * Math.cos(heading);
  return bounceRoll({ land: { ...start }, vel: { x: vx, y: 0, z: vz }, back: 0 }, Object.assign({}, env, { forceRoll: true }));
}

// A launch pad: a ball that comes to rest in one is fired toward its target (the green), and the rest of the
// path is added to the roll so the shot plays on in one go. Returns the joined roll, or null when no pad fires.
export function padLaunch(r, env) {
  if (!env.pads || !env.pads.length || !r || r.result !== 'stop' || !r.end) return null;
  const e = r.end, pad = env.pads.find(p => Math.hypot(e.x - p.x, e.z - p.z) < p.r);
  if (!pad) return null;
  const start = { x: e.x, y: (env.height(e.x, e.z) || e.y || 0) + 0.05, z: e.z };
  const dx = pad.tx - start.x, dd = -(pad.tz - start.z), dist = Math.hypot(dx, dd), dir = Math.atan2(dx, dd) * 180 / Math.PI;
  const shoot = sp => flight({ speed: sp, launch: 44, back: 6500, dir, curve: 0 }, start, 0, { ...env, gust: null });
  const along = f => ((f.land.x - start.x) * dx + -(f.land.z - start.z) * dd) / Math.max(1, dist);
  let lo = 8, hi = 90;
  for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (along(shoot(m)) < dist * 0.98) lo = m; else hi = m; }
  const f2 = shoot((lo + hi) / 2);
  const r2 = f2.out ? { pts: [], end: f2.land, result: 'ob', events: [] } : bounceRoll(f2, env);
  const pts = r.pts || [], t0 = (pts.length ? pts[pts.length - 1].t : 0) + 0.7;
  const hold = { ...e, t: t0 - 0.05 };
  const tF = f2.t || 0;
  return {
    ...r2,
    pts: pts.concat([hold], f2.pts.map(p => ({ x: p.x, y: p.y, z: p.z, t: t0 + p.t })), (r2.pts || []).map(p => ({ ...p, t: t0 + tF + p.t }))),
    events: (r.events || []).concat([{ kind: 'pad', pad: pad.kind, t: t0 }], (f2.rockT || []).map(t => ({ kind: 'rock', t: t0 + t, speed: 8 })), (r2.events || []).map(ev => ({ ...ev, t: t0 + tF + ev.t }))),
    launched: pad.kind, padT: t0
  };
}
