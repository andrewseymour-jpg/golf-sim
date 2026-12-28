// The three-press keyboard meter: a swing left unfinished is called off, never hit (Andrew, Dec 24).
// If the player starts the meter and never sets the power, or sets the power and never makes the last press,
// the meter goes back to rest with the ball where it was, no stroke counted, and the same club and aim.
// Covers full shots and putts, by the Space key and by the on-screen Swing button on a phone.
//   node tests/meter.e2e.cjs        (needs the game served at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SET = { device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Ann'], wind: 'off', sound: false };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const phone of [false, true]) {
    const ctx = await b.newContext(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } });
    const p = await ctx.newPage(); await p.route(/supabase/, r => r.abort());
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(s => localStorage.setItem('homelinks_v1', JSON.stringify(s)), SET);
    await p.goto('http://localhost:8123/?keepq=1'); await p.waitForTimeout(1200);
    await p.evaluate(() => { __golf.startRound(__golf.COURSES.find(c => c.id === 'eaglecrest'), 'all'); __golf.goHole(0); });
    for (let k = 0; k < 200; k++) { const ph = await p.evaluate(() => __golf.G.phase); if (ph === 'intro') await p.keyboard.press('Space'); if (ph === 'ready') break; await p.waitForTimeout(150); }
    const how = phone ? 'Swing button' : 'Space';
    const press = async () => { if (phone) await p.tap('#t-swing', { force: true }); else await p.keyboard.press('Space'); };
    const state = () => p.evaluate(() => { const G = __golf.G; return { phase: G.phase, strokes: G.strokes, ball: G.ball, club: G.clubId, aim: G.aim, bend: G.bend, spin: G.spin, meter: __golf.M.phase }; });
    for (const putt of [false, true]) {
      await p.evaluate(pt => { const G = __golf.G; if (pt) { G.autoClub = false; G.clubId = 'P'; } G.aim = 0.03; G.bend = 1; }, putt);
      const kind = putt ? 'putt' : 'full shot';
      const wait2 = putt ? 9000 : 3800, wait3 = 3700;
      for (const missed of putt ? ['second'] : ['second', 'third']) {
        const before = await state();
        await press();
        if (missed === 'third') { await p.waitForTimeout(putt ? 900 : 500); await press(); }
        await p.waitForTimeout(missed === 'second' ? wait2 : wait3);
        const after = await state();
        const still = after.phase === 'ready' && after.meter === 'off' && after.strokes === before.strokes && Math.hypot(after.ball.x - before.ball.x, after.ball.d - before.ball.d) < 1e-6 && after.club === before.club && after.aim === before.aim && after.bend === before.bend;
        ok(still, `${how}, ${kind}, missed ${missed} press: called off (meter ${after.meter}, ${after.strokes - before.strokes} strokes, ball moved ${Math.hypot(after.ball.x - before.ball.x, after.ball.d - before.ball.d).toFixed(2)} m, club ${after.club})`);
        // and the next swing works as normal from rest
        await p.waitForTimeout(400);
      }
      // a putt is two presses: start, then the power, and the ball rolls; no contact zone shows
      if (putt) {
        const before = await state();
        await press(); await p.waitForTimeout(300);
        const zones = await p.evaluate(() => getComputedStyle(document.querySelector('#hud-meter .pb-contact')).opacity === '0' ? 'none' : 'shown');
        await p.waitForTimeout(500); await press(); await p.waitForTimeout(400);
        const after = await state();
        ok(zones === 'none' && (after.strokes === before.strokes + 1 || after.phase !== 'ready') && after.meter === 'off', `${how}: a putt rolls on the second press, with no contact zone (zone ${zones}, strokes ${before.strokes} to ${after.strokes}, ${after.phase})`);
      }
      // a full swing still goes after a called-off one
      if (!putt) {
        const before = await state();
        await press(); await p.waitForTimeout(800); await press();
        const tc = await p.evaluate(() => __golf.contactTime(0) * 1000 - performance.now());
        await p.waitForTimeout(Math.max(150, tc)); await press();
        await p.waitForFunction(n => __golf.G.strokes > n || __golf.G.phase !== 'ready', before.strokes, { timeout: 6000 }).catch(() => {});
        const after = await state();
        ok(after.strokes === before.strokes + 1 || after.phase !== 'ready', `${how}: a finished swing after that still hits (strokes ${before.strokes} to ${after.strokes}, ${after.phase})`);
        await p.evaluate(() => { window.__golfFast = 8; }); for (let k = 0; k < 200; k++) { const ph = await p.evaluate(() => __golf.G.phase); if (ph === 'ready') break; if (ph === 'result' || ph === 'intro') await (phone ? p.tap('#t-swing', { force: true }) : p.keyboard.press('Space')); await p.waitForTimeout(200); }
        await p.evaluate(() => { window.__golfFast = 1; });
      }
    }
    ok(!errs.length, `${how}: no page errors${errs.length ? ': ' + errs[0] : ''}`);
    await ctx.close();
  }
  await b.close();
  console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})();
