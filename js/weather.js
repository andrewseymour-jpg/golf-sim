// Weather and the time of day for a round: the light (morning, midday, late afternoon, sunset) and the sky (clear,
// hazy, overcast, light rain, sea fog). It is picked once a round, so the whole round has one mood. Only light rain
// changes how the ball plays (softer fairways and slower greens); everything else is the picture alone.
// The themed courses with a strong look of their own (haunted, Mars, storm) keep theirs.

export const TIMES = ['morning', 'midday', 'golden', 'sunset'];
export const SKIES = ['clear', 'hazy', 'overcast', 'rain', 'fog'];
const OWN_LOOK = ['haunted', 'mars', 'storm'];
const SEA = ['coastal', 'links', 'capebreton'];
const TROPIC = ['hawaii', 'fiji', 'cove', 'pirate'];

// a small seeded random number source
function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pickW = (R, list) => { let s = list.reduce((a, x) => a + x[1], 0) * R(); for (const [v, w] of list) { s -= w; if (s <= 0) return v; } return list[0][0]; };

// the conditions for a round on a course; setting 'changes' picks them, 'clear' keeps the old bright midday
export function pickConditions(course, seed, setting = 'changes') {
  const style = course && course.style;
  if (setting === 'clear' || !course || course.range || OWN_LOOK.includes(style)) return { time: 'midday', sky: 'clear' };
  const R = rng(seed);
  const time = pickW(R, [['morning', 3], ['midday', 4], ['golden', 3], ['sunset', 1.5]]);
  const skies = [['clear', 6], ['hazy', 2], ['overcast', 1.5], ['rain', style === 'winter' ? 0 : 1]];
  if (TROPIC.includes(style)) skies[2][1] = 0.6;
  let sky = pickW(R, skies);
  if (time === 'sunset' && sky === 'rain') sky = 'hazy';   // keep the sunset you came for
  // Fog no longer lies over a whole round (Andrew, Dec 27: "more intermittent and strategic, appearing on a hole to
  // add uncertainty to a risky shot"): a few risky holes are marked fog: true, and on each of those it rolls in
  // about six rounds in ten, never at sunset or in the rain.
  const fog = [];
  if (time !== 'sunset' && sky !== 'rain') (course.holes || []).forEach((h, i) => { if (h.fog && R() < 0.6) fog.push(i); });
  // the tide on a course by the sea, for the whole round: low, middle or high (it moves the sea's edge on a beach)
  const tide = SEA.includes(style) || TROPIC.includes(style) || course.backdrop === 'sea' ? pickW(R, [[1, 1], [0, 1], [-1, 1]]) : 0;
  return Object.assign({ time, sky }, fog.length ? { fog } : {}, tide ? { tide } : {});
}
// the tide in a few words for the hole intro, on a hole with a beach
export const tideWords = t => t > 0 ? 'low tide, a wide beach' : t < 0 ? 'high tide, the sea up close' : '';
export const isWet = c => !!c && c.sky === 'rain';
// how rain changes play: one step softer fairways and one step slower greens
export function wetConditions(firm, greens) {
  const F = ['soft', 'normal', 'firm'], G = ['slow', 'medium', 'fast'];
  return { firm: F[Math.max(0, F.indexOf(firm || 'normal') - 1)], greens: G[Math.max(0, G.indexOf(greens || 'medium') - 1)] };
}
// the conditions on one hole: the round's, with fog rolled in where it was picked for this hole
export function onHole(c, i) { return c && c.fog && c.fog.includes(i) && c.sky !== 'fog' ? { ...c, sky: 'fog' } : c; }
// a few words for the hole intro, like "Late afternoon, sea fog"
export function describe(c) {
  if (!c || (c.time === 'midday' && c.sky === 'clear')) return '';
  const t = { morning: 'Early morning', midday: 'Midday', golden: 'Late afternoon', sunset: 'Sunset' }[c.time];
  const s = { clear: '', hazy: 'hazy', overcast: 'overcast', rain: 'light rain (softer greens)', fog: 'fog rolling in' }[c.sky];
  return s ? `${t}, ${s}` : t;
}

// ---- the picture: a course's mood, changed for the light and the sky ----
const hex = c => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return toHex(A.map((v, i) => v + (B[i] - v) * t)); };
const shade = (a, k) => toHex(hex(a).map(v => v * k));
export function moodWith(base, c) {
  if (!c || (c.time === 'midday' && c.sky === 'clear')) return base;
  const m = { ...base };
  if (c.time === 'morning') {
    Object.assign(m, { sunEl: 15, sunAz: (base.sunAz || 0) + 70, sunI: base.sunI * 0.92 });
    m.sun = mix(base.sun, '#ffd8a8', 0.6); m.horizon = mix(base.horizon, '#f6e0c8', 0.55); m.haze = mix(base.haze, '#e8dccc', 0.4);
    m.sky = mix(base.sky, '#6aa2d8', 0.35); m.hazeDist = base.hazeDist * 0.85; m.hemiI = base.hemiI * 0.92;
  } else if (c.time === 'golden') {
    Object.assign(m, { sunEl: 13, sunAz: (base.sunAz || 0) - 55, sunI: base.sunI * 0.98 });
    m.sun = mix(base.sun, '#ffc07a', 0.7); m.horizon = mix(base.horizon, '#f8cf98', 0.6); m.haze = mix(base.haze, '#e8c8a0', 0.45);
    m.sky = mix(base.sky, '#2f63b0', 0.3); m.hemiSky = mix(base.hemiSky, '#f0d4b0', 0.35); m.hemiI = base.hemiI * 0.9;
  } else if (c.time === 'sunset') {
    Object.assign(m, { sunEl: 7, sunAz: (base.sunAz || 0) - 75, sunI: base.sunI * 0.8 });
    m.sun = mix(base.sun, '#ffae7a', 0.55); m.horizon = mix(base.horizon, '#f6a87c', 0.7); m.haze = mix(base.haze, '#d8a49a', 0.5);
    m.sky = mix(base.sky, '#3a5a98', 0.45); m.hemiSky = mix(base.hemiSky, '#c8b0c4', 0.45); m.hemiGround = shade(base.hemiGround, 0.92); m.hemiI = base.hemiI * 0.9;
    m.mtn = (base.mtn || []).map(x => mix(x, '#6a5a7a', 0.4));
  }
  if (c.sky === 'hazy') { m.hazeDist *= 0.58; m.cloud = Math.min(1, (m.cloud || 0.5) + 0.12); m.sky = mix(m.sky, m.horizon, 0.25); }
  if (c.sky === 'overcast' || c.sky === 'rain') {
    const g = c.sky === 'rain' ? 0.62 : 0.5;
    m.sunI *= c.sky === 'rain' ? 0.5 : 0.58; m.cloud = 0.92; m.sky = mix(m.sky, '#8c99a6', g); m.horizon = mix(m.horizon, '#c4cbd0', g);
    m.haze = mix(m.haze, '#aab4ba', g); m.sun = mix(m.sun, '#e8ecf0', 0.6); m.hemiI *= 1.12; m.hazeDist *= c.sky === 'rain' ? 0.5 : 0.75;
    m.mtn = (m.mtn || []).map(x => mix(x, '#8a949c', 0.4));
  }
  if (c.sky === 'fog') {
    m.hazeDist = 300; m.haze = mix(m.haze, '#dfe6ea', 0.7); m.horizon = mix(m.horizon, '#e6ecee', 0.7); m.sky = mix(m.sky, '#c8d4dc', 0.6);
    m.sunI *= 0.62; m.cloud = 0.85; m.hemiI *= 1.12; m.mtn = (m.mtn || []).map(x => mix(x, '#dfe6ea', 0.7));
    m.fog = 1; m.fogCol = mix(m.haze, '#eef2f3', 0.5);   // banks of thick fog lying low (look.js seaFog)
  }
  return m;
}
