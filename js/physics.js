// Ball flight, bounce and roll. World units are metres and seconds.
// Axes: +x is right of the target line, +y is up, -z is forward (toward the target).

export const G = 9.81;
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
  green:   { e: 0.28, keep: 0.62, roll: 0.55 },
  first:   { e: 0.3, keep: 0.55, roll: 2.3 },
  rough:   { e: 0.22, keep: 0.42, roll: 3.2 },
  native:  { e: 0.15, keep: 0.3, roll: 5.5 },
  sand:    { e: 0.06, keep: 0.12, roll: 9.0 },
  path:    { e: 0.5, keep: 0.75, roll: 0.9 },
  water:   { e: 0, keep: 0, roll: 99 },
  ob:      { e: 0.2, keep: 0.4, roll: 3.2 }
};
const BASE_SURF = JSON.parse(JSON.stringify(SURF));

// Course conditions. firm: 'soft' | 'normal' | 'firm' (how much the ball bounces and runs out)
// greens: 'slow' | 'medium' | 'fast' (about 8, 10 and 12 on the stimpmeter)
export const GREEN_ROLL = { slow: 0.72, medium: 0.55, fast: 0.42 };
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
export function flight(shot, start, heading, env) {
  const la = shot.launch * Math.PI / 180, az = heading + (shot.dir || 0) * Math.PI / 180;
  const fx = Math.sin(az), fz = -Math.cos(az);          // horizontal unit vector of travel
  let vx = shot.speed * Math.cos(la) * fx, vz = shot.speed * Math.cos(la) * fz, vy = shot.speed * Math.sin(la);
  let x = start.x, y = start.y, z = start.z;
  const back = shot.back || 0, side = shot.side || 0;
  let w = rpmToRad(Math.hypot(back, side));
  const tilt = Math.atan2(side, back);
  const dt = 1 / 240;
  const pts = [{ x, y, z, t: 0 }];
  let t = 0, apex = y, treeHits = 0, treeCool = 0, treeT = null, rockT = null;
  const wx0 = env.wind ? env.wind.x || 0 : 0, wz0 = env.wind ? env.wind.z || 0 : 0;
  for (let i = 0; i < 240 * 20; i++) {
    // air speed: the ball's speed through the moving air
    const wk = wx0 || wz0 ? Math.min(1, Math.max(0.6, 0.6 + 0.4 * (y - start.y) / 12)) : 0;
    const rx = vx - wx0 * wk, ry = vy, rz = vz - wz0 * wk;
    const v = Math.hypot(rx, ry, rz);
    const { cl, cd } = coeffs(v, w);
    const q = 0.5 * RHO * AREA * v * v / M;
    // Spin axis: backspin axis = cross(travel, up) = (-dz, 0, dx); side spin (+ = curves right) tilts it toward -up
    const hl = Math.hypot(rx, rz) || 1, dx = rx / hl, dz = rz / hl;
    const ax_ = -dz * Math.cos(tilt), ay_ = -Math.sin(tilt), az_ = dx * Math.cos(tilt);
    // lift direction = axis x v, normalised
    let lx = ay_ * rz - az_ * ry, ly = az_ * rx - ax_ * rz, lz = ax_ * ry - ay_ * rx;
    const ll = Math.hypot(lx, ly, lz) || 1;
    lx /= ll; ly /= ll; lz /= ll;
    const ax = -q * cd * rx / (v || 1) + q * cl * lx;
    const ay = -G - q * cd * ry / (v || 1) + q * cl * ly;
    const az2 = -q * cd * rz / (v || 1) + q * cl * lz;
    vx += ax * dt; vy += ay * dt; vz += az2 * dt;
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
      const rk = env.rock(x, y, z);
      if (rk) {
        const vn = vx * rk.nx + vy * rk.ny + vz * rk.nz;
        if (vn < 0) {
          const e = 0.55, tx = vx - vn * rk.nx, ty = vy - vn * rk.ny, tz = vz - vn * rk.nz;
          vx = tx * 0.8 - e * vn * rk.nx; vy = ty * 0.8 - e * vn * rk.ny; vz = tz * 0.8 - e * vn * rk.nz; w *= 0.5;
          (rockT || (rockT = [])).push(t); treeHits++;
        }
        x += rk.nx * 0.03; y += rk.ny * 0.03; z += rk.nz * 0.03;
      }
    }
    if (i % 4 === 3) pts.push({ x, y, z, t });
    const gh = env.height(x, z);
    if (y <= gh && vy < 0) {
      y = gh;
      pts.push({ x, y, z, t });
      return { pts, land: { x, y, z }, vel: { x: vx, y: vy, z: vz }, spin: w * 60 / (2 * Math.PI), back: treeHits ? 0 : back * Math.exp(-t / 22), t, apex: apex - start.y, treeHits, treeT, rockT };
    }
    if (!env.inBounds(x, z) && y < gh + 40) {
      return { pts, land: { x, y, z }, vel: { x: vx, y: vy, z: vz }, out: true, t, apex: apex - start.y };
    }
  }
  return { pts, land: { x, y, z }, vel: { x: vx, y: vy, z: vz }, t, apex: apex - start.y };
}

// ---------- the ground: how the ball bounces and rolls on each surface ----------
// e: bounce (normal restitution at low speed), v0: how fast the bounce dies with impact speed,
// mu: grip at impact (sliding friction), grip: how much backspin can bite, jit: how bumpy the ground is
export const GROUND = {
  tee:     { e: 0.6, v0: 30, mu: 1.0, grip: 0.33, jit: 0.02 },
  fairway: { e: 0.6, v0: 30, mu: 1.0, grip: 0.33, jit: 0.025 },
  fringe:  { e: 0.52, v0: 26, mu: 0.8, grip: 0.75, jit: 0.02 },
  green:   { e: 0.48, v0: 24, mu: 0.78, grip: 0.88,  jit: 0.0 },
  first:   { e: 0.5, v0: 24, mu: 1.0, grip: 0.3, jit: 0.06 },
  rough:   { e: 0.36, v0: 18, mu: 0.95, grip: 0.25, jit: 0.13 },
  native:  { e: 0.26, v0: 14, mu: 1.15, grip: 0.18, jit: 0.2 },
  sand:    { e: 0.06, v0: 10, mu: 1.1,  grip: 0.15, jit: 0.05, plug: 21 },
  path:    { e: 0.66, v0: 60, mu: 0.22, grip: 0.15, jit: 0.04, hard: true },
  ob:      { e: 0.36, v0: 18, mu: 0.8,  grip: 0.25, jit: 0.13 }
};
function pennerE(v) { const u = Math.min(v, 20.8); return Math.max(0.12, 0.51 - 0.0375 * u + 0.000903 * u * u); }
const BASE_GROUND = JSON.parse(JSON.stringify(GROUND));
export function setGroundFirmness(firm) {
  const k = { soft: { e: 0.8, mu: 1.25 }, normal: { e: 1, mu: 1 }, firm: { e: 1.15, mu: 0.82 } }[firm] || { e: 1, mu: 1 };
  for (const n of Object.keys(BASE_GROUND)) { const soft = ['tee', 'fairway', 'first', 'fringe', 'green', 'rough', 'native'].includes(n); GROUND[n].e = BASE_GROUND[n].e * (soft ? k.e : 1); GROUND[n].mu = BASE_GROUND[n].mu * (soft ? k.mu : 1); }
}
// a little random bump for each bounce; seeded so a replayed shot bounces the same
let bumpSeed = 1;
const bump = () => { bumpSeed = (bumpSeed * 16807) % 2147483647; return bumpSeed / 2147483647 - 0.5; };

// After landing: bounces then roll, until the ball stops, finds water, the cup or leaves the course.
// env: { height(x,z), surface(x,z), slope(x,z) -> {gx,gz}, inBounds(x,z), cup: {x,z} | null }
// Each bounce reflects off the real slope of the ground, so banks kick the ball, cart paths fire it on,
// steep landings stop quicker than shallow ones, and backspin bites on the greens.
export function bounceRoll(f, env) {
  const pts = [], events = [];
  let { x, y, z } = f.land;
  let vx = f.vel.x, vy = f.vel.y, vz = f.vel.z;
  bumpSeed = 1 + Math.abs(Math.round(x * 131 + z * 71)) % 100000;
  // backspin as a contact speed (m/s): w*R
  let wR = rpmToRad(f.back || 0) * R;
  const dt = 1 / 240;
  let t = 0, bounces = 0, rolling = !!env.forceRoll, plugged = false, skips = 0;
  if (rolling) wR = -Math.hypot(vx, vz) / Math.max(0.15, (GROUND[env.surface(x, z)] || GROUND.green).grip);      // a putt starts rolling true
  for (let i = 0; i < 240 * 40; i++) {
    const s = env.surface(x, z);
    if (s === 'water') {
      // a fast, flat ball can skip across water
      const sp = Math.hypot(vx, vy, vz), ang = sp > 0 ? Math.asin(Math.min(1, Math.abs(vy) / sp)) : 1;
      if (!rolling && vy < 0 && sp > 18 && ang < 0.16 && skips < 3) { vy = -vy * 0.35; vx *= 0.72; vz *= 0.72; skips++; events.push({ t, kind: 'skip', surf: 'water', speed: sp }); y = env.height(x, z) + 0.01; }
      else { events.push({ t, kind: 'splash', surf: 'water', speed: sp }); pts.push({ x, y: env.height(x, z), z, t }); return { pts, end: { x, y: env.height(x, z), z }, result: 'water', events }; }
    }
    if (!env.inBounds(x, z)) return { pts, end: { x, y, z }, result: 'ob', events };
    if (env.rock) {
      const rk = env.rock(x, y + 0.02, z);
      if (rk) {
        const vn = vx * rk.nx + vy * rk.ny + vz * rk.nz;
        if (vn < 0) {
          const e = 0.55, tx = vx - vn * rk.nx, ty = vy - vn * rk.ny, tz = vz - vn * rk.nz;
          vx = tx * 0.8 - e * vn * rk.nx; vy = ty * 0.8 - e * vn * rk.ny; vz = tz * 0.8 - e * vn * rk.nz;
          events.push({ t, kind: 'rock', surf: 'rock', speed: -vn });
          if (vy > 0.6) { rolling = false; }
          else vy = Math.max(0, vy);
        }
        x += rk.nx * 0.04; z += rk.nz * 0.04; if (!rolling) y += Math.max(0, rk.ny) * 0.04;
      }
    }
    const P = SURF[s] || SURF.rough, Gd = GROUND[s] || GROUND.rough;
    if (!rolling) {
      // in the air between bounces
      vy -= G * dt;
      x += vx * dt; y += vy * dt; z += vz * dt;
      const gh = env.height(x, z);
      if (y <= gh && vy < 0) {
        y = gh;
        const s2 = env.surface(x, z), Q = GROUND[s2] || GROUND.rough;
        if (s2 === 'water') continue;
        // ground normal from the slope, with a bump for rough ground
        const sl = env.slope(x, z);
        let nx = -sl.gx + bump() * Q.jit, ny = 1, nz = -sl.gz + bump() * Q.jit;
        const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
        const vn = vx * nx + vy * ny + vz * nz;           // negative: into the ground
        let tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz;
        const vt = Math.hypot(tx, ty, tz);
        events.push({ t, kind: 'bounce', surf: s2, speed: -vn });
        if (Q.plug && -vn > Q.plug) { plugged = true; pts.push({ x, y, z, t }); break; }
        // bounce: weaker the harder it lands. Turf follows Penner's measured curve for golf balls landing on
        // grass (about 0.5 when slow, falling to about 0.12 near 20 m/s); hard ground (paths) keeps more of it.
        const e = Q.hard ? Q.e / (1 + (-vn) / Q.v0) : Q.e * pennerE(-vn) / 0.51;
        // friction at impact: the contact point slides forward (speed + backspin); grip stops it
        const ux = vt > 1e-4 ? tx / vt : 0, uy = vt > 1e-4 ? ty / vt : 0, uz = vt > 1e-4 ? tz / vt : 0;
        const slip = vt + wR * Q.grip;
        const Jmax = Q.mu * (1 + e) * (-vn);
        // turf grabs the ball much harder than a rigid surface would
        const J = Math.sign(slip) * Math.min(Math.abs(slip) * 0.72, Jmax);
        const vt2 = vt - J;                               // may go below zero: the ball checks or spins back
        let wEff = wR * Q.grip - J * 1.1;
        if (wEff < -Math.abs(vt2)) wEff = -Math.abs(vt2);
        wR = wEff / Math.max(0.15, Q.grip);
        vx = ux * vt2 - e * vn * nx; vy = uy * vt2 - e * vn * ny; vz = uz * vt2 - e * vn * nz;
        bounces++;
        y = gh + 0.001;
        if (vy * ny < 0.7 || bounces > 8) { rolling = true; const gh2 = env.height(x, z); y = gh2; vy = 0; }
      }
    } else {
      const sp = Math.hypot(vx, vz);
      const sl = env.slope(x, z);
      // gravity along the slope (rolling sphere: 5/7 g)
      const gx = -sl.gx * G * 5 / 7, gz = -sl.gz * G * 5 / 7;
      const nxh = sp > 0 ? vx / sp : 0, nzh = sp > 0 ? vz / sp : 0;
      // leftover spin skids against the ground until the ball rolls true
      const skid = sp + wR * Gd.grip;
      let dec = P.roll;
      if (skid > 0.05) { const a = Math.min(skid / dt * 2 / 7, Gd.mu * G * 0.6); dec += a; wR -= 2.5 * a * dt / Math.max(0.15, Gd.grip); }
      else wR = -sp / Math.max(0.15, Gd.grip);
      if (sp < 0.02) {
        if (Math.hypot(gx, gz) < P.roll * 0.9) break;    // friction holds it on the slope
      }
      const before = sp;
      vx += (gx - nxh * dec) * dt; vz += (gz - nzh * dec) * dt;
      // friction only slows the ball; it never turns it around by itself
      if (before > 0 && vx * nxh + vz * nzh < 0 && Math.hypot(gx, gz) < P.roll && Math.abs(skid) <= 0.05) { vx = 0; vz = 0; }
      const ox = x, oz = z, oy = y;
      x += vx * dt; z += vz * dt;
      const ny2 = env.height(x, z);
      // over a crest or off a bank lip the ground falls away faster than the ball: it takes off
      const vyRoll = (ny2 - oy) / dt;
      if (sp > 4 && i > 2 && ny2 < oy - 0.004 && rollVy < vyRoll - 2.2) { rolling = false; vy = rollVy; y = oy + rollVy * dt; }
      else y = ny2;
      rollVy = vyRoll;
      void ox; void oz;
      if (env.cup && s === 'green') {
        const d = Math.hypot(x - env.cup.x, z - env.cup.z);
        const spd = Math.hypot(vx, vz);
        if (d < CUP_R + 0.012 && spd < 1.6) { events.push({ t, kind: 'cup', surf: 'green', speed: spd }); return { pts: pts.concat([{ x: env.cup.x, y: y - 0.06, z: env.cup.z, t }]), end: { x: env.cup.x, y, z: env.cup.z }, result: 'holed', events }; }
        // a firm putt over the edge of the hole can lip out and change line
        if (d < CUP_R + 0.03 && spd >= 1.6 && spd < 2.3) { const k = 0.6 * (2.3 - spd); const ax = (x - env.cup.x) / (d || 1), az = (z - env.cup.z) / (d || 1); vx += ax * k; vz += az * k; vx *= 0.85; vz *= 0.85; }
      }
    }
    t += dt;
    if (i % 6 === 0) pts.push({ x, y, z, t });
  }
  y = env.height(x, z);
  pts.push({ x, y, z, t });
  return { pts, end: { x, y, z }, result: env.surface(x, z) === 'water' ? 'water' : 'stop', events, plugged };
}
let rollVy = 0;

// Putts start rolling at once
export function putt(speed, heading, start, env) {
  const vx = speed * Math.sin(heading), vz = -speed * Math.cos(heading);
  return bounceRoll({ land: { ...start }, vel: { x: vx, y: 0, z: vz }, back: 0 }, Object.assign({}, env, { forceRoll: true }));
}
