// The bull moose that wanders across holes on Margaree Bluffs, built from scratch: one continuous body with the tall
// shoulder hump, a sloping back and slim hindquarters, long jointed legs on split hooves, a long drooping nose with
// an overhanging lip, big moving ears, a beard (the bell) under the throat and wide cupped palmate antlers.
// Matt and faceted to match the course. Model units are metres before scaling; local -z is forward, y is up.
// It walks with a four-beat walk whose feet stay planted (they are driven by how far it has really moved), bobs its
// head, flicks its ears and tail, stops to browse and look round, and turns and huffs when a ball hits it.
import * as THREE from '../vendor/three.module.min.js';
import { toon } from './look.js?v=415efc387b';
import { paintMat, sweep, radii, vnoise, C } from './propkit.js?v=f1f5322a4e';

const mats = {};
const solid = c => mats[c] || (mats[c] = toon(c, 0, {}));
const tc = new THREE.Color();
const BLACK = C('#2a1e17'), COAT = C('#3e2c21'), HUMP = C('#6e4d35'), GREY = C('#b0a08c'), PALE = C('#857160');

// its hit shape (spheres along the body, the head and the antlers) is MOOSE_PARTS in course.js: keep the two matched

// legs: where each joins the body (x, y, z), the two bone lengths, front or hind, and its beat in the walk
const LEGS = [
  { name: 'LH', x: -0.22, y: 1.4, z: 0.85, l1: 0.72, l2: 0.72, front: false, ph: 0.0 },
  { name: 'LF', x: -0.22, y: 1.36, z: -0.68, l1: 0.68, l2: 0.71, front: true, ph: 0.25 },
  { name: 'RH', x: 0.22, y: 1.4, z: 0.85, l1: 0.72, l2: 0.72, front: false, ph: 0.5 },
  { name: 'RF', x: 0.22, y: 1.36, z: -0.68, l1: 0.68, l2: 0.71, front: true, ph: 0.75 }
];
const STRIDE = 0.97, DUTY = 0.62, LIFT = 0.18;

function M(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }
const fur = paintMat('moose', { flat: true });
const jitter = (p, k) => (vnoise(p.x * 5.1, p.y * 5.3, p.z * 4.7) - 0.5) * k;

// the body's coat: near-black, the hump and top of the neck warmer brown, a little variation facet to facet
function coatCol(p, n) {
  tc.copy(COAT).lerp(BLACK, Math.max(0, -n.y) * 0.6);
  const hump = Math.max(0, n.y + 0.1) * Math.min(1, Math.max(0, (-p.z - 0.05) * 1.6)) * Math.min(1, Math.max(0, (p.y - 1.75) * 2.5));
  tc.lerp(HUMP, Math.min(0.85, hump));
  return tc.offsetHSL(0, 0, jitter(p, 0.06)).clone();
}

// the palm of one antler: a broad flat blade with tines round its outer rim and a brow palm in front, cupped upward.
// Built in its own frame: x outward from the skull, -z forward, y up.
function palmGeo() {
  const sh = new THREE.Shape(), R = 0.44, cx = 0.3, cy = -0.06;
  sh.moveTo(0, -0.05); sh.lineTo(0, 0.05); sh.lineTo(0.07, 0.12);
  sh.lineTo(0.06, 0.3); sh.lineTo(0.12, 0.2); sh.lineTo(0.16, 0.33); sh.lineTo(0.22, 0.24);   // the brow tines
  const n = 7, a0 = 1.15, a1 = -1.35, dA = (a1 - a0) / n;
  for (let i = 0; i <= n; i++) {
    const a = a0 + i * dA; sh.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.95);
    if (i < n) { const am = a + dA / 2, L = 0.08 + 0.04 * Math.sin(i * 1.7 + 0.5) + (i > 1 && i < 5 ? 0.03 : 0); sh.lineTo(cx + Math.cos(am) * (R + L), cy + Math.sin(am) * (R + L) * 0.95); }
  }
  sh.lineTo(0.14, -0.22); sh.lineTo(0.03, -0.12);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, curveSegments: 1 });
  g.translate(0, 0, -0.0225); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setY(i, y + 0.25 * x * x + 1.1 * (z + 0.05) * (z + 0.05) - 0.04 * x);   // rises outward and cups at the front and back edges
  }
  g.computeVertexNormals();
  return g;
}

export function buildMoose() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  // the trunk, rump to chest: slim hindquarters, a sloping back up to the tall hump over the shoulders, a deep chest
  const trunk = sweep([[0, 1.52, 1.25], [0, 1.55, 0.98], [0, 1.53, 0.5], [0, 1.57, 0.0], [0, 1.66, -0.42], [0, 1.66, -0.76], [0, 1.55, -1.05]],
    radii([[0.27, 0.3], [0.38, 0.42], [0.44, 0.44], [0.48, 0.5], [0.5, 0.58], [0.44, 0.58], [0.3, 0.4]]),
    coatCol, { uniform: true, seg: 10, steps: 18, capLen: 0.5,
      squash: (t, a) => { const up = Math.cos(a);
        return 1 + (up > 0 ? up * 0.5 * Math.exp(-((t - 0.74) ** 2) / 0.025) : -up * (0.16 * Math.exp(-((t - 0.84) ** 2) / 0.015) + 0.2 * Math.exp(-((t - 0.12) ** 2) / 0.008) - 0.12 * Math.exp(-((t - 0.36) ** 2) / 0.015))); } });
  { const p = trunk.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)); p.setY(i, v.y + jitter(v, 0.05)); p.setX(i, v.x + jitter(v.clone().multiplyScalar(1.3), 0.04)); } }
  body.add(M(trunk, fur));
  // a short tail
  const tail = new THREE.Group(); tail.position.set(0, 1.72, 1.32); body.add(tail);
  { const tg = new THREE.ConeGeometry(0.07, 0.24, 5); tg.translate(0, -0.12, 0); const tm = M(tg, solid('#2a1e17')); tm.rotation.x = -0.35; tail.add(tm); }

  // legs: hip or shoulder joint, then knee or hock, then the hoof
  const legs = [];
  for (const L of LEGS) {
    const hip = new THREE.Group(); hip.position.set(L.x, L.y, L.z); g.add(hip);   // in the moose's own frame, so the body's bob never drags a planted foot
    const legCol = (p, n) => tc.copy(COAT).lerp(PALE, Math.min(1, Math.max(0, (-p.y - L.l1 * 0.55) * 4))).offsetHSL(0, 0, jitter(p, 0.04)).clone();
    const up = L.front
      ? sweep([[-L.x * 0.2, 0.1, 0.0], [-L.x * 0.08, -0.12, 0.01], [0, -L.l1 * 0.55, 0.0], [0, -L.l1, 0]], radii([[0.19, 0.24], [0.16, 0.2], [0.09, 0.105], [0.085, 0.098]]), legCol, { uniform: true, seg: 8, steps: 10, capLen: 0.3 })
      : sweep([[-L.x * 0.2, 0.12, -0.04], [-L.x * 0.08, -0.12, 0.01], [0, -L.l1 * 0.55, 0.07], [0, -L.l1, 0.02]], radii([[0.25, 0.31], [0.21, 0.27], [0.11, 0.14], [0.08, 0.1]]), legCol, { uniform: true, seg: 8, steps: 10, capLen: 0.3 });
    hip.add(M(up, fur));
    const knee = new THREE.Group(); knee.position.set(0, -L.l1, 0); hip.add(knee);
    const lowCol = (p) => tc.copy(PALE).lerp(GREY, Math.min(1, Math.max(0, -p.y * 2))).offsetHSL(0, 0, jitter(p, 0.04)).clone();
    const lo = sweep([[0, 0.06, L.front ? 0 : 0.03], [0, -0.05, L.front ? -0.005 : 0.025], [0, -L.l2 * 0.45, 0.005], [0, -L.l2 * 0.8, 0.0], [0, -L.l2 + 0.13, -0.015]], radii([[0.085, 0.098], [0.075, 0.09], [0.05, 0.056], [0.06, 0.066], [0.05, 0.055]]), lowCol, { uniform: true, seg: 6, steps: 10, capLen: 0.3 });
    knee.add(M(lo, fur));
    // the split hoof: two dark toes with a gap between them
    const hoof = new THREE.Group(); hoof.position.set(0, -L.l2, 0); knee.add(hoof);   // at the very end of the leg, where it meets the ground
    for (const sx of [-1, 1]) { const tg = new THREE.CylinderGeometry(0.022, 0.036, 0.08, 5); tg.scale(1, 1, 1.4); const t = M(tg, solid('#1d1510'), sx * 0.027, 0.04, -0.03); t.rotation.x = -0.12; hoof.add(t); }
    hoof.add(M(new THREE.IcosahedronGeometry(0.022, 0), solid('#1d1510'), 0, 0.1, 0.035));   // dewclaw
    legs.push({ L, hip, knee, hoof, fy: 0 });
  }

  // the neck: short and thick, carrying the hump forward; the head hangs from its end
  const neck = new THREE.Group(); neck.position.set(0, 1.72, -0.85); body.add(neck);
  const nk = sweep([[0, 0.02, 0.38], [0, 0.08, 0.05], [0, 0.02, -0.28], [0, -0.06, -0.5]], radii([[0.4, 0.52], [0.36, 0.48], [0.29, 0.4], [0.24, 0.32]]),
    (p, n) => coatCol({ x: p.x, y: p.y + 1.72, z: p.z - 0.85 }, n), { uniform: true, seg: 10, steps: 10, capLen: 0.4, squash: (t, a) => 1 + Math.max(0, Math.cos(a)) * 0.1 * (1 - t) });
  neck.add(M(nk, fur));
  // the bell: a beard of skin and hair hanging from the throat
  const bell = new THREE.Group(); bell.position.set(0, -0.24, -0.42); neck.add(bell);
  { const sh = new THREE.Shape(); sh.moveTo(-0.07, 0.02); sh.lineTo(0.06, 0.02); sh.lineTo(0.035, -0.14); sh.lineTo(0.05, -0.27); sh.lineTo(0.02, -0.36); sh.lineTo(-0.015, -0.31); sh.lineTo(-0.01, -0.2); sh.lineTo(-0.035, -0.08);
    const bg = new THREE.ExtrudeGeometry(sh, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 1, curveSegments: 1 });
    bg.translate(0, 0, -0.0225); bg.rotateY(Math.PI / 2);   // thin from side to side, long from the throat down
    const bp = bg.attributes.position; for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); bp.setX(i, bp.getX(i) * (1 - Math.min(0.6, -y * 1.4))); }
    bell.add(M(bg, solid('#21170f'))); }

  const head = new THREE.Group(); head.position.set(0, -0.06, -0.5); neck.add(head);
  // the head: long, dropping to a big bulbous muzzle
  const headCol = (p, n) => tc.copy(COAT).lerp(C('#4a3628'), Math.max(0, -p.z - 0.45) * 1.4).lerp(BLACK, Math.max(0, -n.y) * 0.4).offsetHSL(0, 0, jitter(p, 0.05)).clone();
  // a long, heavy muzzle that gets deeper and squarer to the end, with a humped nose bridge, and the soft upper lip
  // hanging over a smaller lower jaw
  const box = (t, a) => { const k = Math.min(1, Math.max(0, (t - 0.3) * 2.5)), sq = 1 / Math.pow(Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))), 0.55); return 1 + (sq - 1) * k; };
  const hd = sweep([[0, 0.1, 0.14], [0, 0.07, -0.1], [0, 0.0, -0.36], [0, -0.07, -0.58], [0, -0.15, -0.76], [0, -0.2, -0.84]],
    radii([[0.19, 0.22], [0.18, 0.21], [0.13, 0.19], [0.14, 0.215], [0.15, 0.225], [0.14, 0.2]]), headCol, { uniform: true, seg: 8, steps: 14, capLen: 0.45, squash: box });
  head.add(M(hd, fur));
  { const jaw = sweep([[0, -0.17, -0.26], [0, -0.24, -0.5], [0, -0.29, -0.68]], radii([[0.11, 0.08], [0.09, 0.07], [0.075, 0.055]]), headCol, { uniform: true, seg: 6, steps: 6, capLen: 0.5 }); head.add(M(jaw, fur)); }
  for (const sx of [-1, 1]) {
    const no = M(new THREE.IcosahedronGeometry(1, 0), solid('#0d0907'), sx * 0.145, -0.2, -0.82); no.scale.set(0.022, 0.06, 0.035); no.rotation.set(0.5, 0, sx * 0.45); head.add(no);   // a big comma-shaped nostril on the side of the muzzle
    head.add(M(new THREE.IcosahedronGeometry(0.036, 1), solid('#0b0806'), sx * 0.155, 0.04, -0.2));                           // eye
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.011, 5, 4), new THREE.MeshBasicMaterial({ color: '#fff8ea' })); gl.position.set(sx * 0.178, 0.055, -0.222); head.add(gl);   // its glint
    { const br = M(new THREE.IcosahedronGeometry(1, 0), solid('#3e2c21'), sx * 0.13, 0.085, -0.2); br.scale.set(0.05, 0.03, 0.06); head.add(br); }   // brow over the eye
  }
  // big ears, on joints so they can turn and flick
  const ears = [];
  for (const sx of [-1, 1]) {
    const ear = new THREE.Group(); ear.position.set(sx * 0.15, 0.06, 0.25); head.add(ear);
    const eg = new THREE.IcosahedronGeometry(1, 1); eg.scale(0.09, 0.25, 0.04); eg.translate(0, 0.22, 0);
    const em = M(eg, solid('#3b2b20')); em.rotation.set(-0.5, sx * 0.3, -sx * 1.4); ear.add(em);
    ears.push(ear);
  }
  // the antlers: a short beam from the skull, then the broad cupped palm
  const antM = solid('#c9c1ab'), palm = palmGeo();
  for (const sx of [-1, 1]) {
    const bg = new THREE.CylinderGeometry(0.05, 0.065, 0.24, 6); bg.rotateZ(Math.PI / 2);
    const bm = M(bg, antM, sx * 0.2, 0.22, 0.02); bm.rotation.z = -sx * 0.25; head.add(bm);
    { const bg = new THREE.CylinderGeometry(0.075, 0.085, 0.07, 7); bg.rotateZ(Math.PI / 2); const bu = M(bg, solid('#8a7658'), sx * 0.13, 0.205, 0.02); bu.rotation.z = -sx * 0.25; head.add(bu); }   // the burr: a knobbly collar where the antler grows from the skull
    const pm = M(palm, antM, sx * 0.3, 0.26, 0.04); pm.scale.x = sx; pm.rotation.set(0.05, sx * 0.12, sx * 0.42); pm.receiveShadow = false; head.add(pm);
  }
  // the huff: a few puffs of breath at the nose, shown when a ball hits it
  const puffs = new THREE.Group(); puffs.position.set(0, -0.2, -0.95); head.add(puffs);
  const pmat = new THREE.MeshBasicMaterial({ color: '#f4f2ee', transparent: true, opacity: 0, depthWrite: false });
  for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), pmat); p.userData.dir = [Math.sin(i * 2.3) * 0.5, -0.3 + (i % 2) * 0.2, -1]; puffs.add(p); }
  puffs.visible = false;

  g.userData = { body, legs, neck, head, bell, ears, tail, puffs, pmat, st: { dist: 0, walk: 0, t: Math.random() * 50, earT: [1.5, 3], earK: [0, 0], tailT: 2, tailK: 0, huff: 9, yaw: null,
    ny: 0, np: 0, hp: 0, seed: Math.random() * 10 } };
  poseLegs(g, 0, 0, [0, 0, 0, 0]);
  return g;
}

// two-bone reach for one leg, in its plane: hip at (y0, z0), foot wanted at (fy, fz). A front leg's knee bends
// forward as the foot lifts, a hind leg's hock points back
function reach(leg, fy, fz, bob) {
  const { L } = leg; leg.hip.position.y = L.y + bob; const dy = fy - L.y - bob, dz = fz - L.z, D = Math.min(L.l1 + L.l2 - 0.005, Math.max(0.3, Math.hypot(dy, dz)));
  const a = Math.atan2(-dz, -dy), b = Math.acos(Math.min(1, Math.max(-1, (L.l1 * L.l1 + D * D - L.l2 * L.l2) / (2 * L.l1 * D))));
  const k = Math.PI - Math.acos(Math.min(1, Math.max(-1, (L.l1 * L.l1 + L.l2 * L.l2 - D * D) / (2 * L.l1 * L.l2))));
  const t1 = L.front ? a + b : a - b, t2 = L.front ? -k : k;
  leg.hip.rotation.x = t1; leg.knee.rotation.x = t2;
  return t1 + t2;
}

// place the feet for a point in the walk: ph is how far through the stride (0..1), w how much it is walking,
// ground[] how far each foot's ground sits above the body's own ground (model units)
function poseLegs(g, ph, w, ground, bob = 0) {
  const A = DUTY * STRIDE;
  g.userData.legs.forEach((leg, i) => {
    const L = leg.L, u = ((ph - L.ph) % 1 + 1) % 1;
    let z, y, flex = 0;
    if (u < DUTY) { const s = u / DUTY; z = -A / 2 + A * s; y = 0; }                  // planted: slides back under the body exactly as far as the body moves
    else { const s = (u - DUTY) / (1 - DUTY), e = s * s * (3 - 2 * s); z = A / 2 - A * e; y = LIFT * (L.front ? 1.15 : 0.9) * Math.sin(Math.PI * s); flex = Math.sin(Math.PI * s); }
    const fz = L.z + z * w, fy = (ground[i] || 0) + y * w;
    const ang = reach(leg, fy, fz, bob);
    leg.hoof.rotation.x = -ang + flex * w * (L.front ? 0.9 : -0.6);   // flat on the ground when planted, curled up as it swings forward
  });
}

// one frame of life. o: { moved (model units walked this frame), moving, turning, graze, look (yaw to look at, or
// null), hit (true on the frame a ball hits it), ground[4] }
export function animateMoose(g, dt, o) {
  const u = g.userData, st = u.st; st.t += dt;
  const walking = o.moving || o.turning;
  st.walk += ((walking ? 1 : 0) - st.walk) * Math.min(1, dt * (walking ? 3 : 2.2));
  st.dist += o.moved + (o.turning ? dt * 0.45 : 0);
  const ph = st.dist / STRIDE;
  // the body rides up and down a little with each step, and rolls as the weight moves side to side
  u.body.position.y = st.walk * 0.025 * Math.cos(ph * Math.PI * 4);
  poseLegs(g, ph, st.walk, o.ground || [0, 0, 0, 0], u.body.position.y);
  u.body.rotation.z = st.walk * 0.025 * Math.sin(ph * Math.PI * 2);
  u.body.rotation.x = st.walk * 0.012 * Math.sin(ph * Math.PI * 4 + 0.6);
  // where the head goes: low and nodding as it walks, down to browse, up and turning to look round, or at the ball
  if (o.hit) { st.huff = 0; st.earK = [1, 1]; }
  st.huff += dt;
  let ny, np, hp;
  if (o.look != null) { ny = Math.max(-1.1, Math.min(1.1, o.look)); np = 0.0; hp = 0.0; }
  else if (walking) { ny = 0; np = -0.2 + 0.05 * Math.sin(ph * Math.PI * 4 - 0.5); hp = -0.05 + 0.05 * Math.sin(ph * Math.PI * 4); }
  else if (o.graze) { ny = 0.12 * Math.sin(st.t * 0.3 + st.seed); np = -1.0; hp = -0.45 + 0.04 * Math.sin(st.t * 5.5); }
  else { ny = 0.45 * Math.sin(st.t * 0.33 + st.seed) * Math.min(1, Math.abs(Math.sin(st.t * 0.11 + st.seed)) * 2); np = -0.1; hp = -0.04 + 0.05 * Math.sin(st.t * 0.5); }
  const toss = st.huff < 1.4 ? Math.sin(st.huff * 9) * Math.exp(-st.huff * 3) * 0.35 : 0;
  const kp = Math.min(1, dt * (o.look != null ? 4 : 1.6));
  st.ny += (ny - st.ny) * kp; st.np += (np - st.np) * kp; st.hp += (hp - st.hp) * kp;
  u.neck.rotation.set(st.np, st.ny * 0.6, 0, 'YXZ'); u.head.rotation.set(st.hp - toss, st.ny * 0.4, 0, 'YXZ');
  // the huff: breath puffs out of the nose and fades
  if (st.huff < 1.3) {
    const k = st.huff / 1.3; u.puffs.visible = true; u.pmat.opacity = 0.75 * (1 - k) * Math.min(1, st.huff * 8);
    u.puffs.children.forEach((p, i) => { const d = p.userData.dir, s = 0.6 + k * 2.4, r = k * 0.55 * (0.7 + i * 0.12); p.position.set(d[0] * r, d[1] * r, d[2] * r); p.scale.setScalar(s); });
  } else u.puffs.visible = false;
  u.bell.rotation.x = 0.12 * Math.sin(ph * Math.PI * 4 + 1) * st.walk + 0.05 * Math.sin(st.t * 1.3) - st.np * 0.6 - st.hp * 0.5;   // the bell hangs and swings
  // ears: turning now and then, a quick flick, and both pricked forward when it is startled
  u.ears.forEach((e, i) => {
    st.earT[i] -= dt; if (st.earT[i] < 0) { st.earT[i] = 1.5 + 4 * Math.abs(Math.sin(st.t * 3.1 + i * 7 + st.seed)); st.earK[i] = 1; }
    st.earK[i] = Math.max(0, st.earK[i] - dt * 3.5);
    const f = Math.sin(st.earK[i] * Math.PI * 2) * st.earK[i], alert = st.huff < 4 ? 1 : 0, sx = i ? 1 : -1;
    e.rotation.set(0.25 * Math.sin(st.t * 0.6 + i * 2) * (1 - alert) - 0.3 * alert, sx * (0.35 * Math.sin(st.t * 0.4 + i) * (1 - alert)), sx * f * 0.5);
  });
  // the tail: a flick now and then, more while walking
  st.tailT -= dt; if (st.tailT < 0) { st.tailT = 1.2 + 3 * Math.abs(Math.sin(st.t * 1.7 + st.seed)); st.tailK = 1; }
  st.tailK = Math.max(0, st.tailK - dt * 2.5);
  u.tail.rotation.set(-0.15 + st.walk * 0.1 * Math.sin(ph * Math.PI * 2), Math.sin(st.tailK * Math.PI * 3) * st.tailK * 0.7, 0);
}
export const MOOSE_LEGS = LEGS;
