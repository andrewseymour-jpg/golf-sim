// Which body the camera follows (Andrew, Dec 28: a bed behind him was read as a person lying down).
// The body tracker can report more than one body. A golfer stands, so only an upright body counts: the shoulders
// above the hips with the trunk no more than about 60 degrees from upright (a golfer bent over the ball down the line
// leans about 45), and, where the feet show, the feet well below the hips. Once a body has been chosen the camera
// stays on it, the one closest to where it last was, so someone or something else in view can't take over mid-swing.
// Pure logic, no browser APIs, so it can be tested with made-up bodies.

const LS = 11, RS = 12, LH = 23, RH = 24, LA = 27, RA = 28;
const seen = p => p && (p.visibility === undefined || p.visibility > 0.35);

// a body's trunk in picture units (x scaled by the picture's width over its height, so it is square)
export function trunk(lm, aspect = 16 / 9) {
  if (!lm || lm.length < 29) return null;
  const pts = [LS, RS, LH, RH].map(i => lm[i]);
  if (!pts.every(seen)) {
    // one side of the body hidden: use the side that shows
    const sOk = seen(lm[LS]) || seen(lm[RS]), hOk = seen(lm[LH]) || seen(lm[RH]);
    if (!sOk || !hOk) return null;
  }
  const P = i => ({ x: lm[i].x * aspect, y: lm[i].y });
  const both = (a, b) => seen(lm[a]) && seen(lm[b]) ? { x: (P(a).x + P(b).x) / 2, y: (P(a).y + P(b).y) / 2 } : seen(lm[a]) ? P(a) : P(b);
  const sh = both(LS, RS), hip = both(LH, RH);
  const len = Math.hypot(sh.x - hip.x, sh.y - hip.y);
  if (len < 0.02) return null;
  // the feet: the lower of the ankles that show
  const ank = [LA, RA].filter(i => seen(lm[i]) && lm[i].visibility > 0.5).map(i => P(i));
  const feetY = ank.length ? Math.max(...ank.map(a => a.y)) : null;
  return { sh, hip, len, up: (hip.y - sh.y) / len, feetBelow: feetY == null ? null : (feetY - hip.y) / len };
}

// upright enough to be someone standing over a ball
export function upright(lm, aspect) {
  const t = trunk(lm, aspect);
  if (!t) return false;
  if (t.up < 0.5) return false;                              // more than 60 degrees from upright, or upside down
  if (t.feetBelow != null && t.feetBelow < 0.5) return false;  // feet level with the hips: lying down
  return true;
}

// choose one body from the tracker's list (each item: { lm, wl }), or null when none is someone standing.
// prev: the body chosen last time ({ x, y, len } of its hips, in picture units, and fresh: seen under about half a
// second ago), kept by the caller
export function choosePose(list, prev, aspect = 16 / 9) {
  if (!list || !list.length) return null;
  let best = null, bestScore = -Infinity;
  for (const item of list) {
    if (!item || !item.lm || !upright(item.lm, aspect)) continue;
    const t = trunk(item.lm, aspect);
    let score = t.len * 4;                                    // nearer the camera (bigger) is likelier the player
    if (prev) {
      const d = Math.hypot(t.hip.x - prev.x, t.hip.y - prev.y) / Math.max(0.03, prev.len);
      // while the player was seen a moment ago, a body far from where they stood is someone else: wait for the player
      if (prev.fresh && d > 2.5) continue;
      score -= d * 3;                                         // and the one where the player was wins clearly
    }
    if (score > bestScore) { bestScore = score; best = { ...item, at: { x: t.hip.x, y: t.hip.y, len: t.len } }; }
  }
  return best;
}

// A body that isn't standing (a bed, a sofa, a pile of laundry the tracker took for someone lying down) is kept out of
// the picture the tracker reads, by covering where its head was, so the tracker looks again and finds the golfer.
// Covering only the head (the part the tracker finds a body by) keeps the cover clear of the golfer standing in front.
// A cover is a circle in picture fractions: { x, y, r } (x and r in widths, y in heights).
export function decoyCover(lm, aspect = 16 / 9) {
  const t = trunk(lm, aspect); if (!t) return null;
  const head = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => lm[i]).filter(p => p && p.x > -0.2 && p.x < 1.2 && p.y > -0.2 && p.y < 1.2);
  if (!head.length) return null;
  const cx = head.reduce((m, p) => m + p.x, 0) / head.length, cy = head.reduce((m, p) => m + p.y, 0) / head.length;
  // the head and a little round it: most of a trunk length
  const r = Math.max(0.03, 0.8 * t.len) / aspect;
  return { x: cx, y: cy, r };
}
// the trunk and legs of a body lying down, as a few discs (for while nobody standing is found)
export function bodyCovers(lm, aspect = 16 / 9) {
  const t = trunk(lm, aspect); if (!t) return [];
  const r = 0.6 * t.len / aspect, out = [];
  for (const [a, b] of [[11, 12], [23, 24], [25, 26], [27, 28]]) {
    const q = [lm[a], lm[b]].filter(p => p && p.x > -0.2 && p.x < 1.2 && p.y > -0.2 && p.y < 1.2);
    if (q.length) out.push({ x: q.reduce((m, p) => m + p.x, 0) / q.length, y: q.reduce((m, p) => m + p.y, 0) / q.length, r });
  }
  return out;
}
// is this cover over the golfer's own head (they walked to where it is)? Then it should go
export function coverOnBody(c, lm, aspect = 16 / 9) {
  if (!c || !lm || !lm[0]) return false;
  return Math.hypot((lm[0].x - c.x) * aspect, lm[0].y - c.y) < c.r * aspect * 1.1;
}

// The camera's body picker, kept for one camera session: chooses the player from each look, remembers where they
// stand, and builds the covers for bodies that aren't standing. t: seconds.
//   pick(list, t, aspect) -> the chosen { lm, wl } or null
//   covers: the covers to paint over the next picture the tracker reads
export function createPosePicker() {
  let prev = null, prevT = -9, lyingRun = 0, body = [];
  const covers = [];
  return {
    // the head covers stay; while nobody standing is found, the lying body's whole trunk and legs are covered too, so
    // the tracker can't keep following it from look to look (they go as soon as the player is found)
    get covers() { return body.length ? covers.concat(body) : covers; },
    reset() { prev = null; prevT = -9; lyingRun = 0; covers.length = 0; body = []; },
    pick(list, t, aspect = 16 / 9) {
      const fresh = prev && t - prevT < 0.6;
      const p = choosePose(list, prev && { ...prev, fresh }, aspect);
      if (p) {
        prev = p.at; prevT = t; lyingRun = 0; body = [];
        // a cover the player has walked into goes
        for (let i = covers.length - 1; i >= 0; i--) if (coverOnBody(covers[i], p.lm, aspect)) covers.splice(i, 1);
        return p;
      }
      // nobody standing: a body lying down for a couple of looks in a row is covered over (unless it is the player
      // bending down where they stood a moment ago, to tee up or pick up the ball)
      const lying = (list || []).find(q => q && q.lm && !upright(q.lm, aspect));
      if (lying) {
        const tr = trunk(lying.lm, aspect);
        const bending = prev && t - prevT < 2 && tr && Math.hypot(tr.hip.x - prev.x, tr.hip.y - prev.y) < 1.5 * prev.len;
        if (!bending && ++lyingRun >= 2 && covers.length < 4) { const c = decoyCover(lying.lm, aspect); if (c) covers.push(c); lyingRun = 0; }
        if (!bending && covers.length) body = bodyCovers(lying.lm, aspect);
      } else { lyingRun = 0; if (!lying && body.length && !(list || []).length) { /* keep them until something is found */ } }
      return null;
    }
  };
}
