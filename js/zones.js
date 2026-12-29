// Hand controls: hold one hand up in a marked spot round your body, and the camera changes the shot for you, so a
// whole round needs no touch on the phone or key on the computer.
//   out to your side at shoulder height: aim left or right (it keeps stepping while you hold it there)
//   up and out above your shoulder:       draw or fade
//   straight up (from either shoulder):   the main action (spin on the tee or fairway; next, go or done elsewhere)
// "Left" is the player's own left, so a raised left hand works the left-hand spot. A spot works only with one hand:
// the other hand has to be well away from it, so a swing or a waggle (both hands on the grip) can never set one off,
// and only while the player is standing up out of their stance (never at address or during a swing). The hand has
// to stay in the spot for a moment (a ring fills) before anything happens.
// Positions are measured in torso lengths (shoulders to hips), so they fit any size of player and any distance.
//   both hands straight up, apart (held a little longer): "Not a swing", the last shot taken back
export const ZONES = ['top', 'highL', 'highR', 'outL', 'outR', 'both'];
export const ZONE_SIDE = { top: 0, highL: -1, outL: -1, highR: 1, outR: 1, both: 0 };
const LIVE = { idle: 1, cooldown: 0, nobody: 0, address: 0, backswing: 0, downswing: 0, follow: 0 };

export function createZoneReader(opts = {}) {
  const HOLD = opts.hold || 0.75, REPEAT = opts.repeat || 0.5, GRACE = 0.4;   // a hand lost for a moment doesn't restart the hold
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
    // each hand (and its elbow) seen from its own shoulder: ang is the arm's angle from straight up (0) to straight
    // out to that side (90; negative leans in over the head), reach how far from the shoulder, in torso lengths
    const arm = (i, side, sh) => {
      const w = P(i), dx = (w.x - sh.x) * leftSign * side / u, dy = (sh.y - w.y) / u;
      return { v: w.v, x: w.x, y: w.y, ox: (w.x - mx) * leftSign * side / u, up: (my - w.y) / u, headUp: (nose.y - w.y) / u, ang: Math.atan2(dx, dy) * 180 / Math.PI, reach: Math.hypot(dx, dy), edge: w.y < 0.03 };
    };
    const L = arm(15, 1, ls), R = arm(16, -1, rs);
    L.elbow = arm(13, 1, ls); R.elbow = arm(14, -1, rs);
    return { u, L, R };
  }
  // the spots, by the arm's angle from its shoulder. Neighbouring spots overlap a little for the spot already being
  // held (stick), so a hand at the border doesn't flip between straight up and draw or fade.
  //   top:  within 21 degrees of straight up (or leaning in over the head), hand at least 0.55 above the shoulder
  //   high: 24 to 64 degrees out, reaching at least 0.6
  //   out:  70 to 115 degrees, reaching at least 0.7
  function zoneOf(h, other, cur) {
    if (other.v > 0.3 && Math.hypot(h.x - other.x, h.y - other.y) < 0.6 * (h.u || 1)) return null;   // both hands together: holding the club
    if (other.v > 0.5 && other.up > 0.35) return null;                                                // both hands up: not a control
    const st = (z, d) => cur === z ? d : 0;
    if (h.v < 0.6) {
      // the hand is lost (often off the top of the picture): an elbow raised straight up still says "top"
      const e = h.elbow;
      if (e && e.v >= 0.5 && other.v > 0.5 && e.up > 0.4 && e.ang > -70 && e.ang < 21 + st('top', 5)) return 'top';
      return null;
    }
    if (h.ang > -80 && h.ang < 21 + st('top', 5) && h.up > 0.55) return 'top';
    if (h.ang >= 24 - st('high', 4) && h.ang <= 64 + st('high', 5) && h.reach > 0.6 && h.up > 0.3) return 'high';
    if (h.ang >= 70 - st('out', 5) && h.ang <= 115 && h.reach > 0.7) return 'out';
    return null;
  }
  function feed(t, lm, aspect, state) {
    // after a real swing, a few seconds' rest: a one-handed finish held up high is not a control
    if (state !== lastState) { if (state === 'downswing' || state === 'follow' || state === 'cooldown') blockUntil = Math.max(blockUntil, t + 2.6); else if (!LIVE[state] && state !== 'address') blockUntil = Math.max(blockUntil, t + 0.6); lastState = state; }
    let z = null;
    // "address" counts too for a hand held well above the shoulder: with one hand lost off the top of the picture,
    // the other one hanging still can look like an address, but nobody addresses the ball with an arm over their head
    const semi = state === 'address';
    if (enabled && lm && (LIVE[state] || semi) && t >= blockUntil) {
      const w = where(lm, aspect);
      if (w) {
        w.L.u = w.R.u = 1; const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / w.u;
        const tog = dist(w.L, w.R) < 0.6;
        // both hands up over the shoulders and apart, standing (not at address): the one two-handed signal. Hands
        // together up high (a swing's finish, a stretch) are never it.
        if (!tog && !semi && w.L.v >= 0.6 && w.R.v >= 0.6 && w.L.up > 0.55 && w.R.up > 0.55) z = 'both';
        else if (!tog) {
          const base = c => c && c !== 'top' ? c.slice(0, -1) : c;
          const curL = cur && (cur === 'top' || cur.endsWith('L')) ? base(cur) : null, curR = cur && (cur === 'top' || cur.endsWith('R')) ? base(cur) : null;
          const high = (zn, h) => !semi || (zn === 'top' && (h.v < 0.6 || h.up > 0.6)) || (zn === 'high' && h.up > 0.6) ? zn : null;
          const zl = high(zoneOf({ ...w.L, u: w.u }, { ...w.R, u: w.u }, curL), w.L), zr = high(zoneOf({ ...w.R, u: w.u }, { ...w.L, u: w.u }, curR), w.R);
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
      const held = lastIn - since;   // only time with the hand in the spot counts (a moment lost pauses it, doesn't restart it)
      const need = cur === 'both' ? HOLD * 1.6 : HOLD;   // taking a shot back waits a little longer
      if (!fired && held >= need) { fired = true; lastFire = t; onFire && onFire(cur); }
      // aim, draw and fade keep stepping while the hand stays (the spot straight up fires once)
      // (only with the hand really there, not in the moment's grace after it has gone)
      else if (fired && cur !== 'top' && cur !== 'both' && z === cur && t - lastFire >= REPEAT) { lastFire = t; onFire && onFire(cur, true); }
      k = fired ? 1 : Math.min(1, held / need);
    }
    if (onProgress && (k !== prog || !cur)) { prog = k; onProgress(cur, k); }
    return cur;
  }
  return {
    feed,
    get zone() { return cur; },
    get progress() { return prog; },
    // the ring as it should look at time t (between readings): filling at its rate from when the hold began, for a
    // moment past the last reading at most; once fired, a spot that steps refills from empty for each step
    ringAt(t) {
      if (!cur) return 0;
      if (fired) return cur === 'top' || cur === 'both' ? 1 : Math.min(1, (t - lastFire) / REPEAT);
      return Math.min(0.995, (Math.min(t, lastIn + 0.25) - since) / (cur === 'both' ? HOLD * 1.6 : HOLD));
    },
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
  // drawn where a hand really goes (an arm is about 1.2 torso lengths long): straight up over the head, up and out
  // at 45 degrees, and straight out at shoulder height
  const at = (ox, up, r = 0.32) => ({ x: (mx + ox * u * L) / aspect, y: my - up * u, r: r * u });
  return { top: at(0, 1.2, 0.42), highL: at(1.15, 0.8), highR: at(-1.15, 0.8), outL: at(1.45, 0.05), outR: at(-1.45, 0.05), both: at(0, 1.75, 0.3) };
}
