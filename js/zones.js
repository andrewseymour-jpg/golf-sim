// Hand controls: hold one hand up in a marked spot round your body, and the camera changes the shot for you, so a
// whole round needs no touch on the phone or key on the computer.
//   out to your side at shoulder height: aim left or right (it keeps stepping while you hold it there)
//   up and out above your shoulder:       draw or fade
//   straight up over your head:           the main action (spin on the tee or fairway; next, go or done elsewhere)
// "Left" is the player's own left, so a raised left hand works the left-hand spot. A spot works only with one hand:
// the other hand has to be well away from it, so a swing or a waggle (both hands on the grip) can never set one off,
// and only while the player is standing up out of their stance (never at address or during a swing). The hand has
// to stay in the spot for a moment (a ring fills) before anything happens.
// Positions are measured in torso lengths (shoulders to hips), so they fit any size of player and any distance.
export const ZONES = ['top', 'highL', 'highR', 'outL', 'outR'];
export const ZONE_SIDE = { top: 0, highL: -1, outL: -1, highR: 1, outR: 1 };
const LIVE = { idle: 1, cooldown: 0, nobody: 0, address: 0, backswing: 0, downswing: 0, follow: 0 };

export function createZoneReader(opts = {}) {
  const HOLD = opts.hold || 0.75, REPEAT = opts.repeat || 0.5, GRACE = 0.18;
  let onFire = opts.onFire || null, onProgress = opts.onProgress || null;
  let cur = null, since = 0, lastIn = 0, fired = false, lastFire = 0, blockUntil = 0, lastState = 'nobody', prog = 0, enabled = true;
  // where each hand is, in torso lengths: ox is how far out it is to the player's own side of the middle of the
  // shoulders (positive = outward), up how far above the shoulder line
  function where(lm, aspect) {
    const P = i => ({ x: lm[i].x * aspect, y: lm[i].y, v: lm[i].visibility == null ? 1 : lm[i].visibility });
    const ls = P(11), rs = P(12), lh = P(23), rh = P(24), nose = P(0);
    if (ls.v < 0.5 || rs.v < 0.5 || lh.v < 0.4 || rh.v < 0.4) return null;
    const mx = (ls.x + rs.x) / 2, my = (ls.y + rs.y) / 2, hy = (lh.y + rh.y) / 2;
    const u = Math.max(0.05, hy - my);
    // the player's own left is the side their left shoulder is on in the picture
    const leftSign = Math.sign(ls.x - rs.x) || 1;
    const hand = (i, side) => { const w = P(i); return { v: w.v, x: w.x, y: w.y, ox: (w.x - mx) * leftSign * side / u, up: (my - w.y) / u, headUp: (nose.y - w.y) / u }; };
    return { u, L: hand(15, 1), R: hand(16, -1) };
  }
  function zoneOf(h, other) {
    if (h.v < 0.6) return null;
    if (other.v > 0.3 && Math.hypot(h.x - other.x, h.y - other.y) < 0.6 * (h.u || 1)) return null;   // both hands together: holding the club
    if (other.v > 0.5 && other.up > 0.35) return null;                                                // both hands up: not a control
    if (h.ox < 0.32 && h.headUp > 0.3) return 'top';
    if (h.ox >= 0.45 && h.up > 0.75) return 'high';
    if (h.ox >= 0.9 && h.up > -0.3 && h.up < 0.5) return 'out';
    return null;
  }
  function feed(t, lm, aspect, state) {
    // after a real swing, a few seconds' rest: a one-handed finish held up high is not a control
    if (state !== lastState) { if (state === 'downswing' || state === 'follow' || state === 'cooldown') blockUntil = Math.max(blockUntil, t + 2.6); else if (!LIVE[state]) blockUntil = Math.max(blockUntil, t + 0.6); lastState = state; }
    let z = null;
    if (enabled && lm && LIVE[state] && t >= blockUntil) {
      const w = where(lm, aspect);
      if (w) {
        w.L.u = w.R.u = 1; const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / w.u;
        const tog = dist(w.L, w.R) < 0.6;
        if (!tog) {
          const zl = zoneOf({ ...w.L, u: w.u }, { ...w.R, u: w.u }), zr = zoneOf({ ...w.R, u: w.u }, { ...w.L, u: w.u });
          const name = (zn, side) => zn === 'top' ? 'top' : zn ? zn + side : null;
          const a = name(zl, 'L'), b = name(zr, 'R');
          z = a && b ? null : a || b;
        }
      }
    }
    if (z && z === cur) lastIn = t;
    else if (z && z !== cur) { cur = z; since = t; lastIn = t; fired = false; }
    else if (!z && cur && t - lastIn > GRACE) { cur = null; fired = false; }
    let k = 0;
    if (cur) {
      const held = t - since;
      if (!fired && held >= HOLD) { fired = true; lastFire = t; onFire && onFire(cur); }
      else if (fired && (cur === 'outL' || cur === 'outR') && t - lastFire >= REPEAT) { lastFire = t; onFire && onFire(cur, true); }
      k = fired ? 1 : Math.min(1, held / HOLD);
    }
    if (onProgress && (k !== prog || !cur)) { prog = k; onProgress(cur, k); }
    return cur;
  }
  return {
    feed,
    get zone() { return cur; },
    get progress() { return prog; },
    setEnabled(v) { enabled = !!v; if (!enabled) { cur = null; prog = 0; } },
    setHandlers(h) { if (h.onFire) onFire = h.onFire; if (h.onProgress) onProgress = h.onProgress; }
  };
}

// where to draw each spot on a picture of the player, in the picture's own 0..1 units (for the camera preview):
// centred on the spot, with its radius
export function zoneMarks(lm, aspect) {
  const P = i => ({ x: lm[i].x * aspect, y: lm[i].y });
  const ls = P(11), rs = P(12), lh = P(23), rh = P(24);
  const mx = (ls.x + rs.x) / 2, my = (ls.y + rs.y) / 2, u = Math.max(0.05, (lh.y + rh.y) / 2 - my), L = Math.sign(ls.x - rs.x) || 1;
  const at = (ox, up) => ({ x: (mx + ox * u * L) / aspect, y: my - up * u, r: 0.32 * u });
  return { top: at(0, 1.55), highL: at(0.85, 1.05), highR: at(-0.85, 1.05), outL: at(1.25, 0.15), outR: at(-1.25, 0.15) };
}
