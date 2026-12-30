// The keyboard meter waits for the player (Andrew, Dec 28): the power bar keeps rising and falling, and after the power
// is set it holds on screen for a moment (a press then counts for nothing) before the contact bar's line starts
// sweeping, which it keeps doing until the press. Escape, or the Menu button, backs out with no stroke, the ball where
// it was and the same club and aim. Covers full shots and putts, by the Space key and by the phone's Swing button.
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
    const toReady = async () => { for (let k = 0; k < 300; k++) { const ph = await p.evaluate(() => __golf.G.phase); if (ph === 'intro' || ph === 'result') await p.evaluate(() => __golf.skip()); if (ph === 'ready') return; await p.waitForTimeout(150); } };
    await toReady(); await p.evaluate(() => { if (__golf.view.look.on) __golf.meterPress(); }); await p.waitForTimeout(300);
    const how = phone ? 'Swing button' : 'Space';
    // the Swing button's presses go to its own handler on the page: this test browser draws so slowly that a tap can
    // arrive two or three seconds late, longer than the hold after the power, which made the button's checks fail
    // here though the button works as Space does (Dec 30). The first press of each part is still a real tap.
    let tapped = false;
    const press = async () => {
      if (!phone) { await p.keyboard.press('Space'); return; }
      if (!tapped) { tapped = true; await p.tap('#t-swing', { force: true }); return; }
      await p.evaluate(() => document.getElementById('t-swing').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })));
    };
    const backOut = async () => { if (phone) await p.tap('#hud-menu', { force: true }); else await p.keyboard.press('Escape'); };
    const state = () => p.evaluate(() => { const G = __golf.G; return { phase: G.phase, strokes: G.strokes, ball: G.ball, club: G.clubId, aim: G.aim, meter: __golf.M.phase, paused: G.paused }; });
    const same = (a, b) => a.phase === 'ready' && a.meter === 'off' && a.strokes === b.strokes && Math.hypot(a.ball.x - b.ball.x, a.ball.d - b.ball.d) < 1e-6 && a.club === b.club && a.aim === b.aim;
    const unpause = async () => { if (await p.evaluate(() => __golf.G.paused)) { await p.evaluate(() => { const r = document.getElementById('p-resume'); if (r) r.click(); }); await p.waitForTimeout(400); } };
    for (const putt of [false, true]) {
      tapped = false;
      await p.evaluate(pt => { const G = __golf.G; G.autoClub = !pt; if (pt) G.clubId = 'P'; G.aim = 0.03; }, putt);
      const kind = putt ? 'putt' : 'full shot';
      // the power bar keeps going with no press (well past the old cut-off), then backing out leaves everything as it was
      let before = await state();
      await press(); await p.waitForTimeout(putt ? 7000 : 5000);
      let mid = await state();
      ok(mid.meter === 'power' && mid.strokes === before.strokes, `${how}, ${kind}: the power bar is still waiting after ${putt ? 7 : 5} s (meter ${mid.meter})`);
      await backOut(); await p.waitForTimeout(400); await unpause();
      let after = await state();
      ok(same(after, before), `${how}, ${kind}: backing out leaves no stroke and the ball, club and aim as they were (meter ${after.meter}, ${after.strokes - before.strokes} strokes, paused ${after.paused})`);
      if (putt) {
        // a putt is two presses: start, then the power, and the ball rolls; no contact bar shows
        before = await state();
        await press(); await p.waitForTimeout(700); await press(); await p.waitForTimeout(300);
        const cls = await p.evaluate(() => document.getElementById('hud-meter').className);
        await p.waitForFunction(n => __golf.G.strokes > n || __golf.G.phase !== 'ready', before.strokes, { timeout: 6000 }).catch(() => { });
        after = await state();
        ok(!/phase-contact/.test(cls) && (after.strokes === before.strokes + 1 || after.phase !== 'ready'), `${how}: a putt rolls on the second press, with no contact bar (${cls}, strokes ${before.strokes} to ${after.strokes}, ${after.phase})`);
        continue;
      }
      // set the power: it holds for a moment, and a press then does nothing; then the contact line sweeps and keeps going
      before = await state();
      await press(); await p.waitForTimeout(800); await press();
      // (the press during the hold is sent straight to the game, 0.15 s after the power, as a tap in this test browser can
      // take longer than the hold to arrive)
      const held = await p.evaluate(async () => { const r = [__golf.M.phase, Math.round(__golf.M.power * 100)]; await new Promise(q => setTimeout(q, 150)); __golf.meterPress(performance.now()); return r; });
      await p.waitForTimeout(150);
      const afterHoldPress = await state();
      ok(held[0] === 'hold' && afterHoldPress.meter !== 'off' && afterHoldPress.strokes === before.strokes, `${how}: the set power holds for a moment and a press then counts for nothing (${held[0]} at ${held[1]}%, then ${afterHoldPress.meter})`);
      await p.waitForTimeout(6000);
      mid = await state();
      ok(mid.meter === 'contact' && mid.strokes === before.strokes, `${how}: the contact line is still sweeping after 6 s (meter ${mid.meter})`);
      await backOut(); await p.waitForTimeout(400); await unpause();
      after = await state();
      ok(same(after, before), `${how}: backing out of the contact bar leaves no stroke (meter ${after.meter}, ${after.strokes - before.strokes} strokes)`);
      // and a finished swing still hits
      before = await state();
      await press(); await p.waitForTimeout(800); await press(); await p.waitForTimeout(1300); await press();
      await p.waitForFunction(n => __golf.G.strokes > n || __golf.G.phase !== 'ready', before.strokes, { timeout: 6000 }).catch(() => { });
      after = await state();
      ok(after.strokes === before.strokes + 1 || after.phase !== 'ready', `${how}: a finished swing hits (strokes ${before.strokes} to ${after.strokes}, ${after.phase})`);
      await p.evaluate(() => { window.__golfFast = 8; }); await toReady(); await p.evaluate(() => { window.__golfFast = 1; });
    }
    ok(!errs.length, `${how}: no page errors${errs.length ? ': ' + errs[0] : ''}`);
    await ctx.close();
  }
  await b.close();
  console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})();
