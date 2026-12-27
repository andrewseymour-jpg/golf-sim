// The cover behind the menus when no round is on: a painted picture of Margaree Bluffs (rendered from the game once,
// cover/*.webp), with a little life drawn over it on one small canvas: a few leaves drifting down, long grass swaying
// in the near corners, and now and then a gull gliding across the sky. While it shows, the 3D view isn't drawn at all,
// so the menu costs the laptop next to nothing. With reduced motion on, the grass is drawn once and nothing moves.

const still = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
let cv = null, cx = null, W = 0, H = 0, dpr = 1, on = false, raf = 0, last = 0, t = 0;
let leaves = [], blades = [], gull = null, nextGull = 6, stillDrawn = false, drawn = false;

function rnd(a, b) { return a + Math.random() * (b - a); }

function size() {
  dpr = Math.min(1.5, window.devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // grass in the two near corners, thicker toward the edge of the picture
  blades = [];
  const n = Math.round(Math.min(90, 30 + W / 22)), u = Math.min(W, H);
  for (let i = 0; i < n; i++) {
    const left = i % 2 === 0, k = Math.pow(Math.random(), 1.6);   // most near the very corner
    const x = left ? k * W * 0.22 : W - k * W * 0.22;
    const h = u * (0.06 + 0.11 * (1 - k)) * rnd(0.7, 1.15);
    blades.push({ x, h, w: u * rnd(0.004, 0.008), lean: (left ? 1 : -1) * rnd(0.05, 0.3), ph: rnd(0, 6.28), sp: rnd(0.7, 1.2),
      c: ['#6f8a33', '#8a9a3e', '#a8a24a', '#5f7a2e', '#c2b25c'][Math.floor(Math.random() * 5)] });
  }
  blades.sort((a, b) => a.h - b.h);
  if (!leaves.length) for (let i = 0; i < Math.round(Math.min(12, 5 + W / 220)); i++) leaves.push(newLeaf(true));
}

function newLeaf(anywhere) {
  const u = Math.min(W, H);
  return { x: anywhere ? rnd(0, W) : rnd(-0.1 * W, W * 0.7), y: anywhere ? rnd(0, H) : rnd(-0.15 * H, -0.02 * H), s: u * rnd(0.008, 0.014),
    vx: rnd(14, 34), vy: rnd(18, 34), rot: rnd(0, 6.28), vr: rnd(-1.2, 1.2), ph: rnd(0, 6.28),
    c: ['#d98a2b', '#c8642c', '#e0b23e', '#9aa63c', '#b8502a'][Math.floor(Math.random() * 5)] };
}

function drawGrass(time) {
  for (const b of blades) {
    const sway = Math.sin(time * b.sp + b.ph + b.x * 0.004) * 0.09 + Math.sin(time * 0.37 + b.x * 0.002) * 0.05;
    const a = b.lean + sway, tipX = b.x + Math.sin(a) * b.h, tipY = H - Math.cos(a) * b.h;
    const mx = b.x + Math.sin(a * 0.5) * b.h * 0.55, my = H - Math.cos(a * 0.5) * b.h * 0.55;
    cx.fillStyle = b.c;
    cx.beginPath(); cx.moveTo(b.x - b.w, H + 2); cx.quadraticCurveTo(mx - b.w * 0.6, my, tipX, tipY); cx.quadraticCurveTo(mx + b.w * 0.6, my, b.x + b.w, H + 2); cx.closePath(); cx.fill();
  }
}

function drawLeaf(l) {
  cx.save(); cx.translate(l.x, l.y); cx.rotate(l.rot); cx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(l.rot * 1.7)));   // it turns over as it falls
  cx.fillStyle = l.c; cx.beginPath(); cx.moveTo(-l.s, 0); cx.quadraticCurveTo(0, -l.s * 0.75, l.s, 0); cx.quadraticCurveTo(0, l.s * 0.75, -l.s, 0); cx.fill();
  cx.strokeStyle = 'rgba(60,40,20,0.35)'; cx.lineWidth = Math.max(0.6, l.s * 0.08); cx.beginPath(); cx.moveTo(-l.s, 0); cx.lineTo(l.s * 0.9, 0); cx.stroke();
  cx.restore();
}

function drawGull(g) {
  // a gull gliding, with a few slow wing beats now and then
  const beat = (Math.sin(g.t * 5.5) * 0.5 + 0.5) * (Math.sin(g.t * 0.7 + g.ph) > 0.55 ? 1 : 0.15), s = g.s, y = g.y + Math.sin(g.t * 0.6) * s * 0.8;
  const lift = s * (0.15 + 0.55 * beat);
  cx.strokeStyle = 'rgba(48,52,58,0.85)'; cx.lineWidth = Math.max(1.2, s * 0.14); cx.lineCap = 'round';
  cx.beginPath(); cx.moveTo(g.x - s, y - lift * 0.4); cx.quadraticCurveTo(g.x - s * 0.45, y - lift, g.x, y); cx.quadraticCurveTo(g.x + s * 0.45, y - lift, g.x + s, y - lift * 0.4); cx.stroke();
}

function step(now) {
  if (!on) return;
  raf = requestAnimationFrame(step);
  if (now - last < 32) return;   // about 30 a second is plenty for drifting leaves
  const dt = Math.min(0.1, (now - last) / 1000); last = now; t += dt;
  cx.clearRect(0, 0, W, H);
  for (const l of leaves) {
    l.x += (l.vx + Math.sin(t * 1.3 + l.ph) * 22) * dt; l.y += (l.vy + Math.cos(t * 0.9 + l.ph) * 8) * dt; l.rot += l.vr * dt;
    if (l.y > H + 20 || l.x > W + 30) Object.assign(l, newLeaf(false));
    drawLeaf(l);
  }
  if (!gull && (nextGull -= dt) <= 0) { const u = Math.min(W, H), dir = Math.random() < 0.5 ? 1 : -1; gull = { dir, x: dir > 0 ? -40 : W + 40, y: H * rnd(0.08, 0.28), s: u * rnd(0.014, 0.022), v: W / rnd(14, 20), t: 0, ph: rnd(0, 6) }; }
  if (gull) { gull.t += dt; gull.x += gull.dir * gull.v * dt; drawGull(gull); if (gull.x < -60 || gull.x > W + 60) { gull = null; nextGull = rnd(10, 24); } }
  drawGrass(t);
}

export function coverStart() {
  if (!cv) { cv = document.getElementById('cover-fx'); if (!cv) return; cx = cv.getContext('2d'); addEventListener('resize', () => { if (cv) { size(); if (!on || still()) { cx.clearRect(0, 0, W, H); drawGrass(0); } } }); }
  if (on || stillDrawn) return;
  size(); drawn = true;
  if (still()) { cx.clearRect(0, 0, W, H); drawGrass(0); stillDrawn = true; return; }   // reduced motion: the grass, standing still
  on = true; last = performance.now(); raf = requestAnimationFrame(step);
}
// stopped (another screen, or a round): the canvas is cleared, so no leaf hangs frozen in the air
export function coverStop() { if (!drawn) return; on = false; stillDrawn = false; drawn = false; cancelAnimationFrame(raf); if (cx) cx.clearRect(0, 0, W, H); }
document.addEventListener('visibilitychange', () => { if (document.hidden) coverStop(); });
