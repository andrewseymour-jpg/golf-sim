// The handoff between players in the same room (Andrew, Dec 29: "When playing locally with more than one person,
// have a 10 second transition between shots to allow for handoff without tracking shots"). Camera play, two players,
// flag stealing: after Ann's ball the turn passes to Bo and a 10 second wait starts, showing who is next and counting
// down; a camera swing in it doesn't count; Space ends it at once; it ends by itself after 10 seconds; Not a swing
// during it hands the turn back to Ann with no new wait; the same player again gets no wait; keyboard play has none.
//   node tests/handoff.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 900, height: 560 } });
  const errs = [];
  const open = async (input, players) => {
    const p = await ctx.newPage(); p.setDefaultTimeout(120000); p.on('pageerror', e => errs.push(e.message));
    await p.route(/supabase/, r => r.abort());
    await p.addInitScript(([inp, pl]) => { localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: inp, quality: 0, flyover: false, players: pl, sound: false, readBall: false })); window.__trackerTest = { hold: true }; }, [input, players]);
    await p.goto('http://localhost:8123/?keepq=1&local=1&norender=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf, null, { timeout: 60000 }); await p.waitForTimeout(600);
    return p;
  };
  const st = p => p.evaluate(() => { const G = __golf.G; return { turn: G.turn, ph: G.phase, ho: !!G.handoff, shots: G.game.state.map(s => s.shots.length), status: document.getElementById('hud-status').textContent }; });
  const waitFor = async (p, fn, ms = 30000) => { const t0 = Date.now(); let s; while (Date.now() - t0 < ms) { s = await st(p); if (fn(s)) return s; await p.waitForTimeout(100); } return s; };
  const swing = (p, kb) => p.evaluate(kb => { const G = __golf.G; window.__golfStopAt = { x: 30, d: 40 }; window.__golfFast = 4; G.clubId = 'PW'; if (kb) __golf.keyboardSwing(0.5, 0, 'straight'); else __golf.camSwing(0.5); }, kb);
  const P = await open('camera', ['Ann', 'Bo']);
  await P.evaluate(() => __golf.startRound('field', 'all', 'flags', { seed: 1000 }));
  let s = await waitFor(P, s => s.ph === 'ready');
  ok(s.turn === 0 && !s.ho, `Ann first, no wait at the start (${JSON.stringify(s)})`);
  await swing(P);
  s = await waitFor(P, s => s.turn === 1 && s.ph === 'ready');
  ok(s.ho && /Bo is up next: \d+/.test(s.status), `after Ann's ball, Bo's turn opens with the wait: "${s.status}"`);
  await swing(P); await P.waitForTimeout(1500);
  const s2 = await st(P);
  ok(s2.shots[1] === 0 && s2.ho, `a camera swing during the wait doesn't count (Bo's shots ${s2.shots[1]})`);
  await P.keyboard.press(' '); await P.waitForTimeout(400);
  const s3 = await st(P);
  ok(!s3.ho && s3.ph === 'ready' && /Address the ball/.test(s3.status), `Space ends the wait at once ("${s3.status}")`);
  await swing(P);
  s = await waitFor(P, s => s.turn === 0 && s.ph === 'ready');
  ok(s.shots[1] === 1 && s.ho, `Bo's swing counts after it, and Ann's turn opens with a wait (${JSON.stringify(s.shots)})`);
  // Not a swing during the wait: back to Bo, with no new wait
  await P.keyboard.press('u'); await P.waitForTimeout(600);
  const s4 = await st(P);
  ok(s4.turn === 1 && !s4.ho && s4.shots[1] === 0 && s4.ph === 'ready', `Not a swing during the wait hands the turn back to Bo, no wait (${JSON.stringify(s4)})`);
  await swing(P);
  s = await waitFor(P, s => s.turn === 0 && s.ph === 'ready' && s.ho);
  const t0 = Date.now(); s = await waitFor(P, s => !s.ho, 14000);
  const took = (Date.now() - t0) / 1000;
  ok(!s.ho && took > 8 && took < 11.5, `the wait ends by itself after about 10 seconds (${took.toFixed(1)} s)`);
  await P.close();
  // one player: no wait
  const O = await open('camera', ['Ann']);
  await O.evaluate(() => __golf.startRound('field', 'all', 'flags', { seed: 1000 }));
  await waitFor(O, s => s.ph === 'ready'); await swing(O);
  s = await waitFor(O, s => s.ph === 'ready' && s.shots[0] === 1);
  ok(!s.ho, 'one player: no wait between balls');
  await O.close();
  // keyboard play: no wait
  const K = await open('keyboard', ['Ann', 'Bo']);
  await K.evaluate(() => __golf.startRound('field', 'all', 'flags', { seed: 1000 }));
  await waitFor(K, s => s.ph === 'ready'); await swing(K, true);
  s = await waitFor(K, s => s.ph === 'ready' && s.turn === 1);
  ok(!s.ho, 'keyboard play: no wait when the turn passes');
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
