// "Post as": before a round goes on the leaderboard each player confirms the name to show. A stand-in name like
// "Player 1" starts empty and has to be replaced; a real name is filled in; "Don't post" is one press; a finished
// round that wasn't posted waits on the menu if the page is closed; online matches don't offer "Player 1" either.
//   node tests/postas.e2e.cjs   (needs the game at http://localhost:8123/; the leaderboard server is faked)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [vw, vh, mob] of [[1280, 720, false], [390, 844, true]]) {
    const ctx = await b.newContext({ viewport: { width: vw, height: vh }, isMobile: mob, hasTouch: mob });
    const p = await ctx.newPage(); p.setDefaultTimeout(120000); const errs = []; p.on('pageerror', e => errs.push(e.message));
    const posted = [];
    await p.route(/supabase/, r => r.abort());   // (routes added later win, so the fake below answers the leaderboard's calls)
    // the leaderboard's functions, faked: posting answers with a place, reading answers with no rows
    await p.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, async r => { const fn = r.request().url().match(/rpc\/(\w+)/)[1]; if (/post|submit/.test(fn)) { posted.push(JSON.parse(r.request().postData() || '{}')); return r.fulfill({ status: 200, contentType: 'application/json', body: '3' }); } return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
    await p.addInitScript(() => { if (!localStorage.getItem('homelinks_v1')) localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', how: 'keys', flyover: false, players: ['Player 1', 'Dana'], quality: 0 })); });
    await p.goto('http://localhost:8123/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf, null, { timeout: 60000 });
    const tag = mob ? 'phone' : 'wide';
    // a finished round on the four famous holes, played by keyboard, both players
    await p.evaluate(() => { const g = __golf; g.startRound(g.COURSES.find(c => c.id === 'famous'), 'all'); });
    await p.waitForFunction(() => __golf.G && __golf.G.H, null, { timeout: 60000 });
    await p.evaluate(() => { const G = __golf.G; G.players.forEach(P => { P.scores = G.holes ? G.holes.map(() => 4) : [4, 4, 4, 4]; P.inputs = { keys: 1 }; P.used = { keys: true }; }); __golf.showCard(true); });
    await p.waitForTimeout(500);
    const rows = await p.evaluate(() => [...document.querySelectorAll('#sc-body [data-pid]')].map(r => ({ who: r.querySelector('b').textContent, val: r.querySelector('input').value, dis: r.querySelector('button.primary').disabled })));
    ok(rows.length === 2, `${tag}: a "Post as" row for each player (${rows.length})`);
    const p1 = rows.find(r => r.who === 'Player 1'), dana = rows.find(r => r.who === 'Dana');
    ok(p1 && p1.val === '' && p1.dis, `${tag}: Player 1's box starts empty and Post waits for a name`);
    ok(dana && dana.val === 'Dana' && !dana.dis, `${tag}: Dana's own name is filled in, one press to post`);
    ok(posted.length === 0, `${tag}: nothing posts by itself`);
    // the stand-in name is refused, a real one posts
    const row1 = '#sc-body [data-pid]:has(b:text-is("Player 1"))';
    await p.fill(`${row1} input`, 'Player 2'); await p.click(`${row1} button.primary`); await p.waitForTimeout(300);
    ok(/own name/.test(await p.textContent(`${row1} .msg`)) && posted.length === 0, `${tag}: "Player 2" is turned down with a clear message`);
    await p.fill(`${row1} input`, 'Andy Seymour'); await p.press(`${row1} input`, 'Enter'); await p.waitForTimeout(600);
    ok(posted.length === 1 && JSON.stringify(posted[0]).includes('Andy Seymour'), `${tag}: Enter posts as Andy Seymour`);
    ok(/Posted as Andy Seymour/.test(await p.textContent(`${row1} .msg`)), `${tag}: it says where the round landed`);
    // Dana chooses not to post; then the page closes and reopens: nothing waits on the menu
    await p.click('#sc-body [data-pid]:has(b:text-is("Dana")) .no-post'); await p.waitForTimeout(200);
    ok(posted.length === 1, `${tag}: "Don't post" posts nothing`);
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf, null, { timeout: 60000 }); await p.evaluate(() => __golf.renderMenu()); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.getElementById('post-pending').classList.contains('hidden')), `${tag}: with both handled, nothing waits on the menu`);
    // a second round left at the scorecard: it waits on the menu after the page closes, and posts from there
    await p.evaluate(() => { const g = __golf; g.startRound(g.COURSES.find(c => c.id === 'famous'), 'all'); });
    await p.waitForFunction(() => __golf.G && __golf.G.H, null, { timeout: 60000 });
    await p.evaluate(() => { const G = __golf.G; G.players.forEach(P => { P.scores = [3, 4, 4, 5]; P.inputs = { keys: 1 }; P.used = { keys: true }; }); __golf.showCard(true); });
    await p.waitForTimeout(300);
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf, null, { timeout: 60000 }); await p.evaluate(() => { __golf.quit && __golf.quit(); __golf.renderMenu(); }); await p.waitForTimeout(300);
    const pend = await p.evaluate(() => [...document.querySelectorAll('#post-pending [data-pid]')].map(r => ({ who: r.querySelector('b').textContent, val: r.querySelector('input').value })));
    ok(pend.length === 2, `${tag}: after closing the page, both players' rounds wait on the menu (${pend.length})`);
    const pd = pend.find(x => x.who === 'Dana');
    ok(pd && pd.val === 'Dana', `${tag}: there too, Dana's name is filled in`);
    await p.screenshot({ path: `/tmp/shots/postas-menu-${tag}.png` });
    await p.click('#post-pending [data-pid]:has(b:text-is("Dana")) button.primary'); await p.waitForTimeout(600);
    ok(posted.length === 2, `${tag}: posting from the menu works`);
    // online matches: a stand-in name isn't offered as the name others see
    await p.evaluate(() => __golf.openOnline()); await p.waitForTimeout(300);
    ok(await p.inputValue('#on-nick') === '' || !/^player/i.test(await p.inputValue('#on-nick')), `${tag}: an online match doesn't offer "Player 1" as the name the others see`);
    ok(errs.length === 0, `${tag}: no page errors ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }
  await b.close();
  console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})();
