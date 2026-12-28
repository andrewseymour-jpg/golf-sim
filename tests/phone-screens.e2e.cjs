// Run: node tests/phone-screens.e2e.cjs (needs the game at http://localhost:8123/)
// phone screens with the camera picture: is anything above the top that scrolling can't reach, does the picture fit,
// and do fixed buttons at the bottom cover it. Real iPhone sizes, upright and sideways, browser bars up.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const SIZES = [['iPhone 14 upright, bars', 390, 664, 'port'], ['iPhone 14 sideways, bars', 844, 340, 'land'], ['iPhone SE upright, bars', 375, 548, 'port'], ['iPhone 15 Pro Max upright', 430, 739, 'port'], ['iPhone 14 sideways, no bars', 844, 390, 'land']];
const SCREENS = ['scr-phone', 'scr-setup', 'scr-calib', 'scr-check', 'scr-players'];
(async () => { const b = await chromium.launch({ executablePath: '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let bad = 0;
  for (const [name, w, h, o] of SIZES) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const p = await ctx.newPage(); await p.route(/supabase/, r => r.abort());
    await p.addInitScript(() => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'stick', quality: 0, flyover: false, players: ['Ann'], wind: 'off', sound: false })));
    await p.goto('http://localhost:8123/?keepq=1'); await p.waitForFunction(() => window.__golf); await p.waitForTimeout(500);
    for (const id of SCREENS) {
      const r = await p.evaluate(([id, o]) => {
        for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === id);
        document.getElementById('hud').classList.add('hidden');
        const scr = document.getElementById(id); scr.scrollTop = 0;
        // a phone camera held upright gives a tall picture, sideways a wide one
        for (const c of scr.querySelectorAll('.cam-wrap canvas')) { if (o === 'port') { c.width = 360; c.height = 640; } else { c.width = 640; c.height = 360; } c.closest('.cam-wrap').style.setProperty('--cam-ar', o === 'port' ? '0.5625' : '1.7778'); }
        const sr = scr.getBoundingClientRect(), kids = [...scr.children].filter(k => getComputedStyle(k).display !== 'none');
        const top = Math.min(...kids.map(k => k.getBoundingClientRect().top)); const right = Math.max(...kids.map(k => k.getBoundingClientRect().right)), left = Math.min(...kids.map(k => k.getBoundingClientRect().left));
        const cam = [...scr.querySelectorAll('.cam-wrap')].find(c => c.offsetParent);
        const cr = cam ? cam.getBoundingClientRect() : null;
        // fixed things that sit over the picture
        const fixed = [...scr.querySelectorAll('*')].filter(e => getComputedStyle(e).position === 'fixed' && e.offsetParent !== null || getComputedStyle(e).position === 'fixed' && e.getClientRects().length).map(e => e.getBoundingClientRect());
        const covered = cr ? fixed.some(f => f.top < cr.bottom && f.bottom > cr.top && f.left < cr.right && f.right > cr.left && f.height < innerHeight * 0.5) : false;
        return { side: Math.round(Math.max(right - innerWidth, -left)), lost: Math.round(sr.top - top), camTop: cr && Math.round(cr.top), camH: cr && Math.round(cr.height), camW: cr && Math.round(cr.width), vh: innerHeight, covered, scrollH: scr.scrollHeight };
      }, [id, o]);
      // "lost": how far content runs above the top of the screen where scrolling can't reach
      const fits = r.camH == null || r.camH <= r.vh * 0.75;
      const okk = r.lost <= 0 && r.side <= 1 && fits && !r.covered;
      if (!okk) bad++;
      console.log(`${okk ? 'ok  ' : 'BAD '} ${name.padEnd(28)} ${id.padEnd(12)} above the top ${r.lost} px, past the side ${r.side} px, picture ${r.camW}x${r.camH} of ${r.vh} tall${r.covered ? ', covered by a fixed button' : ''}`);
      await p.screenshot({ path: `/tmp/shots/ph-${id}-${w}x${h}.png` });
    }
    await ctx.close();
  }
  await b.close(); console.log(bad ? bad + ' problems' : 'all fine'); })();
