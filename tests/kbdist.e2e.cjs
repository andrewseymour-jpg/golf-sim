// Keyboard distances are the same for everyone: whatever a player's camera swings have taught the game (their usual
// swing, calibration, height, what they swing), a clean full keyboard swing with each club carries the number shown
// beside the club in calm air, the preview line lands there too, and "Last Shot:" shows it.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const PORT = process.env.PORT || '8123';
const ODD = {
  dipper: { base: { n: 12, handDip: 0.45, lift: 0, headLift: 0, openGap: 0.3, handLead: 0.05, sway: 0.15 } },
  riser: { base: { n: 12, handDip: -0.7, lift: 0.6, headLift: 0.5, openGap: 1.4, handLead: 0.6, sway: 0.9 } },
  calibrated: { driverMph: 61, gamma: 1.7, factor: 2.1, cal: { club: { factor: 11.5 } }, implement: 'air', heightCm: 142, bag: { D: { carry: 97 }, '7i': { carry: 55 } }, base: { n: 4, handDip: 0.3, lift: -0.4, headLift: 0, openGap: -0.8, handLead: -0.4, sway: 0.1 } }
};
(async () => {
  const b = await chromium.launch({ executablePath: '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let fails = 0;
  for (const [who, odd] of Object.entries(ODD).filter(([k]) => !process.env.WHO || k === process.env.WHO)) {
    const c = await b.newContext({ viewport: { width: 900, height: 560 } });
    const p = await c.newPage(); p.setDefaultTimeout(90000); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/supabase/, r => r.abort());
    await p.addInitScript(o => { localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', how: 'keys', flyover: false, wind: 'off', players: ['Andrew'], quality: 0, profiles: { Andrew: Object.assign({ driverMph: 93, factor: 6.2, puttFactor: 1.7, autoCal: true, calSwings: [], assist: 'medium', hand: 'right', gimme: 0.9, history: {} }, o) } })); }, odd);
    await p.goto(`http://localhost:${PORT}/?keepq=1`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
    await p.evaluate(() => { __golf.startRound(__golf.COURSES.find(c => c.id === 'eaglecrest'), 'all'); __golf.goHole(0); });
    for (let k = 0; k < 120; k++) { await p.waitForTimeout(250); const ph = await p.evaluate(() => __golf.G && __golf.G.phase); if (ph === 'intro') await p.evaluate(() => __golf.skip()); if (ph === 'ready') break; }
    const out = [];
    for (const id of (process.env.CLUBS || 'D,3W,5W,4H,5i,6i,7i,8i,9i,PW,GW,SW').split(',')) {
      const r = await p.evaluate(async id => {
        const G = __golf.G; G.strokes = 0; G.wind = { speed: 0, dir: 0 }; G.autoClub = false; G.clubId = id; G.aim = 0; G.bend = 0; G.spin = 0;
        // a flat, open spot: the ball on a tee in the middle of a flat area made by the test, so nothing is in the way
        const H = G.H, h0 = H.height, s0 = H.surface; H.height = () => 0; H.surface = () => (id === 'D' ? 'tee' : 'fairway'); G.env.tree = null;
        G.ball = { x: 0, d: 0 }; __golf.refreshPreview();
        const panel = +(__golf.clubTable().find(c => c.id === id).still / 0.9144).toFixed(1);
        const sim = __golf.simCarry(id) / 0.9144;
        const before = G.lastShot; window.__golfFast = 8; __golf.keyboardSwing(1, 0, 'good');
        const t0 = performance.now(); while ((G.lastShot === before || G.phase !== 'ready') && performance.now() - t0 < 40000) await new Promise(r => setTimeout(r, 100));
        const sh = G.lastShot, last = document.querySelector('#hud-result .nums b'); H.height = h0; H.surface = s0;
        return { id, panel, sim: +sim.toFixed(1), carry: +(sh.carry / 0.9144).toFixed(1), shown: last ? +last.textContent : null, strike: sh.strike, label: sh.label };
      }, id);
      const ok = r.strike === 'pure' && Math.abs(r.carry - r.panel) <= 2 && Math.abs(r.sim - r.carry) <= 1 && Math.abs(r.shown - r.carry) <= 1;
      if (!ok) fails++;
      out.push(`${ok ? 'ok' : 'FAIL'} ${r.id} panel ${r.panel} preview ${r.sim} flew ${r.carry} shown ${r.shown} ${r.strike}`);
    }
    console.log(who + ':\n  ' + out.join('\n  ') + (errs.length ? '\n  errors ' + errs.slice(0, 2).join(' | ') : ''));
    if (errs.length) fails++;
    await c.close();
  }
  await b.close();
  console.log(fails ? 'FAIL ' + fails : 'PASS');
  process.exit(fails ? 1 : 0);
})();
