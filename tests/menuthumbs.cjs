// Renders the pictures on the Practice, Games, Driving Range and Short Game cards straight from the game (Andrew,
// Dec 30: "we could easily have a thumbnail on the right side of each option").
//   node tests/menuthumbs.cjs [names...]   (needs the game at http://localhost:8123/, or BASE=..., and Python with Pillow)
// Writes thumbs/menu/<name>.webp (320 x 200) and js/menuthumbs.js, which lists them with a version.
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'thumbs', 'menu'), BASE = process.env.BASE || 'http://localhost:8123/';
// name: [course, which, game, opts, camera: { back, up, look }] (the camera stands behind the ball, back metres and
// up metres, looking look metres down the range)
const JOBS = {
  range: ['range', 'all', 'target', {}, { back: 18, up: 13, look: 120 }],
  free: ['range', 'all', 'free', {}, { back: 14, up: 9, look: 150 }],
  ctp: ['range', 'all', 'ctp', {}, { back: 4, up: 10, look: 150 }],
  long: ['range', 'all', 'long', {}, { back: 22, up: 18, look: 200 }],
  target: ['range', 'all', 'target', {}, { back: 18, up: 13, look: 120 }],
  bag: ['range', 'all', 'bag', {}, { back: 6, up: 3, look: 80 }],
  short: ['short', 'all', 'free', {}, { pin: true, back: 12, up: 7 }],
  updown: ['short', 'all', 'updown', {}, { pin: true, back: 9, up: 5 }],
  closest: ['short', 'all', 'closest', {}, { pin: true, back: 16, up: 9 }],
  poker: ['table', 'all', 'poker', { seed: 1000 }, { back: 22, up: 20, look: 50 }],
  flags: ['field', 'all', 'flags', { seed: 1000 }, { back: 20, up: 16, look: 110 }],
  glass: ['practice', 'all', 'glass', { seed: 1000 }, { back: 14, up: 11, look: 60 }],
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
    await p.evaluate(cam => {
      const v = __golf.view, G = __golf.G; v.setAim({ x: 0, y: 0, z: 0 }, 0, 0, false); v.setPreview(null);
      if (cam && cam.pin) { const b0 = G.ball, h = G.H, P = h.pin, dx = P.x - b0.x, dd = P.d - b0.d, L = Math.hypot(dx, dd) || 1, ux = dx / L, ud = dd / L, cx = b0.x - ux * cam.back, cd = b0.d - ud * cam.back;
        v.pose({ x: cx, y: h.height(cx, cd) + cam.up, z: -cd }, { x: P.x, y: h.height(P.x, P.d), z: -P.d }); }
      else if (cam) { const b0 = G.ball, h = G.H, y = h.height(b0.x, b0.d - cam.back); v.pose({ x: b0.x, y: y + cam.up, z: -(b0.d - cam.back) }, { x: b0.x, y: h.height(b0.x, b0.d + cam.look), z: -(b0.d + cam.look) }); }
      document.body.classList.add('thumb-shot');
    }, cam);
    await p.waitForTimeout(2500);
    const png = path.join(OUT, name + '.png'); await p.screenshot({ path: png, timeout: 180000 });
    execFileSync('python3', ['-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").resize((320, 200), Image.LANCZOS).save(sys.argv[2], "WEBP", quality=72, method=6)', png, path.join(OUT, name + '.webp')]);
    fs.unlinkSync(png); console.log(name, fs.statSync(path.join(OUT, name + '.webp')).size, errs.splice(0).join(' | ') || 'ok');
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
