// Run: node tests/ballworld.e2e.cjs (needs the game at http://localhost:8123/)
// One world size for the ball (Andrew, Dec 30 video: in the air "it becomes the size of a basketball", then small
// again at the next shot): a drive in a phone-size portrait window, logged every frame from address to the next
// shot's set-up. The drawn radius stays the ball's one size, apart from a far ball held at about 5.5 px.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => { const b = await chromium.launch({ executablePath: '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [name, w, h] of [['phone', 360, 640], ['laptop', 640, 360]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.route(/supabase/, r => r.abort());
    await p.addInitScript(() => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', how: 'keys', quality: 0, flyover: false, players: ['Ann'], wind: 'off', sound: false })));
    await p.goto('http://localhost:8123/?keepq=1'); await p.waitForFunction(() => window.__golf);
    await p.evaluate(() => __golf.startRound(__golf.COURSES.find(c => c.id === 'eaglecrest'), 'front')); await p.waitForFunction(() => __golf.G && __golf.G.phase === 'ready', null, { timeout: 90000 }); await p.waitForTimeout(800);
    await p.evaluate(() => { window.__bw = []; const t = () => { const G = __golf.G; if (G) { const i = __golf.ballInfo(), c = window.__cam || null; __bw.push({ ph: G.phase, r: i.r, px: i.px, minPx: i.minPx, glow: i.glow }); } requestAnimationFrame(t); }; t(); });
    await p.evaluate(() => { __golf.readyAt(); window.__golfFast = 6; __golf.keyboardSwing(0.95, 0, 'straight'); });
    await p.waitForFunction(() => __golf.G.phase === 'ready', null, { timeout: 120000 }); await p.waitForTimeout(8000);
    const L = await p.evaluate(() => window.__bw);
    const real = L[0].r, held = L.filter(f => Math.abs(f.r - real) > 1e-6);
    const heldPx = held.map(f => f.px).filter(x => x != null);
    ok(L.length > 20, `${name}: ${L.length} frames from address to the next shot`);
    ok(held.every(f => f.px == null || f.px < f.minPx + 0.1), `${name}: the ball keeps its one size (${real.toFixed(4)} m) except when held at about 5.5 px far away (${held.length} frames, up to ${heldPx.length ? Math.max(...heldPx).toFixed(1) : '-'} px)`);
    ok(L.every(f => !f.glow), `${name}: no finder glow`);
    const pxs = L.map(f => f.px).filter(x => x != null); console.log('     ' + L.filter((f, i) => i % 4 === 0).map(f => f.ph[0] + f.px.toFixed(1)).join(' '));
    console.log(`     on screen: address ${pxs[0] && pxs[0].toFixed(1)} px, smallest ${Math.min(...pxs).toFixed(1)} px, at the next shot ${pxs[pxs.length - 1].toFixed(1)} px`);
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
    await p.close();
  }
  await b.close(); console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0); })();
