// A waterfall down a jungle cliff, built to be believed: a stream comes through the forest on top and over a lip
// in the rock, falls in broken strands that speed up as they drop (at the pace a real drop of this height has),
// throws up mist and foam where it lands, and runs out of the plunge pool in a stream that winds off into the
// jungle. Scenery only (kept out of play). Built in metres at its own scale; +z faces the hole.
import * as THREE from '../vendor/three.module.min.js';
import { toon, U } from './look.js?v=1227.0320';
import { paintMat, vnoise, hash3, C, lumpy } from './propkit.js?v=1227.0320';

const G = 9.8, LIP_Y = 16.5, LIP_Z = -2.6, LIP_W = 4.2, CLIFF_H = LIP_Y + 4.2;
// the height of the cliff's top edge across its width: a deep notch cut by the stream in the middle
const notchK = x => Math.exp(-Math.pow(x / 3.6, 2));
const topY = x => CLIFF_H - (CLIFF_H - LIP_Y) * notchK(x) + (vnoise(x * 0.3, 0, 9) - 0.5) * 1.2 * (1 - notchK(x));
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- the cliff: one sculpted rock face with ledges, a notch where the water comes over ----------
function cliff() {
  const NX = 52, NY = 34, W = 34, H = CLIFF_H, pos = [], col = [], idx = [], c = new THREE.Color();
  const rockA = C('#8a8a80'), rockB = C('#686a63'), rockC = C('#a7a596'), moss = C('#4f8a36'), wet = C('#3e4642');
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const u = i / NX, v = j / NY, x = (u - 0.5) * W, y = v * H;
    // the face curves round like a bowl, set back where the water has cut its notch
    const notch = notchK(x);
    let z = -3.2 - 0.022 * x * x + 2.2 * notch * smooth(0.2, 1, v) * 0 - 1.4 * notch;
    // ledges: the face steps in bands, broken along their length
    const band = Math.sin(y * 0.9 + vnoise(x * 0.2, y * 0.1, 3) * 3) * 0.7, n = vnoise(x * 0.35, y * 0.35, 1) - 0.5, n2 = vnoise(x * 1.1, y * 1.1, 7) - 0.5;
    z += band + n * 2.4 + n2 * 0.6;
    // the top dips into the notch, the sides drop away into the jungle
    let yy = y;
    yy = v * topY(x);   // the face runs up to the top edge, which dips into the notch
    // the ends fall away and curve back into the hillside, so the cliff has no cut-off edge
    const endK = smooth(8, 17, Math.abs(x)); yy *= 1 - 0.85 * endK; z -= endK * endK * 9;
    pos.push(x, yy, z);
    // colour: grey rock with darker cracks, moss on the ledges and the top, dark and wet behind the falling water
    c.copy(rockA).lerp(rockB, smooth(0.45, 0.7, vnoise(x * 0.5, y * 0.5, 4))).lerp(rockC, smooth(0.6, 0.85, vnoise(x * 0.9, y * 0.4, 5)) * 0.6);
    c.lerp(moss, smooth(0.45, 0.9, band + 0.5) * 0.22 * smooth(2, 6, y) + smooth(0.9, 1, v) * 0.35);
    c.lerp(wet, notch * 0.75 * smooth(0.02, 0.15, v));
    col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, cc = a + NX + 1, d = cc + 1; idx.push(a, b, cc, b, d, cc); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, paintMat('falls-rock', { flat: false })); m.castShadow = m.receiveShadow = true; return m;
}

// a boulder, lumpy and painted, for the pool's edge and the cliff foot
function boulder(r, seed) {
  const g = lumpy(new THREE.SphereGeometry(r, 18, 12), 0.22, 1.1 / r, seed), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / r; c.set('#7a8078').lerp(C('#565d57'), smooth(0.4, 0.75, vnoise(p.getX(i) * 2 + seed, p.getY(i) * 2, p.getZ(i) * 2))).lerp(C('#4d8a37'), smooth(0.45, 0.95, y) * 0.55); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, paintMat('falls-rock', { flat: false })); m.castShadow = m.receiveShadow = true; return m;
}
// a mound of jungle leaves, painted in several greens, for the top and the sides
function canopy(r, seed) {
  const g = lumpy(new THREE.SphereGeometry(r, 20, 14), 0.3, 1.9 / r, seed), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / r, n = vnoise(p.getX(i) * 1.4 + seed, p.getY(i) * 1.4, p.getZ(i) * 1.4); c.set('#2f6f2a').lerp(C('#4f9a36'), smooth(-0.2, 0.9, y) * 0.8).lerp(C('#7cb846'), smooth(0.6, 0.85, n) * 0.5).lerp(C('#1f4d22'), smooth(0.2, -0.8, y) * 0.6); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, paintMat('falls-leaf', { flat: false })); m.castShadow = true; m.receiveShadow = true; return m;
}

// ---------- moving water ----------
const NOISE = `
float wh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); }
float wf(vec2 p){ return 0.55 * wn(p) + 0.3 * wn(p * 2.1 + 3.7) + 0.15 * wn(p * 4.3 + 9.1); }`;
// a falling strand: v runs from 0 at the lip to 1 at the pool in time of fall, so a pattern that scrolls at a steady
// rate in v speeds up as it drops, the way falling water does
function strandMat(seed, tFall) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: U.uTime, uSeed: { value: seed }, uRate: { value: 1 / tFall } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform float uSeed; uniform float uRate; ${NOISE}
void main(){
  float v = vUv.y, x = vUv.x;
  float t = v - uTime * uRate * 0.9;
  // long streaks down the strand, broken into gaps and clumps that tumble down with it
  float streak = wf(vec2(x * 7.0 + uSeed * 13.0, t * 3.0));
  float clump = wf(vec2(x * 2.5 + uSeed * 7.0, t * 6.5 + uSeed));
  float edge = smoothstep(0.0, 0.22 + 0.2 * v, x) * smoothstep(1.0, 0.78 - 0.2 * v, x);
  float a = edge * smoothstep(0.32, 0.62, streak * 0.6 + clump * 0.55 - 0.08 * v);
  a *= smoothstep(0.0, 0.04, v);
  vec3 c = mix(vec3(0.62, 0.8, 0.86), vec3(0.97, 0.99, 1.0), smoothstep(0.45, 0.8, streak));
  gl_FragColor = vec4(c, a * 0.92);
}` });
}
// a ribbon of running water (the stream on top, the one leaving the pool): ripples and foam lines carried along
function streamMat(speed, foam) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: U.uTime, uSpeed: { value: speed }, uFoam: { value: foam } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform float uSpeed; uniform float uFoam; ${NOISE}
void main(){
  vec2 p = vec2(vUv.x * 3.0, vUv.y - uTime * uSpeed);
  float r = wf(p * vec2(1.0, 0.9)), f = smoothstep(0.62, 0.8, wf(p * vec2(2.0, 1.6) + 4.0));
  vec3 c = mix(vec3(0.16, 0.42, 0.44), vec3(0.42, 0.7, 0.72), r);
  c = mix(c, vec3(0.95, 0.98, 1.0), f * uFoam);
  float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
  gl_FragColor = vec4(c, 0.92 * edge);
}` });
}
// the plunge pool: ripples spreading from where the water lands, foam thick near the fall and thinning outward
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
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); mistTex = new THREE.CanvasTexture(cv); return mistTex;
}
// a ribbon along a path in the ground plane (y from the path), width w
function ribbon(pts, w) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), N = 40, pos = [], uv = [], idx = [];
  const L = curve.getLength();
  for (let i = 0; i <= N; i++) { const t = i / N, p = curve.getPointAt(t), tg = curve.getTangentAt(t), sx = -tg.z, sz = tg.x, l = Math.hypot(sx, sz) || 1, ww = w * (0.85 + 0.3 * Math.sin(t * 9)); 
    pos.push(p.x - sx / l * ww / 2, p.y, p.z - sz / l * ww / 2, p.x + sx / l * ww / 2, p.y, p.z + sz / l * ww / 2); uv.push(0, t * L / 6, 1, t * L / 6); }
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// the ground on top of the cliff, running back into the jungle, with the stream's channel down its middle
function plateau() {
  const NX = 34, NZ = 16, W = 34, pos = [], col = [], idx = [], c = new THREE.Color();
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const x = (i / NX - 0.5) * W, z = -3.6 - j / NZ * 18, n = vnoise(x * 0.3, z * 0.3, 2);
    const chan = Math.exp(-Math.pow((x - Math.sin(z * 0.25) * 1.2) / 2.2, 2));
    const y = topY(x) * (1 - chan) + (LIP_Y + (-z - 3.6) * 0.05) * chan - 0.35 * chan + (n - 0.5) * 0.6 * (1 - chan) ;
    const endK = smooth(8, 17, Math.abs(x)); pos.push(x, y * (1 - 0.85 * endK), z - 0.022 * x * x * 0.3 - endK * endK * 9);
    c.set('#3f7a2e').lerp(C('#5e9a3a'), n * 0.7).lerp(C('#6b6a58'), chan * 0.7); col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, cc = a + NX + 1, d = cc + 1; idx.push(a, cc, b, b, cc, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, paintMat('falls-rock', { flat: false })); m.receiveShadow = true; return m;
}

export function buildFalls() {
  const g = new THREE.Group();
  g.add(cliff()); g.add(plateau());
  // the jungle on top and down the sides, with a gap where the stream comes through
  // (the course's own jungle trees stand round the cliff; its top is grass and moss)
  // the stream on top: out of the trees, through the gap and over the lip
  const top = new THREE.Mesh(ribbon([[1.6, LIP_Y + 0.9, -18], [-0.8, LIP_Y + 0.6, -12], [0.6, LIP_Y + 0.35, -7], [0, LIP_Y + 0.12, LIP_Z - 0.6]], LIP_W * 0.9), streamMat(0.35, 0.35)); top.renderOrder = 2; g.add(top);
  // (the stream runs in its own channel over the lip; no loose stones on the edge)
  // the strands: water leaves the lip at about 1.8 m/s and falls freely; each strand is a ribbon along its own path
  const tFall = Math.sqrt(2 * (LIP_Y - 0.2) / G), NS = 6;
  for (let s = 0; s < NS; s++) {
    const x0 = (s / (NS - 1) - 0.5) * LIP_W * 0.95 + (hash3(s, 1, 1) - 0.5) * 0.3, w0 = 0.35 + hash3(s, 2, 1) * 0.45, vz = 2.0 + hash3(s, 3, 1) * 1.1, drift = (s / (NS - 1) - 0.5) * 0.9;
    const N = 18, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N * tFall, y = LIP_Y - 0.5 * G * t * t, z = LIP_Z + 0.2 + vz * t, x = x0 + drift * t, w = w0 * (1 + 2.2 * Math.pow(i / N, 1.6));
      pos.push(x - w / 2, y, z, x + w / 2, y, z); uv.push(0, i / N, 1, i / N);
    }
    for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, strandMat(s * 0.37 + 0.11, tFall)); m.renderOrder = 3 + (s % 3); g.add(m);
  }
  // white water curling over the lip
  { const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, LIP_W, 10, 1, true), strandMat(5.3, 0.6)); lip.rotation.z = Math.PI / 2; lip.position.set(0, LIP_Y - 0.15, LIP_Z + 0.05); lip.renderOrder = 3; g.add(lip); }
  // the plunge pool, ringed with boulders, and the stream that carries the water away
  const landZ = LIP_Z + 0.2 + 1.8 * tFall;
  { const N = 40, R = 7.5, pos = [0, 0.18, landZ + 1.5]; const idx = [];
    for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, r = R * (1 + 0.16 * Math.sin(a * 3 + 1) + 0.1 * Math.sin(a * 5)); pos.push(Math.cos(a) * r * 1.25, 0.18, landZ + 1.5 + Math.sin(a) * r * 0.85); }
    for (let k = 0; k < N; k++) idx.push(0, 1 + (k + 1) % N, 1 + k);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    const pool = new THREE.Mesh(geo, poolMat(0, landZ)); pool.renderOrder = 2; g.add(pool);
    for (let k = 0; k < 11; k++) { const a = -0.3 + k / 10 * (Math.PI + 0.6), r = R * (1.08 + 0.1 * hash3(k, 9, 1)); if (a > 1.2 && a < 1.9) continue; const b = boulder(0.9 + hash3(k, 7, 2) * 1.2, k * 2.3 + 1); b.position.set(Math.cos(a) * r * 1.25, 0.2, landZ + 1.5 + Math.sin(a) * r * 0.85); g.add(b); }
  }
  const out = new THREE.Mesh(ribbon([[0.5, 0.2, landZ + 7.2], [2.5, 0.18, landZ + 10], [6.5, 0.16, landZ + 11.5]], 2.4), streamMat(0.28, 0.25));
  for (let k = 0; k < 3; k++) { const b = boulder(0.8 + k * 0.3, 60 + k); b.position.set(6.8 + k * 1.1, 0.2, landZ + 11 + (k - 1) * 1.4); g.add(b); }   // where the stream slips away among the stones out.renderOrder = 2; g.add(out);
  // the stream runs off into the jungle (it ends among the course's trees and bushes)
  // mist: soft clouds that billow up where the water lands and drift off
  const mist = [], mt = mistTexture();
  for (let k = 0; k < 14; k++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mt, transparent: true, depthWrite: false, opacity: 0 })); sp.renderOrder = 6; g.add(sp);
    mist.push({ sp, ph: k / 14, x: (hash3(k, 1, 7) - 0.5) * LIP_W * 1.3, z: landZ + (hash3(k, 2, 7) - 0.3) * 2.5, s: 1.6 + hash3(k, 3, 7) * 1.8 });
  }
  const LIFE = 4.2;
  g.userData.tick = (dt, t) => {
    for (const m of mist) {
      const u = ((t / LIFE + m.ph) % 1 + 1) % 1;
      m.sp.position.set(m.x + u * 0.8, 0.5 + u * 3.8, m.z + u * 1.4);
      const s = m.s * (0.6 + u * 1.3); m.sp.scale.set(s, s, 1);
      m.sp.material.opacity = 0.24 * Math.sin(Math.PI * u) * (1 - u * 0.5);
    }
  };
  return g;
}
