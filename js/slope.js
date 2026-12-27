// The slope of a green as the player sees it along a putt. Heading h points the putt: forward is (sin h, -cos h) in
// world x and z, and the right is (cos h, sin h). up is the climb forward, across the climb to the right.
// Kept on its own so the tests can check it against the putt itself (tests/slope.test.mjs).
const sample = (env, x0, z0, x1, z1, h) => {
  let up = 0, across = 0, n = 0;
  for (const k of [0, 0.25, 0.5, 0.75, 1]) {
    const sl = env.slope(x0 + (x1 - x0) * k, z0 + (z1 - z0) * k); if (!sl) continue;
    up += sl.gx * Math.sin(h) - sl.gz * Math.cos(h); across += sl.gx * Math.cos(h) + sl.gz * Math.sin(h); n++;
  }
  return n ? { up: up / n, across: across / n } : null;
};
// the slope arrow between the ball and the hole: ang points down the slope (0 straight ahead, + to the right), the way
// a putt breaks
export function greenSlopeAt(env, ball, pin, h) {
  const s = sample(env, ball.x, -ball.d, pin.x, -pin.d, h); if (!s) return null;
  return { pct: Math.hypot(s.up, s.across) * 100, ang: Math.atan2(-s.across, -s.up), up: s.up, across: s.across };
}
// the climb along a putt's own line over its length (+ uphill), for the pace help
export function puttClimb(env, start, h, D) {
  const s = sample(env, start.x, start.z, start.x + Math.sin(h) * D, start.z - Math.cos(h) * D, h);
  return s ? s.up : 0;
}
