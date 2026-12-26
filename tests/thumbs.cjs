// Renders the picture on each course's card in the course list, straight from the game.
//   node tests/thumbs.cjs              (all courses, plus one picture per style for the made-up courses)
//   node tests/thumbs.cjs margaree     (just the courses named)
// Needs the game served at http://localhost:8123/ (python3 -m http.server 8123 in the repo) and Python with Pillow.
// Writes thumbs/<id>.webp (480 x 210) and js/thumbs.js, which lists them with a version so browsers fetch new ones.
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'thumbs');
// each course's most telling hole (index from 0) and how the camera stands to it:
// back = metres back from the green along the hole, side = metres to the right (negative is left), up = metres above the ground
const SHOTS = {
  eaglecrest: { hole: 17, subj: [245, -4, 7], dist: 38, az: 15, up: 3 },
  kenwo: { hole: 1, back: 70, side: -20, up: 8 },
  oldcourse: { hole: 10, back: 26, side: 8, up: 1.6 },
  pebble: { hole: 6, back: 100, side: -45, up: 38 },
  famous: { hole: 0, back: 95, side: 25, up: 22 },
  margaree: { hole: 8, subj: [250, -20, -10], dist: 85, az: -60, up: 30 },
  lavapoint: { hole: 5, back: 100, side: -40, up: 20 },
  corallagoon: { hole: 8, back: 130, side: -55, up: 18 },
  hiddencove: { hole: 4, back: 48, side: -8, up: 4 },
  holly: { hole: 0, subj: [240, -8, 1.9], dist: 13, az: 15, up: 2.2 },
  fossil: { hole: 0, subj: [240, 34, 6.5], dist: 30, az: -35, up: 2.5 },
  skull: { hole: 0, subj: [205, -32, 4], dist: 45, az: -25, up: 6 },
  hollow: { hole: 2, subj: [122, 3, 0.8], dist: 13, az: 15, up: 2.2, bright: 1.6 },
  mars: { hole: 6, back: 28, side: 6, up: 3 },
  twister: { hole: 0, subj: [232, -11, 6], dist: 45, az: 10, up: 10 },
};
// to frame one thing, subj is [yards along the hole, metres to the side, height to look at], seen from dist metres away,
// az degrees round from straight behind it; bright lifts a dark course so it reads at card size
// the made-up courses: one picture for each style, from a seed that comes out in that style
const GEN = { 'gen-parkland': 2, 'gen-autumn': 1, 'gen-links': 0, 'gen-coastal': 0 };
const GENSHOT = { 'gen-links': { hole: 2, back: 35, side: 12, up: 3 } };
const DEF = { hole: 0, back: 115, side: 28, up: 22 };
(async () => {
  const only = process.argv.slice(2);
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 420 } });
  await page.route(/supabase/, r => r.abort());
  await page.addInitScript(() => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 2, flyover: false, players: ['A'], wind: 'off', sound: false })));
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8123/?keepq=1'); await page.waitForTimeout(1500);
  // find a seed for each made-up style
  const gens = await page.evaluate(GEN => { const out = {}; for (const id of Object.keys(GEN)) { const want = id.slice(4); for (let s = 1; s < 400; s++) { const c = __golf.generateCourse(s, 9); if (c.style === want) { out[id] = s; break; } } } return out; }, GEN);
  const jobs = [];
  const ids = await page.evaluate(() => __golf.COURSES.map(c => c.id));
  // THUMB_SET='{"pebble":{"side":-40}}' tries other camera spots without editing this file
  const over = process.env.THUMB_SET ? JSON.parse(process.env.THUMB_SET) : {};
  ids.forEach((id, i) => jobs.push({ id, course: i, ...DEF, ...(SHOTS[id] || {}), ...(over[id] || {}) }));
  for (const [id, seed] of Object.entries(gens)) jobs.push({ id, gen: seed, ...DEF, ...(GENSHOT[id] || {}), ...(over[id] || {}) });
  const list = {};
  for (const j of jobs) {
    const file = path.join(OUT, j.id + '.webp');
    if (only.length && !only.includes(j.id)) { if (fs.existsSync(file)) list[j.id] = file; continue; }
    await page.evaluate(j => { const c = j.gen ? __golf.generateCourse(j.gen, 18) : __golf.COURSES[j.course]; __golf.startRound(c, 'all'); __golf.goHole(Math.min(j.hole, c.holes.length - 1)); }, j);
    for (let k = 0; k < 200; k++) { await page.waitForTimeout(400); const ph = await page.evaluate(() => __golf.G.phase); if (ph === 'intro') await page.keyboard.press('Space'); if (ph === 'ready') break; }
    await page.evaluate(j => {
      const v = __golf.view, H = __golf.G.H;
      // stand back from the green along the hole, a little to one side and up, looking at the green
      const g = H.green, line = H.line, L = H.total;
      const want = Math.max(0, L - j.back);
      let acc = 0, at = line[0], hd = [0, 1];
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i], seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (acc + seg >= want) { const u = (want - acc) / seg; at = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; hd = [(b[0] - a[0]) / seg, (b[1] - a[1]) / seg]; break; }
        acc += seg; at = b; hd = [(b[0] - a[0]) / (seg || 1), (b[1] - a[1]) / (seg || 1)];
      }
      v.setAim({ x: 0, y: 0, z: 0 }, 0, 0, false); v.setPreview(null);
      if (j.subj) {
        // one clear subject (a prop, a twister, a bridge): [yards along the hole, metres to the side, height to look at];
        // the camera stands dist metres from it, az degrees round from straight behind it on the hole's line
        const [sy, ss, sh] = j.subj; let acc2 = 0, p2 = line[0], h2 = [0, 1]; const want2 = sy * 0.9144;
        for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], seg = Math.hypot(b[0] - a[0], b[1] - a[1]); h2 = [(b[0] - a[0]) / seg, (b[1] - a[1]) / seg]; if (acc2 + seg >= want2) { const u = (want2 - acc2) / seg; p2 = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; break; } acc2 += seg; p2 = b; }
        const sx = p2[0] + h2[1] * ss, sd = p2[1] - h2[0] * ss, sY = H.height(sx, sd) + sh;
        const az = (j.az || 0) * Math.PI / 180, bx = -h2[0], bd = -h2[1];
        const cx = sx + (bx * Math.cos(az) - bd * Math.sin(az)) * j.dist, cd = sd + (bx * Math.sin(az) + bd * Math.cos(az)) * j.dist;
        v.pose({ x: cx, y: H.height(cx, cd) + j.up, z: -cd }, { x: sx, y: sY, z: -sd });
      } else {
        const x = at[0] + hd[1] * j.side, d = at[1] - hd[0] * j.side;
        const gy = H.height(g.x, g.d), y = Math.max(H.height(x, d), gy) + j.up;
        v.pose({ x, y, z: -d }, { x: g.x, y: gy - 2, z: -g.d });
      }
      document.body.classList.add('thumb-shot');
    }, j);
    await page.addStyleTag({ content: 'body.thumb-shot > *:not(#view) { visibility: hidden !important; }' });
    await page.waitForTimeout(2500);
    const png = path.join(OUT, j.id + '.png');
    await page.screenshot({ path: png, timeout: 180000 });
    execFileSync('python3', ['-c', 'import sys; from PIL import Image, ImageEnhance; im = Image.open(sys.argv[1]).convert("RGB").resize((480, 210), Image.LANCZOS); im = ImageEnhance.Brightness(im).enhance(float(sys.argv[3])); im.save(sys.argv[2], "WEBP", quality=72, method=6)', png, file, String(j.bright || 1)]);
    fs.unlinkSync(png);
    list[j.id] = file;
    console.log(j.id, fs.statSync(file).size + ' bytes', errs.splice(0).join(' | ') || 'ok');
  }
  await browser.close();
  // the list the course cards read, with a short hash of each picture so a new one is fetched, not the cached one
  const lines = Object.entries(list).sort().map(([id, f]) => `  ${JSON.stringify(id)}: 'thumbs/${id}.webp?v=${crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex').slice(0, 8)}',`);
  fs.writeFileSync(path.join(ROOT, 'js', 'thumbs.js'), '// written by tests/thumbs.cjs: the picture on each course card, rendered from the game\nexport const THUMBS = {\n' + lines.join('\n') + '\n};\n');
})();
