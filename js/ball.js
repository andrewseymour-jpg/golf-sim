// Reads a wiffle ball from camera frames around impact. Pure maths on grey images, so it can be tested.
// img: { w, h, data: Uint8Array of brightness, t }. ball: { x, y, r } in that image's pixels.

function discStats(img, cx, cy, r) {
  let sum = 0, n = 0, ring = 0, rn = 0;
  const R2 = r * r, O2 = (r * 2.2) ** 2;
  for (let y = Math.max(0, Math.floor(cy - r * 2.2)); y <= Math.min(img.h - 1, Math.ceil(cy + r * 2.2)); y++) {
    for (let x = Math.max(0, Math.floor(cx - r * 2.2)); x <= Math.min(img.w - 1, Math.ceil(cx + r * 2.2)); x++) {
      const d2 = (x - cx) ** 2 + (y - cy) ** 2, v = img.data[y * img.w + x];
      if (d2 <= R2) { sum += v; n++; } else if (d2 <= O2 && d2 > R2 * 2.2) { ring += v; rn++; }
    }
  }
  return { mean: n ? sum / n : 0, ring: rn ? ring / rn : 0 };
}

// Is there a ball (a bright round spot) at this point? Used at setup and before each swing.
export function ballVisible(img, ball) {
  const s = discStats(img, ball.x, ball.y, ball.r);
  return { yes: s.mean - s.ring > 22 && s.mean > 110, contrast: s.mean - s.ring, mean: s.mean };
}

// Finds the brightest round spot in a search box: helps the "find my ball" button
export function findBall(img, box, r) {
  let best = null;
  const step = Math.max(1, Math.round(r / 2));
  for (let y = Math.max(0, box.y0); y < Math.min(img.h, box.y1); y += step) {
    for (let x = Math.max(0, box.x0); x < Math.min(img.w, box.x1); x += step) {
      const s = discStats(img, x, y, r);
      const score = s.mean - s.ring;
      if (s.mean > 120 && (!best || score > best.score)) best = { x, y, r, score };
    }
  }
  return best && best.score > 25 ? best : null;
}

// ref: frame from address (ball sitting there). post: frames after impact, oldest first. after: a frame ~0.4 s later.
// targetSide: +1 if the target is toward +x in the picture (face-on). view: 'face-on' | 'down-the-line'
export function readLaunch(ref, post, after, ball, targetSide, view) {
  const out = { hit: null, launch: null, dir: null, conf: 0, seen: 0 };
  const r0 = ballVisible(ref, ball);
  if (!r0.yes) return out;                                          // no ball to read
  out.dbg = { refMean: Math.round(r0.mean), contrast: Math.round(r0.contrast) };
  if (after) {
    const a = discStats(after, ball.x, ball.y, ball.r);
    out.dbg.afterMean = Math.round(a.mean);
    // ball gone: the spot has dropped toward its surroundings
    out.hit = (r0.mean - a.mean) > Math.max(18, r0.contrast * 0.45);
  }
  const thr = Math.max(105, r0.mean * 0.78);
  const area0 = Math.PI * ball.r * ball.r;
  const pts = [];
  for (const f of post) {
    const { w, h } = f;
    const mask = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) if (f.data[i] > thr && f.data[i] - ref.data[i] > 30) mask[i] = 1;
    // blank the original spot (the ball may still be sitting there in the first frame)
    for (let y = Math.max(0, Math.floor(ball.y - ball.r * 1.6)); y <= Math.min(h - 1, ball.y + ball.r * 1.6); y++)
      for (let x = Math.max(0, Math.floor(ball.x - ball.r * 1.6)); x <= Math.min(w - 1, ball.x + ball.r * 1.6); x++) mask[y * w + x] = 0;
    const comps = components(mask, w, h, f.data);
    let best = null;
    for (const c of comps) {
      if (c.n < area0 * 0.25 || c.n > area0 * 30) continue;
      if (c.minor > ball.r * 1.8) continue;                          // too fat to be a ball or its blur
      if (c.mean < r0.mean * 0.84) continue;                         // a wiffle ball is about the brightest thing there
      const dx = c.cx - ball.x, dy = c.cy - ball.y;
      if (dy > ball.r * 1.5) continue;                               // balls don't go into the ground
      if (Math.hypot(dx, dy) < ball.r * 1.8) continue;               // still at the spot: not launched yet
      if (view === 'face-on') {
        if (dx * targetSide < ball.r) continue;                      // must head toward the target side
        const ang = Math.atan2(-dy, Math.abs(dx)) * 180 / Math.PI;
        if (ang > 52 || ang < -6) continue;                          // steeper than any real launch: the club or an arm
      }
      const prev = pts[pts.length - 1];
      const dFromPrev = prev ? Math.hypot(c.cx - prev.x, c.cy - prev.y) : 0;
      const away = Math.hypot(dx, dy);
      if (prev && away < Math.hypot(prev.x - ball.x, prev.y - ball.y)) continue;  // must keep moving away
      // the long axis of a blur streak should point back toward the ball's spot
      const ang = Math.atan2(dy, dx), along = Math.abs(Math.cos(ang - c.axis));
      const score = (c.elong > 1.6 ? along * 2 : 1) - away / (w * 2) - dFromPrev / (w * 4);
      if (!best || score > best.score) best = { x: c.cx, y: c.cy, score, n: c.n, elong: c.elong };
    }
    if (best) pts.push(best);
    if (pts.length >= 2) break;
  }
  out.seen = pts.length;
  if (!pts.length) return out;
  const p = pts[pts.length - 1];
  const dx = p.x - ball.x, dy = ball.y - p.y;                       // dy: up is positive
  if (view === 'face-on') {
    out.launch = Math.max(0, Math.min(60, Math.atan2(dy, Math.abs(dx)) * 180 / Math.PI));
  } else {
    // down the line: sideways drift in the picture against how far it climbed toward the horizon
    out.dir = Math.max(-20, Math.min(20, Math.atan2(dx, Math.max(4, dy)) * 180 / Math.PI * 0.55));
  }
  out.conf = Math.min(1, 0.35 + 0.3 * pts.length + (out.hit ? 0.2 : 0));
  return out;
}

function components(mask, w, h, img) {
  const seen = new Uint8Array(w * h), out = [], stack = [];
  for (let i = 0; i < w * h; i++) {
    if (!mask[i] || seen[i]) continue;
    let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sv = 0;
    stack.push(i); seen[i] = 1;
    while (stack.length) {
      const j = stack.pop(), x = j % w, y = (j / w) | 0;
      n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sv += img ? img[j] : 0;
      if (n > 6000) break;
      const nb = [j - 1, j + 1, j - w, j + w];
      for (const k of nb) {
        if (k < 0 || k >= w * h || seen[k] || !mask[k]) continue;
        if ((k === j - 1 && x === 0) || (k === j + 1 && x === w - 1)) continue;
        seen[k] = 1; stack.push(k);
      }
    }
    stack.length = 0;
    const cx = sx / n, cy = sy / n;
    const a = sxx / n - cx * cx, b = sxy / n - cx * cy, c = syy / n - cy * cy;
    const tr = a + c, det = a * c - b * b, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
    const l1 = tr / 2 + disc, l2 = Math.max(0, tr / 2 - disc);
    out.push({ n, mean: sv / n, cx, cy, axis: 0.5 * Math.atan2(2 * b, a - c), major: 2 * Math.sqrt(l1), minor: 2 * Math.sqrt(l2), elong: Math.sqrt(l1 / Math.max(l2, 0.25)) });
  }
  return out;
}
