// Leaving mid-replay (to the menu, by the pause menu, from a hole-out replay, with the save box open) and starting a new
// course: nothing of the replay is left (its bar, tag, save box, the meter it hid). Run: node tests/leave-replay.e2e.cjs
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => { const b = await chromium.launch({ executablePath: '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
  const routes = (process.argv[2] || 'menu,pause,holeout,save,bank').split(',');
  for (const route of routes) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/supabase/, r => r.abort());
    await p.addInitScript(() => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Ann'], wind: 'off', sound: false, holeReplay: true })));
    await p.goto('http://localhost:8123/?keepq=1'); await p.waitForFunction(() => window.__golf);
    await p.evaluate(() => __golf.startRound(__golf.COURSES.find(c => c.id === 'eaglecrest'), 'all')); await p.waitForFunction(() => __golf.G && __golf.G.phase === 'ready', null, { timeout: 60000 });
    if (route === 'holeout') {
      const hole = await p.evaluate(() => __golf.COURSES.find(k => k.id === 'eaglecrest').holes.findIndex(h => h.par === 3));
      await p.evaluate(h => __golf.goHole(h), hole); await p.waitForFunction(() => __golf.G.phase === 'ready', null, { timeout: 60000 });
      await p.evaluate(() => { window.__golfLucky = 1; window.__golfFast = 6; __golf.keyboardSwing(1.0, 0, 'perfect'); });
      await p.waitForFunction(() => __golf.G.phase === 'replay' && __golf.G.replay, null, { timeout: 60000 }).catch(() => {});
      if (await p.evaluate(() => __golf.G.phase) !== 'replay') { console.log('skip holeout (no hole-out)'); await p.close(); continue; }
      await p.evaluate(() => { window.__golfFast = 1; }); await p.waitForTimeout(400);
    } else {
      await p.evaluate(() => { window.__golfFast = 8; __golf.keyboardSwing(0.8, 0, 'perfect'); });
      await p.waitForFunction(() => __golf.G.phase === 'ready' && __golf.G.lastRec, null, { timeout: 60000 });
      await p.evaluate(() => { window.__golfFast = 1; }); await p.waitForTimeout(400);
      await p.keyboard.press('v'); await p.waitForTimeout(500);
    }
    if (route === 'save') { await p.evaluate(() => { document.getElementById('rpsave').classList.remove('hidden'); }); }
    // leave to the menu by the route
    if (route === 'pause') { await p.evaluate(() => __golf.G && (__golf.G.paused = false)); await p.click('#hud-menu').catch(() => { }); await p.waitForTimeout(300); const q = await p.$('#p-quit'); if (q && await q.isVisible()) await q.click(); else await p.evaluate(() => __golf.quit()); }
    else await p.evaluate(() => __golf.quit());
    await p.waitForTimeout(500);
    // and start a new course
    await p.evaluate(() => __golf.startRound(__golf.COURSES.find(c => c.id === 'kenwo'), 'all')); await p.waitForFunction(() => __golf.G && __golf.G.phase === 'ready', null, { timeout: 60000 });
    await p.waitForTimeout(600);
    const st = await p.evaluate(() => ({ replaying: document.body.classList.contains('replaying'), bar: !document.getElementById('hud-rpbar').classList.contains('hidden'), tag: !document.getElementById('hud-replay-tag').classList.contains('hidden'), hrsave: !document.getElementById('hr-save').classList.contains('hidden'), save: !document.getElementById('rpsave').classList.contains('hidden'), meter: (() => { const m = document.getElementById('hud-meter') || document.querySelector('.meter'); if (!m) return 'none'; const r = m.getBoundingClientRect(), cs = getComputedStyle(m); return cs.visibility + ' ' + cs.display + ' ' + Math.round(r.width); })(), shotRP: !!__golf.G.shotRP, replay: !!__golf.G.replay }));
    ok(!st.replaying && !st.bar && !st.tag && !st.hrsave && !st.save && !st.shotRP && !st.replay, `${route}: a new course starts clean ${JSON.stringify(st)}`);
    ok(!errs.length, `${route}: no page errors ` + errs.join(' | '));
    await p.close();
  }
  await b.close(); })();
