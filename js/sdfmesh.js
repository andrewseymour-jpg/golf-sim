// Smooth one-piece shapes for animals and props: a signed distance field built from round cones joined with a smooth
// union, turned into a mesh by surface nets. Where a leg meets a body the two flow into each other as one surface,
// with no crease. Built once per shape and cached by the caller.
import * as THREE from '../vendor/three.module.min.js';

// distance to a cone between points a and b with end radii ra and rb, rounded at both ends (after Inigo Quilez)
export function roundCone(a, b, ra, rb) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2], l2 = bax * bax + bay * bay + baz * baz, rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
  return (x, y, z) => {
    const pax = x - a[0], pay = y - a[1], paz = z - a[2], yv = pax * bax + pay * bay + paz * baz, zv = yv - l2;
    const xx = (pax * l2 - bax * yv) ** 2 + (pay * l2 - bay * yv) ** 2 + (paz * l2 - baz * yv) ** 2, y2 = yv * yv * l2, z2 = zv * zv * l2;
    const k = Math.sign(rr) * rr * rr * xx;
    if (Math.sign(zv) * a2 * z2 > k) return Math.sqrt(xx + z2) * il2 - rb;
    if (Math.sign(yv) * a2 * y2 < k) return Math.sqrt(xx + y2) * il2 - ra;
    return (Math.sqrt(xx * a2 * il2) + yv * rr) * il2 - ra;
  };
}
// a chain of round cones through points with radii
export function chain(pts, rads) { const out = []; for (let i = 0; i < pts.length - 1; i++) out.push(roundCone(pts[i], pts[i + 1], rads[i], rads[i + 1])); return out; }
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

// mesh the field f(x, y, z) (negative inside) over the box [lo, hi] with cells of size cs; colour(p, n) gives each
// vertex its colour. Normals come from the field itself, so the shading is smooth.
export function surfaceNet(f, lo, hi, cs, colour) {
  const nx = Math.ceil((hi[0] - lo[0]) / cs) + 1, ny = Math.ceil((hi[1] - lo[1]) / cs) + 1, nz = Math.ceil((hi[2] - lo[2]) / cs) + 1;
  const F = new Float32Array(nx * ny * nz), I = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[I(i, j, k)] = f(lo[0] + i * cs, lo[1] + j * cs, lo[2] + k * cs);
  const V = new Int32Array(nx * ny * nz).fill(-1), pos = [], col = [], nrm = [], idx = [], c = new THREE.Color(), p = new THREE.Vector3(), n = new THREE.Vector3();
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const grad = (x, y, z) => { const e = cs * 0.5; n.set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize(); return n; };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = [], cx = [];
    for (let q = 0; q < 8; q++) { const di = q & 1, dj = (q >> 1) & 1, dk = (q >> 2) & 1; v.push(F[I(i + di, j + dj, k + dk)]); cx.push([di, dj, dk]); }
    let inside = 0; for (const s of v) if (s < 0) inside++;
    if (inside === 0 || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (const [a, b] of E) { if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); sx += cx[a][0] + (cx[b][0] - cx[a][0]) * t; sy += cx[a][1] + (cx[b][1] - cx[a][1]) * t; sz += cx[a][2] + (cx[b][2] - cx[a][2]) * t; m++; }
    p.set(lo[0] + (i + sx / m) * cs, lo[1] + (j + sy / m) * cs, lo[2] + (k + sz / m) * cs);
    V[I(i, j, k)] = pos.length / 3; pos.push(p.x, p.y, p.z);
    grad(p.x, p.y, p.z); nrm.push(n.x, n.y, n.z);
    colour(p, n, c); col.push(c.r, c.g, c.b);
  }
  // a face across every grid edge where the field changes sign, joining the four cells round that edge
  const quad = (a, b, cc, d, flip) => { if (a < 0 || b < 0 || cc < 0 || d < 0) return; if (flip) idx.push(a, b, cc, a, cc, d); else idx.push(a, cc, b, a, d, cc); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s0 = F[I(i, j, k)] < 0;
    if (i < nx - 1 && s0 !== (F[I(i + 1, j, k)] < 0)) quad(V[I(i, j - 1, k - 1)], V[I(i, j, k - 1)], V[I(i, j, k)], V[I(i, j - 1, k)], s0);
    if (j < ny - 1 && s0 !== (F[I(i, j + 1, k)] < 0)) quad(V[I(i - 1, j, k - 1)], V[I(i - 1, j, k)], V[I(i, j, k)], V[I(i, j, k - 1)], s0);
    if (k < nz - 1 && s0 !== (F[I(i, j, k + 1)] < 0)) quad(V[I(i - 1, j - 1, k)], V[I(i, j - 1, k)], V[I(i, j, k)], V[I(i - 1, j, k)], s0);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return g;
}
