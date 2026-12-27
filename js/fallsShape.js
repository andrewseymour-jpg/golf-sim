// The shape of a waterfall's setting, shared by the ground (course.js) and the model (falls.js), so the hillside the
// fall is cut into, the stream above it, its cascade and the trees on it all line up. Prop-local metres before the
// prop's scale: x across, z toward the hole (+z), y up; the rock face stands near z = -4, its back at z = -6.5.
// Three kinds, so no two falls on a course look alike.
export const FALLS = {
  // a tall single fall through a notch; the stream above comes down a cascade first
  tall: { lipY: 16.5, lipW: 4.2, rise: 0.22, ledge: 0.55, ledgeSide: -1, step: [7, 3], seed: 1 },
  // a narrower fall in two drops, over the top onto a broad ledge, then down again
  step: { lipY: 13.5, lipW: 3.0, rise: 0.26, ledge: 0.5, ledgeSide: 0, step: [6.5, 2.6], seed: 2 },
  // a lower, wider fall that spreads over a lumpy lip in many threads
  wide: { lipY: 10, lipW: 7.5, rise: 0.18, ledge: 0, step: [8, 2.2], seed: 3 }
};
export const kindOf = k => FALLS[k] ? k : 'tall';
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const n1 = (x, s) => Math.sin(x * 0.37 + s * 1.7) * 0.6 + Math.sin(x * 0.91 + s * 3.1) * 0.3 + Math.sin(x * 2.3 + s) * 0.1;
export const cliffH = V => V.lipY + 4 + V.lipW * 0.25;
// half the width of the rock face, and how far out the hill reaches
export const halfW = V => 14 + V.lipW * 0.6;
export const REACH = 48;
// how much of the notch the stream has cut at x (1 in its middle)
export const notchK = (V, x) => Math.exp(-Math.pow(x / (V.lipW * 0.85), 2));
// the top edge of the rock face across its width
export const topY = (V, x) => { const H = cliffH(V); return H - (H - V.lipY) * notchK(V, x) + n1(x, V.seed) * 1.1 * (1 - notchK(V, x)); };
// where the stream runs, meandering down the hillside to the lip (v: metres behind the back of the face)
export const streamX = (V, v) => Math.sin(v * 0.16 + V.seed) * 2.4 * smooth(2, 12, v);
// the ground behind the face, before the channel: from the top edge, climbing on into the jungle, with one step up
// (a little rock band) that the stream comes down as a white cascade
export const backY = (V, x, v) => topY(V, x) + V.rise * Math.max(0, v) * (1 - 0.35 * smooth(18, 45, v)) + V.step[1] * smooth(V.step[0], V.step[0] + 2.2, v);
// the hillside's rise above the ground round about at (x, z): it climbs behind the face, and beside it, behind the
// rock that wraps round the pool, so the fall sits in a hollow cut into the hill, with a channel where the stream comes down. Zero in front, where
// the pool is.
export function hillY(V, x, z, wing = 1) {   // (wing: how much of the hill beside the fall to keep, 0 to 1)
  const v = -z - 6.5, ax = Math.abs(x), H = cliffH(V), hw = halfW(V);
  if (ax > REACH || v > 38 || z > 6) return 0;
  const back = smooth(-0.5, 2.5, v) * backY(V, x, v) * (1 - smooth(30, 46, ax)) * (1 - smooth(26, 38, v));
  const sideFwd = wing * smooth(hw - 5, hw + 12, ax) * smooth(6, -3, z) * (H * 0.8 + V.rise * Math.max(0, v)) * (1 - smooth(34, 48, ax));
  let h = Math.max(back, sideFwd);
  if (v > -1) h -= 1.1 * Math.exp(-Math.pow((x - streamX(V, v)) / 2.4, 2)) * smooth(-1, 3, v);
  return Math.max(0, h);
}
