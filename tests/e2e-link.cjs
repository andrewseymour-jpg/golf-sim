const { chromium } = require('playwright');
(async () => {
  const online = process.argv[2] === 'online';
  const q = online ? '?cpu=1' : '?local=1&cpu=1';
  const browser = await chromium.launch({ executablePath: process.env.CHROME || 'chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=/home/user/mqvid/swing.y4m'] });
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 600 }, permissions: ['camera'] });
  const errs = [];
  const screen = await ctx.newPage();
  screen.on('pageerror', e => errs.push('screen: ' + e.message));
  await screen.addInitScript(() => { if (!localStorage.getItem('homelinks_v1')) localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'screen', quality: 0.6, flyover: false, players: ['Andrew'], room: 'TEST' })); });
  await screen.goto('http://localhost:8123/' + q + '&norender=1');
  await screen.waitForTimeout(1500);
  const code = await screen.evaluate(() => document.querySelector('.link-box .code') && document.querySelector('.link-box .code').textContent);
  console.log('screen shows room code', code);
  // the phone: same browser profile shares localStorage, so give it its own settings by a separate context
  const ctx2 = online ? await browser.newContext({ viewport: { width: 420, height: 860 }, permissions: ['camera'] }) : ctx;
  const phone = await ctx2.newPage();
  phone.on('pageerror', e => errs.push('phone: ' + e.message));
  if (online) await phone.addInitScript(() => { localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'camera', model: 'lite', room: '' })); });
  await phone.goto('http://localhost:8123/' + q + '&device=camera&join=0');
  await phone.waitForTimeout(2000);
  await phone.fill('#phone-code', code);
  await phone.click('#phone-join');
  await phone.waitForTimeout(4000);
  console.log('phone link text:', await phone.textContent('#phone-link'), '| info:', await phone.textContent('#phone-info'));
  console.log('screen link box:', (await screen.textContent('#link-box')).slice(0, 40));
  await screen.evaluate(() => __golf.startRound('range'));
  await screen.waitForTimeout(3000);
  console.log('phone info after start:', await phone.textContent('#phone-info'));
  await phone.click('[data-cmd="clubUp"]');
  await screen.waitForTimeout(1500);
  console.log('club after phone Club up:', await screen.evaluate(() => __golf.G.clubId));
  const start = Date.now(); let n = 0;
  while (Date.now() - start < 70000) {
    await screen.waitForTimeout(2000);
    const log = await screen.evaluate(() => __golf.G.rangeLog.length);
    if (log !== n) { n = log; console.log(((Date.now() - start) / 1000).toFixed(0) + 's shots from phone camera:', n, JSON.stringify(await screen.evaluate(() => { const s = __golf.G.rangeLog[0]; return { label: s.label, club: s.club, carry: Math.round(s.carry / 0.9144) }; }))); }
  }
  console.log('phone msg:', await phone.textContent('#phone-msg'), '| fps', await phone.evaluate(() => __golf.tracker() && __golf.tracker().fps.toFixed(1)));
  await phone.screenshot({ path: '/home/user/tests/shots/phone.png' });
  console.log('errors:', errs.join('\n') || 'none');
  await browser.close();
})();
