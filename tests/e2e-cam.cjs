const { chromium } = require('playwright');
(async () => {
  const model = process.argv[2] || 'lite';
  const browser = await chromium.launch({ executablePath: process.env.CHROME || 'chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=/home/user/mqvid/swing.y4m', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
  await ctx.addInitScript(m => { localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', model: m, quality: 0.6, flyover: false, players: ['Tester'] })); }, model);
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text().slice(0, 200)); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.goto('http://localhost:8123/?local=1&cpu=1&norender=1');
  await page.waitForTimeout(1500);
  await page.click('#btn-practice'); await page.click('#btn-range');
  const t0 = Date.now();
  await page.waitForFunction(() => __golf.tracker() && __golf.tracker().fps > 0, null, { timeout: 120000 });
  console.log('camera + tracking up after', Date.now() - t0, 'ms');
  await page.waitForTimeout(800);
  const b = await page.evaluate(() => __golf.tracker().autoFindBall());
  console.log('ball found', JSON.stringify(b));
  const seen = [];
  const start = Date.now();
  let lastLen = 0;
  while (Date.now() - start < 95000) {
    await page.waitForTimeout(1000);
    const st = await page.evaluate(() => ({ fps: __golf.tracker().fps, state: __golf.tracker().state, log: __golf.G.rangeLog.map(s => ({ label: s.label, club: s.club, carry: Math.round(s.carry / 0.9144), mph: Math.round(s.clubSpeed * 2.237), launch: Math.round(s.launch), seen: s.launchMeasured })), status: document.getElementById('hud-status').textContent }));
    if (st.log.length !== lastLen) { console.log(((Date.now() - start) / 1000).toFixed(0) + 's', 'fps', st.fps.toFixed(0), 'NEW SHOT', JSON.stringify(st.log[0])); lastLen = st.log.length; }
    if ((Date.now() - start) % 10000 < 1000) console.log(((Date.now() - start) / 1000).toFixed(0) + 's fps', st.fps.toFixed(1), st.state, '|', st.status);
  }
  await page.screenshot({ path: '/home/user/tests/shots/cam-range.png' });
  console.log('events', JSON.stringify(await page.evaluate(() => __golf.EVENTS.map(e => e.reject || ('swing seen=' + (e.seen || 0).toFixed(2))))));
  console.log(errs.filter(e => !/GPU stall|WebGL|INFO|swiftshader|Automatic fallback/i.test(e)).slice(0, 15).join('\n'));
  await browser.close();
})();
