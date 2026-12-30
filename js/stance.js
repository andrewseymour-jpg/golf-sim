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
// Andrew, Dec 29: "I squared up but then nothing changed when I moved to direct the shot". It also reads while the
// player stands and turns before settling (a short, live window), so the line follows the turn as it happens; a
// settled address then steadies it over up to 2 seconds; from the start of the backswing it holds what it had. A hand
// raised (to a hand spot) pauses the live reading, so working the spots doesn't move it.
const SWINGING = s => s === 'backswing' || s === 'downswing' || s === 'follow';
export function handsDown(lm) {
  if (!lm || !lm[15] || !lm[16] || !lm[11] || !lm[23]) return false;
  const shY = (lm[11].y + lm[12].y) / 2, hipY = (lm[23].y + lm[24].y) / 2, mid = shY + 0.55 * (hipY - shY);
  return lm[15].y > mid && lm[16].y > mid;
}
export function createStanceReader({ keep = 40, need = 8, liveKeep = 0.6, liveNeed = 4 } = {}) {
  let buf = [], live = [], held = null;
  const med = b => { const s = b.map(q => q.a).sort((x, y) => x - y); return s[s.length >> 1]; };
  return {
    feed(t, lm, wl, state) {
      if (SWINGING(state)) { if (held == null) held = buf.length >= need ? med(buf) : live.length >= liveNeed ? med(live) : null; return; }
      held = null;
      const a = turnOf(lm, wl);
      if (state !== 'address') buf = [];
      if (a == null) return;
      if (state === 'address') { buf.push({ t, a }); while (buf.length > keep || (buf.length && t - buf[0].t > 2)) buf.shift(); }
      if (state === 'address' || handsDown(lm)) { live.push({ t, a }); while (live.length && t - live[0].t > liveKeep) live.shift(); }
      else live = [];
    },
    // the settled reading at address if there is one, else the live one while standing; held through the swing
    raw() { if (held != null) return held; if (buf.length >= need) return med(buf); return live.length >= liveNeed ? med(live) : null; },
    get settled() { return buf.length >= need; },
    get n() { return buf.length; },
    clear() { buf = []; live = []; held = null; }
  };
}
// from the turn against square to the aim it gives: nothing inside the dead band (small wobbles), then the turn
// beyond it, easing in from the band's edge so the line never jumps, at most max degrees.
// Andrew, Dec 30, on his own camera: "the stance adjustment is a little too sensitive". Normal now gives about two
// thirds of a degree of aim for each degree turned past a 5 degree band, growing gently, so a big turn on purpose still
// reaches 30; High is how it was (nearly one for one past 4 degrees); Low is calmer again.
export const SENS = {
  low: { dead: 6, k: 0.45, grow: 70 },
  normal: { dead: 5, k: 0.65, grow: 80 },
  high: { dead: 4, old: true }
};
export function stanceAim(turn, square, sens = 'normal', max = 30) {
  if (turn == null || square == null) return 0;
  const c = SENS[sens] || SENS.normal, a = aimFrom(turn, square), m = Math.abs(a);
  if (m <= c.dead) return 0;
  if (c.old) return Math.sign(a) * Math.min(max, m - c.dead * c.dead / m);
  const e = m - c.dead;
  return Math.sign(a) * Math.min(max, e * (c.k + e / c.grow));
}
// a small hold on the settled reading (degrees of turn): while the body stays within this of the turn last used, the
// line stays where it is, so a 1 or 2 degree sway over the ball doesn't move it
export const HOLD = 1.5;
export function heldTurn(raw, last, hold = HOLD) { return last != null && raw != null && Math.abs(raw - last) < hold ? last : raw; }

// The stance line for one shot (Dec 30, Andrew: "always seems to start far right of the target despite being square
// to the camera"). A square saved once, from another day or another spot for the laptop, made a steady offset. Now
// every shot starts with the line straight at the target: the first still address of the shot is square for that shot,
// and only turning from there moves the line. Walking in and settling never move it. Once turned and still for about a
// second, the line locks until a clear turn again; stepping out of view and setting up again starts straight.
//   step(t, raw, state): t in seconds, raw the body's turn now (degrees, or null), state the tracker's (address, idle,
//   nobody, backswing ...); returns the aim in degrees (+ = right), 0 until the shot's square is set.
export const LINE = { settle: 0.8, still: 2, lockAfter: 1, unlock: 4, away: 1, smooth: 0.5 };
export function createStanceLine(aimOf, opts = {}) {
  const C = { ...LINE, ...opts };
  let base = null, cand = null, used = null, locked = null, still = null, away = null, aim = 0, win = [];
  const reset = () => { base = null; cand = null; used = null; locked = null; still = null; aim = 0; win = []; };
  // the middle of the last half second of readings, so a webcam's flicker and the odd wild reading don't count
  const med = (t, a) => { win.push({ t, a }); while (win.length && t - win[0].t > C.smooth) win.shift(); const s = win.map(q => q.a).sort((x, y) => x - y); return s[s.length >> 1]; };
  return {
    step(t, raw, state) {
      if (state === 'nobody') { if (away == null) away = t; if (t - away >= C.away) reset(); return aim; }
      away = null;
      if (raw == null) return aim;
      raw = med(t, raw);
      if (base == null) {
        // the shot's square: the first address held still for a moment (a reading that wanders starts the wait again)
        if (state !== 'address') { cand = null; return 0; }
        if (!cand || Math.abs(raw - cand.a) > C.still) { cand = { a: raw, t, n: 1, sum: raw }; return 0; }
        cand.n++; cand.sum += raw;
        if (t - cand.t >= C.settle) { base = cand.sum / cand.n; used = base; still = { a: base, t }; }
        return 0;
      }
      if (state !== 'address' && state !== 'idle') return aim;   // (from the backswing on the reader holds its value)
      let turn = raw;
      if (locked != null) { if (Math.abs(turn - locked) < C.unlock) turn = locked; else { locked = null; still = { a: turn, t }; } }
      if (locked == null) {
        if (Math.abs(turn - used) < 1.5) turn = used;                         // a sway of a degree or so: no change
        if (!still || Math.abs(turn - still.a) > C.still) still = { a: turn, t };
        else if (t - still.t >= C.lockAfter) locked = turn;
      }
      used = turn; aim = aimOf(turn, base);
      return aim;
    },
    get base() { return base; },
    get locked() { return locked != null; },
    reset
  };
}
