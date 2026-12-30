// A shot's shape in words and degrees (moved out of main.js, Dec 30, so no local name can hide these helpers again,
// as one did to bendDeg in keyboardSwing on Dec 30).
// degrees of bend for a share of the scale (small shares curl a little, the ends the most; the old two steps of
// 2.8 and 4.6 degrees sit at about 55% and 100%)
export const BEND_MAX = 4.6;
export const bendDeg = f => { f = Math.max(-1, Math.min(1, +f || 0)); return Math.sign(f) * BEND_MAX * Math.pow(Math.abs(f), 0.8); };
// "Fade 35%", "Draw 100%", "Straight"
export function bendLabel(f, left) { f = +f || 0; if (Math.abs(f) < 0.001) return 'Straight'; const draw = (f < 0) !== !!left; return (draw ? 'Draw ' : 'Fade ') + Math.round(Math.abs(f) * 100) + '%'; }
// a curl's name: for a right-hander a ball that bends left is a draw
export function bendName(b, left) {
  if (!b) return 'Straight';
  const draw = (b < 0) !== !!left;
  return Math.abs(b) > 1 ? (draw ? 'Big draw' : 'Big fade') : (draw ? 'Draw' : 'Fade');
}
