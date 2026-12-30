// Flag stealing's rules (moved out of main.js, Dec 30): where the flags stand, the points for a claim, who holds each
// flag, and a player's own best. The game's screens and its online play stay in main.js.
import * as GLASS from './glass.js?v=4e7676ed6b';
export function makeFlags(seed) {
  const R = GLASS.rng(seed * 7 + 3), out = [];
  const bands = [[42, 62], [60, 85], [82, 108], [105, 130], [128, 152], [148, 172], [168, 192], [185, 212]];
  for (const [lo, hi] of bands) for (let t = 0; t < 120; t++) {
    const d = lo + R() * (hi - lo), x = (R() - 0.5) * 58;
    if (out.every(f => Math.hypot(f.x - x, f.d - d) > 30)) { out.push({ x: Math.round(x * 10) / 10, d: Math.round(d * 10) / 10, r: Math.round(Math.max(5, Math.min(11, d * 0.055)) * 10) / 10 }); break; }
  }
  return out;
}
export const flagPts = (d, r) => Math.max(1, Math.round(100 * (1 - d / r)));
// who holds each flag: the closest claim, an exact tie to the earlier shot
export function flagHolders(gm) {
  const H = gm.flags.map(() => null);
  for (const c of gm.claims) { const h = H[c.f]; if (!h || c.d < h.d - 1e-6 || (Math.abs(c.d - h.d) <= 1e-6 && (c.t < h.t || (c.t === h.t && c.who < h.who)))) H[c.f] = c; }
  return H;
}
// my own best at each flag, whoever holds it now: the solo score
export function ownBest(gm, who) { let pts = 0; gm.flags.forEach((f, i) => { let best = null; for (const c of gm.claims) if (c.f === i && c.who === who && (!best || c.d < best)) best = c.d; if (best != null) pts += flagPts(best, f.r); }); return pts; }
