// Ghosts: each shot's resting spot is kept with the card and sent when the round is posted; on each hole the game
// asks the leaderboard for the best few players' spots and draws a small marker with the name and shot number at
// each; the Ghosts switch turns them off; a leaderboard without the ghosts (the SQL not run yet) still takes the
// round the old way.
//   node tests/ghosts.e2e.cjs   (needs the game at http://localhost:8123/; the leaderboard server is faked)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(120000);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const calls = [], posted = []; let serverHasGhosts = true;
  await p.route(/supabase/, r => r.abort());
  await p.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, async r => {
    const fn = r.request().url().match(/rpc\/(\w+)/)[1], body = JSON.parse(r.request().postData() || '{}'); calls.push({ fn, body });
    const miss = () => r.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ message: 'Could not find the function in the schema cache' }) });
    if (fn === 'hl_board_ghosts') {
      if (!serverHasGhosts) return miss();
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([
        { nickname: 'Dana', input: 'keys', to_par: -2, shots: [[2, 120], [1, 160]] },
        { nickname: 'Sam', input: 'club', to_par: 0, shots: [[-6, 110], [-3, 150], [0, 168]] }]) });
    }
    if (fn === 'hl_board_submit') { if (!serverHasGhosts && 'p_shots' in body) return miss(); posted.push(body); return r.fulfill({ status: 200, contentType: 'application/json', body: '2' }); }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await p.addInitScript(() => { if (!localStorage.getItem('homelinks_v1')) localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Andy'], wind: 'off', sound: false })); });
  await p.goto('http://localhost:8123/?keepq=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf, null, { timeout: 60000 });
  const start = async () => {
    await p.evaluate(() => { try { __golf.quit(); } catch (e) { } }); await p.waitForTimeout(300);
    await p.evaluate(() => { const g = __golf; g.startRound(g.COURSES.find(c => c.id === 'famous'), 'all'); });
    for (let k = 0; k < 120; k++) { await p.waitForTimeout(250); const ph = await p.evaluate(() => __golf.G && __golf.G.phase); if (ph === 'intro') await p.keyboard.press('Space'); if (ph === 'ready') break; }
    await p.waitForTimeout(600);
  };
  await start();
  const gc = calls.filter(c => c.fn === 'hl_board_ghosts');
  ok(gc.length >= 1 && gc[0].body.p_hole === 1 && gc[0].body.p_limit === 4 && gc[0].body.p_holes === 4, `the first hole asks for the best 4 players' ghosts (${JSON.stringify(gc[0] && gc[0].body)})`);
  ok(await p.evaluate(() => __golf.view.ghostCount()) === 5, `five markers: Dana's two shots and Sam's three (${await p.evaluate(() => __golf.view.ghostCount())})`);
  await p.screenshot({ path: '/tmp/shots/ghosts-hole1.png' });
  // a shot: its resting spot goes on the card
  const rest = await p.evaluate(async () => {
    const G = __golf.G; window.__golfFast = 3; window.__golfStopAt = { x: 3, d: 100 };
    __golf.keyboardSwing(0.5, 0); const t0 = performance.now();
    while (performance.now() - t0 < 25000 && G.phase !== 'result') await new Promise(r => setTimeout(r, 80));
    window.__golfStopAt = null; return { phase: G.phase, shots: G.players[0].shots, ball: G.ball };
  });
  ok(rest.shots && rest.shots[0] && rest.shots[0].length === 1 && Math.abs(rest.shots[0][0][0] - rest.ball.x) < 0.11 && Math.abs(rest.shots[0][0][1] - rest.ball.d) < 0.11, `the tee shot's resting spot is kept (${JSON.stringify(rest.shots)}, ball ${JSON.stringify(rest.ball)})`);
  // the Ghosts switch
  await p.evaluate(() => { __golf.S.ghosts = false; __golf.goHole(1); }); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => __golf.view.ghostCount()) === 0, 'with Ghosts off, none are drawn');
  await p.evaluate(() => { __golf.S.ghosts = true; __golf.goHole(2); }); await p.waitForFunction(() => __golf.view.ghostCount() > 0, null, { timeout: 8000 }).catch(() => { });
  const back = await p.evaluate(() => ({ n: __golf.view.ghostCount(), hole: __golf.G.hole, phase: __golf.G.phase }));
  ok(back.n === 5, `back on, the next hole has them (${JSON.stringify(back)}, asked ${JSON.stringify(calls.filter(c => c.fn === 'hl_board_ghosts').map(c => c.body.p_hole))})`);
  // posting a round sends the spots, one list a hole
  await p.evaluate(() => { const G = __golf.G; const P = G.players[0]; P.scores = [3, 4, 4, 5]; P.shots = [[[1, 100], [0, 140]], [[2, 90], [1, 120], [0, 130]], [[0, 50]], [[1, 60], [2, 80], [1, 90], [0, 95]]]; P.inputs = { keys: 1 }; P.used = { keys: true }; __golf.showCard(true); });
  await p.waitForTimeout(500);
  await p.click('#sc-body [data-pid] button.primary'); await p.waitForTimeout(800);
  ok(posted.length === 1 && Array.isArray(posted[0].p_shots) && posted[0].p_shots.length === 4 && posted[0].p_shots[3].length === 4, `the posted round carries the spots (${JSON.stringify(posted[0] && posted[0].p_shots)})`);
  // a leaderboard without the ghosts yet: the round still posts, the old way, and no markers show
  serverHasGhosts = false; posted.length = 0;
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf, null, { timeout: 60000 });
  await start();
  ok(await p.evaluate(() => __golf.view.ghostCount()) === 0, 'with the server not set up for ghosts, no markers and no fuss');
  await p.evaluate(() => { const G = __golf.G; const P = G.players[0]; P.scores = [4, 4, 4, 4]; P.inputs = { keys: 1 }; P.used = { keys: true }; __golf.showCard(true); });
  await p.waitForTimeout(500); await p.click('#sc-body [data-pid] button.primary'); await p.waitForTimeout(800);
  ok(posted.length === 1 && !('p_shots' in posted[0]), 'the round still posts without the spots');
  ok(/Posted as/.test(await p.textContent('#sc-body [data-pid] .msg')), 'and says it was posted');
  ok(errs.length === 0, `no page errors ${errs.slice(0, 2).join(' | ')}`);
  await b.close();
  console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})();
