// The look: painted low-poly. Soft toon light, a painted sky with clouds, blue distance haze,
// textured grass, swaying foliage, layered mountains and a soft glow over the whole picture.
import * as THREE from '../vendor/three.module.min.js';

// ---------- shared uniforms: every painted material reads these ----------
export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(-0.4, 0.6, 0.5).normalize() },
  uSunCol: { value: new THREE.Color('#ffe2b0') },
  uHazeCol: { value: new THREE.Color('#b9d3e6') },
  uHazeDen: { value: 1 / 900 },
  uRim: { value: 0.28 },
  uWind: { value: new THREE.Vector2(0.6, 0.2) }
};

// ---------- moods by course style ----------
export const MOODS = {
  parkland: { sunEl: 34, sunAz: -38, sun: '#fff0d2', sunI: 2.2, sky: '#2a78d0', horizon: '#cfe3ef', haze: '#b7d0e2', hemiSky: '#bfdcf5', hemiGround: '#5c7a3a', hemiI: 0.72, hazeDist: 1500, cloud: 0.5, mtn: ['#5f7f8f', '#7b98aa', '#9db4c4'] },
  autumn:   { sunEl: 17, sunAz: -55, sun: '#ffcf8f', sunI: 2.1, sky: '#3f7cc0', horizon: '#f2d6b0', haze: '#d9c8b4', hemiSky: '#e8d2b8', hemiGround: '#6e5a32', hemiI: 0.75, hazeDist: 1200, cloud: 0.55, mtn: ['#6d6f80', '#8a8a98', '#aaa6ae'] },
  links:    { sunEl: 40, sunAz: 30, sun: '#fff5e0', sunI: 2.0, sky: '#5089bd', horizon: '#dfe8ec', haze: '#cad8df', hemiSky: '#d6e4ec', hemiGround: '#7a8048', hemiI: 0.9, hazeDist: 1300, cloud: 0.68, mtn: ['#7a8c90', '#93a4aa', '#b2c0c5'] },
  coastal:  { sunEl: 48, sunAz: -20, sun: '#fff6e4', sunI: 2.3, sky: '#1f7ad8', horizon: '#d8ecf7', haze: '#bcd9ea', hemiSky: '#c4e2f8', hemiGround: '#5f8a40', hemiI: 0.85, hazeDist: 1700, cloud: 0.42, mtn: ['#56788c', '#7895aa', '#9fb6c8'] }
};
export function moodFor(name) { return MOODS[name] || MOODS.parkland; }

// ---------- a soft toon ramp: shade, a gentle turn, then light ----------
let rampTex = null;
function ramp() {
  if (rampTex) return rampTex;
  const n = 256, d = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    const s = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const v = 0.4 + 0.42 * s(0.4, 0.56, x) + 0.18 * s(0.62, 1.0, x);
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.round(v * 255); d[i * 4 + 3] = 255;
  }
  rampTex = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat);
  rampTex.minFilter = rampTex.magFilter = THREE.LinearFilter; rampTex.generateMipmaps = false; rampTex.needsUpdate = true;
  return rampTex;
}

const NOISE = /* glsl */`
float lh21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float lvn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(lh21(i), lh21(i + vec2(1.0, 0.0)), u.x), mix(lh21(i + vec2(0.0, 1.0)), lh21(i + vec2(1.0, 1.0)), u.x), u.y); }
float lfbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * lvn(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;

// kinds of surface pattern
export const K = { plain: 0, rough: 1, fairway: 2, green: 3, fringe: 4, sand: 5, tee: 6, meadow: 7, forest: 8, water: 9, path: 10, foliage: 11, rock: 12, mountain: 13, grass: 14 };

const PATTERN = /* glsl */`
vec3 lookPattern(vec3 c, vec3 wp, vec3 nrm) {
  vec2 p = wp.xz;
  float big = lfbm(p * 0.011), mid = lfbm(p * 0.075), fine = lvn(p * 1.9);
#if LOOK_KIND == 1
  c *= 0.74 + 0.34 * big; c *= 0.88 + 0.2 * mid;
  c = mix(c, c * vec3(1.12, 1.08, 0.78), smoothstep(0.58, 0.82, mid) * 0.55);
  c *= 0.93 + 0.14 * fine;
#elif LOOK_KIND == 2
  c *= 0.93 + 0.14 * big;
  float st = smoothstep(0.4, 0.6, abs(fract(wp.z / 14.0) * 2.0 - 1.0));
  c *= mix(0.68, 1.0, st) * 0.88; c *= 0.97 + 0.06 * fine;
#elif LOOK_KIND == 3
  float ck = smoothstep(0.4, 0.6, abs(fract((wp.x + wp.z) / 7.0) * 2.0 - 1.0)) * 0.5 + smoothstep(0.4, 0.6, abs(fract((wp.x - wp.z) / 7.0) * 2.0 - 1.0)) * 0.5;
  c *= mix(0.8, 1.0, ck) * 0.92; c *= 0.97 + 0.05 * fine;
#elif LOOK_KIND == 4
  c *= 0.94 + 0.1 * mid; c *= 0.97 + 0.06 * fine;
#elif LOOK_KIND == 5
  c *= 0.9 + 0.12 * lvn(p * 4.0) + 0.06 * mid; c = mix(c, c * vec3(0.92, 0.88, 0.8), smoothstep(0.6, 0.9, big));
#elif LOOK_KIND == 6
  float st = smoothstep(0.42, 0.58, abs(fract(wp.x / 2.5) * 2.0 - 1.0)); c *= mix(0.95, 1.05, st);
#elif LOOK_KIND == 7
  c *= 0.72 + 0.5 * big; c = mix(c, c * vec3(1.2, 1.12, 0.7), smoothstep(0.62, 0.85, mid) * 0.6);
  float tr = lfbm(p * 0.035); c = mix(c, c * 0.55, smoothstep(0.6, 0.72, tr) * 0.8);
#elif LOOK_KIND == 8
  float tr = lfbm(p * 0.045 + 3.0); c = mix(c * 0.6, c * 1.08, smoothstep(0.38, 0.66, tr)); c *= 0.9 + 0.22 * lvn(p * 0.5);
  c = mix(c, c * vec3(1.1, 1.05, 0.82), smoothstep(0.7, 0.9, big) * 0.5);
#elif LOOK_KIND == 10
  c *= 0.9 + 0.12 * lvn(p * 3.0) + 0.05 * mid;
#elif LOOK_KIND == 12
  c *= 0.85 + 0.25 * lvn(wp.xy * 0.9 + wp.zx * 0.7); c = mix(c, vec3(0.32, 0.45, 0.2), smoothstep(0.55, 0.9, nrm.y) * 0.55);
#elif LOOK_KIND == 13
  float snow = smoothstep(0.62, 0.72, nrm.y) * smoothstep(wp.y * 0.0 + 260.0, 360.0, wp.y + 60.0 * lvn(p * 0.01));
  c = mix(c, vec3(0.93, 0.95, 1.0), snow);
  float green = smoothstep(130.0, 20.0, wp.y) * smoothstep(0.5, 0.85, nrm.y);
  c = mix(c, c * vec3(0.7, 0.95, 0.6), green * 0.6);
#endif
  return c;
}
`;

// Turns a plain material into a painted one: pattern, sway, rim light and distance haze
export function paint(mat, kind = 0, opts = {}) {
  const sway = opts.sway || 0;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { uSway: { value: sway } });
    sh.defines = Object.assign(sh.defines || {}, { LOOK_KIND: kind });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 vLookW;
uniform float uTime; uniform float uSway; uniform vec2 uWind;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vec4 lw = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  lw = instanceMatrix * lw;
#endif
  lw = modelMatrix * lw;
  if (uSway > 0.0) {
    float ph = lw.x * 0.13 + lw.z * 0.11;
    float bend = uSway * max(0.0, transformed.y) * max(0.0, transformed.y);
    vec2 wd = uWind + vec2(0.25, 0.1);
    // gusts roll across the ground as waves
    float wave = sin(dot(lw.xz, normalize(wd)) * 0.11 - uTime * 2.1) * 0.5 + 0.5;
    vec2 push = (uWind * 0.8 + vec2(0.3)) * (sin(uTime * 1.7 + ph) * 0.5 + sin(uTime * 2.9 + ph * 1.7) * 0.25 + 0.35) * (0.45 + 0.9 * wave * wave);
    transformed.xz += push * bend;
    lw.xz += push * bend;
#if LOOK_KIND == 11
    // leaves shimmer
    transformed += objectNormal * sin(uTime * 6.0 + lw.x * 2.3 + lw.z * 1.9 + transformed.y * 9.0) * 0.006;
#endif
  }
  vLookW = lw.xyz;
}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vLookW;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uHazeCol; uniform float uHazeDen; uniform float uRim; uniform float uTime; uniform vec2 uWind;
${NOISE}
${PATTERN}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
#if LOOK_KIND > 0
  diffuseColor.rgb = lookPattern(diffuseColor.rgb, vLookW, vec3(0.0, 1.0, 0.0));
#endif`)
      .replace('#include <opaque_fragment>', `
{
  vec3 vdir = normalize(vViewPosition);
  float rim = pow(1.0 - clamp(dot(normal, vdir), 0.0, 1.0), 3.0);
  outgoingLight += uSunCol * rim * uRim * (0.4 + 0.6 * clamp(dot(normal, (viewMatrix * vec4(uSunDir, 0.0)).xyz) + 0.5, 0.0, 1.0));
  // cloud shadows drifting over the land
  float cs = smoothstep(0.5, 0.72, lfbm(vLookW.xz * 0.0032 + uWind * uTime * 0.004 + vec2(uTime * 0.0035, uTime * 0.0012)));
  outgoingLight *= 1.0 - 0.26 * cs;
#if LOOK_KIND == 9
  vec3 wv = normalize(vLookW - cameraPosition);
  float fres = pow(1.0 - abs(wv.y), 5.0);
  float rip = lfbm(vLookW.xz * 0.35 + vec2(uTime * 0.25, uTime * 0.17)) - lfbm(vLookW.xz * 0.5 - vec2(uTime * 0.2, 0.0));
  vec3 deep = outgoingLight * vec3(0.45, 0.62, 0.7);
  vec3 body = mix(deep, outgoingLight * 0.8, 0.35 + 0.3 * (rip * 0.5 + 0.5));
  vec3 refl = mix(uHazeCol * 0.9, uHazeCol * 1.1, rip * 0.5 + 0.5);
  outgoingLight = mix(body, refl, clamp(fres * 0.85 + 0.08, 0.0, 0.92));
  float gx = lvn(vLookW.xz * 1.3 + vec2(uTime * 0.6, 0.0)) - 0.5, gz = lvn(vLookW.zx * 1.1 - vec2(0.0, uTime * 0.5)) - 0.5;
  vec3 wn = normalize(vec3(gx * 0.35, 1.0, gz * 0.35));
  float glint = pow(max(dot(reflect(wv, wn), uSunDir), 0.0), 220.0) * 2.5;
  outgoingLight += uSunCol * min(glint, 4.0);
#endif
}
#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', `
{
  vec3 V = vLookW - cameraPosition; float dist = length(V); vec3 dir = V / max(dist, 0.001);
  float sunAmt = pow(max(dot(dir, uSunDir), 0.0), 6.0);
  vec3 haze = mix(uHazeCol, uSunCol * 1.05, sunAmt * 0.45);
  float f = 1.0 - exp(-pow(dist * uHazeDen, 2.1));
  f *= mix(1.0, 0.7, clamp((vLookW.y - 40.0) / 600.0, 0.0, 1.0));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, haze, clamp(f, 0.0, 0.97));
}`);
  };
  mat.customProgramCacheKey = () => 'look' + kind + (sway ? 's' : '') + mat.type + (mat.vertexColors ? 'v' : '') + (mat.flatShading ? 'f' : '') + (mat.transparent ? 't' : '');
  return mat;
}

// a painted toon material
export function toon(color, kind = 0, opts = {}) {
  const m = new THREE.MeshToonMaterial(Object.assign({ color: color == null ? 0xffffff : color, gradientMap: ramp() }, opts.mat || {}));
  if (opts.flat !== false) m.flatShading = true;
  return paint(m, kind, opts);
}

// ---------- sky: gradient, sun glow and painted clouds ----------
export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: Object.assign({ uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uCloud: { value: 0.5 } }, U),
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uHazeCol; uniform float uTime; uniform float uCloud;
${NOISE}
void main(){
  vec3 d = normalize(vDir);
  float y = d.y;
  vec3 c = mix(uHor, uTop, pow(clamp(y, 0.0, 1.0), 0.38));
  c = mix(c, uHazeCol, smoothstep(0.08, -0.02, y));
  float s = max(dot(d, uSunDir), 0.0);
  c += uSunCol * (pow(s, 900.0) * 6.0 + pow(s, 40.0) * 0.35 + pow(s, 6.0) * 0.12);
  // clouds on a flat layer above
  if (y > 0.0) {
    vec2 q = d.xz / (y + 0.12) * 1.6 + vec2(uTime * 0.004, uTime * 0.002);
    float n = lfbm(q * 0.8) * 0.65 + lfbm(q * 2.3 + 4.0) * 0.35;
    float cov = smoothstep(0.66 - uCloud * 0.3, 0.8 - uCloud * 0.22, n);
    float lit = 0.75 + 0.35 * lfbm(q * 1.6 + 9.0) + 0.25 * s;
    vec3 cc = mix(vec3(0.78, 0.82, 0.9), vec3(1.0, 0.99, 0.96), lit) + uSunCol * pow(s, 8.0) * 0.4;
    float fade = smoothstep(0.0, 0.25, y);
    c = mix(c, cc, cov * fade * 0.92);
  }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 16), mat);
  m.frustumCulled = false; m.renderOrder = -1;
  return m;
}

// ---------- geometry helpers ----------
// joins non-indexed geometries with a colour per vertex
export function merge(parts) {
  let n = 0; for (const p of parts) n += p.g.attributes.position.count;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  const v = new THREE.Vector3(), cc = new THREE.Color();
  for (const { g, m, color, shade } of parts) {
    const gi = g.index ? g.toNonIndexed() : g;
    const p = gi.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); if (m) v.applyMatrix4(m);
      pos[(o + i) * 3] = v.x; pos[(o + i) * 3 + 1] = v.y; pos[(o + i) * 3 + 2] = v.z;
      cc.set(color);
      if (shade) shade(cc, v, Math.floor(i / 3));
      col[(o + i) * 3] = cc.r; col[(o + i) * 3 + 1] = cc.g; col[(o + i) * 3 + 2] = cc.b;
    }
    o += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeVertexNormals();
  return out;
}
const M4 = (x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
function rnd(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// Tree models, built 1 unit tall and 1 unit wide, coloured light on top and dark underneath.
// Colours are kept near white so each tree's own colour tints them.
export function treeModels() {
  const models = { leaf: [], pine: [], gorse: [] };
  const face = (cc, v, f, lo, hi, jit, r) => { const k = lo + (hi - lo) * Math.min(1, Math.max(0, v.y)); cc.multiplyScalar(k * (1 - jit / 2 + jit * r(f))); };
  for (let k = 0; k < 3; k++) {
    const r = rnd(11 + k * 7), parts = [];
    const tr = 0.07;
    parts.push({ g: new THREE.CylinderGeometry(tr * 0.7, tr, 0.45, 6), m: M4(0, 0.22, 0), color: '#7a5a3c', shade: (c, v, f) => c.multiplyScalar(0.85 + 0.2 * r()) });
    const blobs = 4 + k;
    for (let i = 0; i < blobs; i++) {
      const a = i / blobs * Math.PI * 2 + r(), rad = i === 0 ? 0 : 0.18 + 0.12 * r();
      const s = i === 0 ? 0.42 : 0.26 + 0.12 * r();
      const y = i === 0 ? 0.68 : 0.5 + 0.3 * r();
      parts.push({ g: new THREE.IcosahedronGeometry(1, 1), m: M4(Math.cos(a) * rad, y, Math.sin(a) * rad, s, s * 0.85, s, r() * 3), color: '#ffffff', shade: (c, v, f) => { face(c, v, f, 0.55, 1.12, 0.14, () => r()); if (v.y > 0.8 && r() < 0.25) c.lerp(new THREE.Color('#fff7c0'), 0.18); } });
    }
    models.leaf.push(merge(parts));
  }
  for (let k = 0; k < 3; k++) {
    const r = rnd(41 + k * 13), parts = [];
    parts.push({ g: new THREE.CylinderGeometry(0.035, 0.06, 0.3, 5), m: M4(0, 0.15, 0), color: '#6e4e34' });
    const tiers = 4 + (k % 2);
    for (let i = 0; i < tiers; i++) {
      const u = i / tiers, w = (1 - u * 0.78) * 0.5, h = 0.36 - u * 0.1;
      parts.push({ g: new THREE.ConeGeometry(w, h, 7), m: M4((r() - 0.5) * 0.03, 0.22 + u * 0.68 + h / 2, (r() - 0.5) * 0.03, 1, 1, 1, r() * 6), color: '#ffffff', shade: (c, v, f) => face(c, v, f, 0.55, 1.08, 0.16, () => r()) });
    }
    models.pine.push(merge(parts));
  }
  {
    const r = rnd(77), parts = [];
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * 6.28, s = 0.32 + 0.12 * r();
      parts.push({ g: new THREE.DodecahedronGeometry(1, 0), m: M4(Math.cos(a) * 0.25, 0.32 + 0.1 * r(), Math.sin(a) * 0.25, s, s * 0.8, s), color: '#ffffff', shade: (c, v, f) => { face(c, v, f, 0.6, 1.1, 0.2, () => r()); if (r() < 0.22) c.set('#f3d34a'); } });
    }
    models.gorse.push(merge(parts));
  }
  return models;
}

// a clump of grass blades, 1 unit tall; colour runs dark at the root to light at the tip
export function grassTuft() {
  const P = [], Cc = [];
  const r = rnd(5);
  for (let i = 0; i < 6; i++) {
    const a = r() * Math.PI * 2, rad = r() * 0.22, w = 0.05 + 0.03 * r(), h = 0.6 + 0.4 * r();
    const bx = Math.cos(a) * rad, bz = Math.sin(a) * rad, lean = (r() - 0.5) * 0.35;
    const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    P.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, bx + Math.cos(a) * lean, h, bz + Math.sin(a) * lean);
    Cc.push(0.45, 0.5, 0.42, 0.45, 0.5, 0.42, 1.12, 1.12, 0.95);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
  g.computeVertexNormals();
  // blades read best lit from above
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * 0.3, 1, n.getZ(i) * 0.3);
  return g;
}
export function flowerGeo() {
  const P = [], Cc = [];
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, b = a + 0.6; P.push(0, 0.12, 0, Math.cos(a) * 0.07, 0.12, Math.sin(a) * 0.07, Math.cos(b) * 0.07, 0.12, Math.sin(b) * 0.07); Cc.push(1, 1, 0.6, 1, 1, 1, 1, 1, 1); }
  P.push(0, 0, 0, 0.008, 0.12, 0, -0.008, 0.12, 0); Cc.push(0.3, 0.5, 0.2, 0.3, 0.5, 0.2, 0.3, 0.5, 0.2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
  g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}

// ---------- mountains: three rings of peaks fading into the haze ----------
export function mountains(cx, cd, R0, colors, seed, opts = {}) {
  const group = new THREE.Group();
  const r = rnd(seed);
  const layers = [{ R: R0 + 350, h: 90, amp: 170, seg: 160 }, { R: R0 + 1100, h: 160, amp: 360, seg: 150 }, { R: R0 + 2300, h: 240, amp: 680, seg: 140 }];
  layers.forEach((L, li) => {
    const P = [], idx = [];
    const ph = r() * 10, ph2 = r() * 10;
    const rows = 4;
    for (let k = 0; k <= L.seg; k++) {
      const a = k / L.seg * Math.PI * 2;
      // ridged peaks
      let ridge = 0, amp = 1;
      for (const fr of [3, 7, 13]) { ridge += amp * (1 - Math.abs(Math.sin(a * fr + ph + fr * 0.37))) ** 2; amp *= 0.45; }
      let hTop = L.h + L.amp * ridge * (0.55 + 0.45 * Math.sin(a * 2 + ph2));
      if (opts.skip && opts.skip(a)) hTop *= 0.12;
      for (let j = 0; j <= rows; j++) {
        const u = j / rows;
        const rad = L.R + (u - 0.5) * L.R * 0.18 * (1 + 0.5 * Math.sin(a * 5 + ph));
        const h = -20 + (hTop + 20) * Math.sin(u * Math.PI) ** 0.8 * (u < 0.5 ? 1 : 0.7 + 0.3 * Math.sin(a * 7 + ph));
        P.push(cx + Math.sin(a) * rad + (r() - 0.5) * 14, h + (j > 0 && j < rows ? (r() - 0.5) * 30 : 0), -(cd + Math.cos(a) * rad) + (r() - 0.5) * 14);
      }
    }
    for (let k = 0; k < L.seg; k++) for (let j = 0; j < rows; j++) {
      const a = k * (rows + 1) + j, b = a + 1, c = a + rows + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx);
    g = g.toNonIndexed(); g.computeVertexNormals();
    const m = new THREE.Mesh(g, toon(colors[li], K.mountain, { mat: { side: THREE.DoubleSide } }));
    m.frustumCulled = false;
    group.add(m);
  });
  return group;
}

// ---------- post: soft glow, colour, vignette ----------
export function createPost(renderer) {
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
  quadScene.add(quad);
  let w = 0, h = 0, main = null, a = null, b = null;
  const vs = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const bright = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tSrc; void main(){ vec3 c = texture2D(tSrc, vUv).rgb; float l = dot(c, vec3(0.299, 0.587, 0.114)); gl_FragColor = vec4(c * smoothstep(1.1, 2.4, l), 1.0); }` });
  const blur = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uDir; void main(){ vec3 s = texture2D(tSrc, vUv).rgb * 0.227;
      s += (texture2D(tSrc, vUv + uDir * 1.38).rgb + texture2D(tSrc, vUv - uDir * 1.38).rgb) * 0.316;
      s += (texture2D(tSrc, vUv + uDir * 3.23).rgb + texture2D(tSrc, vUv - uDir * 3.23).rgb) * 0.07; gl_FragColor = vec4(min(s, vec3(60.0)), 1.0); }` });
  const comp = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, tBloom: { value: null }, uExpo: { value: 0.92 }, uSat: { value: 1.22 }, uBloom: { value: 0.45 } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tSrc; uniform sampler2D tBloom; uniform float uExpo; uniform float uSat; uniform float uBloom;
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      void main(){
        vec3 c = texture2D(tSrc, vUv).rgb + texture2D(tBloom, vUv).rgb * uBloom;
        c = aces(c * uExpo);
        float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, uSat);
        c = toSRGB(c);
        vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.38;
        c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
        gl_FragColor = vec4(c, 1.0);
      }` });
  function size() {
    const v = renderer.getDrawingBufferSize(new THREE.Vector2());
    if (v.x === w && v.y === h && main) return;
    w = v.x; h = v.y;
    [main, a, b].forEach(t => t && t.dispose());
    main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    const bw = Math.max(1, w >> 2), bh = Math.max(1, h >> 2);
    a = new THREE.WebGLRenderTarget(bw, bh, { type: THREE.HalfFloatType });
    b = new THREE.WebGLRenderTarget(bw, bh, { type: THREE.HalfFloatType });
  }
  function pass(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); }
  return {
    render(scene, camera) {
      size();
      renderer.setRenderTarget(main); renderer.render(scene, camera);
      bright.uniforms.tSrc.value = main.texture; pass(bright, a);
      for (const k of [1, 2]) {
        blur.uniforms.tSrc.value = a.texture; blur.uniforms.uDir.value.set(k / a.width, 0); pass(blur, b);
        blur.uniforms.tSrc.value = b.texture; blur.uniforms.uDir.value.set(0, k / a.height); pass(blur, a);
      }
      comp.uniforms.tSrc.value = main.texture; comp.uniforms.tBloom.value = a.texture; pass(comp, null);
    },
    dispose() { [main, a, b].forEach(t => t && t.dispose()); main = null; }
  };
}
