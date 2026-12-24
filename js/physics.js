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
  tee:     { e: 0.38, keep: 0.62, roll: 1.2 },
  fairway: { e: 0.36, keep: 0.62, roll: 1.25 },
  fringe:  { e: 0.30, keep: 0.55, roll: 1.0 },
  green:   { e: 0.28, keep: 0.62, roll: 0.55 },
  rough:   { e: 0.22, keep: 0.42, roll: 3.2 },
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
  const k = { soft: { keep: 0.8, roll: 1.25, e: 0.85 }, normal: { keep: 1, roll: 1, e: 1 }, firm: { keep: 1.16, roll: 0.82, e: 1.12 } }[firm] || { keep: 1, roll: 1, e: 1 };
  for (const name of Object.keys(BASE_SURF)) {
    const b = BASE_SURF[name], s = SURF[name];
    const ground = ['tee', 'fairway', 'fringe', 'green', 'rough'].includes(name);
    s.keep = ground ? Math.min(0.9, b.keep * k.keep) : b.keep;
    s.e = ground ? Math.min(0.6, b.e * k.e) : b.e;
    s.roll = ground && name !== 'green' ? b.roll * k.roll : b.roll;
  }
  SURF.green.roll = GREEN_ROLL[greens] || GREEN_ROLL.medium;
  SURF.fringe.roll = BASE_SURF.fringe.roll * (SURF.green.roll / GREEN_ROLL.medium) * (firm === 'firm' ? 0.9 : firm === 'soft' ? 1.15 : 1);
}
export const greenRoll = () => SURF.green.roll;

const rpmToRad = rpm => rpm * 2 * Math.PI / 60;

// Lift and drag for a dimpled ball, from the spin ratio S = r*w/v
function coeffs(v, w) {
  const S = v > 0.5 ? (R * w) / v : 0;
  const cl = Math.min(0.34, 0.5 * Math.pow(S, 0.4));
  const cd = 0.225 + 0.22 * Math.min(S, 0.5);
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
  let t = 0, apex = y, treeHits = 0, treeCool = 0;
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
    // trees knock the ball down
    if (env.tree && i % 2 === 0 && treeCool <= 0) {
      const tr = env.tree(x, y, z);
      if (tr) {
        const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
        const keep = 0.18 + 0.25 * h, sp = Math.hypot(vx, vy, vz);
        const ang = (h - 0.5) * 2.6;
        const nx = Math.cos(ang) * vx - Math.sin(ang) * vz, nz = Math.sin(ang) * vx + Math.cos(ang) * vz;
        vx = -nx * keep * 0.6; vz = -nz * keep * 0.6; vy = Math.min(vy, 0) * 0.3 - sp * 0.02;
        w *= 0.3; treeHits++; treeCool = 30;
      }
    }
    treeCool--;
    if (i % 4 === 3) pts.push({ x, y, z, t });
    const gh = env.height(x, z);
    if (y <= gh && vy < 0) {
      y = gh;
      pts.push({ x, y, z, t });
      return { pts, land: { x, y, z }, vel: { x: vx, y: vy, z: vz }, spin: w * 60 / (2 * Math.PI), back: treeHits ? 0 : back * Math.exp(-t / 22), t, apex: apex - start.y, treeHits };
    }
    if (!env.inBounds(x, z) && y < gh + 40) {
      return { pts, land: { x, y, z }, vel: { x: vx, y: vy, z: vz }, out: true, t, apex: apex - start.y };
    }
  }
  return { pts, land: { x, y, z }, vel: { x: vx, y: vy, z: vz }, t, apex: apex - start.y };
}

// After landing: bounces then roll, until the ball stops, finds water, the cup or leaves the course.
// env: { height(x,z), surface(x,z), slope(x,z) -> {gx,gz}, inBounds(x,z), cup: {x,z} | null }
export function bounceRoll(f, env) {
  const pts = [];
  let { x, y, z } = f.land;
  let vx = f.vel.x, vy = f.vel.y, vz = f.vel.z;
  let back = f.back || 0;
  const dt = 1 / 120;
  let t = 0, bounces = 0, rolling = !!env.forceRoll;
  for (let i = 0; i < 120 * 40; i++) {
    const s = env.surface(x, z);
    if (s === 'water') return { pts, end: { x, y: env.height(x, z), z }, result: 'water' };
    if (!env.inBounds(x, z)) return { pts, end: { x, y, z }, result: 'ob' };
    const P = SURF[s] || SURF.rough;
    if (!rolling) {
      // airborne hop
      vy -= G * dt;
      x += vx * dt; y += vy * dt; z += vz * dt;
      const gh = env.height(x, z);
      if (y <= gh) {
        y = gh;
        const hv = Math.hypot(vx, vz);
        const angle = Math.atan2(-vy, hv || 1e-6);
        // steeper landings and backspin take more speed off
        let keep = P.keep * (1 - 0.35 * Math.sin(angle));
        if (s === 'green' || s === 'fringe') keep -= Math.min(0.35, back / 30000) * Math.sin(angle);
        keep = Math.max(0, keep);
        vx *= keep; vz *= keep;
        vy = -vy * P.e;
        back *= 0.5;
        bounces++;
        if (vy < 0.6 || bounces > 6) { rolling = true; vy = 0; }
      }
    } else {
      const sp = Math.hypot(vx, vz);
      const sl = env.slope(x, z);
      // gravity along the slope (rolling sphere: 5/7 g)
      const gx = -sl.gx * G * 5 / 7, gz = -sl.gz * G * 5 / 7;
      if (sp < 0.02) {
        if (Math.hypot(gx, gz) < P.roll * 0.9) break;    // friction holds it on the slope
      }
      const dec = P.roll;
      const nx = sp > 0 ? vx / sp : 0, nz = sp > 0 ? vz / sp : 0;
      vx += (gx - nx * dec) * dt; vz += (gz - nz * dec) * dt;
      if (sp > 0 && vx * nx + vz * nz < 0 && Math.hypot(gx, gz) < dec) { vx = 0; vz = 0; }
      x += vx * dt; z += vz * dt;
      y = env.height(x, z);
      if (env.cup && s === 'green') {
        const d = Math.hypot(x - env.cup.x, z - env.cup.z);
        const spd = Math.hypot(vx, vz);
        if (d < CUP_R + 0.012 && spd < 1.6) return { pts: pts.concat([{ x: env.cup.x, y: y - 0.06, z: env.cup.z, t }]), end: { x: env.cup.x, y, z: env.cup.z }, result: 'holed' };
      }
    }
    t += dt;
    if (i % 3 === 0) pts.push({ x, y, z, t });
  }
  y = env.height(x, z);
  pts.push({ x, y, z, t });
  return { pts, end: { x, y, z }, result: env.surface(x, z) === 'water' ? 'water' : 'stop' };
}

// Putts start rolling at once
export function putt(speed, heading, start, env) {
  const vx = speed * Math.sin(heading), vz = -speed * Math.cos(heading);
  return bounceRoll({ land: { ...start }, vel: { x: vx, y: 0, z: vz }, back: 0 }, Object.assign({}, env, { forceRoll: true }));
}
