// The short game area: the menu, how you play, and spots that sit on the right ground (fringe, rough, bunker, fairway pitch).
// Run: node tests/short.e2e.cjs [WxH] [mobile]
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => { const b = await chromium.launch({ executablePath: '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const vp = (process.argv[2] || '1280x720').split('x').map(Number);
  const p = await b.newPage({ viewport: { width: vp[0], height: vp[1] }, isMobile: !!process.argv[3], hasTouch: !!process.argv[3] }); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.route(/supabase/, r => r.abort());
  await p.addInitScript(() => { localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Ann'], wind: 'off', sound: false })); });
  await p.goto('http://localhost:8123/?keepq=1'); await p.waitForFunction(() => window.__golf);
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
  ok(await p.isVisible('#btn-practice'), 'Practice on the menu');
  await p.click('#btn-practice'); await p.waitForTimeout(300);
  await p.click('#btn-short'); await p.waitForTimeout(400);
  
  await p.click('[data-short="free"]'); await p.waitForTimeout(400);
  ok(/Short game( area)? · Free practice/i.test(await p.textContent('#how-what')), 'it asks how you will play, for the short game');
  await p.evaluate(() => __golf.startRound('short', 'all', 'free'));
  await p.waitForFunction(() => __golf.G && __golf.G.phase === 'ready', null, { timeout: 60000 });
  const seen = [];
  for (let k = 0; k < 8; k++) {
    const s = await p.evaluate(() => { const G = __golf.G; return { kind: G.short.spot.kind, lie: G.H.surface(G.ball.x, G.ball.d), d: +Math.hypot(G.ball.x - G.H.pin.x, G.ball.d - G.H.pin.d).toFixed(1), club: G.clubId }; });
    seen.push(s); await p.keyboard.press('n'); await p.waitForTimeout(700);
  }
  console.log(JSON.stringify(seen));
  const map = { fringe: ['fringe'], rough: ['rough', 'first'], sand: ['sand'], pitch: ['fairway'] };
  ok(seen.every(s => map[s.kind].includes(s.lie)), 'each spot sits on its own kind of ground');
  ok(new Set(seen.map(s => s.kind)).size === 4, 'all four kinds come round');
  ok(seen.filter(s => s.kind === 'sand').every(s => s.club === 'SW'), 'the sand wedge out of the bunker');
  
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); })();
