// A waterfall cut into a jungle hillside, built to be believed. The hill rises behind and beside it (course.js
// raises the ground there, from fallsShape.js), and the stream that feeds it comes down a channel in that hill in a
// short white cascade you can see from the fairway, then over an uneven lip in the rock. The water falls in broken
// strands that speed up as they drop (at the pace a real drop of this height has), some breaking on a ledge on the
// way, throws up mist and foam where it lands, and spreads over a plunge pool ringed with mossy boulders. The rock
// has ledges, cracks, wet dark streaks, moss, ferns and hanging vines. Three kinds (fallsShape.js) so the falls on a
// course differ. Scenery only. Prop-local metres; +z faces the hole.
import * as THREE from '../vendor/three.module.min.js';
import { U } from './look.js?v=415efc387b';
import { paintMat, vnoise, hash3, C, lumpy } from './propkit.js?v=f1f5322a4e';
import { FALLS, kindOf, cliffH, notchK, topY, hillY, streamX, backY, halfW } from './fallsShape.js?v=3a8bb375eb';

const G = 9.8;
const TAPER = 0.55;   // how far the rock's ends come down, so they run into the hill
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- the rock face ----------
function cliff(V) {
  const ledgeY = V.ledge ? V.lipY * V.ledge : -1, ledgeX = V.ledgeSide === 0 ? 0 : V.ledgeSide * V.lipW * 0.3, ledgeR = V.ledgeSide === 0 ? V.lipW * 0.75 : V.lipW * 0.5;
  const hw = halfW(V), NX = 60, NY = 40, NC = 5, W = hw * 2, H = cliffH(V), pos = [], col = [], idx = [], c = new THREE.Color();
  const rockA = C('#8a8a80'), rockB = C('#676a62'), rockC = C('#a7a596'), moss = C('#4f8a36'), wet = C('#3b423e'), crack = C('#3f423d');
  const faceZ = (x, y) => {
    const notch = notchK(V, x), band = Math.sin(y * 0.95 + vnoise(x * 0.2, y * 0.1, 3 + V.seed) * 3) * 0.7, n = vnoise(x * 0.35, y * 0.35, 1 + V.seed) - 0.5, n2 = vnoise(x * 1.1, y * 1.1, 7) - 0.5;
    const endK = smooth(hw - 9, hw, Math.abs(x));   // the ends wrap forward round the pool, so the fall sits in a rock bowl
    const ridge = Math.abs(vnoise(x * 0.42 + 5, y * 0.55, 13 + V.seed) - 0.5) * 2.6 - 0.65;   // sharp-edged planes and steps in the rock
    // a shelf of rock part way down, which some of the water breaks over (a flat top, a rounded edge, rock under it)
    const shelf = ledgeY > 0 ? 1.9 * Math.exp(-Math.pow((x - ledgeX) / ledgeR, 4)) * (y < ledgeY ? smooth(ledgeY - 2.8, ledgeY - 0.3, y) : smooth(ledgeY + 0.5, ledgeY, y)) : 0;
    return { z: -3.4 - 0.02 * x * x - 1.3 * notch + band + n * 2.4 + n2 * 0.6 + ridge + endK * endK * 11 + shelf, band, notch, endK, shelf, ridge };
  };
  for (let j = 0; j <= NY + NC; j++) for (let i = 0; i <= NX; i++) {
    const u = i / NX, v = Math.min(1, j / NY), x = (u - 0.5) * W, top = topY(V, x), y = v * top;
    const f = faceZ(x, y);
    if (j > NY) {   // the cap: the top edge rounds over and runs back into the hillside
      const q = (j - NY) / NC, yy = top * (1 - TAPER * f.endK) + (Math.sin(q * Math.PI * 0.5) * 0.9 - q * q * 0.6) * (1 - f.notch) - 0.35 * f.notch, zz = f.z - 0.6 - q * 5.5;
      pos.push(x, yy, zz); c.copy(moss).lerp(rockB, 0.25 * (1 - q) + 0.25 * vnoise(x * 0.6, q * 3, 9)); col.push(c.r, c.g, c.b); continue;
    }
    pos.push(x, y * (1 - TAPER * f.endK), f.z);
    // grey rock with darker cracks running down it, moss on the ledges and along the top, dark and wet behind and
    // below the water
    c.copy(rockA).lerp(rockB, smooth(0.45, 0.7, vnoise(x * 0.5, y * 0.5, 4))).lerp(rockC, smooth(0.6, 0.85, vnoise(x * 0.9, y * 0.4, 5)) * 0.6);
    const cr = Math.abs(Math.sin(x * 0.9 + vnoise(x * 0.2, y * 0.15, 11) * 7)); c.lerp(crack, smooth(0.07, 0.0, cr) * 0.6 * smooth(1, 4, y)).lerp(rockC, smooth(0.1, 0.6, f.ridge) * 0.35);
    c.lerp(moss, smooth(0.3, 1.2, f.shelf) * 0.55);
    c.lerp(moss, smooth(0.35, 0.85, f.band + 0.5) * 0.3 * smooth(2, 6, y) + smooth(0.88, 1, v) * 0.45);
    c.lerp(wet, Math.max(f.notch * 0.6, Math.exp(-Math.pow((x - V.lipW * 0.6) / 1.2, 2)) * 0.3) * smooth(0.02, 0.2, v));
    col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < NY + NC; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, cc = a + NX + 1, d = cc + 1; idx.push(a, b, cc, b, d, cc); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, paintMat('falls-rock', { flat: true })); m.castShadow = m.receiveShadow = true;
  return { mesh: m, faceZ };
}
// a boulder, lumpy, stretched and turned, sunk into the ground
function boulder(r, seed) {
  const g = lumpy(new THREE.SphereGeometry(1, 16, 11), 0.28, 1.3, seed), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); c.set('#7d8079').lerp(C('#565d57'), smooth(0.4, 0.75, vnoise(p.getX(i) * 2 + seed, p.getY(i) * 2, p.getZ(i) * 2))).lerp(C('#4d8a37'), smooth(0.35, 0.95, y) * 0.6); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, paintMat('falls-rock', { flat: true })); m.castShadow = m.receiveShadow = true;
  m.scale.set(r * (0.8 + 0.6 * hash3(seed, 1, 1)), r * (0.45 + 0.4 * hash3(seed, 2, 1)), r * (0.8 + 0.5 * hash3(seed, 3, 1))); m.rotation.set((hash3(seed, 4, 1) - 0.5) * 0.4, hash3(seed, 5, 1) * 6, (hash3(seed, 6, 1) - 0.5) * 0.4);
  return m;
}
// a fern: a fan of arching fronds
let fernGeo = null;
function fern() {
  if (!fernGeo) {
    const parts = [], col = [];
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * Math.PI * 2 + 0.3, g = new THREE.PlaneGeometry(0.34, 1.5, 1, 5), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.75, w = Math.sin(Math.PI * Math.min(1, y / 1.5)) * 1.0 + 0.05; p.setX(i, p.getX(i) * w); p.setY(i, y * 0.75 - 0.25 * y * y * 0.5); p.setZ(i, y * 0.55); }
      g.rotateY(a); parts.push(g.toNonIndexed());
    }
    let n = 0; for (const g of parts) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), cc = new Float32Array(n * 3), c = new THREE.Color(); let o = 0;
    for (const g of parts) { pos.set(g.attributes.position.array, o * 3); for (let i = 0; i < g.attributes.position.count; i++) { const y = g.attributes.position.getY(i); c.set('#2f6f2a').lerp(C('#6aac3e'), Math.min(1, y)); cc[(o + i) * 3] = c.r; cc[(o + i) * 3 + 1] = c.g; cc[(o + i) * 3 + 2] = c.b; } o += g.attributes.position.count; }
    fernGeo = new THREE.BufferGeometry(); fernGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); fernGeo.setAttribute('color', new THREE.BufferAttribute(cc, 3)); fernGeo.computeVertexNormals();
  }
  return new THREE.Mesh(fernGeo, paintMat('falls-fern', { flat: false, side: THREE.DoubleSide }));
}

// the rock, boulders, ferns and vines are drawn as one mesh per material, not dozens, to keep the laptop's load low
function mergeStatic(g) {
  const groups = new Map(), m4 = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const o of [...g.children]) {
    if (!o.isMesh || !o.material || !o.material.vertexColors || o.material.isShaderMaterial) continue;
    if (!groups.has(o.material)) groups.set(o.material, []);
    groups.get(o.material).push(o);
  }
  for (const [mat, list] of groups) {
    if (list.length < 2) continue;
    let nv = 0, ni = 0;
    for (const o of list) { const gg = o.geometry; nv += gg.attributes.position.count; ni += gg.index ? gg.index.count : gg.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = new Uint32Array(ni);
    let ov = 0, oi = 0;
    for (const o of list) {
      o.updateMatrix(); m4.copy(o.matrix); nm.getNormalMatrix(m4);
      const gg = o.geometry, P = gg.attributes.position, N = gg.attributes.normal, Cc = gg.attributes.color;
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(m4); pos[(ov + i) * 3] = v.x; pos[(ov + i) * 3 + 1] = v.y; pos[(ov + i) * 3 + 2] = v.z;
        if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nrm[(ov + i) * 3] = v.x; nrm[(ov + i) * 3 + 1] = v.y; nrm[(ov + i) * 3 + 2] = v.z; }
        if (Cc) { col[(ov + i) * 3] = Cc.getX(i); col[(ov + i) * 3 + 1] = Cc.getY(i); col[(ov + i) * 3 + 2] = Cc.getZ(i); }
      }
      if (gg.index) for (let i = 0; i < gg.index.count; i++) idx[oi + i] = gg.index.getX(i) + ov; else for (let i = 0; i < P.count; i++) idx[oi + i] = i + ov;
      ov += P.count; oi += gg.index ? gg.index.count : P.count; g.remove(o);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m);
  }
}

// ---------- moving water ----------
const NOISE = `
float wh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); }
float wf(vec2 p){ return 0.55 * wn(p) + 0.3 * wn(p * 2.1 + 3.7) + 0.15 * wn(p * 4.3 + 9.1); }`;
// a falling strand: v runs 0 at its top to 1 at its foot in time of fall, so a pattern scrolling steadily in v
// speeds up as it drops, the way falling water does
function strandMat(seed, tFall) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: U.uTime, uSeed: { value: seed }, uRate: { value: 1 / tFall } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform float uSeed; uniform float uRate; ${NOISE}
void main(){
  float v = vUv.y, x = vUv.x, t = v - uTime * uRate * 0.9;
  float streak = wf(vec2(x * 6.0 + uSeed * 13.0, t * 2.6)), clump = wf(vec2(x * 2.2 + uSeed * 7.0, t * 6.0 + uSeed));
  float edge = smoothstep(0.0, 0.25 + 0.2 * v, x) * smoothstep(1.0, 0.75 - 0.2 * v, x);
  float a = edge * smoothstep(0.34, 0.64, streak * 0.6 + clump * 0.55 - 0.1 * v) * smoothstep(0.0, 0.05, v);
  vec3 c = mix(vec3(0.6, 0.78, 0.84), vec3(0.97, 0.99, 1.0), smoothstep(0.45, 0.8, streak));
  gl_FragColor = vec4(c, a * 0.9);
}` });
}
function streamMat(speed, foam) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: U.uTime, uSpeed: { value: speed }, uFoam: { value: foam } },
    vertexShader: `attribute float aFoam; varying vec2 vUv; varying float vF; void main(){ vUv = uv; vF = aFoam; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; varying float vF; uniform float uTime; uniform float uSpeed; uniform float uFoam; ${NOISE}
void main(){
  vec2 p = vec2(vUv.x * 3.0, vUv.y - uTime * uSpeed);
  float r = wf(p), f = smoothstep(0.55 - 0.35 * vF, 0.78 - 0.3 * vF, wf(p * vec2(2.0, 1.6) + 4.0));
  vec3 c = mix(vec3(0.16, 0.42, 0.44), vec3(0.42, 0.7, 0.72), r);
  c = mix(c, vec3(0.95, 0.98, 1.0), clamp(f * (uFoam + vF), 0.0, 1.0));
  float edge = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
  gl_FragColor = vec4(c, 0.93 * edge);
}` });
}
function poolMat(cx, cz) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: U.uTime, uC: { value: new THREE.Vector2(cx, cz) } },
    vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vP; uniform float uTime; uniform vec2 uC; ${NOISE}
void main(){
  vec2 d = vP - uC; float r = length(d), a = atan(d.y, d.x);
  float ring = wf(vec2(a * 2.0, r * 0.9 - uTime * 0.55));
  float foam = smoothstep(4.5, 0.5, r) * smoothstep(0.35, 0.7, wf(vec2(a * 3.0, r * 1.4 - uTime * 0.8)) + 0.25 * smoothstep(3.0, 0.0, r));
  vec3 c = mix(vec3(0.12, 0.42, 0.46), vec3(0.3, 0.64, 0.66), ring);
  c = mix(c, vec3(0.95, 0.98, 1.0), clamp(foam, 0.0, 1.0));
  gl_FragColor = vec4(c, 0.95);
}` });
}
let mistTex = null;
function mistTexture() {
  if (mistTex) return mistTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); mistTex = new THREE.CanvasTexture(cv); mistTex.userData.keep = true; return mistTex;
}
// a ribbon through points [x, y, z, foam], width w
function ribbon(pts, w) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2]))), N = 60, pos = [], uv = [], fo = [], idx = [];
  const L = curve.getLength();
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = curve.getPointAt(t), tg = curve.getTangentAt(t), sx = -tg.z, sz = tg.x, l = Math.hypot(sx, sz) || 1, ww = w * (0.8 + 0.35 * Math.sin(t * 11));
    const k = t * (pts.length - 1), i0 = Math.min(pts.length - 2, Math.floor(k)), f = (pts[i0][3] || 0) * (1 - (k - i0)) + (pts[i0 + 1][3] || 0) * (k - i0);
    pos.push(p.x - sx / l * ww / 2, p.y, p.z - sz / l * ww / 2, p.x + sx / l * ww / 2, p.y, p.z + sz / l * ww / 2); uv.push(0, t * L / 6, 1, t * L / 6); fo.push(f, f);
  }
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aFoam', new THREE.Float32BufferAttribute(fo, 1)); g.setIndex(idx); return g;
}
// one falling strand from (x0, y0, z0) leaving at vz, down to y1
function strand(x0, y0, z0, vz, drift, w0, y1, seed) {
  const tFall = Math.sqrt(2 * Math.max(0.5, y0 - y1) / G), N = 16, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) { const t = i / N * tFall, y = y0 - 0.5 * G * t * t, z = z0 + vz * t, x = x0 + drift * t, w = w0 * (1 + 1.8 * Math.pow(i / N, 1.6)); pos.push(x - w / 2, y, z, x + w / 2, y, z); uv.push(0, i / N, 1, i / N); }
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, strandMat(seed, tFall)); m.renderOrder = 3 + Math.floor(seed * 3) % 3;
  return { m, end: [x0 + drift * tFall, y1, z0 + vz * tFall] };
}

export function buildFalls(kind) {
  // (kind: 'tall', 'step' or 'wide', from the hole's prop; see fallsShape.js)
  const V = FALLS[kindOf(kind)], LIP_Y = V.lipY, LIP_W = V.lipW, g = new THREE.Group(), ledgeY = V.ledge ? LIP_Y * V.ledge : -1;
  const { mesh, faceZ } = cliff(V); g.add(mesh);   // (faceZ(x, y): where the rock face stands)
  const lipZ = faceZ(0, LIP_Y).z + 0.4;
  // the stream down its channel in the hill, a white cascade where it steepens, then over the lip
  const sp = [];
  for (let k = 0; k <= 20; k++) { const v = 30 - k * 1.5, z = -6.5 - v, x = streamX(V, v), y = Math.max(hillY(V, x, z) + 0.25, LIP_Y + 0.12); sp.push([x, y, z, 0]); }
  sp.push([0, LIP_Y + 0.1, lipZ - 0.3, 0]);
  for (let k = 0; k < sp.length; k++) { const a = sp[Math.max(0, k - 1)], b = sp[Math.min(sp.length - 1, k + 1)], sl = (a[1] - b[1]) / Math.max(0.5, Math.hypot(a[0] - b[0], a[2] - b[2])); sp[k][3] = Math.min(1, 0.12 + smooth(0.25, 0.9, sl) * 0.9 + smooth(3, 0, Math.hypot(sp[k][0], sp[k][2] - lipZ)) * 0.5); }
  // stones where the stream steps down, with the water breaking white between them
  { const v0 = V.step[0] + 1.1, x0 = streamX(V, v0);
    for (let k = 0; k < 5; k++) { const sd = k % 2 ? 1 : -1, xx = x0 + sd * (1.6 + hash3(k, 3, V.seed) * 1.2), zz = -6.5 - v0 + (hash3(k, 4, V.seed) - 0.5) * 3, rr = 0.7 + hash3(k, 5, V.seed) * 0.9;
      const b = boulder(rr, 90 + k + V.seed * 7); b.position.set(xx, hillY(V, xx, zz) - rr * 0.25, zz); g.add(b); } }
  const top = new THREE.Mesh(ribbon(sp, Math.max(2.2, LIP_W * 0.7)), streamMat(0.45, 0.2)); top.renderOrder = 2; g.add(top);
  // the strands, leaving an uneven lip at about 1.5 to 3 m/s; some break on a ledge part way down
  const NS = Math.round(LIP_W * 1.3) + 2, pool = { z: 0, mist: [] };
  let landZ = 0, nLand = 0;
  for (let s = 0; s < NS; s++) {
    const f = s / (NS - 1) - 0.5, x0 = f * LIP_W + (hash3(s, 1, V.seed) - 0.5) * 0.4, y0 = LIP_Y + 0.1 + (hash3(s, 7, V.seed) - 0.5) * 0.7 * (1 - notchK(V, x0)) - Math.abs(f) * 0.5;
    const hitsLedge = ledgeY > 0 && (V.ledgeSide === 0 || f * V.ledgeSide > 0.05);
    const w0 = 0.3 + hash3(s, 2, V.seed) * 0.45, vz = hitsLedge ? 0.45 + hash3(s, 3, V.seed) * 0.45 : 1.5 + hash3(s, 3, V.seed) * 1.4, drift = f * 0.8, seed = s * 0.37 + V.seed;
    if (hitsLedge) {
      const a = strand(x0, y0, lipZ, vz, drift, w0, ledgeY, seed); g.add(a.m);
      const b = strand(a.end[0], ledgeY - 0.1, faceZ(a.end[0], ledgeY).z + 0.5, 0.8 + hash3(s, 5, 1) * 0.6, drift * 1.4, w0 * 1.9, 0.25, seed + 0.5); g.add(b.m);
      landZ += b.end[2]; nLand++;
    } else { const a = strand(x0, y0, lipZ, vz, drift, w0, 0.25, seed); g.add(a.m); landZ += a.end[2]; nLand++; }
  }
  landZ /= Math.max(1, nLand);
  // the plunge pool, uneven, ringed with boulders of every size; foam and mist where the water lands
  { const N = 44, R = 4 + LIP_W * 0.9, cz = landZ + 1.2, pos = [0, 0.18, cz], idx = [];
    for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, r = R * (1 + 0.14 * Math.sin(a * 3 + V.seed) + 0.09 * Math.sin(a * 5 + 1)); pos.push(Math.cos(a) * r * 1.25, 0.18, cz + Math.sin(a) * r * 0.8); }
    for (let k = 0; k < N; k++) idx.push(0, 1 + (k + 1) % N, 1 + k);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    const pm = new THREE.Mesh(geo, poolMat(0, landZ)); pm.renderOrder = 2; g.add(pm);
    for (let k = 0; k < 16; k++) {
      const a = -0.4 + k / 15 * (Math.PI + 0.8) + (hash3(k, 8, V.seed) - 0.5) * 0.2, big = hash3(k, 7, V.seed), r = R * (1.02 + 0.12 * hash3(k, 9, V.seed));
      if (a > 1.25 && a < 1.85) continue;   // the gap where the pool spills out
      const rr = 0.45 + big * big * 2.2, b = boulder(rr, k * 2.3 + V.seed * 10); b.position.set(Math.cos(a) * r * 1.25, 0.15 - rr * 0.3, cz + Math.sin(a) * r * 0.8); g.add(b);
    }
    // the spill: a short stream leaving the pool and slipping away among stones
    const out = new THREE.Mesh(ribbon([[0, 0.2, cz + R * 0.75, 0.2], [1.8, 0.18, cz + R * 0.75 + 3, 0.1], [4.5, 0.16, cz + R * 0.75 + 5, 0]], 2.2), streamMat(0.3, 0.2)); out.renderOrder = 2; g.add(out);
    for (let k = 0; k < 3; k++) { const rr = 0.6 + k * 0.35, b = boulder(rr, 60 + k + V.seed); b.position.set(4.8 + k * 1.1, 0.1 - rr * 0.3, cz + R * 0.75 + 4.6 + (k - 1) * 1.2); g.add(b); }
  }
  // ferns seated where the face steps back (a ledge) and along the foot of the rock, and vines from the top edge
  { let placed = 0; const hw = halfW(V);
    for (let k = 0; k < 140 && placed < 16; k++) {
      let x = (hash3(k, 1, 31 + V.seed) - 0.5) * 2 * (hw - 1); if (Math.abs(x) < LIP_W * 0.75) continue;
      const foot = k % 5 === 0, gy = foot ? 0.3 : 1.5 + hash3(k, 2, 31) * (topY(V, x) - 2.5), endK = smooth(hw - 9, hw, Math.abs(x));
      const z0 = faceZ(x, gy).z, z1 = faceZ(x, gy + 0.7).z;
      if (!foot && z0 - z1 < 0.35) continue;   // no ledge here
      const fm = fern(); const s = 0.8 + hash3(k, 3, 31) * 0.9; fm.scale.setScalar(s);
      fm.position.set(x, gy * (1 - TAPER * endK) - 0.1, (z0 + z1) / 2 + 0.1); fm.rotation.set(0.15, hash3(k, 4, 31) * 6, 0); g.add(fm); placed++;
    }
    // boulders where the rock's ends meet the hill, so the edge is broken up
    for (let k = 0; k < 8; k++) { const sd = k % 2 ? 1 : -1, xx = sd * (hw - 2 + hash3(k, 6, V.seed) * 4), rr = 1 + hash3(k, 7, V.seed) * 1.6, zz = faceZ(xx, 1).z + 0.5 + hash3(k, 8, V.seed) * 2;
      const b = boulder(rr, 120 + k + V.seed * 5); b.position.set(xx, -rr * 0.25 + hash3(k, 9, V.seed) * 2.5, zz); g.add(b); }
  }
  const vines = [];
  for (let k = 0; k < 12; k++) {
    let x = (hash3(k, 5, 41 + V.seed) - 0.5) * 24; if (Math.abs(x) < LIP_W * 0.75) continue;
    const L = 3 + hash3(k, 6, 41) * 6, y0 = topY(V, x), z0 = faceZ(x, y0 - 0.5).z + 0.35, geo = new THREE.PlaneGeometry(0.22, L, 1, 6); geo.translate(0, -L / 2, 0);
    const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const yy = -p.getY(i); p.setZ(i, Math.sin(yy * 0.6) * 0.15); p.setX(i, p.getX(i) * (1 - yy / L * 0.6)); }
    const col = new Float32Array(p.count * 3), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { c.set('#2e5e28').lerp(C('#5a8f3a'), hash3(i, k, 2)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; } geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const vm = new THREE.Mesh(geo, paintMat('falls-fern', { flat: false, side: THREE.DoubleSide })); vm.position.set(x, y0, z0); vm.rotation.x = Math.sin(k * 1.7) * 0.05; g.add(vm);
  }
  // mist billowing up where the water lands (and off the ledge), drifting off
  const mist = [], mt = mistTexture();
  const spots = [[0, 0.5, landZ, 1], ...pool.mist];
  for (let k = 0; k < 14; k++) {
    const sp0 = spots[k % spots.length], sm = new THREE.Sprite(new THREE.SpriteMaterial({ map: mt, transparent: true, depthWrite: false, opacity: 0, fog: false, toneMapped: false })); sm.renderOrder = 6; g.add(sm);
    mist.push({ sm, ph: k / 14, x: sp0[0] + (hash3(k, 1, 7) - 0.5) * LIP_W * (sp0[3] < 1 ? 0.4 : 1.2), y: sp0[1], z: sp0[2] + (hash3(k, 2, 7) - 0.3) * 2, s: (1.4 + hash3(k, 3, 7) * 1.6) * (sp0[3] < 1 ? 0.6 : 1) });
  }
  mergeStatic(g);
  g.userData.isFalls = true;
  const LIFE = 4.2;
  g.userData.tick = (dt, t) => {
    for (const m of mist) { const u = ((t / LIFE + m.ph) % 1 + 1) % 1; m.sm.position.set(m.x + u * 0.8, m.y + u * 3.5, m.z + u * 1.3); const s = m.s * (0.6 + u * 1.3); m.sm.scale.set(s, s, 1); m.sm.material.opacity = 0.24 * Math.sin(Math.PI * u) * (1 - u * 0.5); }
  };
  return g;
}
