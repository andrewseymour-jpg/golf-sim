// Made-up body tracking for tests: a right-handed golfer facing the camera, in picture units (height 1), as the
// pose tracker reports it (33 points, x across 0..1, y down 0..1). The same body as tests/swing2.test.mjs, with each
// hand able to go its own way so a raised hand can be made.
export const A = 16 / 9;
export function body(p, noise = 0.003, rnd = Math.random) {
  const R = () => (rnd() - 0.5) * 2 * noise;
  const cx = p.cx ?? 0.5 * A, shY = (p.shY ?? 0.36) - (p.lift || 0), hipY = (p.hipY ?? 0.56) - (p.lift || 0) * 0.5;
  const shW = 0.13 * (p.shW ?? 1), hipW = 0.1 * (p.hipW ?? 1), hipX = cx + (p.sway || 0);
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.95 }));
  const set = (i, x, y, v = 0.95) => lm[i] = { x: (x + R()) / A, y: y + R(), visibility: v };
  set(0, cx, shY - 0.11);
  set(11, cx + shW / 2, shY); set(12, cx - shW / 2, shY);
  set(23, hipX + hipW / 2, hipY); set(24, hipX - hipW / 2, hipY);
  set(27, cx + 0.06, 0.93); set(28, cx - 0.06, 0.93);
  const [lx, ly] = p.left || [p.hands[0] + 0.006, p.hands[1]], [rx, ry] = p.right || [p.hands[0] - 0.006, p.hands[1]];
  set(13, (cx + shW / 2 + lx) / 2, (shY + ly) / 2); set(14, (cx - shW / 2 + rx) / 2, (shY + ry) / 2);
  set(15, lx, ly, p.handVis ?? 0.95); set(16, rx, ry, p.handVis ?? 0.95);
  const wl = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0 }));
  wl[15] = { x: (lx - cx) * 2.5, y: -(ly - shY) * 2.5, z: p.handZ || 0 }; wl[16] = { x: (rx - cx) * 2.5, y: -(ry - shY) * 2.5, z: p.handZ || 0 };
  // the body's 3D points, face-on: aim (degrees, + = right of the target for a right-hander) turns the stance;
  // the left side comes nearer the camera when aiming right
  { const t = -(p.aim || 0) * Math.PI / 180, c = Math.cos(t), sn = Math.sin(t), Z = () => 0;   // (no extra random draws: the other tests keep their numbers)
    const put = (li, ri, half) => { wl[li] = { x: c * half, y: 0, z: sn * half + Z() * 0.01 }; wl[ri] = { x: -c * half, y: 0, z: -sn * half + Z() * 0.01 }; };
    put(11, 12, 0.19); put(23, 24, 0.15); put(27, 28, 0.2); }
  return { lm, wl, aspect: A };
}
export const cx = 0.5 * A, cy = 0.38, r = 0.34;
export const arc = th => [cx + r * Math.sin(th), cy + r * Math.cos(th)];
export const still = (dur, hands = arc(0), extra = {}) => ({ dur, at: () => ({ hands, ...extra }) });
// a full swing: back slowly to the top, down fast, through to the finish, and a moment to stand there.
// speed scales the downswing (1 = an ordinary full swing)
export function swingSeq({ back = 0.9, down = 0.28, top = -160, speed = 1, finish = 1.05 } = {}) {
  const th0 = top * Math.PI / 180, dn = down / speed;
  return [
    still(1.2),
    { dur: back, at: u => ({ hands: arc(th0 * (1 - Math.cos(u * Math.PI)) / 2), shW: 1 - 0.5 * u, hipW: 1 - 0.25 * u }) },
    { dur: dn, at: u => ({ hands: arc(th0 * (1 - u * u)), shW: 0.5 + 0.45 * u, hipW: 0.75 - 0.15 * u }) },
    { dur: 0.8, at: u => ({ hands: arc(-th0 * finish * Math.sin(Math.min(1, u * 2) * Math.PI / 2)), shW: 0.95, hipW: 0.6 }) },
    still(2.0, arc(-th0 * finish))
  ];
}
// a putting stroke: a short pendulum, len in picture units back
export function puttSeq(len = 0.06) {
  return [still(1.2), { dur: 0.6, at: u => ({ hands: [cx - len * Math.sin(u * Math.PI / 2), cy + r] }) }, { dur: 0.5, at: u => ({ hands: [cx - len + (len * 2.3) * u, cy + r] }) }, still(1.5, [cx + len * 1.3, cy + r])];
}
// waggles at address: the club head (hands) twitched back and forth a few times, then still
export function waggleSeq(n = 3) {
  return [still(1.0), { dur: n * 0.5, at: u => ({ hands: arc(-0.35 * Math.abs(Math.sin(u * n * Math.PI))) }) }, still(1.0)];
}
// standing up out of the stance, one hand (left or right, the player's own) held at a spot: 'out', 'high' or 'top'
export function handAt(side, spot, dur = 1.4) {
  const shY = 0.36, u = 0.2, sh = side === 'L' ? cx + 0.065 : cx - 0.065, s = side === 'L' ? 1 : -1;
  const pos = spot === 'out' ? [cx + s * 1.25 * u, shY - 0.1 * u] : spot === 'high' ? [cx + s * 0.85 * u, shY - 1.1 * u] : [cx + s * 0.05, shY - 1.6 * u];
  const rest = [sh - s * 0.0 + s * 0.02, 0.62];   // the other hand hangs by the hip (holding a club, perhaps)
  return { dur, at: () => side === 'L' ? { hands: [0, 0], left: pos, right: [cx - 0.085, 0.62] } : { hands: [0, 0], right: pos, left: [cx + 0.085, 0.62] } };
}
// standing up, both arms hanging
export const standing = dur => ({ dur, at: () => ({ hands: [0, 0], left: [cx + 0.085, 0.62], right: [cx - 0.085, 0.62] }) });
// play a list of steps into fn(frame) at fps, from time t0; returns the end time
export function play(seq, fn, { fps = 30, t0 = 0, noise = 0.003 } = {}) {
  let t = t0;
  for (const step of seq) for (let u = 0; u < step.dur; u += 1 / fps) { fn({ t, ...body(step.at(u / step.dur, u), noise) }); t += 1 / fps; }
  return t;
}
