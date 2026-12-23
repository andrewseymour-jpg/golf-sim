const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const q = process.argv[2] || 'seq=normal,waggle,normal,topped,ott,chip,normal';
  const out = process.argv[3] || '/home/user/mqvid';
  const browser = await chromium.launch({ executablePath: process.env.CHROME || 'chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  await page.goto('http://localhost:8123/tests/mannequin.html?' + q);
  await page.waitForFunction(() => window.READY);
  const total = await page.evaluate(() => TOTAL);
  const fps = 30;
  for (let i = 0; i / fps <= total; i++) {
    const data = await page.evaluate(t => { renderAt(t); return document.getElementById('c').toDataURL('image/png'); }, i / fps);
    fs.writeFileSync(`${out}/f${String(i).padStart(5, '0')}.png`, Buffer.from(data.split(',')[1], 'base64'));
  }
  console.log('frames written, seconds', total);
  await browser.close();
})();
