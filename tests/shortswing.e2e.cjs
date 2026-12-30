// A compact full swing (Andrew, Dec 29: his father-in-law's swing "is more limited in range of motion, the calibrator
// says 'looked like a short swing' but that's exactly as he would swing on the course"). Made-up golfers whose hands
// reach only about waist, chest or shoulder height at the top, slow and quick: calibration takes their swings, their own
// full length is kept, their usual swing then carries the bag's full 7 iron (the same clubs for everyone), a half swing goes part way and a chip
// stays a chip. A long-swinging golfer who makes one short swing by mistake is still asked for another.
//   node tests/shortswing.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = process.env.URL || 'http://localhost:8123/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const CARRY = 120, BAG7 = 162;   // the 7 iron typed in calibration, and the same clubs for everyone's full 7 iron (Dec 30)
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const golfers = (process.env.ONLY ? process.env.ONLY.split('|') : null);
  const list = [
    { name: 'waist, slow', top: -58, speed: 0.75, back: 1.2 }, { name: 'waist, quick', top: -58, speed: 1.2, back: 0.7 },
    { name: 'chest, slow', top: -72, speed: 0.75, back: 1.2 }, { name: 'chest, quick', top: -72, speed: 1.2, back: 0.7 },
    { name: 'shoulder, slow', top: -96, speed: 0.75, back: 1.2 }, { name: 'shoulder, quick', top: -96, speed: 1.2, back: 0.7 },
    { name: 'long swing, one short slip', top: -160, speed: 1, back: 0.9, slip: true }
  ].filter(g => !golfers || golfers.includes(g.name));
  const rows = [];
  for (const g of list) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
    await ctx.addInitScript(() => { localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'camera', model: 'lite', quality: 0, flyover: false, players: ['Gramps'], wind: 'off', sound: false, replay: false, readBall: false, stanceAim: false, units: 'yd' })); window.__trackerTest = { hold: true }; });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/supabase/, r => r.abort());
    await p.goto(URL + '?local=1&cpu=1&keepq=1&norender=1', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(1500);
    await p.evaluate(async () => { window.__S = await import('/tests/synth.mjs'); });
    const feed = expr => p.evaluate(e => { const S = window.__S, tr = __golf.tracker(); window.__tt = S.play(eval(e), f => tr.feedFrameTest(f), { t0: window.__tt || 100 }); }, expr);
    const sw = (top, speed, back) => `S.swingSeq({ top: ${top}, speed: ${speed}, back: ${back} })`;
    await p.evaluate(() => document.getElementById('btn-calib').click()); await p.waitForTimeout(2500);
    await p.evaluate(c => { const i = document.getElementById('cb-c7'); i.value = String(c); i.dispatchEvent(new Event('input')); document.getElementById('cb-go').click(); }, CARRY);
    await feed('[S.standing(1.5)]');
    const msgs = [];
    const seq = g.slip ? [g.top, g.top, -58, g.top, g.top, g.top] : [g.top, g.top, g.top, g.top, g.top];
    const counts = [];
    for (const t of seq) { await feed(sw(t, g.speed, g.back)); msgs.push(await p.evaluate(() => document.getElementById('calib-msg').textContent)); counts.push(await p.evaluate(() => __golf.CB.s7.length)); await p.waitForTimeout(150); }
    const cb = await p.evaluate(() => ({ step: __golf.CB.step, n: __golf.CB.s7.length, rises: (__golf.CB.rises || []).map(r => +r.toFixed(2)) }));
    if (g.slip) {
      ok(counts[2] === 2 && /shorter than your others/.test(msgs[2]) && cb.n === 5 && cb.step === 'askD', `${g.name}: the short one is turned down with a request for another ("${msgs[2]}"), the five long ones count (${counts.join(', ')}; ${cb.step})`);
    } else {
      ok(cb.n === 5 && cb.step === 'askD', `${g.name}: all five swings count (${cb.n} of 5, rises ${cb.rises.join(', ')})`);
      ok(!msgs.some(m => /short swing|chip|shorter/i.test(m)), `${g.name}: nothing says the swing is wrong ("${msgs.filter(Boolean)[0] || ''}")`);
    }
    await p.waitForTimeout(7000);
    await p.evaluate(() => { const b = document.getElementById('cb-close'); if (b) b.click(); }); await p.waitForTimeout(600);
    const prof = await p.evaluate(() => { const P = __golf.S.profiles.Gramps; return { fullRise: P.fullRise, minRise: __golf.limitsFor(P).minRiseFull, step: __golf.CB.step, cal: !!P.cal, mph: P.driverMph }; });
    if (process.env.DBG) console.log(JSON.stringify(prof));
    // on the range: the usual swing, a half one and a chip, each with the 7 iron
    await p.evaluate(() => { __golf.startRound('range', 'all'); }); await p.waitForTimeout(1500);
    await feed('[S.standing(1.5)]');
    const hit = async (top, speed, back) => {
      for (let k = 0; k < 40; k++) { if (await p.evaluate(() => __golf.G.phase === 'ready')) break; await p.waitForTimeout(250); }
      await p.evaluate(() => { const G = __golf.G; G.ball = { x: 0, d: 0 }; G.clubId = '7i'; G.autoClub = false; G.aim = 0; window.__golfFast = 8; __golf.G.lastLand = null; __golf.readyAt(); });
      await feed(`[S.standing(0.5)].concat(${sw(top, speed, back)})`);
      for (let k = 0; k < 60; k++) { const L = await p.evaluate(() => __golf.lastLand); if (L) break; await p.waitForTimeout(250); }
      const r = await p.evaluate(() => { const L = __golf.lastLand; return L ? Math.hypot(L.x, L.z) / 0.9144 : null; });
      if (r == null && process.env.DBG) console.log('no shot:', await p.evaluate(() => document.getElementById('hud-status').textContent));
      return r;
    };
    const full = [], half = [];
    for (let i = 0; i < 3; i++) full.push(await hit(g.top, g.speed, g.back));
    const halfTop = ({ '-58': -47, '-72': -55, '-96': -68, '-160': -90 })[g.top];
    half.push(await hit(halfTop, g.speed * 0.8, g.back * 0.8));
    const chip = await hit(-38, 0.6, 0.6);
    const fm = full.filter(v => v != null), avg = fm.length ? fm.reduce((a, b) => a + b, 0) / fm.length : null;
    rows.push({ golfer: g.name, counted: g.slip ? '5 of 5 (+1 asked again)' : `${cb.n} of 5`, fullRise: prof.fullRise && +prof.fullRise.toFixed(2), full: avg && Math.round(avg), half: half[0] && Math.round(half[0]), chip: chip && Math.round(chip) });
    if (!g.slip) {
      ok(avg && Math.abs(avg - BAG7) < BAG7 * 0.12, `${g.name}: the usual swing carries about the bag's ${BAG7} for a full 7 iron (${fm.map(v => Math.round(v)).join(', ')} yards)`);
      ok(half[0] && avg && half[0] < avg * 0.85 && half[0] > avg * 0.25, `${g.name}: a half swing goes part way (${half[0] && Math.round(half[0])} yards)`);
      ok(chip != null && chip < (half[0] || 999) * 0.9, `${g.name}: a chip stays short of the half swing (${chip && Math.round(chip)} yards)`);
    } else {
      ok(prof.minRise === 1 && avg && Math.abs(avg - BAG7) < BAG7 * 0.12, `${g.name}: a long-swinging golfer sees no change (full needs ${prof.minRise}; carries ${avg && Math.round(avg)})`);
    }
    ok(!errs.length, `${g.name}: no page errors` + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
    await ctx.close();
  }
  console.log(JSON.stringify(rows, null, 0).replace(/},{/g, '},\n{'));
  await b.close(); console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})();
