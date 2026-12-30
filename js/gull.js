// A herring gull, built once and baked into a few vertex-coloured meshes: a smooth body that runs into the neck
// and head (one deformed sphere, so there's no seam), a silver-grey back and folded wings with black tips and white
// spots, a white tail, a yellow bill with a slight hook and a red spot, pink legs with webbed feet; and for flight,
// a body with the legs tucked and wings in two parts that bend at the wrist. Sizes are a real gull's, in metres:
// about 0.58 long and 0.33 tall standing.
import * as THREE from '../vendor/three.module.min.js';
import { merge } from './look.js?v=415efc387b';

const WHITE = '#f6f6f2', GREY = '#a6b0b8', DARK = '#26272b', BILL = '#efc23a', SPOT = '#d2442f', LEG = '#e6a8a0', EYE = '#f2e6a0';
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// The body is a tube swept along a curved spine from the tips of the folded wings, over the back and breast, up a
// short thick neck to a round head: one smooth surface, so there's no seam where the head meets the body.
// Each key: [z (forward), y (up), half-width, half-height, how far the belly hangs below the spine].
const SPINE = [
  [-0.300, 0.205, 0.004, 0.003, 0], [-0.255, 0.196, 0.022, 0.008, 0], [-0.200, 0.186, 0.042, 0.018, 0.004],
  [-0.140, 0.178, 0.066, 0.042, 0.012], [-0.070, 0.172, 0.082, 0.064, 0.016], [0.000, 0.172, 0.086, 0.072, 0.016],
  [0.060, 0.178, 0.080, 0.072, 0.012], [0.105, 0.198, 0.062, 0.062, 0.006], [0.135, 0.230, 0.044, 0.046, 0],
  [0.155, 0.260, 0.042, 0.044, 0], [0.181, 0.273, 0.040, 0.040, 0], [0.205, 0.273, 0.025, 0.027, 0], [0.214, 0.272, 0.004, 0.004, 0]];
function spineAt(t) {   // Catmull-Rom through the keys, t from 0 (tail) to 1 (face)
  const n = SPINE.length - 1, f = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(f), u = f - i;
  const P = k => SPINE[Math.max(0, Math.min(n, k))];
  const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2), out = [];
  for (let k = 0; k < 5; k++) out.push(0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u * u * u));
  return out;
}
// turn or dip the head: points forward of the base of the neck swing about it, the face the most
function headTurn(pose, lift) {
  const yaw = pose.headYaw || 0, dip = pose.headDip || 0, oz = 0.1, oy = 0.2 + lift;
  const tuck = pose.tuck ? 1 : 0;
  return (x, y, z) => {
    if (tuck) { const w = smooth(0.09, 0.16, z); y -= 0.042 * w; z += 0.012 * w; }   // in flight the neck pulls in
    if (!yaw && !dip) return [x, y, z];
    const w = smooth(0.08, 0.15, z), a = yaw * w, b = dip * w;
    let dz = z - oz, dy = y - oy;
    const dz2 = dz * Math.cos(b) + dy * Math.sin(b), dy2 = -dz * Math.sin(b) + dy * Math.cos(b); dz = dz2; dy = dy2;
    return [x * Math.cos(a) + dz * Math.sin(a), oy + dy, oz - x * Math.sin(a) + dz * Math.cos(a)];
  };
}
const mix = (c, hex, w) => { if (w <= 0) return; const o = new THREE.Color(hex); c.lerp(o, Math.min(1, w)); };
function bodyGeo(pose, legs) {
  const fly = !!pose.tuck;
  const lift = legs ? 0 : -0.07, turn = headTurn(pose, lift);
  const RINGS = 44, AROUND = 18, pos = [], col = [], c = new THREE.Color();
  const ring = [];
  for (let r = 0; r <= RINGS; r++) {
    const t = r / RINGS, [z, y, hw, hh, belly] = spineAt(t), row = [];
    for (let k = 0; k < AROUND; k++) {
      const ang = k / AROUND * Math.PI * 2, cx = Math.sin(ang), cy = Math.cos(ang);   // cy 1 = top
      const yy = y + lift + cy * hh - (cy < 0 ? -cy * belly : 0);
      const xx = cx * hw * (cy < 0 ? 1 - 0.12 * cy * cy : 1);
      const [X, Y, Z] = turn(xx, yy, z);
      // plumage: a silver-grey back and folded wings (down to a line along the side), black wingtips with white
      // spots crossing over the white tail, and white everywhere else
      c.set(WHITE);
      const wingLine = -0.25 + 0.3 * smooth(0.04, 0.11, z);   // the folded wing's lower edge, rising toward the shoulder
      const back = smooth(wingLine - 0.08, wingLine + 0.04, cy) * (1 - smooth(0.085, 0.11, z));
      mix(c, GREY, back);
      // a faint darker edge where the folded wing lies over the flank
      mix(c, '#8f99a2', 0.5 * Math.exp(-Math.pow((cy - wingLine) / 0.05, 2)) * (1 - smooth(0.06, 0.1, z)) * smooth(-0.2, -0.1, z));
      const tips = fly ? 0 : smooth(-0.135, -0.175, z) * smooth(-0.45, -0.1, cy);
      mix(c, DARK, tips);
      const spot = (Math.exp(-Math.pow((z + 0.228) / 0.011, 2)) + Math.exp(-Math.pow((z + 0.27) / 0.008, 2))) * smooth(-0.3, 0.1, cy);
      if (!fly) mix(c, WHITE, spot);
      if (fly) mix(c, WHITE, smooth(-0.17, -0.22, z));   // in flight the white tail shows
      const tail = smooth(-0.16, -0.2, z) * smooth(-0.2, -0.65, cy);   // the white tail shows beneath the tips
      mix(c, WHITE, tail * 0.9);
      row.push([X, Y, Z, c.r, c.g, c.b]);
    }
    ring.push(row);
  }
  const put = v => { pos.push(v[0], v[1], v[2]); col.push(v[3], v[4], v[5]); };
  for (let r = 0; r < RINGS; r++) for (let k = 0; k < AROUND; k++) {
    const a = ring[r][k], b = ring[r][(k + 1) % AROUND], cc = ring[r + 1][k], d = ring[r + 1][(k + 1) % AROUND];
    put(a); put(cc); put(b); put(b); put(cc); put(d);
  }
  // build indexed-like smooth normals by welding equal positions
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g = smoothNormals(g);
  return { g, lift, turn };
}
function smoothNormals(g) {
  g.computeVertexNormals();
  const P = g.attributes.position, N = g.attributes.normal, key = i => P.getX(i).toFixed(5) + ',' + P.getY(i).toFixed(5) + ',' + P.getZ(i).toFixed(5);
  const acc = new Map();
  for (let i = 0; i < P.count; i++) { const k = key(i); const v = acc.get(k) || [0, 0, 0]; v[0] += N.getX(i); v[1] += N.getY(i); v[2] += N.getZ(i); acc.set(k, v); }
  for (let i = 0; i < P.count; i++) { const v = acc.get(key(i)), l = Math.hypot(v[0], v[1], v[2]) || 1; N.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); }
  return g;
}
const M = (pos, rot, scl) => new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(rot), scl || new THREE.Vector3(1, 1, 1));
const NI = g => g.index ? g.toNonIndexed() : g;

function billAndEyes(b) {
  const T = (x, y, z) => { const [X, Y, Z] = b.turn(x, y + b.lift, z); return new THREE.Vector3(X, Y, Z); }, parts = [];
  // the bill: deep at the base, tapering, with the upper half curving down over the tip in a slight hook
  const bill = new THREE.CylinderGeometry(0.0045, 0.0105, 0.05, 8, 4); bill.rotateX(Math.PI / 2);
  const bp = bill.attributes.position;
  for (let i = 0; i < bp.count; i++) { const z = bp.getZ(i) + 0.025, y = bp.getY(i); bp.setY(i, y * 1.35 - 0.11 * z * z * 20 * 0.06 + (z > 0.04 ? -(z - 0.04) * 0.5 : 0)); }
  bill.translate(0, 0, 0.025);
  const bg = NI(bill), bpp = bg.attributes.position;
  for (let i = 0; i < bpp.count; i++) { const v = T(bpp.getX(i), bpp.getY(i) + 0.268, bpp.getZ(i) + 0.200); bpp.setXYZ(i, v.x, v.y, v.z); }
  parts.push({ g: bg, color: BILL });
  const spot = NI(new THREE.SphereGeometry(0.0058, 6, 4)); { const v = T(0, 0.262, 0.239); spot.translate(v.x, v.y, v.z); } parts.push({ g: spot, color: SPOT });
  for (const sx of [-1, 1]) {
    const e = NI(new THREE.SphereGeometry(0.0062, 7, 5)), p = T(sx * 0.029, 0.284, 0.19); e.translate(p.x, p.y, p.z); parts.push({ g: e, color: EYE });
    const pu = NI(new THREE.SphereGeometry(0.0034, 6, 4)), q = T(sx * 0.0325, 0.2845, 0.1915); pu.translate(q.x, q.y, q.z); parts.push({ g: pu, color: DARK });
  }
  return parts;
}
function legsAndFeet() {
  const parts = [];
  for (const sx of [-1, 1]) {
    const x = sx * 0.026, z = -0.005;
    // the bare leg below the feathers: a slim shank angled a little forward, with a small joint where it leaves
    // the belly feathers, then the foot
    const shin = NI(new THREE.CylinderGeometry(0.0052, 0.0068, 0.085, 8)); shin.rotateX(-0.12); shin.translate(x, 0.045, z + 0.004); parts.push({ g: shin, color: LEG });
    const joint = NI(new THREE.SphereGeometry(0.0078, 8, 6)); joint.scale(1, 1.3, 1); joint.translate(x, 0.088, z - 0.001); parts.push({ g: joint, color: LEG });
    const heel = NI(new THREE.SphereGeometry(0.0065, 8, 5)); heel.translate(x, 0.005, z + 0.008); parts.push({ g: heel, color: LEG });
    // a webbed foot: three toes fanned forward with the web between them, flat on the ground
    const web = new THREE.BufferGeometry(), wx = x, wz = z + 0.008, s = 0.05;
    const toes = [[-0.45 + sx * 0.06, s * 0.95], [sx * 0.06, s * 1.08], [0.45 + sx * 0.06, s * 0.95]].map(([a, l]) => [wx + Math.sin(a) * l, wz + Math.cos(a) * l]);
    const v = []; for (let k = 0; k < 2; k++) { const m = [(toes[k][0] + toes[k + 1][0]) / 2, (toes[k][1] + toes[k + 1][1]) / 2]; const inset = [wx + (m[0] - wx) * 0.78, wz + (m[1] - wz) * 0.78];
      v.push(wx, 0.0035, wz, toes[k][0], 0.0035, toes[k][1], inset[0], 0.0035, inset[1], wx, 0.0035, wz, inset[0], 0.0035, inset[1], toes[k + 1][0], 0.0035, toes[k + 1][1]); }
    web.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); parts.push({ g: web, color: '#dc9c94' });
    for (const [tx, tz] of toes) { const L = Math.hypot(tx - wx, tz - wz); const toe = NI(new THREE.CylinderGeometry(0.0024, 0.0042, L, 6)); toe.rotateX(Math.PI / 2); toe.rotateY(Math.atan2(tx - wx, tz - wz)); toe.translate((tx + wx) / 2, 0.0045, (tz + wz) / 2); parts.push({ g: toe, color: LEG }); }
  }
  return parts;
}
// A wing in two parts, the arm (shoulder to wrist) and the hand (wrist to tip), each a thin cambered aerofoil with
// a top and an underside. The arm is broad with a white trailing edge; the hand sweeps back to a point, grey
// turning black over the outer half, with white spots ("mirrors") near the tip.
function wingPart(sx, span, lead, trail, colorTop, colorBot) {
  const NS = 10, NC = 6, top = [], bot = [], c = new THREE.Color();
  for (let i = 0; i <= NS; i++) {
    const t = i / NS, l = lead(t), tr = trail(t), rt = [], rb = [];
    for (let j = 0; j <= NC; j++) {
      const u = j / NC, z = l + (tr - l) * u, th = Math.sin(Math.PI * Math.pow(u, 0.7)) * (1 - 0.65 * t);
      rt.push([sx * span * t, 0.011 * th, z, colorTop(t, u)]); rb.push([sx * span * t, 0.003 * th, z, colorBot(t, u)]);
    }
    top.push(rt); bot.push(rb);
  }
  const pos = [], col = [];
  const put = v => { pos.push(v[0], v[1], v[2]); c.set(v[3]); col.push(c.r, c.g, c.b); };
  for (const [G, flip] of [[top, sx > 0], [bot, sx < 0]]) for (let i = 0; i < NS; i++) for (let j = 0; j < NC; j++) {
    const a = G[i][j], b = G[i + 1][j], d = G[i][j + 1], e = G[i + 1][j + 1];
    if (flip) { put(a); put(d); put(b); put(b); put(d); put(e); } else { put(a); put(b); put(d); put(b); put(e); put(d); }
  }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return smoothNormals(g);
}
const UNDER = '#e4e8ea';
function wingGeos(sx) {
  const arm = wingPart(sx, 0.27, t => 0.058 - 0.008 * t, t => -0.088 + 0.012 * t,
    (t, u) => u > 0.84 ? WHITE : GREY, () => UNDER);
  const hand = wingPart(sx, 0.35, t => 0.05 - 0.1 * Math.pow(t, 1.4), t => -0.076 - 0.03 * t + 0.02 * t * t,
    (t, u) => { if (t > 0.97) return WHITE; if (t > 0.74 && t < 0.86 && u > 0.25 && u < 0.7) return WHITE; return t > 0.5 ? DARK : t > 0.38 ? '#55585e' : GREY; },
    (t, u) => t > 0.62 ? '#3a3c40' : UNDER);
  // the hand's tip comes to a point: pull the leading and trailing edges together at the end
  for (const g of [hand]) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const t = Math.abs(P.getX(i)) / 0.35; if (t > 0.7) { const k = smooth(0.7, 1, t), mid = -0.075; P.setZ(i, P.getZ(i) + (mid - P.getZ(i)) * k * 0.85); } } g.computeVertexNormals(); smoothNormals(g); }
  return { arm, hand };
}

export function gullGeometry(pose = {}) {
  const b = bodyGeo(pose, !pose.loaf);
  const parts = [{ g: b.g, color: null }, ...billAndEyes(b)];
  if (!pose.loaf) parts.push(...legsAndFeet());
  return bakeColored(parts);
}
export function gullFlight() {
  const b = bodyGeo({ tuck: true }, false);
  return { body: bakeColored([{ g: b.g, color: null }, ...billAndEyes(b)]), L: wingGeos(1), R: wingGeos(-1), shoulder: new THREE.Vector3(0, 0.12, 0.02) };
}
// merge, keeping the body's own colours where it has them
function bakeColored(parts) {
  const plain = parts.filter(p => p.color), body = parts.filter(p => !p.color);
  const m = merge(plain.map(p => ({ g: p.g, color: p.color })));
  const all = [...body.map(p => p.g), m];
  let n = 0; for (const g of all) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), nrm = new Float32Array(n * 3); let o = 0;
  for (const g of all) { pos.set(g.attributes.position.array, o * 3); col.set(g.attributes.color.array, o * 3); nrm.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  return out;
}
// a soft round shadow under a bird
let shadowTex = null;
export function softShadow() {
  if (!shadowTex) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); const gr = x.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); shadowTex = new THREE.CanvasTexture(cv); shadowTex.userData.keep = true; }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.5), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.6 }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 2; return m;
}
