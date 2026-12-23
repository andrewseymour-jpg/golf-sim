const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || 'chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(n => { localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'screen', quality: 0.6, flyover: true, players: n === 1 ? ['Andrew'] : ['Andrew', 'Sam'], putting: 'swing' })); }, +(process.argv[4] || 2));
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | ')));
  await page.goto('http://localhost:8123/?local=1' + (process.argv[2] ? '&norender=1' : ''));
  await page.waitForTimeout(1500);
  // 1. every hole of every course builds and renders
  const t0 = Date.now();
  const built = await page.evaluate(() => {
    const out = [];
    const list = [...__golf.COURSES, __golf.RANGE, __golf.generateCourse(7, 18), __golf.generateCourse(8, 9)];
    return list.map(c => c.name + ':' + c.holes.length).join(', ');
  });
  console.log('courses', built);
  const buildTimes = await page.evaluate(async () => {
    const { buildHole } = await import('/js/course.js');
    const list = [...__golf.COURSES, __golf.generateCourse(7, 18)];
    const res = [];
    for (const c of list) { const t = performance.now(); c.holes.forEach((h, i) => { const H = buildHole(h, c.style, i + 1, i); __golf.view.build(H, c); __golf.view.update(0.016); }); res.push(c.name + ' ' + Math.round((performance.now() - t) / c.holes.length) + 'ms/hole'); }
    return res;
  });
  console.log('build+render', buildTimes.join(' | '), 'total', Date.now() - t0, 'ms');
  await page.screenshot({ path: '/home/user/tests/shots/r-lastbuilt.png' });
  // 2. play the four famous par 3s with two players, keyboard swings
  await page.evaluate(c => __golf.startRound(c), +(process.argv[3] || 4));
  let shots = 0, guard = 0, lastPhase = '';
  const shotsTaken = [];
  while (guard++ < 4000) {
    await page.waitForTimeout(500);
    const st = await page.evaluate(() => {
      const G = __golf.G; if (!G) return { none: true };
      const card = !document.getElementById('scorecard').classList.contains('hidden');
      return { phase: G.phase, hole: G.hole, turn: G.turn, club: G.clubId, strokes: G.strokes, card, final: document.getElementById('sc-next').textContent, scores: G.players.map(p => p.scores.slice()) };
    });
    if (st.card) {
      if (st.final === 'Play again') { console.log('final card', JSON.stringify(st.scores)); break; }
      await page.click('#sc-next'); continue;
    }
    if (st.phase === 'intro') { await page.evaluate(() => __golf.skip()); continue; }
    if (st.phase === 'ready') {
      // choose power for the distance
      const p = await page.evaluate(() => { const G = __golf.G; if (G.clubId === 'P') return 0.95 + Math.random() * 0.1; const pin = G.H.pin; const D = Math.hypot(pin.x - G.ball.x, pin.d - G.ball.d); const t = document.getElementById('hud-dist').textContent; const m = /(\d+)% swing/.exec(t); const frac = m ? +m[1] / 100 : 1; return Math.min(1, Math.pow(frac, 0.62)) * (0.97 + Math.random() * 0.06); });
      await page.evaluate(p => __golf.keyboardSwing(p), p);
      shots++;
      const info = await page.evaluate(() => __golf.G.lastShot && { label: __golf.G.lastShot.label, club: __golf.G.lastShot.club, carry: Math.round((__golf.G.lastShot.carry || 0) / 0.9144) });
      shotsTaken.push(`h${st.hole + 1}p${st.turn + 1}:${info && info.club}:${info && info.label}:${info && info.carry}`);
    }
  }
  console.log('shots', shots, shotsTaken.join(' '));
  await page.screenshot({ path: '/home/user/tests/shots/r-card.png' });
  console.log('errors:', errs.slice(0, 10).join('\n') || 'none');
  await browser.close();
})();
