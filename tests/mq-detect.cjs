const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
(async () => {
  const q = process.argv[2] || 'seq=normal,waggle,normal,topped,ott,chip,normal';
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', e => console.log('pageerror', e.message));
  page.on('console', m => { if (m.type() === 'error') console.log('console', m.text().slice(0, 200)); });
  await page.goto('http://localhost:8123/tests/mannequin.html?detect=1&' + q);
  await page.waitForFunction(() => window.RESULT, null, { timeout: 600000, polling: 1000 });
  const R = await page.evaluate(() => window.RESULT);
  if (R.error) { console.log('ERROR', R.error); process.exit(1); }
  console.log('frames', R.seen.frames, 'pose found', R.seen.found, 'both wrists', R.seen.wrists, 'bodies', R.seen.bodies, 'lying', R.seen.lying, 'first lying', R.seen.firstLying || 0, 'covers', R.seen.covers || 0, 'ms', R.seen.ms);
  console.log('impacts at', R.impacts.map(i => i.kind + '@' + i.t.toFixed(2)).join(' '));
  for (const e of R.events) {
    if (e.type === 'state') continue;
    if (e.type === 'reject') { console.log('  reject', e.reason); continue; }
    if (e.type !== 'swing') continue;
    const f = v => v == null ? '-' : (+v).toFixed(2);
    console.log('  SWING impact', f(e.tImpact), 'tempo', f(e.tempo), 'rise', f(e.rise), 'speed', f(e.handSpeed), 'down', f(e.downswing)); continue;
    console.log('  SWING impact', e.tImpact.toFixed(2), 'tempo', e.tempo.toFixed(1), 'rise', e.rise.toFixed(2), 'speed', e.handSpeed.toFixed(1), 'pk', e.peakImg.toFixed(1), 'mn', e.meanImg.toFixed(1), 'pw', e.peakWorld.toFixed(1), 'shWA', e.shWAddr.toFixed(2), 'dip', e.handDip.toFixed(2), 'lift', e.lift.toFixed(2), 'sh', e.shOpen.toFixed(2), 'hip', e.hipOpen.toFixed(2), 'lead', e.handLead.toFixed(2), 'view', e.view, 'early', (e.early||0).toFixed(2), 'sway', (e.sway||0).toFixed(2), 'head', (e.headLift||0).toFixed(2), 'ball', JSON.stringify(e.reading));
  }
  console.log('states:', R.events.filter(e => e.type === 'state').map(e => e.state[0]).join(''));
  await browser.close();
})();
