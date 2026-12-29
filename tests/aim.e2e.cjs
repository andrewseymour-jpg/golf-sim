// The shot preview flies the real ball: aim straight at an obstacle (a tree, a snowman, a ship) and the
// preview's landing spot must match where a full, clean keyboard swing really lands, ricochet and all.
//   node tests/aim.e2e.cjs        (needs the game served at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
// [course id, hole index, what to aim at: 'tree' (nearest big tree in reach) or a prop kind, shape (-1 draw .. 1 fade)]
const CASES = [['margaree', 4, 'moose', 0], ['eaglecrest', 17, 'tree', 0], ['holly', 0, 'snowman', 0], ['skull', 0, 'ship', 0], ['eaglecrest', 17, 'tree', 1], ['holly', 0, 'snowman', -1]];
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }); await p.route(/supabase/, r => r.abort());
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['A'], wind: 'off', sound: false })));
  await p.goto('http://localhost:8123/?keepq=1'); await p.waitForTimeout(1000);
  let fails = 0;
  for (const [id, hole, what, bend] of CASES) {
    await p.evaluate(([id, hole]) => { __golf.startRound(__golf.COURSES.find(c => c.id === id), 'all'); __golf.goHole(hole); }, [id, hole]);
    for (let k = 0; k < 100; k++) { await p.waitForTimeout(300); const ph = await p.evaluate(() => __golf.G.phase); if (ph === 'intro') await p.keyboard.press('Space'); if (ph === 'ready') break; }
    const pre = await p.evaluate(([what, bend]) => {
      const G = __golf.G, H = G.H; G.autoClub = false;
      const carry = __golf.simCarry('D') * 1.3;
      let t = null;
      if (what === 'tree') t = H.trees.find(t => t.special);
      else if (what === 'moose') { window.__golfFast = 0; window.__setCourseT(77); const m = H.mooseAt(77)[0]; t = { x: m.x, d: m.d }; }
      else t = H.props.find(q => q.kind === what);
      if (!t) return null;
      for (let k = 0; k < Math.abs(bend) * 2; k++) __golf.command(bend < 0 ? 'bendL' : 'bendR');   // (a tap is a quarter of the scale: two taps are the old one step)
      // play from a spot short of it with a mid iron, so the ball is still low enough to meet it
      const back = what === 'tree' ? 38 : what === 'moose' ? 9 : 14, L = Math.hypot(t.x, t.d);
      G.ball = { x: t.x - t.x / L * back, d: t.d - t.d / L * back }; G.clubId = what === 'tree' ? '5i' : '4i';
      return { tx: t.x, td: t.d };
    }, [what, bend]);
    if (!pre) { console.log('skip', id, hole, what); continue; }
    // point the aim at the obstacle with the arrows the way a player would, then read the preview
    const res = await p.evaluate(([tx, td]) => new Promise(done => {
      const G = __golf.G; G.aim = 0;
      for (let k = 0; k < 400; k++) { const h = __golf.headingNow(); const want = Math.atan2(tx - G.ball.x, td - G.ball.d); const dd = (want - h) * 180 / Math.PI; if (Math.abs(dd) < 0.3) break; __golf.command(dd < 0 ? 'aimL' : 'aimR'); }
      __golf.refreshPreview();
      const pv = G.preview, top = pv.pts.reduce((m, q) => Math.max(m, q.y), -99); done({ land: pv.land, hits: pv.treeHits, aim: G.aim, top, gy: G.H.height(tx, td), d: Math.hypot(pv.land.x - G.ball.x, -pv.land.z - G.ball.d), clean: __golf.simCarry(G.clubId) });
    }), [pre.tx, pre.td]);
    await p.evaluate(() => { window.__golfFast = 8; __golf.keyboardSwing(1, 0, 'good'); });
    for (let k = 0; k < 150; k++) { await p.waitForTimeout(250); const ph = await p.evaluate(() => __golf.G.phase); if (ph === 'result' || ph === 'holed' || ph === 'card') break; }
    const real = await p.evaluate(() => __golf.lastLand);
    const dx = real ? Math.hypot(real.x - res.land.x, real.z - res.land.z) : 999;
    // the obstacle really was in the way: the preview's ball hit it, or was stopped well short of a clean carry
    const blocked = (res.hits || 0) > 0 || res.d < res.clean * 0.6;
    const ok = dx < 1.0 && blocked;
    if (!ok) fails++;
    console.log((ok ? 'ok   ' : 'FAIL ') + `${id} ${hole + 1} at the ${what}${bend ? (bend < 0 ? ', draw' : ', fade') : ''}: preview and real landing ${dx.toFixed(2)} m apart, preview hit ${res.hits || 0} (carry ${res.d.toFixed(0)} of ${res.clean.toFixed(0)} m, peak ${(res.top - res.gy).toFixed(1)} m)`);
    await p.evaluate(() => { window.__golfFast = 1; });
  }
  console.log(errs.length ? 'errors ' + errs.join(' | ') : 'no page errors');
  console.log(fails || errs.length ? 'FAILED' : 'all passed');
  await b.close(); process.exit(fails || errs.length ? 1 : 0);
})();
