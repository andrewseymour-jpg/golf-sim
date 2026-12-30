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
  // sea fog: 0 for none, 1 for a thick fog lying low over the sea and the land, in drifting banks (uFogY: the height
  // it sits on, uFogCol: its colour)
  uFog: { value: 0 }, uFogY: { value: 0 }, uFogCol: { value: new THREE.Color('#e4eaec') },
  uRim: { value: 0.28 },
  // how much the sky shows in water seen at a low angle (less in a clear tropical lagoon, so its colour comes through)
  uWaterRefl: { value: 0.85 },
  uWind: { value: new THREE.Vector2(0.6, 0.2) },
  // a windswept course: the long grass moves more, and the clouds run lower and faster
  uBreeze: { value: 0 }, uCloudSpd: { value: 1 }, uCloudLow: { value: 1 },
  // the sun's and the sky's light, as the scene's lights have them (for the painted leaf strokes)
  uSunLight: { value: new THREE.Color(2, 2, 2) }, uSkyLight: { value: new THREE.Color(0.7, 0.75, 0.8) }, uGndLight: { value: new THREE.Color(0.3, 0.35, 0.2) }
};

// ---------- moods by course style ----------
export const MOODS = {
  parkland: { mtnShape: 'ridge', mtnScale: 0.75, sunEl: 34, sunAz: -38, sun: '#fff0d2', sunI: 2.2, sky: '#2a78d0', horizon: '#cfe3ef', haze: '#b7d0e2', hemiSky: '#bfdcf5', hemiGround: '#5c7a3a', hemiI: 0.72, hazeDist: 1500, cloud: 0.5, mtn: ['#5f7f8f', '#7b98aa', '#9db4c4'] },
  autumn:   { sunEl: 17, sunAz: -55, sun: '#ffcf8f', sunI: 2.1, sky: '#3f7cc0', horizon: '#f2d6b0', haze: '#d9c8b4', hemiSky: '#e8d2b8', hemiGround: '#6e5a32', hemiI: 0.75, hazeDist: 1200, cloud: 0.55, mtn: ['#6d6f80', '#8a8a98', '#aaa6ae'] },
  links:    { mtnShape: 'rolling', mtnScale: 0.28, sunEl: 29, sunAz: -68, sun: '#fff1d4', sunI: 2.35, sky: '#3a88d0', horizon: '#dcebf2', haze: '#c0d8e6', hemiSky: '#cfe3f0', hemiGround: '#566b32', hemiI: 0.68, hazeDist: 1600, cloud: 0.6, mtn: ['#7a8c90', '#93a4aa', '#b2c0c5'] },
  capebreton: { mtnShape: 'highland', mtnScale: 0.7, sunEl: 26, sunAz: -62, sun: '#fff0d2', sunI: 2.25, sky: '#3a82c8', horizon: '#dbe8ef', haze: '#bcd2df', hemiSky: '#cfe2ef', hemiGround: '#5e6e3c', hemiI: 0.8, hazeDist: 1500, cloud: 0.66, cloudSpd: 6, cloudLow: 0.55, mtn: ['#46644f', '#64806c', '#8ea292'] },
  winter:   { sunEl: 20, sunAz: -42, sun: '#ffe2c0', sunI: 2.0, sky: '#4c88c8', horizon: '#e6eff6', haze: '#d6e3ee', hemiSky: '#dbe8f6', hemiGround: '#b9c9cc', hemiI: 0.95, hazeDist: 1300, cloud: 0.62, mtn: ['#b8c8d8', '#cfdbe6', '#e8eff5'] },
  jurassic: { sunEl: 30, sunAz: -30, sun: '#fff0c8', sunI: 2.2, sky: '#3f88c8', horizon: '#e8e6c8', haze: '#c8d8b0', hemiSky: '#d4e8c4', hemiGround: '#4f7a32', hemiI: 0.85, hazeDist: 1000, cloud: 0.55, mtn: ['#5f7a6a', '#7a9484', '#9ab0a0'] },
  pirate:   { sunEl: 46, sunAz: -15, sun: '#fff6e0', sunI: 2.35, sky: '#1f8ae0', horizon: '#d8f0f7', haze: '#bce0ec', hemiSky: '#c4e8f8', hemiGround: '#6a9a48', hemiI: 0.9, hazeDist: 1800, cloud: 0.35, mtn: ['#5a8a7a', '#78a494', '#9cc0b0'] },
  // (a bright moonlit night: dark enough to be spooky, light enough to read the fairway against the rough)
  haunted:  { sunEl: 30, sunAz: -60, sun: '#dde6ff', sunI: 2.45, sky: '#1e1a44', horizon: '#7e6a92', haze: '#555a80', hemiSky: '#93a4cc', hemiGround: '#4d5e3c', hemiI: 1.4, hazeDist: 900, cloud: 0.7, mtn: ['#2a2638', '#3a3448', '#4a4258'] },
  mars:     { sunEl: 26, sunAz: -35, sun: '#fff0e0', sunI: 2.0, sky: '#c98a5a', horizon: '#ecc49a', haze: '#d8a478', hemiSky: '#e8b890', hemiGround: '#8a4a2a', hemiI: 0.9, hazeDist: 1400, cloud: 0.1, mtn: ['#8a4a32', '#a86040', '#c47a52'] },
  storm:    { sunEl: 30, sunAz: -30, sun: '#dfe4ea', sunI: 1.15, sky: '#4a5560', horizon: '#9aa4a8', haze: '#7a8488', hemiSky: '#9aa4ae', hemiGround: '#4a5a3a', hemiI: 1.0, hazeDist: 700, cloud: 0.95, mtn: ['#4a5258', '#5e666c', '#727a80'] },
  hawaii:   { waterRefl: 0.55, mtnScale: 0.8, sunEl: 40, sunAz: -25, sun: '#fff4dc', sunI: 2.35, sky: '#1f86e0', horizon: '#d6eef7', haze: '#bfe0ee', hemiSky: '#c6e6f8', hemiGround: '#4f8a38', hemiI: 0.9, hazeDist: 1700, cloud: 0.45, mtn: ['#2f6a3e', '#4f8a5a', '#7aa888'] },
  fiji:     { waterRefl: 0.4, mtnScale: 0.5, sunEl: 50, sunAz: -18, sun: '#fff6e2', sunI: 2.4, sky: '#1a8ee8', horizon: '#d2f2f6', haze: '#b8e6ee', hemiSky: '#c4ecf8', hemiGround: '#5a9a40', hemiI: 0.92, hazeDist: 1800, cloud: 0.38, mtn: ['#3f7a4e', '#5f9a6a', '#8abaa0'] },
  cove:     { waterRefl: 0.45, mtnScale: 0.6, sunEl: 34, sunAz: -40, sun: '#fff0d4', sunI: 2.25, sky: '#2a86d0', horizon: '#d8efe8', haze: '#b8dcd0', hemiSky: '#c8e8e4', hemiGround: '#3f7a30', hemiI: 0.88, hazeDist: 1300, cloud: 0.55, mtn: ['#2a5a38', '#3f7a4e', '#6a9a78'] },
  coastal:  { mtnShape: 'rolling', mtnScale: 0.85, sunEl: 48, sunAz: -20, sun: '#fff6e4', sunI: 2.3, sky: '#1f7ad8', horizon: '#d8ecf7', haze: '#bcd9ea', hemiSky: '#c4e2f8', hemiGround: '#5f8a40', hemiI: 0.85, hazeDist: 1700, cloud: 0.42, mtn: ['#56788c', '#7895aa', '#9fb6c8'] }
};
export function moodFor(name) { return MOODS[name] || MOODS.parkland; }

// ---------- a soft toon ramp: shade, a gentle turn, then light ----------
let rampTex = null;
// leaves: three soft washes (shade, mid and light) that run into each other like wet paint
let rampSoftTex = null;
function rampSoft() {
  if (rampSoftTex) return rampSoftTex;
  const n = 256, d = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    const s = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const v = 0.58 + 0.27 * s(0.3, 0.62, x) + 0.15 * s(0.6, 1.0, x);
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.round(v * 255); d[i * 4 + 3] = 255;
  }
  rampSoftTex = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat); rampSoftTex.userData.keep = true;   // shared by every hole: never freed with one
  rampSoftTex.minFilter = rampSoftTex.magFilter = THREE.LinearFilter; rampSoftTex.generateMipmaps = false; rampSoftTex.needsUpdate = true;
  return rampSoftTex;
}
function ramp() {
  if (rampTex) return rampTex;
  const n = 256, d = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    const s = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const v = 0.4 + 0.42 * s(0.4, 0.56, x) + 0.18 * s(0.62, 1.0, x);
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.round(v * 255); d[i * 4 + 3] = 255;
  }
  rampTex = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat); rampTex.userData.keep = true;
  rampTex.minFilter = rampTex.magFilter = THREE.LinearFilter; rampTex.generateMipmaps = false; rampTex.needsUpdate = true;
  return rampTex;
}

const NOISE = /* glsl */`
float lh21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float lvn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(lh21(i), lh21(i + vec2(1.0, 0.0)), u.x), mix(lh21(i + vec2(0.0, 1.0)), lh21(i + vec2(1.0, 1.0)), u.x), u.y); }
float lfbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * lvn(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
uniform float uFog; uniform float uFogY; uniform vec3 uFogCol;

float seaFog(vec3 w, float dist, float t) {
  if (uFog <= 0.0) return 0.0;
  // banks of fog drift in off the sea: thick in patches, thinner between, and densest low down
  vec2 q = w.xz * 0.009 + vec2(t * 0.012, t * 0.005);
  float bank = 0.45 + 1.1 * smoothstep(0.25, 0.75, lfbm(q));
  float hp = max(0.0, w.y - uFogY), hc = max(0.0, cameraPosition.y - uFogY);
  float den = uFog * 0.026 * bank * 0.5 * (exp(-hp / 16.0) + exp(-hc / 16.0));
  // clear round the player, so the ball and a short putt stay plain to see
  float near = smoothstep(5.0, 38.0, dist);
  return clamp((1.0 - exp(-den * dist)) * near, 0.0, 0.97);
}
// noise in three dimensions, from two slices of the flat noise (round blots on any side of a crown, no smears)
float lvn3(vec3 p){ float k = floor(p.z), f = fract(p.z); f = f * f * (3.0 - 2.0 * f); return mix(lvn(p.xy + k * 37.13), lvn(p.xy + (k + 1.0) * 37.13), f); }
`;

// kinds of surface pattern
export const K = { plain: 0, rough: 1, fairway: 2, green: 3, fringe: 4, sand: 5, tee: 6, meadow: 7, forest: 8, water: 9, path: 10, foliage: 11, rock: 12, mountain: 13, grass: 14, course: 15 };

const PATTERN = /* glsl */`
vec3 patRough(vec3 c, vec2 p, float big, float mid, float fine) {
  c *= 0.74 + 0.34 * big; c *= 0.88 + 0.2 * mid;
  c = mix(c, c * vec3(1.12, 1.08, 0.78), smoothstep(0.58, 0.82, mid) * 0.55);
  return c * (0.93 + 0.14 * fine);
}
vec3 patFair(vec3 c, vec3 wp, float big, float fine) {
  c *= 0.93 + 0.14 * big;
  float st = smoothstep(0.4, 0.6, abs(fract(wp.z / 14.0) * 2.0 - 1.0));
  return c * mix(0.68, 1.0, st) * 0.88 * (0.97 + 0.06 * fine);
}
vec3 patGreen(vec3 c, vec3 wp, float fine) {
  float ck = smoothstep(0.4, 0.6, abs(fract((wp.x + wp.z) / 7.0) * 2.0 - 1.0)) * 0.5 + smoothstep(0.4, 0.6, abs(fract((wp.x - wp.z) / 7.0) * 2.0 - 1.0)) * 0.5;
  return c * mix(0.8, 1.0, ck) * 0.92 * (0.97 + 0.05 * fine);
}
vec3 patFringe(vec3 c, float mid, float fine) { return c * (0.94 + 0.1 * mid) * (0.97 + 0.06 * fine); }
vec3 patSand(vec3 c, vec2 p, float big, float mid) { c *= 0.9 + 0.12 * lvn(p * 4.0) + 0.06 * mid; return mix(c, c * vec3(0.92, 0.88, 0.8), smoothstep(0.6, 0.9, big)); }
vec3 patPath(vec3 c, vec2 p, float mid) { return c * (0.9 + 0.12 * lvn(p * 3.0) + 0.05 * mid); }
#if LOOK_KIND == 15
uniform sampler2D uMask; uniform sampler2D uMask2; uniform vec4 uBox;
uniform vec3 uColRough; uniform vec3 uColFair; uniform vec3 uColFringe; uniform vec3 uColGreen; uniform vec3 uColSand; uniform vec3 uColPath; uniform vec3 uColFirst; uniform vec3 uColNative;
#endif
vec3 lookPattern(vec3 c, vec3 wp, vec3 nrm) {
  vec2 p = wp.xz;
  float big = lfbm(p * 0.011), mid = lfbm(p * 0.075), fine = lvn(p * 1.9);
#if LOOK_KIND == 1
  c = patRough(c, p, big, mid, fine);
#elif LOOK_KIND == 15
  // the course painted onto one ground: fairway, fringe, green, sand and paths come from a mask
  vec2 muv = vec2((wp.x - uBox.x) * uBox.z, (-wp.z - uBox.y) * uBox.w);
  vec4 mk = texture2D(uMask, muv), mk2 = texture2D(uMask2, muv);
  float shade = dot(c / max(uColRough, vec3(0.02)), vec3(0.3333));
  vec3 base = patRough(c, p, big, mid, fine);
  // each channel is a share of turf. The kinds that touch are drawn nested (green inside fringe inside fairway inside
  // first cut), each over the share of itself and everything inside it, so where two meet there's never a sliver of
  // rough showing between them (that left a thin dark seam along edges). Each edge is as soft as one screen pixel
  // needs (fwidth), so it doesn't break into steps far away, and a touch of grain keeps it from tracing the mask's
  // grid close up.
  float eg = (fine - 0.5) * 0.06;
  #define EDGE(v) smoothstep(0.4 - max(0.1, fwidth(v) * 0.8), 0.4 + max(0.1, fwidth(v) * 0.8), (v) + eg)
  float cGr = mk.g, cFr = cGr + mk.b, cFw = cFr + mk.r, cFc = cFw + mk2.g;
  float fwW = EDGE(cFw), stripe = smoothstep(0.3, 0.7, mk2.r / max(mk.r, 0.02));
  float fcW = EDGE(cFc);
  float grW = EDGE(cGr), frW = EDGE(cFr);
  // (no long grass on a steep face, judged by the ground's smooth normal: by each triangle's own face it switched on
  // and off triangle by triangle, a row of pale teeth along a creek's far bank)
  // (the long native grass has a soft, uneven edge, and fades out over the last 20 m inside the edge of the painted
  // area, so it never stops in a ruled line down a dune where the mask ends)
  vec2 bdm = min(muv, 1.0 - muv) / vec2(uBox.z, uBox.w);
  float inB = smoothstep(0.0, 20.0, min(bdm.x, bdm.y));
  float sdW = EDGE(mk.a), naW = smoothstep(0.22, 0.78, mk2.b + 0.55 * (mid - 0.5) + 0.2 * (fine - 0.5)) * (1.0 - sdW) * inB * smoothstep(0.45, 0.8, nrm.y), ptW = EDGE(mk2.a);
  // long native grass: golden, patchy
  base = mix(base, uColNative * shade * (0.82 + 0.3 * mid) * (0.9 + 0.15 * fine), naW);
  // first cut: a slightly longer, darker band hugging the fairway
  base = mix(base, uColFirst * shade * (0.93 + 0.1 * big) * (0.96 + 0.06 * fine), fcW);
  // fairway: crisp mowing stripes across the line of play
  base = mix(base, uColFair * shade * mix(0.86, 1.05, stripe) * (0.94 + 0.1 * big) * (0.97 + 0.05 * fine), fwW);
  base = mix(base, patFringe(uColFringe * shade, mid, fine), frW);
  base = mix(base, patGreen(uColGreen * mix(1.0, shade, 0.5), wp, fine), grW);
  base = mix(base, patSand(uColSand * mix(1.0, shade, 0.4), p, big, mid), sdW);
  base = mix(base, patPath(uColPath * shade, p, mid), ptW);
  c = base;
#elif LOOK_KIND == 2
  c = patFair(c, wp, big, fine);
#elif LOOK_KIND == 3
  c = patGreen(c, wp, fine);
#elif LOOK_KIND == 4
  c = patFringe(c, mid, fine);
#elif LOOK_KIND == 5
  c = patSand(c, p, big, mid);
#elif LOOK_KIND == 6
  float st = smoothstep(0.42, 0.58, abs(fract(wp.x / 2.5) * 2.0 - 1.0)); c *= mix(0.95, 1.05, st);
#elif LOOK_KIND == 7
  c *= 0.72 + 0.5 * big; c = mix(c, c * vec3(1.2, 1.12, 0.7), smoothstep(0.62, 0.85, mid) * 0.6);
  float tr = lfbm(p * 0.035); c = mix(c, c * 0.55, smoothstep(0.6, 0.72, tr) * 0.8);
#elif LOOK_KIND == 8
  float tr = lfbm(p * 0.045 + 3.0); c = mix(c * 0.6, c * 1.08, smoothstep(0.38, 0.66, tr)); c *= 0.9 + 0.22 * lvn(p * 0.5);
  c = mix(c, c * vec3(1.1, 1.05, 0.82), smoothstep(0.7, 0.9, big) * 0.5);
#elif LOOK_KIND == 10
  c = patPath(c, p, mid);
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
  if (opts.uniforms) mat.userData.uniforms = opts.uniforms;   // kept so freeing a hole can let go of its textures (the ground's masks)
  const sway = opts.sway || 0;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { uSway: { value: sway }, uWhite: { value: 0 }, uUnder: { value: opts.under ? 1 : 0 } }, opts.uniforms || {});
    sh.defines = Object.assign(sh.defines || {}, { LOOK_KIND: kind });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 vLookW; varying vec3 vRawCol; varying float vLookNY;
uniform float uTime; uniform float uSway; uniform vec2 uWind; uniform float uBreeze;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vec4 lw = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  lw = instanceMatrix * lw;
#endif
  lw = modelMatrix * lw;
#if LOOK_KIND == 11
  if (uSway > 0.0) {
    vec3 org = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    mat3 im3 = mat3(1.0);
#ifdef USE_INSTANCING
    org = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    im3 = mat3(instanceMatrix);
#endif
    float tall = length(im3[1]);
    float ph = org.x * 0.071 + org.z * 0.053;
    float hy = clamp(transformed.y, 0.0, 1.2), b = hy * hy;
    vec2 wd = normalize(uWind + vec2(0.25, 0.1));
    float gust = sin(dot(org.xz, wd) * 0.045 - uTime * 0.85) * 0.5 + 0.5;
    float sw = sin(uTime * 0.72 + ph) * 0.65 + sin(uTime * 1.27 + ph * 1.9) * 0.22;
    vec2 lean = (uWind * 0.5 + wd * 0.22) * (0.4 + 0.6 * gust * gust) * (0.55 + 0.45 * sw);
    vec3 off = vec3(lean.x, 0.0, lean.y) * uSway * b * tall;
    // leaves rustle a little at the crown, along the smooth surface so nothing opens up
    float leafy = smoothstep(0.3, 0.5, transformed.y);
    vec3 local = inverse(im3) * off;
    transformed += local + objectNormal * leafy * (sin(uTime * 2.6 + dot(transformed, vec3(9.0, 7.0, 8.0)) + ph * 3.0) * 0.5 + 0.5) * 0.008 * (0.5 + gust);
    lw.xyz += off;
  }
#else
  if (uSway > 0.0) {
    float ph = lw.x * 0.13 + lw.z * 0.11;
    float bend = uSway * max(0.0, transformed.y) * max(0.0, transformed.y);
    vec2 wd = uWind + vec2(0.25, 0.1);
    // gusts roll across the ground as waves
    float wave = sin(dot(lw.xz, normalize(wd)) * 0.11 - uTime * 2.1) * 0.5 + 0.5;
    vec2 push = (uWind * 0.8 + vec2(0.3)) * (sin(uTime * 1.7 + ph) * 0.5 + sin(uTime * 2.9 + ph * 1.7) * 0.25 + 0.35) * (0.45 + 0.9 * wave * wave);
    push *= 1.0 + uBreeze * (1.2 + 0.8 * wave);
    transformed.xz += push * bend;
    lw.xz += push * bend;
  }
#endif
  vLookW = lw.xyz;
  vLookNY = abs(normalize(mat3(modelMatrix) * objectNormal).y);   // how level the ground is here, smooth across triangles
#ifdef USE_COLOR
  vRawCol = color.rgb;
#else
  vRawCol = vec3(1.0);
#endif
}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vLookW; varying vec3 vRawCol; varying float vLookNY; uniform float uUnder;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uHazeCol; uniform float uHazeDen; uniform float uRim; uniform float uTime; uniform vec2 uWind; uniform float uWaterRefl; uniform float uWhite;
${NOISE}
${PATTERN}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
#if LOOK_KIND == 11
  float uUnder_ = uUnder;
  // bark is bark: a trunk keeps its own warm brown instead of taking the leaves' tint
  float trunkK = smoothstep(0.03, 0.08, vRawCol.r - vRawCol.g) * step(max(vRawCol.r, max(vRawCol.g, vRawCol.b)), 1.15);   // (a flower, brighter than any bark, is not bark)
  // bark: a soft grey-brown, its own colour rather than the leaves' tint
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vRawCol, vec3(dot(vRawCol, vec3(0.333))), 0.45) * vec3(1.0, 0.97, 0.94), trunkK);
  // a flower painted on the solid crown (gorse, roses) is covered by its own small stroke: underneath, leaf shade
  if (uUnder > 0.5) { float bl = smoothstep(1.2, 1.5, max(vRawCol.r, max(vRawCol.g, vRawCol.b))); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb / max(vRawCol, vec3(0.05)) * 0.7, bl); }
#endif
#if LOOK_KIND > 0
  diffuseColor.rgb = lookPattern(diffuseColor.rgb, vLookW, vec3(0.0, vLookNY, 0.0));
#endif`)
      .replace('#include <opaque_fragment>', `
{
  vec3 vdir = normalize(vViewPosition);
  float rim = pow(1.0 - clamp(dot(normal, vdir), 0.0, 1.0), 3.0);
#if LOOK_KIND == 11
  outgoingLight += uSunCol * rim * uRim * 0.45 * (0.4 + 0.6 * clamp(dot(normal, (viewMatrix * vec4(uSunDir, 0.0)).xyz) + 0.5, 0.0, 1.0));
#else
  outgoingLight += uSunCol * rim * uRim * (0.4 + 0.6 * clamp(dot(normal, (viewMatrix * vec4(uSunDir, 0.0)).xyz) + 0.5, 0.0, 1.0));
#endif
  // cloud shadows drifting over the land
  float cs = smoothstep(0.5, 0.72, lfbm(vLookW.xz * 0.0032 + uWind * uTime * 0.004 + vec2(uTime * 0.0035, uTime * 0.0012)));
  outgoingLight *= 1.0 - 0.26 * cs;
#if LOOK_KIND == 11
  // Leaves painted in watercolour: the shaded side is a cool, bluer wash and the sunlit side a warm, yellower one;
  // soft dabs of lighter and darker paint run across each crown, brushed a little downward like leaves; the pigment
  // gathers along the edge of each wash, and the paper's light shows through the thinnest paint
  {
    vec3 nW = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
    float ndl = dot(nW, uSunDir), lit = smoothstep(-0.45, 0.7, ndl);
    vec3 wp = vLookW;
    float dab = lvn3(wp * 1.35) * 0.6 + lvn3(wp * 3.1 + 3.7) * 0.4;
    float trunkK = smoothstep(0.03, 0.08, vRawCol.r - vRawCol.g) * step(max(vRawCol.r, max(vRawCol.g, vRawCol.b)), 1.15);   // (a flower, brighter than any bark, is not bark)
    vec3 bark = outgoingLight * (0.82 + 0.36 * lvn3(vec3(wp.x * 9.0, wp.y * 0.7, wp.z * 9.0))) * mix(vec3(0.9, 0.93, 1.04), vec3(1.06, 1.02, 0.95), lit);
    vec3 c = outgoingLight;
    float L = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(c * vec3(0.8, 0.96, 1.24), c * vec3(1.18, 1.1, 0.74), lit);
    c = mix(vec3(L), c, 0.94);                                                     // softer, like pigment thinned with water
    // dabs: lighter and darker patches of paint, each with the slightly darker rim a drying wash leaves
    float d1 = smoothstep(0.44, 0.6, dab);
    c *= 0.87 + 0.22 * d1;
    // the colour wanders across the crown as it does in a wash: warmer yellow-green here, cooler blue-green there
    float hue = lvn3(wp * 0.45 + 11.0), wash = hue;
    c = mix(c, c * vec3(1.18, 1.1, 0.7), smoothstep(0.5, 0.75, hue) * 0.6);
    c = mix(c, c * vec3(0.8, 0.96, 1.14), smoothstep(0.45, 0.22, hue) * 0.55);
    // the sky's light lands on the tops of the crowns
    c = mix(c, c * vec3(1.1, 1.1, 0.92) + vec3(0.02, 0.025, 0.0), smoothstep(0.3, 0.9, nW.y) * lit * 0.6);
    float bloom = smoothstep(0.4, 0.46, dab) - smoothstep(0.47, 0.54, dab);
    c *= 1.0 - 0.09 * bloom;
    c = mix(c, c * vec3(1.14, 1.12, 0.8), smoothstep(0.6, 0.82, dab) * lit * 0.6);    // sunlit dabs catch the light
    c = mix(c, c * vec3(0.88, 1.0, 1.14), (1.0 - lit) * smoothstep(0.5, 0.8, wash) * 0.55); // a blue wash pooled in the shade
    // the paper's light shows through the thinnest paint
    c = mix(c, c + vec3(0.05, 0.05, 0.04), smoothstep(0.7, 0.95, dab) * 0.6);
    float edge = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 1.5);
    c *= 1.0 - 0.26 * smoothstep(0.3, 0.95, edge) * (0.55 + 0.45 * dab);
    // watercolour is laid over white paper: the whole crown sits a little lighter and clearer than plain paint
    c = c * 1.12 + vec3(0.016, 0.018, 0.012);
    // natural greens, and where brush strokes cover the crown, its solid shape is the shade behind the leaves
    float Lb = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(vec3(Lb), c, 0.68) * vec3(1.02, 1.0, 0.96);
    c = mix(c, c * vec3(0.8, 0.86, 0.92), uUnder);
    c *= clamp(0.07 / max(dot(c, vec3(0.299, 0.587, 0.114)), 0.01), 1.0, 1.6);   // the darkest pines stay dark green, not black
    c = mix(c, bark * vec3(0.95, 0.97, 1.0), trunkK);
    outgoingLight = c;
  }
#endif
#if LOOK_KIND == 9
  vec3 wv = normalize(vLookW - cameraPosition);
  float fres = pow(1.0 - abs(wv.y), 5.0);
  float rip = lfbm(vLookW.xz * 0.35 + vec2(uTime * 0.25, uTime * 0.17)) - lfbm(vLookW.xz * 0.5 - vec2(uTime * 0.2, 0.0));
  vec3 deep = outgoingLight * vec3(0.45, 0.62, 0.7);
  vec3 body = mix(deep, outgoingLight * 0.8, 0.35 + 0.3 * (rip * 0.5 + 0.5));
  vec3 refl = mix(uHazeCol * 0.9, uHazeCol * 1.1, rip * 0.5 + 0.5);
  outgoingLight = mix(body, refl, clamp(fres * uWaterRefl + 0.08, 0.0, 0.92));
  // sun glints: from two finer wave patterns at angles, softer and smaller, and fading out close to the camera, where
  // one coarse pattern showed as big blocky white patches on a phone (Andrew, Dec 29)
  vec2 gp1 = vLookW.xz * 2.6 + vec2(uTime * 0.7, 0.0), gp2 = vec2(vLookW.x * 0.8 - vLookW.z * 0.6, vLookW.x * 0.6 + vLookW.z * 0.8) * 3.4 - vec2(0.0, uTime * 0.6);
  float gx = (lvn(gp1) - 0.5) + 0.6 * (lvn(gp2 + 3.1) - 0.5), gz = (lvn(gp1.yx + 7.3) - 0.5) + 0.6 * (lvn(gp2.yx - 1.7) - 0.5);
  vec3 wn = normalize(vec3(gx * 0.28, 1.0, gz * 0.28));
  float gd = length(vLookW - cameraPosition);
  float glint = pow(max(dot(reflect(wv, wn), uSunDir), 0.0), 320.0) * 1.6 * smoothstep(12.0, 70.0, gd);
  outgoingLight += uSunCol * min(glint, 1.6);
  // whitecaps on a windy sea: crests break into white flecks that come and go
  if (uWhite > 0.0) {
    vec2 wq = vLookW.xz * 0.045 + vec2(uTime * 0.05, uTime * 0.02);
    float crest = lfbm(wq) * 0.6 + lfbm(wq * 3.1 + 7.0) * 0.4;
    float life = 0.5 + 0.5 * sin(uTime * 0.9 + lvn(vLookW.xz * 0.02) * 12.0);
    float wc = smoothstep(0.66, 0.74, crest + 0.06 * life) * smoothstep(0.35, 0.55, lvn(vLookW.xz * 0.6 + vec2(uTime * 0.4, 0.0)));
    outgoingLight = mix(outgoingLight, vec3(0.96, 0.98, 1.0) * (0.75 + 0.35 * max(dot(uSunDir, vec3(0.0, 1.0, 0.0)), 0.0)), wc * uWhite * 0.85);
  }
#endif
}
#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', `
{
  vec3 V = vLookW - cameraPosition; float dist = length(V); vec3 dir = V / max(dist, 0.001);
  float sunAmt = pow(max(dot(dir, uSunDir), 0.0), 6.0);
  vec3 haze = mix(uHazeCol, uSunCol * 1.05, sunAmt * 0.45);
  float f = 1.0 - exp(-pow(dist * uHazeDen, 2.1));
#if LOOK_KIND == 9
  // water keeps more of its colour through the haze, so a lake or creek down the hole still reads as water
  f *= 0.55;
#endif
  f *= mix(1.0, 0.7, clamp((vLookW.y - 40.0) / 600.0, 0.0, 1.0));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, haze, clamp(f, 0.0, 0.97));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uFogCol, uSunCol, sunAmt * 0.15), seaFog(vLookW, dist, uTime));
}`);
  };
  mat.customProgramCacheKey = () => 'look' + (opts.under ? 'u' : '') + kind + (sway ? 's' : '') + mat.type + (mat.vertexColors ? 'v' : '') + (mat.flatShading ? 'f' : '') + (mat.transparent ? 't' : '');
  return mat;
}

// a painted toon material
export function toon(color, kind = 0, opts = {}) {
  const m = new THREE.MeshToonMaterial(Object.assign({ color: color == null ? 0xffffff : color, gradientMap: kind === K.foliage ? rampSoft() : ramp() }, opts.mat || {}));
  if (opts.flat !== false) m.flatShading = true;
  return paint(m, kind, opts);
}

// ---------- sky: gradient, sun glow and painted clouds ----------
export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: Object.assign({ uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uCloud: { value: 0.5 } }, U),   // uCloudSpd and uCloudLow come from U
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uHazeCol; uniform float uTime; uniform float uCloud; uniform float uCloudSpd; uniform float uCloudLow;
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
    vec2 q = d.xz / (y + 0.12) * 1.6 * uCloudLow + vec2(uTime * 0.004, uTime * 0.002) * uCloudSpd;
    float n = lfbm(q * 0.8) * 0.65 + lfbm(q * 2.3 + 4.0) * 0.35;
    float cov = smoothstep(0.66 - uCloud * 0.3, 0.8 - uCloud * 0.22, n);
    float lit = 0.75 + 0.35 * lfbm(q * 1.6 + 9.0) + 0.25 * s;
    vec3 cc = mix(vec3(0.78, 0.82, 0.9), vec3(1.0, 0.99, 0.96), lit) + uSunCol * pow(s, 8.0) * 0.4;
    float fade = smoothstep(0.0, 0.25 * uCloudLow, y);
    c = mix(c, cc, cov * fade * 0.92);
  }
  c = mix(c, uFogCol, uFog * smoothstep(0.32, -0.03, y) * 0.92);   // sea fog hides the horizon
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
// Trees in the Breath of the Wild manner: soft, lumpy canopies made of a few big clumps,
// a tapered trunk that branches up into them, and conifers built from drooping, ragged tiers.
// Every piece is one closed, welded surface so it shades smoothly and never cracks open when it moves.
function weld(g) {
  const p = g.attributes.position, map = new Map(), pos = [], idx = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const key = Math.round(x * 1e4) + ',' + Math.round(y * 1e4) + ',' + Math.round(z * 1e4);
    let k = map.get(key);
    if (k == null) { k = pos.length / 3; map.set(key, k); pos.push(x, y, z); }
    idx.push(k);
  }
  if (g.index) { const gi = g.index.array; return { pos, idx: Array.from(gi, i => idx[i]) }; }
  return { pos, idx };
}
const hn3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hn3(ix + dx, iy + dy, iz + dz);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
// one part: welded positions plus a colour for each vertex
function part(g, fn) {
  const { pos, idx } = weld(g), col = new Array(pos.length).fill(1);
  const v = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < pos.length; i += 3) {
    v.set(pos[i], pos[i + 1], pos[i + 2]); c.setRGB(1, 1, 1);
    fn(v, c);
    pos[i] = v.x; pos[i + 1] = v.y; pos[i + 2] = v.z; col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b;
  }
  return { pos, idx, col };
}
function joinParts(parts) {
  const pos = [], col = [], idx = [], soft = [];
  for (const p of parts) { const o = pos.length / 3; pos.push(...p.pos); col.push(...p.col); for (const i of p.idx) idx.push(i + o); if (p.nrm) soft.push({ o, nrm: p.nrm, k: p.softK }); }
  const cards = CARDS_ON ? leafCards(parts) : null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  // leaves are lit as soft round masses (the way a painter washes in a crown), not facet by facet: their normals lean
  // toward the clump's own roundness, keeping a little of the lumps
  if (soft.length) {
    const na = g.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3();
    for (const { o, nrm, k } of soft) for (let i = 0; i < nrm.length / 3; i++) {
      v.fromBufferAttribute(na, o + i); w.set(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]);
      v.lerp(w, k).normalize(); na.setXYZ(o + i, v.x, v.y, v.z);
    }
    na.needsUpdate = true;
  }
  if (cards) g.userData.cards = cards;
  return g;
}
// ---------- painted leaves: brush strokes ----------
// Every crown and bough is covered in flat brush strokes that always face you: each one a dab of paint with a ragged
// edge (four hand-made shapes, drawn here, three leafy and one feathery for conifer boughs). They break up the
// outline of the crown, leave small gaps where the sky shows, and a few stray beyond it. Each stroke is lit by the
// way its part of the crown faces the sun, in three clear steps (cool shade, middle, warm sunlit top).
let CARDS_ON = true, CARD_FEW = 1, CARD_BIG = 1;
const hc = (a, b) => { const v = Math.sin(a * 91.7 + b * 47.3) * 43758.5453; return v - Math.floor(v); };
function leafCards(parts) {
  const C = [], N = [], K = [], I = [], P = [];
  let seed = 1;
  const add = (x, y, z, nx, ny, nz, cr, cg, cb, size, aspect, variant) => {
    const rot = (hc(seed, 3.1) - 0.5) * (variant === 3 ? 0.5 : 6.28), sd = hc(seed, 7.7); seed++;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x, y, z); N.push(nx, ny, nz); C.push(cr, cg, cb); K.push(u, v); I.push(size, aspect, rot, variant + sd * 0.9); }
  };
  for (const p of parts) {
    if (!p.leaf || !p.nrm) continue;
    const L = p.leaf, nv = p.pos.length / 3;
    // which of the part's points get a stroke: an even spread, as many as the part's size calls for
    // a wide bough has more strokes than it has points: the extra ones are spread around their point
    const want = Math.max(3, Math.min(nv * (L.variant === 3 ? 4 : 1), Math.round(L.count * CARD_FEW))), step = nv / want;
    for (let k = 0; k < want; k++) {
      const i = Math.min(nv - 1, Math.floor(k * step + hc(k, nv) * step));
      const nx = p.nrm[i * 3], ny = p.nrm[i * 3 + 1], nz = p.nrm[i * 3 + 2];
      if (L.top && ny < -0.2) continue;
      // a blossom (a gorse flower, a rose) is a small dab of its colour, not a big pale stroke
      const blossom = Math.max(p.col[i * 3], p.col[i * 3 + 1], p.col[i * 3 + 2]) > 1.3;
      const out = L.out * (0.6 + 0.8 * hc(k, 2.3));
      const sz = L.size * CARD_BIG * (0.75 + 0.5 * hc(k, 5.9)) * (blossom ? 0.3 : 1);
      const droop = L.droop ? -sz * 0.3 : 0, br = (L.bright || 1);
      // strokes take the lit side of the part's own colour (its darkest underside tones made some spruces read black)
      const lift = blossom ? 1 : Math.min(1.3, Math.max(1, 0.5 / Math.max(0.05, p.col[i * 3], p.col[i * 3 + 1], p.col[i * 3 + 2])));

      // a bough's strokes stay on the bough: none hangs below it beside a bare trunk
      if (L.minY != null && p.pos[i * 3 + 1] + droop - sz * 0.5 < L.minY) continue;
      const sp = step < 1 ? sz * 1.4 : 0, ox = (hc(k, 17.1) - 0.5) * sp, oz = (hc(k, 19.3) - 0.5) * sp;
      add(p.pos[i * 3] + nx * out + ox, p.pos[i * 3 + 1] + ny * out + droop, p.pos[i * 3 + 2] + nz * out + oz, nx, ny, nz, p.col[i * 3] * br * lift, p.col[i * 3 + 1] * br * lift, p.col[i * 3 + 2] * br * lift, sz, L.aspect, L.variant != null ? L.variant : Math.floor(hc(k, 9.1) * 3));
      // now and then a loose dab a little beyond the mass
      if (!blossom && L.stray && hc(k, 13.3) < L.stray) add(p.pos[i * 3] + nx * out * 3.2, p.pos[i * 3 + 1] + ny * out * 3.2 + droop, p.pos[i * 3 + 2] + nz * out * 3.2, nx, ny, nz, p.col[i * 3], p.col[i * 3 + 1], p.col[i * 3 + 2], sz * 0.55, L.aspect, L.variant != null ? L.variant : 2);
    }
  }
  if (!P.length) return null;
  const n = P.length / 12, idx = [];
  for (let q = 0; q < n; q++) { const o = q * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('cnrm', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('corner', new THREE.Float32BufferAttribute(K, 2));
  g.setAttribute('cinfo', new THREE.Float32BufferAttribute(I, 4));
  g.setIndex(idx);
  g.computeBoundingSphere(); g.boundingSphere.radius += 0.4;
  return g;
}
// the four brush shapes, painted once on a small canvas: alpha is the stroke's shape, grey its paint (lighter in the
// middle, a darker rim where the pigment dried, a few hairline streaks from the brush)
let DAB_TEX = null;
function dabTexture() {
  if (DAB_TEX) return DAB_TEX;
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S * 2; const g = cv.getContext('2d');
  let sd = 7; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let v = 0; v < 4; v++) {
    const ox = (v % 2) * S, oy = Math.floor(v / 2) * S, cx = ox + S / 2, cy = oy + S / 2;
    g.save(); g.beginPath(); g.rect(ox, oy, S, S); g.clip();
    if (v < 3) {
      // a leafy dab: a cluster of overlapping soft leaf shapes with a ragged outline
      const n = 7 + v * 2;
      for (let pass = 0; pass < 2; pass++) for (let k = 0; k < n; k++) {
        const a = r() * 6.28, d = (0.08 + 0.26 * r()) * S, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.9;
        const rx = (0.13 + 0.1 * r()) * S, ry = rx * (0.55 + 0.35 * r()), rot = a + (r() - 0.5);
        g.save(); g.translate(x, y); g.rotate(rot);
        // first a slightly darker edge for every leaf shape, then its lighter wash inside, softly graded
        if (pass === 0) { g.fillStyle = 'rgba(170,170,170,1)'; g.beginPath(); g.ellipse(0, 0, rx * 1.06, ry * 1.06, 0, 0, 6.28); g.fill(); }
        else { const gr = g.createRadialGradient(-rx * 0.15, -ry * 0.2, 1, 0, 0, rx); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(232,232,232,1)'); gr.addColorStop(1, 'rgba(178,178,178,1)'); g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, rx * 0.92, ry * 0.92, 0, 0, 6.28); g.fill(); }
        g.restore();
      }
    } else {
      // a feathery bough: soft strokes fanning out and hanging down from a line
      for (let k = 0; k < 36; k++) {
        const t = k / 35, x0 = ox + S * (0.1 + 0.8 * t), y0 = oy + S * (0.34 + 0.06 * Math.sin(t * 3.1));
        const len = S * (0.18 + 0.2 * Math.sin(t * Math.PI)) * (0.7 + 0.5 * r()), ang = Math.PI / 2 + (r() - 0.5) * 0.7 + (t - 0.5) * 0.9;
        const w = S * (0.05 + 0.03 * r()), sh = 180 + Math.floor(75 * (1 - t * 0.3) * r());
        g.strokeStyle = `rgba(${sh},${sh},${sh},1)`; g.lineWidth = w; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + Math.cos(ang) * len * 0.5, y0 + Math.sin(ang) * len * 0.4, x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len); g.stroke();
      }
      g.fillStyle = 'rgba(235,235,235,1)'; g.beginPath(); g.ellipse(cx, oy + S * 0.36, S * 0.4, S * 0.07, 0, 0, 6.28); g.fill();
    }
    g.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.userData.keep = true; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 2;
  DAB_TEX = t; return t;
}
// the material for the strokes (one for all trees; sway as the trees' own)
export function leafCardMaterial(sway = 0.016) {
  const m = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U, { uDab: { value: dabTexture() }, uSway: { value: sway } }),
    vertexColors: true,
    vertexShader: /* glsl */`
attribute vec3 cnrm; attribute vec2 corner; attribute vec4 cinfo;
uniform float uTime; uniform float uSway; uniform vec2 uWind;
varying vec3 vCol; varying vec3 vN; varying vec2 vUv; varying vec3 vW; varying float vSeed; varying float vVar;
void main() {
  mat4 im = mat4(1.0);
#ifdef USE_INSTANCING
  im = instanceMatrix;
#endif
  vec3 transformed = position;
  mat3 im3 = mat3(im);
  vec3 org = (modelMatrix * im * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec4 lw = modelMatrix * im * vec4(transformed, 1.0);
  // the tree's own sway (the same as its crown's), so the strokes move with it
  if (uSway > 0.0) {
    float tall = length(im3[1]);
    float ph = org.x * 0.071 + org.z * 0.053;
    float hy = clamp(transformed.y, 0.0, 1.2), b = hy * hy;
    vec2 wd = normalize(uWind + vec2(0.25, 0.1));
    float gust = sin(dot(org.xz, wd) * 0.045 - uTime * 0.85) * 0.5 + 0.5;
    float sw = sin(uTime * 0.72 + ph) * 0.65 + sin(uTime * 1.27 + ph * 1.9) * 0.22;
    vec2 lean = (uWind * 0.5 + wd * 0.22) * (0.4 + 0.6 * gust * gust) * (0.55 + 0.45 * sw);
    lw.xyz += vec3(lean.x, 0.0, lean.y) * uSway * b * tall;
  }
  vec4 mv = viewMatrix * lw;
  float dist = -mv.z;
  // far away the strokes shrink away gently: the crown's own paint carries it there
  float fade = 1.0 - smoothstep(190.0, 290.0, dist);
  float sc = (length(im3[0]) + length(im3[2])) * 0.5;
  float a = cinfo.z; vec2 cr = vec2(corner.x * cinfo.y, corner.y);
  cr = mat2(cos(a), sin(a), -sin(a), cos(a)) * cr;
  // smaller strokes on trees close by, so a near tree reads as many leaves, not a few big shapes
  float near = mix(0.85, 1.0, smoothstep(8.0, 55.0, dist));
  mv.xy += cr * cinfo.x * sc * fade * near;
  gl_Position = projectionMatrix * mv;
  vCol = color;
#ifdef USE_INSTANCING_COLOR
  vCol *= instanceColor;
#endif
  vN = normalize(mat3(modelMatrix) * (im3 * cnrm));
  float v = floor(cinfo.w); vVar = v; vSeed = fract(cinfo.w) / 0.9;
  vUv = (corner * 0.5 + 0.5) * 0.5 + vec2(mod(v, 2.0), floor(v / 2.0)) * 0.5;
  vUv.y = 1.0 - vUv.y;
  vW = lw.xyz;
}`,
    fragmentShader: /* glsl */`
uniform sampler2D uDab; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uHazeCol; uniform float uHazeDen; uniform float uTime; uniform vec2 uWind;
uniform vec3 uSunLight; uniform vec3 uSkyLight; uniform vec3 uGndLight;
varying vec3 vCol; varying vec3 vN; varying vec2 vUv; varying vec3 vW; varying float vSeed; varying float vVar;
${NOISE}
void main() {
  vec4 tx = texture2D(uDab, vUv);
  if (tx.a < 0.5) discard;
  vec3 n = normalize(vN);
  float ndl = dot(n, uSunDir);
  // three clear steps of light, softly joined: cool shade, middle, warm sunlit top
  float step1 = smoothstep(-0.38, 0.0, ndl), step2 = smoothstep(0.2, 0.58, ndl);
  float light = 0.62 + 0.18 * step1 + 0.26 * step2;
  vec3 base = vCol * (1.0 + (vSeed - 0.5) * vec3(0.16, 0.1, -0.12));         // each stroke mixed a little differently
  vec3 sky = mix(uGndLight, uSkyLight, n.y * 0.5 + 0.5);
  vec3 c = base * (uSunLight * light + sky) / 3.14159;
  c = mix(c * vec3(0.78, 0.92, 1.22), c, step1);                             // the shade side washed cool and blue
  c = mix(c, c * vec3(1.16, 1.1, 0.76), step2);                               // the sun's side warm and yellow
  c *= 0.66 + 0.44 * tx.r;                                                     // the stroke's own paint: light middle, dried rim
  // natural greens: sage, olive and blue-green rather than bright emerald or lime
  float Lc = dot(c, vec3(0.299, 0.587, 0.114));
  // a flower keeps its own colour (a small yellow or pink dab); leaves are muted to natural greens
  float flower = step(1.2, max(vCol.r, max(vCol.g, vCol.b)));
  c = mix(mix(vec3(Lc), c, 0.66) * vec3(1.02, 1.0, 0.96), c * 0.6, flower);
  c *= clamp(0.075 / max(Lc, 0.01), 1.0, 1.7);                              // no stroke near black: the darkest pines stay dark green
  c = mix(c, c * vec3(1.02, 0.92, 0.9), smoothstep(0.05, 0.2, c.g - c.b - 0.25 * c.r));
  // cloud shadows drifting over the land, as on the crowns
  float cs = smoothstep(0.5, 0.72, lfbm(vW.xz * 0.0032 + uWind * uTime * 0.004 + vec2(uTime * 0.0035, uTime * 0.0012)));
  c *= 1.0 - 0.26 * cs;
  vec3 V = vW - cameraPosition; float dist = length(V); vec3 dir = V / max(dist, 0.001);
  float sunAmt = pow(max(dot(dir, uSunDir), 0.0), 6.0);
  vec3 haze = mix(uHazeCol, uSunCol * 1.05, sunAmt * 0.45);
  float f = 1.0 - exp(-pow(dist * uHazeDen, 2.1));
  f *= mix(1.0, 0.7, clamp((vW.y - 40.0) / 600.0, 0.0, 1.0));
  gl_FragColor = vec4(mix(c, haze, clamp(f, 0.0, 0.97)), 1.0);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uFogCol, uSunCol, sunAmt * 0.15), seaFog(vW, dist, uTime));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
  });
  return m;
}
// a lumpy clump of leaves: a sphere pushed in and out by noise, with a flatter, darker underside
let CLUMP_FINE = 1;
function clump(cx, cy, cz, r, sy, seed, detail, tint, top) {
  const nrm = [];
  const pt = part(new THREE.IcosahedronGeometry(1, detail + (detail === 0 ? CLUMP_FINE : 0)), (v, c) => {
    { const nx = v.x, ny = v.y / Math.max(0.2, sy), nz = v.z, L = Math.hypot(nx, ny, nz) || 1; nrm.push(nx / L, ny / L, nz / L); }
    const n = vnoise(v.x * 2.2 + seed, v.y * 2.2 + seed * 0.7, v.z * 2.2 - seed) * 0.5 + vnoise(v.x * 4.5 - seed, v.y * 4.5, v.z * 4.5 + seed) * 0.25;
    let k = 0.82 + 0.4 * n;
    if (v.y < -0.25) k *= 1 - (-0.25 - v.y) * 0.45;
    const lit = Math.min(1, Math.max(0, (v.y * 0.5 + 0.5)));
    v.multiplyScalar(k); v.y *= sy;
    const ao = 0.62 + 0.5 * lit;
    c.setRGB(ao, ao, ao * 0.96);
    if (tint) c.multiplyScalar(tint);
    if (lit > 0.75 && top) c.lerp(new THREE.Color('#fff4b8'), (lit - 0.75) * 0.5);
    v.set(cx + v.x * r, cy + v.y * r, cz + v.z * r);
  });
  pt.nrm = nrm; pt.softK = 0.72;
  pt.leaf = { size: r * (sy < 0.6 ? 0.34 : 0.42), aspect: sy < 0.6 ? 1.8 : 1, out: r * 0.08, count: Math.max(5, Math.min(30, Math.round(r * r * 380))), stray: 0.06 };
  return pt;
}
// a tapered limb from a to b, with a flared root when it is the trunk
function limb(ax, ay, az, bx, by, bz, r0, r1, flare, shade) {
  const dir = new THREE.Vector3(bx - ax, by - ay, bz - az), L = dir.length(); dir.normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  return part(new THREE.CylinderGeometry(1, 1, 1, 7, 3, false), (v, c) => {
    const u = v.y + 0.5, r = r0 + (r1 - r0) * u;
    const fl = flare ? 1 + 0.9 * Math.max(0, 0.18 - u) / 0.18 : 1;
    const wob = 1 + 0.12 * (vnoise(v.x * 3 + ax * 9, u * 4, v.z * 3) - 0.5);
    v.set(v.x * r * fl * wob, u * L, v.z * r * fl * wob).applyQuaternion(q).add(new THREE.Vector3(ax, ay, az));
    const k = shade * (0.78 + 0.3 * u);
    c.set('#7b5b3e').multiplyScalar(k);
  });
}
// one tier of a conifer: a ragged, drooping skirt closed underneath
function tier(y0, h, w, seed, n) {
  const P = [0, y0 + h, 0], I = [], Cc = [1.06, 1.08, 1.02];
  const ring = (rad, dy, jag, dark) => {
    const o = P.length / 3;
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2 + seed, j = k % 2 ? 1 - jag : 1 + jag * (0.6 + 0.8 * hn3(k, seed, 1));
      const rr = rad * j, droop = (j - 1) * h * 0.45;
      P.push(Math.cos(a) * rr, y0 + dy - droop, Math.sin(a) * rr);
      Cc.push(dark, dark, dark * 0.95);
    }
    return o;
  };
  const mid = ring(w * 0.58, h * 0.45, 0.06, 0.92), rim = ring(w, 0, 0.22, 0.7), und = ring(w * 0.4, h * 0.12, 0.05, 0.42);
  const core = P.length / 3; P.push(0, y0 + h * 0.18, 0); Cc.push(0.35, 0.35, 0.33);
  for (let k = 0; k < n; k++) {
    const k1 = (k + 1) % n;
    I.push(0, mid + k1, mid + k);
    I.push(mid + k, mid + k1, rim + k1, mid + k, rim + k1, rim + k);
    I.push(rim + k, rim + k1, und + k1, rim + k, und + k1, und + k);
    I.push(und + k, und + k1, core);
  }
  // soft normals: each tier is lit as one drooping skirt, upper side toward the sky, underside in shade
  const N = [];
  for (let i = 0; i < P.length / 3; i++) {
    const x = P[i * 3], z = P[i * 3 + 2], rr = Math.hypot(x, z) || 1, under = i >= und && i < core + 1;
    const ny = under ? -0.9 : 0.85, nx = x / rr * (under ? 0.5 : 0.75), nz = z / rr * (under ? 0.5 : 0.75), L = Math.hypot(nx, ny, nz);
    N.push(nx / L, ny / L, nz / L);
  }
  return { pos: P, idx: I, col: Cc, nrm: N, softK: 0.7, leaf: { size: Math.min(w * 0.36, 0.085), aspect: 1.3, out: w * 0.03, count: Math.round(n * 3.5 * Math.max(1, w / 0.2)), top: true, droop: true, variant: 3, stray: 0, bright: 1.15, minY: 0.09 } };
}
export function treeModels() {
  // the brush strokes now carry the crowns' outline, so the leaf clumps underneath stay as light as they were
  CLUMP_FINE = 0; CARDS_ON = true; CARD_FEW = 1; CARD_BIG = 1;
  const models = { leaf: [], pine: [], gorse: [] };
  for (let k = 0; k < 3; k++) {
    const r = rnd(11 + k * 7), parts = [];
    const lean = (r() - 0.5) * 0.06;
    parts.push(limb(0, -0.05, 0, lean, 0.6, 0, 0.08, 0.035, true, 1));
    const nb = 2 + (k % 2);
    for (let i = 0; i < nb; i++) { const a = i / nb * 6.28 + r(), y = 0.34 + 0.08 * r(); parts.push(limb(lean * y, y, 0, Math.cos(a) * 0.2, y + 0.24, Math.sin(a) * 0.2, 0.03, 0.014, false, 0.92)); }
    // one big crown, a ring of side clumps and a cap, overlapping so it reads as one soft mass
    parts.push(clump(lean, 0.66, 0, 0.34, 0.82, r() * 50, 1, 1, true));
    const side = 3 + k;
    for (let i = 0; i < side; i++) {
      const a = i / side * Math.PI * 2 + r() * 0.6, rad = 0.2 + 0.07 * r(), s = 0.19 + 0.08 * r();
      parts.push(clump(lean + Math.cos(a) * rad, 0.56 + 0.16 * r(), Math.sin(a) * rad, s, 0.85, r() * 50, 1, 0.92 + 0.14 * r(), true));
    }
    parts.push(clump(lean + (r() - 0.5) * 0.08, 0.86, (r() - 0.5) * 0.08, 0.2, 0.8, r() * 50, 1, 1.04, true));
    models.leaf.push(joinParts(parts));
  }
  for (let k = 0; k < 3; k++) {
    const r = rnd(41 + k * 13), parts = [];
    parts.push(limb(0, -0.05, 0, 0, 0.5, 0, 0.045, 0.02, true, 0.95));
    const tiers = 5 + (k % 2);
    for (let i = 0; i < tiers; i++) {
      const u = i / tiers, w = (1 - u * 0.8) * 0.5, h = 0.3 - u * 0.1;
      const y0 = 0.16 + u * 0.66;
      const tp = tier(y0, h, w, r() * 6, 11 + (i < 2 ? 3 : 0));
      // the higher tiers catch more light
      for (let j = 0; j < tp.col.length; j++) tp.col[j] *= 0.86 + 0.24 * u;
      parts.push(tp);
    }
    models.pine.push(joinParts(parts));
  }
  {
    const r = rnd(77), parts = [];
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * 6.28, s = 0.3 + 0.12 * r();
      const cl = clump(Math.cos(a) * 0.24, 0.3 + 0.1 * r(), Math.sin(a) * 0.24, s, 0.78, r() * 40, 1, 1, false);
      for (let j = 0; j < cl.col.length; j += 3) if (hn3(j, i, 3) < 0.2) { cl.col[j] = 1.9; cl.col[j + 1] = 1.6; cl.col[j + 2] = 0.35; }
      parts.push(cl);
    }
    models.gorse.push(joinParts(parts));
  }
  // spruce and fir: tall and narrow, many short tiers right down to the ground, nearly no trunk showing
  models.spruce = [];
  for (let k = 0; k < 3; k++) {
    const r = rnd(91 + k * 17), parts = [limb(0, -0.05, 0, 0, 0.3, 0, 0.035, 0.016, true, 0.9)];
    const tiers = 7 + k;
    for (let i = 0; i < tiers; i++) {
      const u = i / tiers, w = (1 - u * 0.92) * 0.36 * (0.92 + 0.16 * r()), h = 0.17 - u * 0.05;
      const tp = tier(0.1 + u * 0.81, h * 1.15, w, r() * 6, 8 + (i < 3 ? 1 : 0));   // a little trunk shows under the lowest boughs
      for (let j = 0; j < tp.col.length; j++) tp.col[j] *= 0.8 + 0.28 * u;
      parts.push(tp);
    }
    parts.push(limb(0, 0.86, 0, 0, 1.02, 0, 0.012, 0.004, false, 0.6));
    models.spruce.push(joinParts(parts));
  }
  // white birch: a slim white trunk with dark marks and a light, airy crown (its colours are its own, not tinted)
  models.birch = [];
  for (let k = 0; k < 2; k++) {
    const r = rnd(131 + k * 11), parts = [];
    const lean = (r() - 0.5) * 0.08;
    parts.push(part(new THREE.CylinderGeometry(1, 1, 1, 7, 8, false), (v, c) => {
      const u = v.y + 0.5, rad = 0.032 - 0.016 * u;
      v.set(v.x * rad + lean * u, u * 0.82 - 0.04, v.z * rad);
      const mark = Math.sin(u * 47 + k * 3) > 0.82 && vnoise(v.x * 90, u * 20, v.z * 90) > 0.45;
      c.setRGB(mark ? 0.22 : 0.97, mark ? 0.2 : 0.96, mark ? 0.2 : 0.92);
    }));
    for (let i = 0; i < 2; i++) { const a = i * 3 + r() * 2, y = 0.48 + 0.1 * i; parts.push(limb(lean * y, y, 0, lean * y + Math.cos(a) * 0.16, y + 0.2, Math.sin(a) * 0.16, 0.012, 0.006, false, 1)); }
    const leafC = new THREE.Color('#8cc04e');
    const crown = [clump(lean * 0.7, 0.7, 0, 0.22, 1.25, r() * 50, 1, 1, true)];
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28 + r(); crown.push(clump(lean * 0.7 + Math.cos(a) * 0.13, 0.58 + 0.2 * r(), Math.sin(a) * 0.13, 0.13 + 0.04 * r(), 1.2, r() * 50, 1, 1, true)); }
    for (const cp of crown) for (let j = 0; j < cp.col.length; j += 3) { cp.col[j] *= leafC.r * 1.1; cp.col[j + 1] *= leafC.g * 1.1; cp.col[j + 2] *= leafC.b * 1.1; }
    parts.push(...crown);
    models.birch.push(joinParts(parts));
  }
  // wild rose bushes: low, dense and green, dotted with pink flowers
  {
    const r = rnd(171), parts = [];
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * 6.28, s2 = 0.28 + 0.12 * r();
      const cl = clump(Math.cos(a) * 0.24, 0.28 + 0.1 * r(), Math.sin(a) * 0.24, s2, 0.75, r() * 40, 1, 1, false);
      for (let j = 0; j < cl.col.length; j += 3) if (hn3(j, i, 5) < 0.16) { cl.col[j] = 2.6; cl.col[j + 1] = 1.1; cl.col[j + 2] = 1.6; }
      parts.push(cl);
    }
    models.rose = [joinParts(parts)];
  }
  // Nova Scotia woods. Sugar and red maple: a dense, rounded, lobed crown on a straight trunk
  models.maple = [];
  for (let k = 0; k < 3; k++) {
    const r = rnd(301 + k * 11), parts = [limb(0, -0.05, 0, 0, 0.55, 0, 0.07, 0.03, true, 1)];
    for (let i = 0; i < 3; i++) { const a = i / 3 * 6.28 + r(); parts.push(limb(0, 0.36, 0, Math.cos(a) * 0.18, 0.62, Math.sin(a) * 0.18, 0.026, 0.012, false, 0.92)); }
    parts.push(clump(0, 0.66, 0, 0.3, 1.05, r() * 50, 1, 1, true));
    const n = 7 + k;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + r() * 0.5, up = r(), rad = 0.24 + 0.06 * r();
      parts.push(clump(Math.cos(a) * rad * (1 - up * 0.45), 0.5 + up * 0.38, Math.sin(a) * rad * (1 - up * 0.45), 0.15 + 0.06 * r(), 0.95, r() * 50, 0, 0.9 + 0.16 * up, true));
    }
    parts.push(clump(0, 0.9, 0, 0.16, 0.9, r() * 50, 1, 1.06, true));
    models.maple.push(joinParts(parts));
  }
  // red oak: a thick short trunk, heavy limbs that spread wide, a broad crown
  models.oak = [];
  for (let k = 0; k < 2; k++) {
    const r = rnd(331 + k * 7), parts = [limb(0, -0.05, 0, 0, 0.4, 0, 0.1, 0.06, true, 0.9)];
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + r(), y = 0.34 + 0.06 * r(); parts.push(limb(0, y, 0, Math.cos(a) * 0.3, y + 0.24, Math.sin(a) * 0.3, 0.04, 0.016, false, 0.85)); }
    parts.push(clump(0, 0.68, 0, 0.34, 0.85, r() * 50, 1, 1, true));
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + r() * 0.4, rad = 0.28 + 0.08 * r(); parts.push(clump(Math.cos(a) * rad, 0.56 + 0.18 * r(), Math.sin(a) * rad, 0.18 + 0.06 * r(), 0.9, r() * 50, 0, 0.9 + 0.15 * r(), true)); }
    models.oak.push(joinParts(parts));
  }
  // eastern white pine: a tall straight trunk with soft, flat tufts of needles held out sideways in uneven layers
  models.whitepine = [];
  for (let k = 0; k < 3; k++) {
    const r = rnd(361 + k * 17), parts = [limb(0, -0.05, 0, 0, 1.0, 0, 0.04, 0.01, true, 0.85)];
    const layers = 4 + (k % 2);
    for (let i = 0; i < layers; i++) {
      const u = i / layers, y = 0.34 + u * 0.6, n = 3 + Math.floor(r() * 2), wmax = (1 - u * 0.5) * 0.46;
      const a0 = r() * 6.28;
      for (let j = 0; j < n; j++) {
        // a long flat spray of needles held out sideways, thickest at its tip
        const a = a0 + j / n * 6.28 + (r() - 0.5) * 0.8, rad = wmax * (0.55 + 0.45 * r());
        for (const f of [0.3, 0.62, 0.92]) parts.push(clump(Math.cos(a) * rad * f, y + 0.01, Math.sin(a) * rad * f, (0.11 + 0.06 * (1 - u)) * (f > 0.5 ? 1 : 0.85), 0.32, r() * 50, 0, 0.86 + 0.22 * u, true));
      }
    }
    // the leader: a few small upswept sprays close round the top and a soft pointed tuft, so the crown ends in a natural
    // tip (a lone tuft on a bare stick stood out on trees close to the tee)
    { const a0 = r() * 6.28; for (let j = 0; j < 3; j++) { const a = a0 + j * 2.09 + (r() - 0.5) * 0.5; parts.push(clump(Math.cos(a) * 0.09, 0.87 + 0.03 * j, Math.sin(a) * 0.09, 0.085, 0.5, r() * 50, 0, 1.0, true)); } }
    parts.push(clump(0, 0.93, 0, 0.075, 1.25, r() * 50, 0, 1.05, true));
    models.whitepine.push(joinParts(parts));
  }
  // Monterey cypress: a trunk bent by the sea wind and flat, layered pads of dark foliage swept to one side
  models.cypress = [];
  for (let k = 0; k < 2; k++) {
    const r = rnd(391 + k * 13), lean = 0.12 + 0.06 * r(), parts = [limb(0, -0.05, 0, lean, 0.45, 0, 0.08, 0.05, true, 0.8)];
    for (let i = 0; i < 4; i++) { const a = (i - 1.5) * 0.8 + r() * 0.3; parts.push(limb(lean, 0.42, 0, lean + Math.cos(a) * 0.3, 0.6 + 0.06 * i, Math.sin(a) * 0.3, 0.035, 0.016, false, 0.8)); }
    // a broad, flat-topped, wind-shorn canopy: overlapping thick pads, swept to one side
    parts.push(clump(lean + 0.05, 0.74, 0, 0.34, 0.5, r() * 50, 1, 1, true));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.28 + r() * 0.4, rad = 0.2 + 0.2 * r(), y = 0.64 + 0.22 * r();
      parts.push(clump(lean + Math.cos(a) * rad * 1.15, y, Math.sin(a) * rad * 0.85, 0.17 + 0.07 * r(), 0.55, r() * 50, 0, 0.88 + 0.18 * r(), true));
    }
    models.cypress.push(joinParts(parts));
  }
  // tropical trees and shrubs. Their colours are their own (the instance colour only brightens or dims them).
  // a strip of triangles from raw points, given both faces so it shows from above and below
  const strip = (P, C, rows, cols) => {
    const pos = [], col = [], idx = [];
    for (let i = 0; i < P.length; i++) { pos.push(...P[i]); col.push(...C[i]); }
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
      idx.push(a, c, b, b, c, d, a, b, c, b, d, c);
    }
    return { pos, idx, col };
  };
  // heather: a loose, airy brush of many fine wiry stems, green-brown below and pink-purple where the flowers sit along
  // the upper half of each stem, so a drift of it reads as soft colour with grass and light showing through, not as a
  // lump. No solid body at all. Each stem is a thin spindle with both faces, lit as one soft mound (normals lean up
  // and out from the plant's middle), so it never goes dark the way thin blades do when lit face by face.
  {
    const hp = [], rr = (k => () => (k = (k * 16807) % 2147483647) / 2147483647)(91);
    const blooms = ['#7e3f7c', '#8f4a88', '#733f78', '#9c5491', '#844784', '#6c3f74'].map(h => new THREE.Color(h));
    const stemLo = new THREE.Color('#26301a'), stemMid = new THREE.Color('#3c3f22'), dry = new THREE.Color('#5e5434');
    const N = 14, NF = 6;
    for (let i = 0; i < N + NF; i++) {
      const fill = i >= N;   // short, dark, splayed foliage filling the bottom, so a drift has body without a solid lump
      const a = (i / N) * 6.28 + rr() * 0.6, rad = Math.sqrt(rr()) * 0.42, bx = Math.cos(a) * rad, bz = Math.sin(a) * rad;
      const h = fill ? 0.12 + 0.08 * rr() : (0.34 + 0.26 * rr()) * (1 - 0.4 * rad / 0.42), lean = fill ? 0.7 + 0.5 * rr() : 0.06 + 0.26 * (rad / 0.42) + 0.08 * rr();
      const tx = bx + Math.cos(a) * lean * h, tz = bz + Math.sin(a) * lean * h;
      const face = rr() * 6.28, fx = Math.cos(face), fz = Math.sin(face);
      const top = fill ? stemMid : rr() < 0.15 ? dry : blooms[i % blooms.length];
      const U = [0, 0.42, 1], W = fill ? [0.03, 0.045, 0.01] : [0.016, 0.034, 0.012], P = [], C = [], nrm = [];
      const nx = bx * 1.2 + fx * 0.5, nz = bz * 1.2 + fz * 0.5;
      for (const [k, u] of U.entries()) {
        const cx = bx + (tx - bx) * u, cz = bz + (tz - bz) * u, cy = h * u * (1 - 0.12 * u * lean);
        const col = u < 0.4 ? stemLo.clone().lerp(stemMid, u * 2.5) : stemMid.clone().lerp(top, Math.min(1, (u - 0.3) * 2.6));
        col.multiplyScalar(0.78 + 0.3 * u);
        for (const sgn of [-1, 1]) { P.push([cx + fx * W[k] * sgn, cy, cz + fz * W[k] * sgn]); C.push([col.r, col.g, col.b]); const ny = 0.35 + 0.45 * u, nl = Math.hypot(nx, ny, nz); nrm.push(nx / nl, ny / nl, nz / nl); }
      }
      const st = strip(P, C, 3, 2); st.nrm = nrm; st.softK = 1; hp.push(st);
    }
    models.heather = joinParts(hp);
  }
  // coconut palm: a slim curved trunk with growth rings, a crown of long drooping fronds, a few coconuts
  models.palm = [];
  for (let k = 0; k < 3; k++) {
    const r = rnd(211 + k * 19), parts = [];
    const bend = 0.08 + 0.1 * r(), top = [bend, 0.86, 0];
    const segs = 9;
    for (let i = 0; i < segs; i++) {
      const u0 = i / segs, u1 = (i + 1) / segs;
      const x0 = bend * u0 * u0, x1 = bend * u1 * u1;
      parts.push(part(new THREE.CylinderGeometry(1, 1, 1, 6, 1, false), (v, c) => {
        const u = v.y + 0.5, rad = (0.036 - 0.014 * (u0 + (u1 - u0) * u)) * (u < 0.15 ? 1.12 : 1);
        v.set(v.x * rad + x0 + (x1 - x0) * u, (u0 + (u1 - u0) * u) * 0.86, v.z * rad);
        const ring = u < 0.15 ? 0.78 : 1;
        c.set('#9c8466').multiplyScalar(ring * (0.85 + 0.25 * u0));
      }));
    }
    const nf = 8 + k, green = new THREE.Color('#4f9a34'), dark = new THREE.Color('#2f6e26'), tip = new THREE.Color('#8fb84a');
    for (let f = 0; f < nf; f++) {
      const a = f / nf * Math.PI * 2 + r() * 0.4, len = 0.36 + 0.1 * r(), rise = 0.05 + 0.05 * r(), droop = 0.24 + 0.08 * r();
      const ca = Math.cos(a), sa = Math.sin(a), P = [], C = [], n = 7;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), out = len * u, y = top[1] + rise * Math.sin(u * Math.PI * 0.6) - droop * u * u;
        const w = 0.1 * Math.sin(Math.min(1, u * 1.15) * Math.PI) + 0.004;
        for (const s2 of [-1, 0, 1]) {
          const fy = y - (s2 === 0 ? 0 : 0.018 * (0.4 + u));        // leaflets hang either side of the rib
          P.push([top[0] + ca * out - sa * w * s2, fy, top[2] + sa * out + ca * w * s2]);
          const cc2 = (s2 === 0 ? dark : green).clone().lerp(tip, u * 0.55).multiplyScalar(0.92 + 0.16 * r());
          C.push([cc2.r, cc2.g, cc2.b]);
        }
      }
      parts.push(strip(P, C, n, 3));
    }
    for (let i = 0; i < 4; i++) parts.push(clump(top[0] + Math.cos(i * 1.7) * 0.03, top[1] - 0.03, Math.sin(i * 1.7) * 0.03, 0.022, 1, 3 + i, 0, 1, false));
    const last = parts.length; for (let i = last - 4; i < last; i++) for (let j = 0; j < parts[i].col.length; j += 3) { parts[i].col[j] = 0.42; parts[i].col[j + 1] = 0.3; parts[i].col[j + 2] = 0.16; }
    models.palm.push(joinParts(parts));
  }
  // monkeypod and rain trees: a short trunk that splits low, and a wide, flat umbrella of a crown
  models.canopy = [];
  for (let k = 0; k < 2; k++) {
    const r = rnd(241 + k * 13), parts = [limb(0, -0.05, 0, 0, 0.32, 0, 0.05, 0.035, true, 0.9)];
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28 + r(); parts.push(limb(0, 0.3, 0, Math.cos(a) * 0.24, 0.58, Math.sin(a) * 0.24, 0.026, 0.012, false, 0.9)); }
    const crown = [clump(0, 0.68, 0, 0.42, 0.42, r() * 50, 1, 1, true)];
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + r(); crown.push(clump(Math.cos(a) * 0.3, 0.64 + 0.06 * r(), Math.sin(a) * 0.3, 0.2 + 0.05 * r(), 0.55, r() * 50, 1, 1, true)); }
    const lc = new THREE.Color('#5aa040');
    for (const cp of crown) for (let j = 0; j < cp.col.length; j += 3) { cp.col[j] *= lc.r * 1.15; cp.col[j + 1] *= lc.g * 1.15; cp.col[j + 2] *= lc.b * 1.15; }
    parts.push(...crown);
    models.canopy.push(joinParts(parts));
  }
  // hibiscus and bougainvillea: a glossy green bush covered in red, pink and orange flowers
  {
    const r = rnd(271), parts = [];
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * 6.28, s2 = 0.28 + 0.12 * r();
      const cl = clump(Math.cos(a) * 0.24, 0.3 + 0.1 * r(), Math.sin(a) * 0.24, s2, 0.8, r() * 40, 1, 1, false);
      for (let j = 0; j < cl.col.length; j += 3) {
        const g2 = 0.55 + 0.25 * cl.col[j + 1]; cl.col[j] = 0.25 * g2; cl.col[j + 1] = 0.62 * g2; cl.col[j + 2] = 0.22 * g2;
        const h = hn3(j, i, 7); if (h < 0.22) { const fc = [[2.4, 0.35, 0.4], [2.5, 0.8, 1.4], [2.6, 1.2, 0.3]][Math.floor(h * 13.6) % 3]; cl.col[j] = fc[0] * 0.5; cl.col[j + 1] = fc[1] * 0.5; cl.col[j + 2] = fc[2] * 0.5; }
      }
      parts.push(cl);
    }
    models.hibiscus = [joinParts(parts)];
  }
  // jungle undergrowth: a big glossy mound of leaves, no flowers
  {
    const r = rnd(291), parts = [];
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28, s2 = 0.3 + 0.12 * r(); const cl = clump(Math.cos(a) * 0.26, 0.32 + 0.12 * r(), Math.sin(a) * 0.26, s2, 0.9, r() * 40, 0, 1, false); for (let j = 0; j < cl.col.length; j += 3) { const g2 = 0.5 + 0.35 * cl.col[j + 1]; cl.col[j] = 0.24 * g2; cl.col[j + 1] = 0.58 * g2; cl.col[j + 2] = 0.2 * g2; } parts.push(cl); }
    models.leafbush = [joinParts(parts)];
  }
  // tree fern: a thin dark trunk and a crown of arching feathery fronds (jungle understorey)
  models.fern = [];
  {
    const r = rnd(281), parts = [limb(0, -0.05, 0, 0.02, 0.62, 0, 0.05, 0.04, true, 0.55)];
    const top = [0.02, 0.62, 0], nf = 11;
    for (let f = 0; f < nf; f++) {
      const a = f / nf * Math.PI * 2 + r() * 0.3, len = 0.5, ca = Math.cos(a), sa = Math.sin(a), P = [], C = [], n = 6;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), out = len * u, y = top[1] + 0.16 * Math.sin(u * Math.PI * 0.7) - 0.28 * u * u, w = 0.09 * Math.sin(Math.min(1, u * 1.1) * Math.PI) + 0.004;
        for (const s2 of [-1, 0, 1]) { P.push([top[0] + ca * out - sa * w * s2, y - (s2 ? 0.015 : 0), sa * out + ca * w * s2]); const c3 = new THREE.Color(s2 ? '#4f9a3a' : '#3a7a2e').multiplyScalar(0.9 + 0.2 * r()); C.push([c3.r, c3.g, c3.b]); }
      }
      parts.push(strip(P, C, n, 3));
    }
    models.fern.push(joinParts(parts));
  }
  // jungle broadleaf: a tall pale trunk with buttress roots, a high, deep crown of big uneven clumps, vines hanging down
  models.jungle = [];
  for (let k = 0; k < 3; k++) {
    const r = rnd(421 + k * 9), parts = [limb(0, -0.05, 0, 0, 0.5, 0, 0.05, 0.03, true, 1.15)];
    for (let i = 0; i < 3; i++) { const a = i / 3 * 6.28 + r(); parts.push(limb(0, 0.05, 0, Math.cos(a) * 0.09, -0.04, Math.sin(a) * 0.09, 0.03, 0.01, false, 1.1)); }
    for (let i = 0; i < 3; i++) { const a = i / 3 * 6.28 + r(); parts.push(limb(0, 0.42, 0, Math.cos(a) * 0.2, 0.6, Math.sin(a) * 0.2, 0.022, 0.01, false, 1)); }
    parts.push(clump(0, 0.72, 0, 0.36, 0.78, r() * 50, 1, 1, true));
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + r() * 0.5, rad = 0.26 + 0.08 * r(); parts.push(clump(Math.cos(a) * rad, 0.6 + 0.2 * r(), Math.sin(a) * rad, 0.2 + 0.07 * r(), 0.8, r() * 50, 0, 0.82 + 0.26 * r(), true)); }
    // vines: thin dark strands from the crown
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + r() * 0.6, rad = 0.2 + 0.2 * r(), x = Math.cos(a) * rad, z = Math.sin(a) * rad, L = 0.22 + 0.32 * r(); parts.push(limb(x, 0.66 - L, z, x * 1.05, 0.7, z * 1.05, 0.006, 0.004, false, 0.45)); }
    models.jungle.push(joinParts(parts));
  }
  // far tropical woods: a cheap palm (trunk and a few fronds, its own colours) and a dark, flat jungle crown
  {
    const parts = [limb(0, -0.05, 0, 0.06, 0.86, 0, 0.02, 0.012, false, 1.2)];
    for (let f = 0; f < 6; f++) {
      const a = f / 6 * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), P = [], C = [];
      for (let i = 0; i < 3; i++) { const u = i / 2, out = 0.4 * u, y = 0.86 + 0.06 * Math.sin(u * 2) - 0.22 * u * u, w = 0.09 * Math.sin(Math.min(1, u * 1.2) * Math.PI) + 0.01; for (const s2 of [-1, 1]) { P.push([0.06 + ca * out - sa * w * s2, y, sa * out + ca * w * s2]); C.push([0.32, 0.6, 0.22]); } }
      parts.push(strip(P, C, 3, 2));
    }
    models.farPalm = joinParts(parts);
    CLUMP_FINE = 0; CARDS_ON = true; CARD_FEW = 0.65; CARD_BIG = 1.4;
    models.farJungle = joinParts([limb(0, -0.05, 0, 0, 0.55, 0, 0.06, 0.03, false, 1), clump(0, 0.72, 0, 0.42, 0.55, 11, 1, 1, true), clump(0.2, 0.66, 0.1, 0.24, 0.55, 13, 0, 0.9, true)]);
  }
  // light versions for the woods far off: one crown, a few tiers
  CLUMP_FINE = 0; CARDS_ON = false; CARD_FEW = 1; CARD_BIG = 1;
  models.farLeaf = joinParts([limb(0, -0.05, 0, 0, 0.5, 0, 0.08, 0.04, false, 1), clump(0, 0.64, 0, 0.4, 0.85, 7, 1, 1, true)]);
  {
    const parts = [limb(0, -0.05, 0, 0, 0.4, 0, 0.045, 0.02, false, 0.95)];
    for (let i = 0; i < 3; i++) { const u = i / 3, tp = tier(0.18 + u * 0.62, 0.36 - u * 0.1, (1 - u * 0.75) * 0.5, i * 2.1, 8); for (let j = 0; j < tp.col.length; j++) tp.col[j] *= 0.86 + 0.24 * u; parts.push(tp); }
    models.farPine = joinParts(parts);
  }
  // the tree, bush and rock models are shared by every hole: marked so freeing a hole never frees them
  const keep = v => { if (!v) return; if (Array.isArray(v)) v.forEach(keep); else if (v.isBufferGeometry) { v.userData.keep = true; if (v.userData.cards) v.userData.cards.userData.keep = true; } };
  for (const k in models) keep(models[k]);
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
// long grass: a sheaf of thin blades, each a tapering strip of three segments that arches out and over, darker at
// the root and pale at the tip, so close to the camera it reads as grass and not as flat shards
export function longGrassTuft() {
  const P = [], Cc = [], r = rnd(11);
  for (let i = 0; i < 9; i++) {
    const a = r() * Math.PI * 2, rad = Math.sqrt(r()) * 0.2, h = 0.55 + 0.45 * r(), w0 = 0.022 + 0.012 * r(), bend = 0.25 + 0.45 * r();
    const bx = Math.cos(a) * rad, bz = Math.sin(a) * rad, ox = Math.cos(a), oz = Math.sin(a), px = -oz, pz = ox;
    const pt = t => { const lean = bend * t * t; return [bx + ox * lean * h, h * (t - 0.35 * bend * t * t), bz + oz * lean * h]; };
    const shade = t => [0.4 + 0.75 * t, 0.46 + 0.7 * t, 0.36 + 0.55 * t];
    for (let k = 0; k < 2; k++) {
      const t0 = k / 2, t1 = (k + 1) / 2, a0 = pt(t0), a1 = pt(t1), wA = w0 * (1 - t0 * 0.6), wB = w0 * (1 - t1 * 0.6) * (k === 1 ? 0 : 1);
      const L0 = [a0[0] - px * wA, a0[1], a0[2] - pz * wA], R0 = [a0[0] + px * wA, a0[1], a0[2] + pz * wA], L1 = [a1[0] - px * wB, a1[1], a1[2] - pz * wB], R1 = [a1[0] + px * wB, a1[1], a1[2] + pz * wB];
      const c0 = shade(t0), c1 = shade(t1);
      P.push(...L0, ...R0, ...R1, ...L0, ...R1, ...L1); Cc.push(...c0, ...c0, ...c1, ...c0, ...c1, ...c1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
  g.computeVertexNormals();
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
      // the skyline fits the place: ridged peaks by default; a long, even wooded ridge (the North and South Mountains
      // either side of the Annapolis Valley); rounded highlands with flat tops cut by valleys (Cape Breton); low
      // rolling hills (a coast or a links)
      let ridge = 0, amp = 1;
      const sh = opts.shape;
      if (sh === 'ridge') ridge = 0.62 + 0.14 * Math.sin(a * 4 + ph) + 0.07 * Math.sin(a * 11 + ph2) + 0.03 * Math.sin(a * 23 + ph);
      else if (sh === 'highland') { const v = 0.55 + 0.3 * Math.sin(a * 2 + ph) + 0.18 * Math.sin(a * 5 + ph2) + 0.07 * Math.sin(a * 13 + ph); ridge = Math.pow(Math.min(1, Math.max(0, v) * 1.45), 0.55) * (0.9 + 0.1 * Math.sin(a * 29 + ph)); }
      else if (sh === 'rolling') ridge = 0.45 + 0.28 * Math.sin(a * 3 + ph) + 0.16 * Math.sin(a * 7 + ph2) + 0.06 * Math.sin(a * 15 + ph);
      else for (const fr of [3, 7, 13]) { ridge += amp * (1 - Math.abs(Math.sin(a * fr + ph + fr * 0.37))) ** 2; amp *= 0.45; }
      let hTop = (L.h + L.amp * ridge * (0.55 + 0.45 * Math.sin(a * 2 + ph2))) * (opts.scale || 1);
      const gone = opts.skip && opts.skip(a);
      if (gone) hTop *= 0.12;
      for (let j = 0; j <= rows; j++) {
        const u = j / rows;
        const rad = L.R + (u - 0.5) * L.R * 0.18 * (1 + 0.5 * Math.sin(a * 5 + ph));
        const h = -20 + (hTop + 20) * Math.sin(u * Math.PI) ** 0.8 * (u < 0.5 ? 1 : 0.7 + 0.3 * Math.sin(a * 7 + ph));
        P.push(cx + Math.sin(a) * rad + (r() - 0.5) * 14, (gone && opts.under != null ? opts.under : h) + (j > 0 && j < rows ? (r() - 0.5) * (sh ? 8 : 30) : 0), -(cd + Math.cos(a) * rad) + (r() - 0.5) * 14);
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
  const comp = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, tBloom: { value: null }, uExpo: { value: 0.9 }, uSat: { value: 1.34 }, uBloom: { value: 0.45 }, uCon: { value: 1.14 } }, vertexShader: vs, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tSrc; uniform sampler2D tBloom; uniform float uExpo; uniform float uSat; uniform float uBloom; uniform float uCon;
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      void main(){
        vec3 c = texture2D(tSrc, vUv).rgb + texture2D(tBloom, vUv).rgb * uBloom;
        c = aces(c * uExpo);
        float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, uSat);
        c = toSRGB(c);
        c = clamp((c - 0.46) * uCon + 0.46, 0.0, 1.0);   // a little more contrast: the shaded sides of the ground and the trees read deeper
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
    // glow: false skips the soft glow's five passes (nothing in the picture is bright enough to glow); the colour,
    // contrast and vignette are the same either way
    render(scene, camera, glow = true) {
      size();
      renderer.setRenderTarget(main); renderer.render(scene, camera);
      if (glow) {
        bright.uniforms.tSrc.value = main.texture; pass(bright, a);
        for (const k of [1, 2]) {
          blur.uniforms.tSrc.value = a.texture; blur.uniforms.uDir.value.set(k / a.width, 0); pass(blur, b);
          blur.uniforms.tSrc.value = b.texture; blur.uniforms.uDir.value.set(0, k / a.height); pass(blur, a);
        }
      }
      comp.uniforms.tSrc.value = main.texture; comp.uniforms.tBloom.value = a.texture; comp.uniforms.uBloom.value = glow ? 0.45 : 0; pass(comp, null);
    },
    dispose() { [main, a, b].forEach(t => t && t.dispose()); main = a = b = null; w = h = 0; }
  };
}
