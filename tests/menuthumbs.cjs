// Renders the pictures on the Practice, Games, Driving Range and Short Game cards straight from the game (Andrew,
// Dec 30: "we could easily have a thumbnail on the right side of each option").
//   node tests/menuthumbs.cjs [names...]   (needs the game at http://localhost:8123/, or BASE=..., and Python with Pillow)
// Writes thumbs/menu/<name>.webp (320 x 200) and js/menuthumbs.js, which lists them with a version.
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'thumbs', 'menu'), BASE = process.env.BASE || 'http://localhost:8123/';
// name: [course, which, game, opts, camera]. The camera looks at a focus point: 'goal' (the pin or the target),
// 'pin', 'flags' (the middle claim flag), 'grid', 'tiles' or [x, d]; it stands back metres short of it on the line
// from the ball, side metres across and up metres high. place moves the ball first: 'sand', 'pitch' or 'near'.
const JOBS = {
  range: ['range', 'all', 'free', {}, { back: 16, up: 8, look: 160 }],
  free: ['range', 'all', 'free', {}, { focus: 'ball', back: 3.2, up: 1.5, look: 'down' }],
  ctp: ['range', 'all', 'ctp', {}, { focus: 'goal', back: 13, side: 3, up: 3.2, lookUp: 0.6 }],
  long: ['range', 'all', 'long', {}, { focus: [0, 230], back: 95, up: 34, lookUp: 0 }],
  target: ['range', 'all', 'target', {}, { focus: 'goal', back: 30, side: 4, up: 15, lookUp: 0 }],
  bag: ['range', 'all', 'bag', {}, { focus: [-23, 50], from: [-6, 32], up: 2.6, lookUp: 1.8 }],
  short: ['short', 'all', 'free', {}, { place: 'sand', focus: 'pin', back: 'ball', behind: 2.6, up: 1.3, lookUp: 1.0 }],
  updown: ['short', 'all', 'updown', {}, { place: 'pitch', focus: 'pin', back: 'ball', behind: 3, up: 1.5, lookUp: 1.1 }],
  closest: ['short', 'all', 'closest', {}, { place: 'near', focus: 'pin', back: 3.2, side: 0.8, up: 0.9, lookUp: 0.15 }],
  poker: ['table', 'all', 'poker', { seed: 1000 }, { back: 22, up: 20, look: 50 }],
  flags: ['field', 'all', 'flags', { seed: 1000 }, { focus: 'flags', back: 20, side: 4, up: 7, lookUp: 1 }],
  'flags-week': ['field', 'all', 'flags', { seed: 2025 }, { focus: 'flags', back: 16, side: -9, up: 5, lookUp: 1 }],
  glass: ['practice', 'all', 'glass', { seed: 1000 }, { focus: 'tiles', back: 16, up: 9, lookUp: 0 }],
  'glass-week': ['practice', 'all', 'glass', { seed: 2025 }, { focus: 'tiles', back: 9, side: 7, up: 6, lookUp: 0 }],
  'poker-week': ['table', 'all', 'poker', { seed: 2025 }, { back: 20, side: 12, up: 19, look: 55 }],
};
(async () => {
  const only = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } }); await p.route(/supabase/, r => r.abort());
  await p.addInitScript(() => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', how: 'keys', quality: 2, flyover: false, players: ['A'], wind: 'off', sound: false })));
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = 'body.thumb-shot > *:not(#view) { visibility: hidden !important; }'; document.head.appendChild(st); }));
  for (const [name, [crs, which, game, opts, cam]] of Object.entries(JOBS)) {
    if (only.length && !only.includes(name)) continue;
    if (!(await p.evaluate(() => !!window.__golf).catch(() => false))) { await p.goto(BASE + '?keepq=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf); await p.waitForTimeout(600); }
    await p.evaluate(([crs, which, game, opts]) => { document.body.classList.remove('thumb-shot'); try { __golf.quit(); } catch (e) { } __golf.startRound(crs, which, game, opts); }, [crs, which, game, opts]);
    await p.waitForFunction(() => __golf.G && __golf.G.phase === 'ready', null, { timeout: 120000 }); await p.waitForTimeout(1500);
    const info = await p.evaluate(cam => {
      const v = __golf.view, G = __golf.G, h = G.H; v.setAim({ x: 0, y: 0, z: 0 }, 0, 0, false); v.setPreview(null);
      const P = h.pin, YD = 0.9144;
      if (cam.place) {   // move the ball to a spot of the kind asked for (short game pictures)
        const want = { sand: ['sand'], pitch: ['fairway'], near: null }[cam.place], rr = { sand: [3, 30], pitch: [14, 40] }[cam.place];
        let spot = null;
        if (cam.place === 'near') spot = { x: P.x + 0.45, d: P.d - 0.55 };
        else { let best = 1e9; for (let k = 0; k < 20000; k++) { const a = Math.random() * Math.PI * 2, r = rr[0] + Math.random() * (rr[1] - rr[0]), x = P.x + Math.sin(a) * r, d = P.d + Math.cos(a) * r;
          if (want.includes(h.surface(x, d)) && want.includes(h.surface(x + 0.6, d)) && want.includes(h.surface(x - 0.6, d)) && !(h.treeAt && h.treeAt(x, d, h.height(x, d) + 1)) && r < best) { best = r; spot = { x, d, r }; } } }
        if (spot) { G.ball = spot; G.prev = { ...spot }; __golf.placeForShot(); v.setAim({ x: 0, y: -50, z: 0 }, 0, 0, false); v.setPreview(null); }
      }
      const b0 = G.ball;
      let F = null, gm = G.game;
      if (cam.focus === 'goal') { const g = __golf.goal(); F = { x: g.x, d: g.d }; }
      else if (cam.focus === 'pin') F = { x: P.x, d: P.d };
      else if (cam.focus === 'ball') F = { x: b0.x, d: b0.d };
      else if (cam.focus === 'flags') { const fl = gm.flags.slice().sort((a, b) => a.d - b.d); const m = fl[Math.floor(fl.length / 2)]; F = { x: m.x, d: m.d }; }
      else if (cam.focus === 'tiles') F = { x: b0.x, d: b0.d + 38 };
      else if (Array.isArray(cam.focus)) F = { x: cam.focus[0], d: cam.focus[1] * YD };
      if (!F) { const y = h.height(b0.x, b0.d - cam.back); v.pose({ x: b0.x + (cam.side || 0), y: y + cam.up, z: -(b0.d - cam.back) }, { x: b0.x, y: h.height(b0.x, b0.d + cam.look), z: -(b0.d + cam.look) }); return 'plain'; }
      let ux, ud, cx, cd;
      if (cam.from) { cx = cam.from[0]; cd = cam.from[1] * YD; }
      else {
        const sx = cam.focus === 'ball' ? 0 : F.x - b0.x, sd = cam.focus === 'ball' ? 1 : F.d - b0.d, L = Math.hypot(sx, sd) || 1; ux = sx / L; ud = sd / L;
        const back = cam.back === 'ball' ? L + cam.behind : cam.back;
        cx = F.x - ux * back + ud * (cam.side || 0); cd = F.d - ud * back - ux * (cam.side || 0);
      }
      let lx = F.x, ld = F.d, ly = h.height(F.x, F.d) + (cam.lookUp || 0);
      if (cam.look === 'down') { lx = b0.x; ld = b0.d + 60; ly = h.height(lx, ld); }
      v.pose({ x: cx, y: h.height(cx, cd) + cam.up, z: -cd }, { x: lx, y: ly, z: -ld });
      return { ball: b0, F, cam: { x: cx, d: cd } };
    }, cam);
    await p.evaluate(() => document.body.classList.add('thumb-shot'));
    await p.waitForTimeout(2500);
    const png = path.join(OUT, name + '.png'); await p.screenshot({ path: png, timeout: 180000 });
    execFileSync('python3', ['-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").resize((320, 200), Image.LANCZOS).save(sys.argv[2], "WEBP", quality=72, method=6)', png, path.join(OUT, name + '.webp')]);
    fs.unlinkSync(png); console.log(name, JSON.stringify(info), fs.statSync(path.join(OUT, name + '.webp')).size, errs.splice(0).join(' | ') || 'ok');
  }
  await b.close();
  // the Games card: the three games side by side
  execFileSync('python3', ['-c', `import sys
from PIL import Image
d = sys.argv[1]; ims = [Image.open(d + '/' + n + '.webp') for n in ('poker', 'flags', 'glass')]
out = Image.new('RGB', (320, 200))
for i, im in enumerate(ims): out.paste(im.crop((106, 0, 213, 200)), (107 * i, 0))
out.save(d + '/games.webp', 'WEBP', quality=72, method=6)`, OUT]);
  const files = fs.readdirSync(OUT).filter(f => f.endsWith('.webp')).sort();
  const lines = files.map(f => `  ${JSON.stringify(f.replace('.webp', ''))}: 'thumbs/menu/${f}?v=${crypto.createHash('sha1').update(fs.readFileSync(path.join(OUT, f))).digest('hex').slice(0, 8)}',`);
  fs.writeFileSync(path.join(ROOT, 'js', 'menuthumbs.js'), '// written by tests/menuthumbs.cjs: the pictures on the practice cards, rendered from the game\nexport const MENU_THUMBS = {\n' + lines.join('\n') + '\n};\n');
})();
