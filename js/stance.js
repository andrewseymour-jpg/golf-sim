// Stance aiming (Andrew, Dec 29: "Is it possible for squareness to the camera also to affect ball direction?" ...
// "Build stance aiming"). While the player stands still at address, how far their body is turned from square moves
// the aim line, live; the shot goes where the line points. The turn is read from the pose tracker's 3D guess of the
// shoulders, hips and ankles (how much nearer the camera one side is than the other), many readings averaged over the
// still moment, against what square looks like from this camera (taken once, standing square: see main.js).
// Small wobbles are ignored, the line eases to its place, and the reading is held from the moment the backswing
// starts. Raising a hand to work the hand controls doesn't move it: only a settled address is read.
//
// Angles here are in degrees, + when the player's left side is farther from the camera than their right. The aim
// it gives is in the game's terms, + = right of the target, for either hand (see aimFrom).
const LS = 11, RS = 12, LH = 23, RH = 24, LA = 27, RA = 28;
const W = { sh: 0.4, hip: 0.35, ft: 0.25 };
// the body's turn in one reading, from the world points (metres); null when the points aren't good enough
export function turnOf(lm, wl) {
  if (!wl || !lm) return null;
  const seen = i => lm[i] && (lm[i].visibility == null || lm[i].visibility > 0.5);
  const ang = (a, b) => Math.atan2((wl[a].z || 0) - (wl[b].z || 0), (wl[a].x || 0) - (wl[b].x || 0)) * 180 / Math.PI;
  let sum = 0, w = 0;
  if (seen(LS) && seen(RS)) { sum += W.sh * ang(LS, RS); w += W.sh; }
  if (seen(LH) && seen(RH)) { sum += W.hip * ang(LH, RH); w += W.hip; }
  if (seen(LA) && seen(RA)) { sum += W.ft * ang(LA, RA); w += W.ft; }
  return w >= 0.7 ? sum / w : null;
}
// turned away from square (degrees) into the aim (degrees, + = right): face-on, the left side farther from the camera
// points the shot left of the target for either hand. Down the line, square has one shoulder behind the other, so the
// square reading itself is near 90 degrees, and the same rule holds against it.
export function aimFrom(turn, square) {
  let d = turn - square; while (d > 180) d -= 360; while (d < -180) d += 360;
  return -d;
}
// the still moment at address: readings gathered while the player is at address, the middle one used
export function createStanceReader({ keep = 40, need = 8 } = {}) {
  let buf = [];
  return {
    feed(t, lm, wl, state) {
      if (state !== 'address') { if (state !== 'backswing' && state !== 'downswing' && state !== 'follow') buf = []; return; }
      const a = turnOf(lm, wl); if (a == null) return;
      buf.push({ t, a }); while (buf.length > keep || (buf.length && t - buf[0].t > 2)) buf.shift();
    },
    raw() { if (buf.length < need) return null; const s = buf.map(q => q.a).sort((x, y) => x - y); return s[s.length >> 1]; },
    get n() { return buf.length; },
    clear() { buf = []; }
  };
}
// from the turn against square to the aim it gives: nothing inside the dead band (small wobbles), then the turn
// beyond it, easing in from the band's edge so the line never jumps, at most max degrees
export function stanceAim(turn, square, dead = 4, max = 30) {
  if (turn == null || square == null) return 0;
  const a = aimFrom(turn, square), m = Math.abs(a);
  return m <= dead ? 0 : Math.sign(a) * Math.min(max, m - dead * dead / m);
}
