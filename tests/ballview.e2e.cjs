// The ball is always in view from the tee: inside the screen and clear of the power meter, the info boxes and the
// buttons, on a laptop, a projector and a phone both ways up. Every tee of every course (or: node ballview.e2e.cjs [port] [course,...]).
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const EXE = '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
const port = process.argv[2] || 8123, only = (process.argv[3] || '').split(',').filter(Boolean);
const SIZES = [{ name: 'laptop', w: 1280, h: 720 }, { name: 'projector', w: 1920, h: 1080 }, { name: 'phone', w: 844, h: 390, mob: true }, { name: 'phone upright', w: 390, h: 844, mob: true }];
let fails = 0, checked = 0;
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const sz of SIZES) {
    const p = await (await b.newContext(sz.mob ? { viewport: { width: sz.w, height: sz.h }, hasTouch: true, isMobile: true } : { viewport: { width: sz.w, height: sz.h } })).newPage();
    p.setDefaultTimeout(300000); await p.route(/supabase/, r => r.abort());
    await p.addInitScript(() => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', how: 'keys', quality: 0.6, flyover: false, players: ['Andrew'], wind: 'off', weather: 'clear', sound: false })));
    await p.goto(`http://localhost:${port}/?keepq=1`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
    const list = await p.evaluate(o => __golf.COURSES.filter(c => !o.length || o.includes(c.id)).map(c => [c.id, c.holes.length]), only);
    for (const [cid, n] of list) {
      await p.evaluate(c => __golf.startRound(__golf.COURSES.find(x => x.id === c), 'all'), cid);
      for (let h = 0; h < n; h++) {
        await p.evaluate(h => __golf.goHole(h), h);
        for (let k = 0; k < 300; k++) { await p.waitForTimeout(100); const ph = await p.evaluate(() => __golf.G.phase); if (ph === 'intro') await p.evaluate(() => __golf.skip()); if (ph === 'ready') break; }
        await p.evaluate(() => { __golf.readyAt(); __golf.view.snapCamera(); }); await p.waitForTimeout(500);
        const r = await p.evaluate(() => {
          const G = __golf.G, v = __golf.view;
          // where the camera is going (it eases there, which on a slow test computer takes many seconds)
          const a = v.aimBallScreen(), q = { z: a.z };
          const W = innerWidth, Hh = innerHeight, px = a.x * W, py = a.y * Hh;
          const bad = [];
          if (q.z > 1 || px < 8 || px > W - 8 || py < 8 || py > Hh - 8) bad.push('off screen');
          for (const s of ['#hud-meter', '#hud-bl', '#hud-touch button', '.hud-tl', '#minimap', '#hud-status']) for (const el of document.querySelectorAll(s)) {
            if (el.classList.contains('hidden')) continue; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
            const rr = el.getBoundingClientRect(); if (!rr.width || !rr.height) continue;
            if (px > rr.left - 6 && px < rr.right + 6 && py > rr.top - 6 && py < rr.bottom + 6) bad.push(s + (el.id ? '' : ' ' + el.textContent.trim().slice(0, 10)));
          }
          return { px: Math.round(px), py: Math.round(py), bad, name: G.H.name || '' };
        });
        checked++;
        if (r.bad.length) { fails++; console.log(`FAIL ${sz.name}: ${cid} ${h + 1} ${r.name}: ball at ${r.px},${r.py} ${r.bad.join(', ')}`); }
      }
    }
    await p.context().close();
  }
  console.log(fails ? `${fails} of ${checked} tees failed` : `ball in view on all ${checked} tees`); await b.close(); process.exit(fails ? 1 : 0);
})();
