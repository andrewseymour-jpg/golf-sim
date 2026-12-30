// A putt taken with the Space meter while the round is set to the camera (or a stick): it must take the stroke.
// (Dec 30: a name clash in keyboardSwing made these putts do nothing, in the monthly challenge above all.)
//   node tests/kbputt.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const run = async (input, ch, extra) => {
    const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); p.setDefaultTimeout(120000); p.on('pageerror', e => errs.push(e.message));
    await p.route(/supabase/, r => r.abort());
    await p.addInitScript(([i, x]) => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: i, quality: 0, flyover: false, players: ['Ann'], sound: false, nick: 'Ann', ...x })), [input, extra || {}]);
    await p.goto('http://localhost:8123/?keepq=1&local=1&norender=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf);
    if (ch) await p.evaluate(() => __golf.challengeNow()); else await p.evaluate(() => __golf.startRound(0, 'all'));
    for (let k = 0; k < 300; k++) { await p.waitForTimeout(200); if (await p.evaluate(() => __golf.G && __golf.G.phase === 'ready')) break; }
    await p.evaluate(() => { const G = __golf.G, pin = G.H.pin; G.ball = { x: pin.x, d: pin.d - 4.5 }; __golf.readyAt(); });
    await p.waitForTimeout(800);
    const club = await p.evaluate(() => __golf.G.clubId);
    await p.keyboard.press('Space'); await p.waitForTimeout(900); await p.keyboard.press('Space');
    let st = 0; for (let k = 0; k < 60; k++) { await p.waitForTimeout(200); st = await p.evaluate(() => __golf.G.strokes); if (st >= 1) break; }
    await p.close(); return { club, st };
  };
  for (const [input, ch, x, name] of [['camera', true, null, 'the monthly challenge with the camera'], ['stick', true, null, 'the monthly challenge with a stick'], ['camera', false, { autoPutt: false, puttMode: 'meter' }, 'a camera round'], ['keyboard', false, null, 'a keyboard round']]) {
    const r = await run(input, ch, x);
    ok(r.club === 'P' && r.st >= 1, `a Space putt takes the stroke in ${name} (${r.st} stroke${r.st === 1 ? '' : 's'})`);
  }
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
