// Building blocks for the themed props: swept bodies (a dinosaur's neck, a tentacle, a tail), a planked hull,
// rods for rigging, and vertex-painted colour so a whole creature is one mesh and one draw call.
import * as THREE from '../vendor/three.module.min.js';
import { toon } from './look.js?v=415efc387b';

const mats = {};
// one shared painted material per look (vertex colours carry the actual colours)
export function paintMat(key = 'p', opts = {}) {
  const k = key + JSON.stringify(opts);
  return mats[k] || (mats[k] = toon(0xffffff, 0, { flat: opts.flat ?? false, mat: { vertexColors: true, side: opts.side ?? THREE.FrontSide } }));
}
export function hash3(x, y, z) { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); }
// smooth value noise in 3D, 0..1
export function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a, b, t) => a + (b - a) * t, h = (i, j, k) => hash3(xi + i, yi + j, zi + k);
  return L(L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v), L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v), w);
}

// A body swept along a path. pts: [[x, y, z], ...]; rad(t) gives [half width, half height] at t in 0..1;
// col(p, n, t, a) gives a THREE.Color for a vertex at p with outward normal n (a: angle round the ring, 0 = top).
// Ends are closed with a point. squash(t, a) can bulge the ring (muscle over the shoulders, a belly).
export function sweep(pts, rad, col, opts = {}) {
  const seg = opts.seg || 12, steps = opts.steps || Math.max(8, pts.length * 4);
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.5);
  const frames = [], P = [], C = [], idx = [];
  const up0 = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, c = opts.uniform ? curve.getPoint(t) : curve.getPointAt(t), tg = (opts.uniform ? curve.getTangent(t) : curve.getTangentAt(t)).normalize();
    // parallel transport: carry the last frame's side along so a body that turns vertical (a leg) never twists
    let side;
    if (!frames.length) { side = new THREE.Vector3().crossVectors(tg, up0); if (side.lengthSq() < 1e-4) side.crossVectors(tg, new THREE.Vector3(0, 0, 1)); }
    else { side = frames[frames.length - 1].side.clone().projectOnPlane(tg); if (side.lengthSq() < 1e-6) side.crossVectors(tg, up0); }
    side.normalize();
    const up = new THREE.Vector3().crossVectors(side, tg).normalize();
    frames.push({ c, side, up, t });
  }
  const tmpN = new THREE.Vector3(), tmpP = new THREE.Vector3();
  for (const f of frames) {
    const [rw, rh] = rad(f.t);
    for (let j = 0; j < seg; j++) {
      const a = j / seg * Math.PI * 2, sa = Math.sin(a), ca = Math.cos(a);
      const k = opts.squash ? opts.squash(f.t, a) : 1;
      tmpN.copy(f.side).multiplyScalar(sa * rw * k).addScaledVector(f.up, ca * rh * k);
      tmpP.copy(f.c).add(tmpN);
      P.push(tmpP.x, tmpP.y, tmpP.z);
      const cc = col(tmpP, tmpN.clone().normalize(), f.t, a);
      C.push(cc.r, cc.g, cc.b);
    }
  }
  for (let i = 0; i < steps; i++) for (let j = 0; j < seg; j++) {
    const a = i * seg + j, b = i * seg + (j + 1) % seg, c2 = a + seg, d = b + seg;
    idx.push(a, b, c2, b, d, c2);   // wound so the faces point outward
  }
  // caps
  for (const [end, dir] of [[0, -1], [steps, 1]]) {
    const f = frames[end], tg = (opts.uniform ? curve.getTangent(f.t) : curve.getTangentAt(f.t)).multiplyScalar(dir * (opts.capLen ?? 0.6) * Math.min(...rad(f.t)));
    const tip = f.c.clone().add(tg); const ti = P.length / 3; P.push(tip.x, tip.y, tip.z);
    const cc = col(tip, tg.clone().normalize(), f.t, 0); C.push(cc.r, cc.g, cc.b);
    for (let j = 0; j < seg; j++) { const a = end * seg + j, b = end * seg + (j + 1) % seg; if (dir < 0) idx.push(ti, b, a); else idx.push(ti, a, b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// joins geometries (each with a colour attribute, or a flat colour) into one
export function join(list) {
  let n = 0; const parts = [];
  for (const it of list) { const g0 = it.g || it, g = g0.index ? g0.toNonIndexed() : g0; if (it.m) g.applyMatrix4(it.m); parts.push({ g, color: it.color }); n += g.attributes.position.count; }
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
  let o = 0; const cc = new THREE.Color();
  for (const { g, color } of parts) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position, nn = g.attributes.normal, ca = g.attributes.color;
    if (color != null) cc.set(color);
    for (let i = 0; i < p.count; i++) {
      pos.set([p.getX(i), p.getY(i), p.getZ(i)], (o + i) * 3); nrm.set([nn.getX(i), nn.getY(i), nn.getZ(i)], (o + i) * 3);
      if (ca && color == null) col.set([ca.getX(i), ca.getY(i), ca.getZ(i)], (o + i) * 3); else col.set([cc.r, cc.g, cc.b], (o + i) * 3);
    }
    o += p.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
// a matrix from position, rotation (x, y, z) and scale
export function mat(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}
// a rod from a to b (rigging, a spar, a bone)
export function rod(a, b, r0, r1 = r0, seg = 5) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
  const g = new THREE.CylinderGeometry(r1, r0, L, seg, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  return g;
}
// colour every vertex of a geometry with f(p, n) (geometry must be non-indexed for flat facets)
export function paint(g, f) {
  const p = g.attributes.position; if (!g.attributes.normal) g.computeVertexNormals(); const n = g.attributes.normal;
  const col = new Float32Array(p.count * 3), v = new THREE.Vector3(), nv = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); nv.fromBufferAttribute(n, i); const c = f(v, nv, i); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
// lumpy: push vertices in or out by noise (rock, coral, barnacles)
export function lumpy(g, amt, freq = 1.3, seed = 0) {
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + (vnoise(v.x * freq + seed, v.y * freq, v.z * freq) - 0.5) * 2 * amt; p.setXYZ(i, v.x * k, v.y * k, v.z * k); }
  g.computeVertexNormals(); return g;
}
export const C = c => new THREE.Color(c);

// radii given per control point ([w, h] each), smoothly interpolated over t (for sweep with uniform: true)
export function radii(list) {
  return t => { const f = t * (list.length - 1), i = Math.min(list.length - 2, Math.floor(f)), u = f - i, s = u * u * (3 - 2 * u);
    return [list[i][0] + (list[i + 1][0] - list[i][0]) * s, list[i][1] + (list[i + 1][1] - list[i][1]) * s]; };
}
