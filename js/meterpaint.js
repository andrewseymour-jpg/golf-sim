// The keyboard meter's look (Andrew, Dec 28: "more pastel", "dial it back"): a slim rounded bar with a thin cream
// rim and a faint watercolour wash, painted once into a canvas per size, so a swing only moves the ink line and
// the power fill by transform (choppy meters were a complaint). Colours are soft: butter for straight and for the
// power fill, pale to deeper blue for curl, light coral for a mishit.

// a seeded value noise over the bar, smooth in both directions (sx, sy: cell size in pixels)
function noise(w, h, sx, sy, seed) {
  let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const gw = Math.ceil(w / sx) + 2, gh = Math.ceil(h / sy) + 2, g = new Float32Array(gw * gh);
  for (let i = 0; i < g.length; i++) g[i] = rnd() - 0.5;
  const out = new Float32Array(w * h), sm = t => t * t * (3 - 2 * t);
  for (let y = 0; y < h; y++) {
    const fy = y / sy, iy = Math.floor(fy), ty = sm(fy - iy);
    for (let x = 0; x < w; x++) {
      const fx = x / sx, ix = Math.floor(fx), tx = sm(fx - ix), a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
      out[y * w + x] = (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
    }
  }
  return out;
}
const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const PAL = { paper: [253, 248, 234], pale: [255, 249, 226], gold: [248, 217, 138], sky: [207, 230, 232], blue: [134, 182, 212], coral: [236, 164, 148], ink: [74, 88, 86], over: [238, 172, 150] };

// the bar's inner part, where the colours sit, as fractions of the canvas width: the rim takes the rest
export function inner(w, h) { const rim = Math.max(2, Math.round(h * 0.17)); return { l: rim + 1, r: w - rim - 1, rim }; }

// the contact bar's colour at u (-1 left end .. 1 right end), for the zone edges the swing uses
export function contactColour(u, Z) {
  const q = Math.abs(u);
  let c = mix(PAL.pale, PAL.gold, smooth(Z.perfect * 0.7, Z.perfect * 1.25, q));
  c = mix(c, PAL.sky, smooth(Z.straight - 0.02, Z.straight + 0.02, q));
  c = mix(c, PAL.blue, smooth(Z.straight + 0.02, Z.curl - 0.04, q));
  return mix(c, PAL.coral, smooth(Z.curl - 0.012, Z.curl + 0.012, q));
}

// paint one bar: kind 'paper' (empty), 'power' (the butter fill, deepening toward full, light coral past it) or
// 'contact'; marks: fractions of the inner part to draw as faint pencil ticks
export function paintBar(cv, kind, opts = {}) {
  const w = cv.width, h = cv.height, ctx = cv.getContext('2d'), img = ctx.createImageData(w, h), px = img.data;
  const { l, r, rim } = inner(w, h), R = h / 2 - 0.5, iw = r - l;
  const n1 = noise(w, h, Math.max(8, h * 1.6), Math.max(4, h * 0.45), 3 + (opts.seed || 0)), n2 = noise(w, h, Math.max(4, h * 0.4), Math.max(3, h * 0.25), 11 + (opts.seed || 0));
  const full = opts.full != null ? opts.full : 1, marks = opts.marks || [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // distance inside the rounded bar (a pill): negative outside
    const cy = h / 2, ex = x + 0.5 < R ? R - (x + 0.5) : x + 0.5 > w - R ? x + 0.5 - (w - R) : 0, ey = Math.abs(y + 0.5 - cy);
    const dOut = R - Math.hypot(ex, ey), i = (y * w + x) * 4, nn = n1[y * w + x], m = n2[y * w + x];
    if (dOut < -1) { px[i + 3] = 0; continue; }
    const a = Math.max(0, Math.min(1, dOut + 0.5));
    let c = PAL.paper, wash = 1 + nn * 0.05 + m * 0.025;
    const dIn = dOut - rim;   // inside the coloured part when positive
    if (kind !== 'paper' && dIn > -0.8) {
      const u = (x + 0.5 - l) / iw;
      let k;
      if (kind === 'power') k = u <= full ? mix(PAL.pale, PAL.gold, Math.min(1, u / full * 1.1)) : PAL.over;
      else k = contactColour(u * 2 - 1, opts.zones);
      const t = Math.max(0, Math.min(1, dIn + 0.8)), pool = Math.exp(-Math.max(0, dIn) / Math.max(2, h * 0.12)) * 0.07;
      c = mix(c, k, t); wash = wash * (1 - pool * t) + (nn * 0.06 + m * 0.03) * t;
    } else if (dIn > -0.8) wash = 1 + nn * 0.03 + m * 0.015;
    // the rim: a hair darker at its outer edge so the bar reads against grass and sky
    const edge = Math.exp(-Math.max(0, dOut) / 1.2) * 0.16;
    px[i] = Math.max(0, Math.min(255, c[0] * wash * (1 - edge)));
    px[i + 1] = Math.max(0, Math.min(255, c[1] * wash * (1 - edge)));
    px[i + 2] = Math.max(0, Math.min(255, c[2] * wash * (1 - edge * 0.9)));
    px[i + 3] = a * 255;
  }
  ctx.putImageData(img, 0, 0);
  // faint pencil marks (the full mark a little stronger)
  ctx.save(); ctx.lineCap = 'round';
  for (const mk of marks) {
    const x = l + iw * mk.at, strong = !!mk.strong;
    ctx.strokeStyle = `rgba(${PAL.ink.join(',')},${strong ? 0.55 : 0.22})`; ctx.lineWidth = Math.max(1, h * (strong ? 0.07 : 0.045));
    ctx.beginPath(); ctx.moveTo(x, rim + h * (strong ? 0.05 : 0.38)); ctx.lineTo(x, h - rim - h * 0.05); ctx.stroke();
  }
  ctx.restore();
}

// the moving line: a thin rounded ink stroke with a cream halo, painted once
export function paintMark(cv) {
  const w = cv.width, h = cv.height, ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  const lw = Math.max(3, w * 0.34), x = w / 2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = `rgb(${PAL.paper.join(',')})`; ctx.lineWidth = lw + Math.max(3, w * 0.28);
  ctx.beginPath(); ctx.moveTo(x, lw); ctx.lineTo(x, h - lw); ctx.stroke();
  ctx.strokeStyle = `rgb(${PAL.ink.join(',')})`; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.moveTo(x, lw); ctx.lineTo(x, h - lw); ctx.stroke();
}
