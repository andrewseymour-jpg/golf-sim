// The white-tailed deer that graze at the edge of the woods, built the way the moose is: one continuous body with a
// deep chest, a slim waist and a round rump; long slender legs on two bones each, the front knee (the wrist joint)
// and the hind hock jointed the way a deer's are, with a muscled thigh and forearm above and a thin cannon bone and a
// small pointed split hoof below; a slim neck, a tapered head with a black nose, a white muzzle band, chin and eye
// rings, big moving ears, a white throat patch and a broad tail that is brown on top and white underneath. Some are
// bucks with forward-curving antlers. Matt and faceted to match the course. Model units are metres; local -z is
// forward, y is up. Scenery only: it walks slowly round its patch with its feet planted (driven by how far it has
// really moved), stops to graze with its nose in the grass, lifts its head to look round, flicks its ears and tail,
// and now and then raises the white flag of its tail.
import * as THREE from '../vendor/three.module.min.js';
import { toon } from './look.js?v=415efc387b';
import { paintMat, sweep, radii, vnoise, C } from './propkit.js?v=f1f5322a4e';

const mats = {};
const solid = c => mats[c] || (mats[c] = toon(c, 0, {}));
const tc = new THREE.Color();
const COAT = C('#a8703f'), BACK = C('#7a5232'), WHITE = C('#f1ece2'), LEGC = C('#9a6a40'), DARK = C('#3a2a1f');

// legs: where each joins the body (x, y, z), the two bone lengths (to the knee or hock, then to the ground), front or
// hind, and its beat in the walk (left hind, left fore, right hind, right fore)
const LEGS = [
  { name: 'LH', x: -0.1, y: 0.86, z: 0.44, l1: 0.47, l2: 0.43, front: false, ph: 0.0 },
  { name: 'LF', x: -0.1, y: 0.83, z: -0.42, l1: 0.46, l2: 0.385, front: true, ph: 0.25 },
  { name: 'RH', x: 0.1, y: 0.86, z: 0.44, l1: 0.47, l2: 0.43, front: false, ph: 0.5 },
  { name: 'RF', x: 0.1, y: 0.83, z: -0.42, l1: 0.46, l2: 0.385, front: true, ph: 0.75 }
];
const STRIDE = 0.56, DUTY = 0.64, LIFT = 0.12;
// running: a bounding gallop, hind feet landing just apart, then the fore feet, then a long moment in the air
const RUN = { stride: 2.1, duty: 0.3, lift: 0.26, ph: { LH: 0.0, RH: 0.07, LF: 0.42, RF: 0.5 } };

function M(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }
const fur = paintMat('deer', { flat: true });
const jitter = (p, k) => (vnoise(p.x * 7.1, p.y * 7.3, p.z * 6.7) - 0.5) * k;
const sat = x => Math.min(1, Math.max(0, x));

// the coat: warm tan, darker along the back, white under the belly and between the hind legs
function coatCol(p, n) {
  tc.copy(COAT).lerp(BACK, sat(n.y * 1.3 - 0.35) * 0.7);
  tc.lerp(WHITE, sat(-n.y * 2.2 - 1.15) * 0.95);
  return tc.offsetHSL(0, 0, jitter(p, 0.05)).clone();
}

// one antler: a main beam that sweeps back, out and then forward over the face, with tines standing up off it.
// Built for the right side (x outward); the left is mirrored
function antlerGeo(points) {
  const beam = [[0, 0, 0], [0.06, 0.1, 0.04], [0.15, 0.2, 0.02], [0.2, 0.26, -0.08], [0.18, 0.3, -0.2], [0.1, 0.31, -0.28]];
  const parts = [sweep(beam, t => [0.028 - 0.016 * t, 0.028 - 0.016 * t], () => C('#d8ccb0'), { uniform: true, seg: 5, steps: 10, capLen: 0.3 })];
  const crv = new THREE.CatmullRomCurve3(beam.map(p => new THREE.Vector3(...p)));
  [[0.08, 0.06, 0.22], [0.42, 0.13, 0.2], [0.68, 0.11, 0.16], [0.86, 0.07, 0.12]].slice(0, points).forEach(([t, len, lean]) => {
    const b = crv.getPoint(t), top = [b.x - 0.02, b.y + len * 2.2 * (1 - lean), b.z + lean * 0.08];
    parts.push(sweep([[b.x, b.y, b.z], [(b.x + top[0]) / 2, (b.y + top[1]) / 2, (b.z + top[2]) / 2], top], s => [0.016 - 0.011 * s, 0.016 - 0.011 * s], () => C('#e2d8c0'), { uniform: true, seg: 4, steps: 4, capLen: 0.4 }));
  });
  return parts;
}

export function buildDeer(opts = {}) {
  const buck = !!opts.buck;
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  // the trunk, rump to chest: a round rump, a level back that rises a little to the withers, a slim waist tucked up
  // under the belly and a deep chest
  const trunk = sweep([[0, 0.9, 0.62], [0, 0.93, 0.44], [0, 0.9, 0.15], [0, 0.9, -0.15], [0, 0.95, -0.4], [0, 0.93, -0.55]],
    radii([[0.13, 0.15], [0.17, 0.2], [0.15, 0.17], [0.16, 0.19], [0.16, 0.23], [0.12, 0.17]]), coatCol,
    { uniform: true, seg: 10, steps: 16, capLen: 0.5,
      squash: (t, a) => { const dn = -Math.cos(a); return 1 + (dn > 0 ? dn * (0.22 * Math.exp(-((t - 0.78) ** 2) / 0.02) - 0.12 * Math.exp(-((t - 0.42) ** 2) / 0.02)) : 0); } });
  body.add(M(trunk, fur));
  // the tail: broad and flat, brown on top and white underneath, on a joint so it can flick and stand up as a flag
  const tail = new THREE.Group(); tail.position.set(0, 0.98, 0.66); body.add(tail);
  { const tg = new THREE.IcosahedronGeometry(1, 1); tg.scale(0.065, 0.025, 0.14); tg.translate(0, 0, 0.12);
    const p = tg.attributes.position, cols = []; for (let i = 0; i < p.count; i++) { const c = p.getY(i) > 0.004 ? C('#8a5a33') : WHITE; cols.push(c.r, c.g, c.b); }
    tg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); tail.add(M(tg, fur)); }
  // the white of the rump that the raised tail shows
  { const rg = new THREE.IcosahedronGeometry(1, 1); rg.scale(0.09, 0.1, 0.05); const r = M(rg, solid('#f1ece2'), 0, 0.88, 0.66); body.add(r); }

  // legs: shoulder or hip, then the knee (front) or hock (hind), then the hoof
  const legs = [];
  for (const L of LEGS) {
    const hip = new THREE.Group(); hip.position.set(L.x, L.y, L.z); g.add(hip);   // in the deer's own frame, so the body's bob never drags a planted foot
    const upCol = (p, n) => tc.copy(COAT).lerp(LEGC, sat(-p.y * 2.5 - 0.3)).lerp(WHITE, sat((L.x > 0 ? -n.x : n.x) * 1.5 - 0.7) * sat(-p.y * 3 - 0.3) * 0.8).offsetHSL(0, 0, jitter(p, 0.04)).clone();
    // a hind leg: the big ham of the thigh coming out of the rump, narrowing to the slim gaskin and the point of the hock
    // a front leg: the shoulder and a muscled forearm narrowing to the knee
    const up = L.front
      ? sweep([[0, 0.08, 0.02], [0, -0.06, 0.0], [0, -L.l1 * 0.5, 0.01], [0, -L.l1 * 0.86, 0.0], [0, -L.l1, 0]], radii([[0.08, 0.12], [0.065, 0.085], [0.042, 0.05], [0.03, 0.034], [0.034, 0.036]]), upCol, { uniform: true, seg: 7, steps: 10, capLen: 0.3 })
      : sweep([[0, 0.1, -0.02], [0, -0.06, -0.05], [0, -L.l1 * 0.42, -0.045], [0, -L.l1 * 0.8, 0.0], [0, -L.l1, 0.012]], radii([[0.09, 0.15], [0.085, 0.14], [0.05, 0.075], [0.026, 0.042], [0.03, 0.046]]), upCol, { uniform: true, seg: 7, steps: 10, capLen: 0.3 });
    hip.add(M(up, fur));
    const knee = new THREE.Group(); knee.position.set(0, -L.l1, 0); hip.add(knee);
    // the joint itself: a knobbly knee in front, the point of the hock sticking out behind
    { const jg = new THREE.IcosahedronGeometry(1, 1); jg.scale(0.033, 0.036, L.front ? 0.036 : 0.042); knee.add(M(jg, solid('#8a5e38'), 0, 0, L.front ? -0.004 : 0.012)); }
    const lowCol = p => tc.copy(LEGC).lerp(C('#c7a582'), sat(-p.y * 3 - 0.5) * 0.5).offsetHSL(0, 0, jitter(p, 0.03)).clone();
    const lo = sweep([[0, 0.01, 0], [0, -L.l2 * 0.4, 0.0], [0, -L.l2 * 0.82, 0.0], [0, -L.l2 + 0.06, -0.005]], radii([[0.026, 0.03], [0.019, 0.022], [0.018, 0.021], [0.022, 0.026]]), lowCol, { uniform: true, seg: 6, steps: 8, capLen: 0.3 });
    knee.add(M(lo, fur));
    // the hoof: two small pointed dark toes, and the dewclaws just above them at the back
    // It turns at the fetlock, where the leg ends, with a short pastern joining the two, so the toes stay on the leg
    // as they fold back in a stride (turning about the ground point swung them off the end of the leg)
    const FET = 0.06, foot = new THREE.Group(); foot.position.set(0, -L.l2, 0); knee.add(foot);   // the point on the ground
    const hoof = new THREE.Group(); hoof.position.set(0, -L.l2 + FET, 0); knee.add(hoof);
    { const pg = new THREE.CylinderGeometry(0.021, 0.019, 0.06, 7); hoof.add(M(pg, solid('#7a5434'), 0, -0.022, -0.004)); hoof.add(M(new THREE.SphereGeometry(0.022, 7, 5), solid('#7a5434'), 0, 0, -0.004)); }
    for (const sx of [-1, 1]) { const tg = new THREE.ConeGeometry(0.016, 0.06, 4); tg.rotateX(-1.15); const t = M(tg, solid('#211812'), sx * 0.011, 0.022 - FET, -0.018); hoof.add(t); }
    for (const sx of [-1, 1]) hoof.add(M(new THREE.IcosahedronGeometry(0.009, 0), solid('#211812'), sx * 0.014, 0.075 - FET, 0.022));
    legs.push({ L, hip, knee, hoof: foot, fet: hoof });
  }

  // the neck: slim, rising up and forward from the chest; the head sits on its end
  const neck = new THREE.Group(); neck.position.set(0, 0.92, -0.52); body.add(neck);
  const nkCol = (p, n) => { tc.copy(COAT).lerp(BACK, sat(n.z * 0.4 + n.y * 0.8 - 0.3) * 0.5);
    const th = Math.exp(-((p.y - 0.36) ** 2) / 0.004) * sat(-n.z * 1.4 - 0.2);   // the white throat patch, just under the jaw
    return tc.lerp(WHITE, sat(th * 1.6)).offsetHSL(0, 0, jitter(p, 0.04)).clone(); };
  const nk = sweep([[0, -0.08, 0.1], [0, 0.08, 0.0], [0, 0.31, -0.11], [0, 0.52, -0.19]], radii([[0.12, 0.18], [0.095, 0.135], [0.072, 0.092], [0.06, 0.075]]), nkCol, { uniform: true, seg: 8, steps: 10, capLen: 0.4 });
  neck.add(M(nk, fur));
  const head = new THREE.Group(); head.position.set(0, 0.53, -0.2); neck.add(head);
  // the head: a broad forehead tapering to a long narrow muzzle; the nose black, a white band behind it and a white chin
  const headCol = (p, n) => {
    tc.copy(COAT).lerp(BACK, sat(n.y * 1.2 - 0.2) * 0.4 * sat((p.z + 0.25) * 4));   // a darker forehead
    const band = Math.exp(-((p.z + 0.17) ** 2) / 0.0012) * sat(1 - Math.abs(n.y) * 0.4);   // the pale band round the muzzle
    tc.lerp(WHITE, sat(band * 1.1) * 0.9);
    if (p.y < -0.04 && n.y < -0.2) tc.lerp(WHITE, 0.9);   // the chin
    if (p.z < -0.225) tc.copy(DARK).lerp(C('#14100d'), 0.5);   // the nose
    return tc.offsetHSL(0, 0, jitter(p, 0.04)).clone();
  };
  const hd = sweep([[0, 0.03, 0.06], [0, 0.03, -0.02], [0, -0.0, -0.12], [0, -0.03, -0.2], [0, -0.045, -0.25]],
    radii([[0.065, 0.07], [0.072, 0.075], [0.05, 0.058], [0.036, 0.046], [0.03, 0.036]]), headCol, { uniform: true, seg: 8, steps: 12, capLen: 0.45 });
  head.add(M(hd, fur));
  { const jaw = sweep([[0, -0.04, -0.02], [0, -0.06, -0.12], [0, -0.065, -0.2]], radii([[0.04, 0.03], [0.03, 0.022], [0.022, 0.016]]), (p, n) => tc.copy(WHITE).lerp(COAT, sat(n.y + 0.4) * 0.6).clone(), { uniform: true, seg: 6, steps: 6, capLen: 0.5 }); head.add(M(jaw, fur)); }
  for (const sx of [-1, 1]) {
    { const ring = M(new THREE.IcosahedronGeometry(1, 0), solid('#f4efe6'), sx * 0.052, 0.035, -0.04); ring.scale.set(0.014, 0.026, 0.03); head.add(ring); }   // the white ring round the eye
    head.add(M(new THREE.IcosahedronGeometry(0.018, 1), solid('#0b0806'), sx * 0.062, 0.035, -0.042));                           // eye
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.006, 5, 4), new THREE.MeshBasicMaterial({ color: '#fff8ea' })); gl.position.set(sx * 0.074, 0.044, -0.052); head.add(gl);   // its glint
  }
  // big ears, wide and rounded, pale inside, on joints so they turn and flick
  const ears = [];
  for (const sx of [-1, 1]) {
    const ear = new THREE.Group(); ear.position.set(sx * 0.05, 0.08, 0.05); head.add(ear);
    const eg = new THREE.IcosahedronGeometry(1, 1); eg.scale(0.05, 0.1, 0.018); eg.translate(0, 0.085, 0);
    const p = eg.attributes.position, cols = []; for (let i = 0; i < p.count; i++) { const c = p.getZ(i) < -0.004 ? C('#d9c3a8') : C('#8f633c'); cols.push(c.r, c.g, c.b); }
    eg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const em = M(eg, fur); em.rotation.set(-0.15, -sx * 0.35, -sx * 0.95); ear.add(em);
    ears.push(ear);
  }
  if (buck) {
    const am = fur;
    for (const sx of [-1, 1]) for (const geo of antlerGeo(4)) { const m = M(geo, am, sx * 0.03, 0.08, 0.02); m.scale.set(sx * 1.05, 1.0, 1.05); m.rotation.x = -0.25; head.add(m); }
  }

  g.userData = { body, legs, neck, head, ears, tail, buck, st: { dist: 0, walk: 0, t: Math.random() * 50, earT: [1.2, 2.5], earK: [0, 0], tailT: 2, tailK: 0, flag: 0, flagT: 8 + Math.random() * 20,
    ny: 0, np: 0, hp: 0, low: 0, seed: Math.random() * 10 } };
  animateDeer(g, 0, { moved: 0, moving: false, graze: false, look: 0 });
  return g;
}

// two-bone reach for one leg, in its plane: hip at (y0, z0), foot wanted at (fy, fz). The front knee bends with the
// hoof folding back under it as the foot lifts; the hind hock points back
function reach(leg, fy, fz, hipY) {
  const { L } = leg; leg.hip.position.y = hipY; const dy = fy - hipY, dz = fz - L.z, D = Math.min(L.l1 + L.l2 - 0.002, Math.max(0.2, Math.hypot(dy, dz)));
  const a = Math.atan2(-dz, -dy), b = Math.acos(Math.min(1, Math.max(-1, (L.l1 * L.l1 + D * D - L.l2 * L.l2) / (2 * L.l1 * D))));
  const k = Math.PI - Math.acos(Math.min(1, Math.max(-1, (L.l1 * L.l1 + L.l2 * L.l2 - D * D) / (2 * L.l1 * L.l2))));
  const t1 = L.front ? a + b : a - b, t2 = L.front ? -k : k;
  leg.hip.rotation.x = t1; leg.knee.rotation.x = t2;
  return t1 + t2;
}

// place the feet for a point in the walk: ph is how far through the stride (0..1), w how much it is walking, bob how
// far the body rides up, low how far the shoulders drop to graze
function poseLegs(g, ph, w, ground, bob, low, run) {
  const duty = run ? RUN.duty : DUTY, A = duty * (run ? RUN.stride : STRIDE), lift = run ? RUN.lift : LIFT;
  g.userData.legs.forEach((leg, i) => {
    const L = leg.L, u = ((ph - (run ? RUN.ph[L.name] : L.ph)) % 1 + 1) % 1;
    let z, y, flex = 0;
    if (u < duty) { const s = u / duty; z = -A / 2 + A * s; y = 0; }                  // planted: slides back under the body exactly as far as the body moves
    else { const s = (u - duty) / (1 - duty), e = s * s * (3 - 2 * s); z = A / 2 - A * e; y = lift * (L.front ? 1.2 : 0.9) * Math.sin(Math.PI * s); flex = Math.sin(Math.PI * s); }
    const fz = L.z + z * w + (L.front ? -0.03 : 0.1) * (1 - w), fy = (ground[i] || 0) + y * w;
    const ang = reach(leg, fy, fz, L.y + bob - (L.front ? low : low * 0.25));
    leg.fet.rotation.x = -ang + flex * w * (L.front ? 1.1 : -0.5);   // flat on the ground when planted, curled up as it swings forward
  });
}

// one frame of life. o: { moved (model metres walked this frame), moving, graze, look (yaw to look at, or null),
// alarm (true while something has startled it: head up, ears forward, the white flag up), ground[4] }
export function animateDeer(g, dt, o) {
  const u = g.userData, st = u.st; st.t += dt;
  const walking = !!o.moving;
  st.walk += ((walking ? 1 : 0) - st.walk) * Math.min(1, dt * (walking ? 3 : 2.4));
  st.dist += o.moved || 0;
  const run = !!o.run; st.run = (st.run || 0) + ((run ? 1 : 0) - (st.run || 0)) * Math.min(1, dt * 6);
  if (run !== !!st.wasRun) { st.dist = 0; st.wasRun = run; }
  const ph = st.dist / (run ? RUN.stride : STRIDE);
  // grazing, the shoulders sink a little and the back tips forward so the nose reaches the grass
  const lowT = o.graze && !walking ? 1 : 0; st.low += (lowT - st.low) * Math.min(1, dt * 1.5);
  const low = st.low * 0.07;
  // running, the body rises through each bound and rocks nose-up as the hind legs push, nose-down as the fore land
  const rb = st.run * st.walk, bob = st.walk * (1 - rb) * 0.012 * Math.cos(ph * Math.PI * 4) + rb * 0.11 * Math.max(0, Math.sin((ph - 0.08) * Math.PI * 2));
  // the back tips forward about the hips (so the rump stays over the hind legs)
  const pit = -Math.atan2(low * 0.75, 0.86) + st.walk * (1 - rb) * 0.008 * Math.sin(ph * Math.PI * 4 + 0.6) + rb * 0.11 * Math.sin((ph - 0.2) * Math.PI * 2), pc = Math.cos(pit), ps = Math.sin(pit);
  u.body.rotation.x = pit; u.body.position.set(0, 0.86 - (0.86 * pc - 0.44 * ps) + bob, 0.44 - (0.86 * ps + 0.44 * pc));
  u.body.rotation.z = st.walk * 0.02 * Math.sin(ph * Math.PI * 2);
  poseLegs(g, ph, st.walk, o.ground || [0, 0, 0, 0], bob, low, run);
  // where the head goes: carried up and nodding as it walks, down in the grass to graze, up and turning to look round
  let ny, np, hp;
  if (walking && run) { ny = 0; np = -0.5 + 0.1 * Math.sin(ph * Math.PI * 2); hp = 0.25; }
  else if (o.alarm) { ny = 0; np = 0.25; hp = 0.15; }
  else if (o.look != null) { ny = Math.max(-1.2, Math.min(1.2, o.look)); np = 0.05; hp = 0.1; }
  else if (walking) { ny = 0; np = -0.15 + 0.04 * Math.sin(ph * Math.PI * 4 - 0.5); hp = 0.05 + 0.04 * Math.sin(ph * Math.PI * 4); }
  else if (o.graze) { ny = 0.15 * Math.sin(st.t * 0.35 + st.seed); np = -2.35; hp = 0.7 + 0.06 * Math.sin(st.t * 6); }
  else { ny = 0.5 * Math.sin(st.t * 0.4 + st.seed); np = 0.05; hp = 0.08; }
  const kp = Math.min(1, dt * (o.alarm ? 6 : o.look != null ? 3 : 1.8));
  st.ny += (ny - st.ny) * kp; st.np += (np - st.np) * kp; st.hp += (hp - st.hp) * kp;
  u.neck.rotation.set(st.np, st.ny * 0.6, 0, 'YXZ'); u.head.rotation.set(st.hp, st.ny * 0.4, 0, 'YXZ');
  // ears: turning now and then, a quick flick, and both pricked forward and up when it is startled
  u.ears.forEach((e, i) => {
    st.earT[i] -= dt; if (st.earT[i] < 0) { st.earT[i] = 1.2 + 3.5 * Math.abs(Math.sin(st.t * 3.1 + i * 7 + st.seed)); st.earK[i] = 1; }
    st.earK[i] = Math.max(0, st.earK[i] - dt * 4);
    const f = Math.sin(st.earK[i] * Math.PI * 2) * st.earK[i], al = o.alarm ? 1 : 0, sx = i ? 1 : -1;
    e.rotation.set(0.3 * Math.sin(st.t * 0.6 + i * 2) * (1 - al) - 0.2 * al, sx * (0.4 * Math.sin(st.t * 0.45 + i) * (1 - al)), sx * (f * 0.5 + 0.35 * al));
  });
  // the tail: a flick now and then, and the white flag raised when it is startled (and once in a while for no reason)
  st.tailT -= dt; if (st.tailT < 0) { st.tailT = 1 + 3 * Math.abs(Math.sin(st.t * 1.7 + st.seed)); st.tailK = 1; }
  st.tailK = Math.max(0, st.tailK - dt * 3);
  st.flagT -= dt; if (st.flagT < 0) { st.flagT = 20 + 25 * Math.abs(Math.sin(st.t + st.seed)); st.flagHold = 2.5; }
  st.flagHold = Math.max(0, (st.flagHold || 0) - dt);
  const flagT = o.alarm || st.flagHold > 0 ? 1 : 0; st.flag += (flagT - st.flag) * Math.min(1, dt * 5);
  u.tail.rotation.set(1.15 - st.flag * 2.35 + st.walk * 0.08 * Math.sin(ph * Math.PI * 2), Math.sin(st.tailK * Math.PI * 3) * st.tailK * 0.6 * (1 - st.flag), 0);
}
export const DEER_LEGS = LEGS;
