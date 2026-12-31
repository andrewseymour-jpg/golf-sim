// The level a score counts as (Andrew, Dec 31): "If a player customizes and uses one of the settings for an easier
// level, the score records as that. For example, all intermediate settings and one easy setting makes the score get
// logged as 'easy'". Each setting that changes how hard the game is has its values in order, easiest first, and each
// level's value on that scale. A value counts as the hardest level whose value is no harder than it, so a value
// between two levels counts as the easier one and one easier than Beginner counts as Beginner. The score counts as
// the easiest level found among the settings, at any point in the round. Pure code: main.js and the tests use it.
export const ORDER = ['beginner', 'intermediate', 'advanced'];
export const NAME = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
// easiest value first
const SCALE = {
  aimGuide: ['full', 'line'],
  wind: ['off', 'light', 'breezy', 'windy'],
  gimme: ['1.5', '0.9', '0.6', '0'],
  assist: ['high', 'medium', 'low'],
  greens: ['slow', 'medium', 'fast'],
  firm: ['soft', 'normal', 'firm'],
  putting: ['auto', 'swing'],
  nearGreen: ['true', 'false'],
};
// each level's own value (the same as the quick settings in main.js)
export const LEVELS = {
  beginner: { aimGuide: 'full', wind: 'off', gimme: 1.5, assist: 'high', greens: 'slow', firm: 'soft', putting: 'auto', nearGreen: true },
  intermediate: { aimGuide: 'full', wind: 'light', gimme: 0.9, assist: 'medium', greens: 'medium', firm: 'normal', putting: 'auto', nearGreen: true },
  advanced: { aimGuide: 'line', wind: 'windy', gimme: 0, assist: 'low', greens: 'fast', firm: 'firm', putting: 'swing', nearGreen: false }
};
// the settings that matter for a way of playing: on the keyboard every putt is your own and the camera's help near
// the green does nothing, so those two only count with the camera; the practice games play the same field, wind and
// aim for everyone, so only shot help changes them
export function keysFor(mode, camera) {
  if (mode === 'game') return ['assist'];
  return camera ? Object.keys(SCALE) : Object.keys(SCALE).filter(k => k !== 'putting' && k !== 'nearGreen');
}
// one setting's value as a level
export function levelOfValue(k, v) {
  const sc = SCALE[k]; if (!sc || v == null) return null;
  const pos = sc.indexOf(String(v)); if (pos < 0) return null;
  let best = 'beginner';
  for (const L of ORDER) { const lp = sc.indexOf(String(LEVELS[L][k])); if (lp <= pos) best = L; }
  return best;
}
// the easiest of a set of levels (null ones ignored)
export function easiest(...ls) {
  let out = null;
  for (const l of ls) if (l && ORDER.includes(l) && (out == null || ORDER.indexOf(l) < ORDER.indexOf(out))) out = l;
  return out;
}
// the level of a whole set of settings: { aimGuide, wind, ... }
export function levelOf(vals, keys = Object.keys(SCALE)) {
  return easiest(...keys.map(k => levelOfValue(k, vals[k])));
}
// which settings set it: the ones at the easiest level, for the line in Settings ("counts as Beginner: wind off")
export function easiestKeys(vals, keys = Object.keys(SCALE)) {
  const lv = levelOf(vals, keys); return keys.filter(k => levelOfValue(k, vals[k]) === lv);
}
