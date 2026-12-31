// The glass field (practice game): Practice on the menu leads to the range, the short game and Games; two players take
// turns ball by ball, each on their own copy of the same blocks; a ball that lands on the glass skips across it and
// scores the blocks it touches once each; spent blocks stay spent for that player only; the wind changes each ball and
// is the same for both players on a turn; the aim shows direction only; the replay lights the blocks again; the
// results card lists every ball. Also the aim guide setting on a course, and looking round on the range.
//   node tests/glass.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1100, height: 680 } }); p.setDefaultTimeout(120000);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/supabase/, r => r.abort());
  await p.addInitScript(() => { if (!localStorage.getItem('homelinks_v1')) localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Ann', 'Bo'], sound: false })); });
  await p.goto('http://localhost:8123/?keepq=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  // the menu: one Practice button
  ok(!(await p.isVisible('#btn-range')) && await p.isVisible('#btn-practice'), 'the menu has Practice in place of Driving range and Short game');
  await p.click('#btn-practice'); await p.waitForTimeout(300);
  ok(await p.isVisible('#btn-range') && await p.isVisible('#btn-short') && await p.isVisible('#btn-games'), 'Practice holds the driving range, the short game and Games');
  await p.click('#btn-games'); await p.waitForTimeout(300);
  ok(await p.isVisible('[data-pg="glass"]'), 'Games lists the glass field');
  await p.click('[data-pg="glass"]'); await p.waitForTimeout(300);
  ok(await p.isVisible('#pg-play') && await p.isVisible('#pg-week') && await p.isVisible('#pg-new'), 'its page offers Play here, this week\'s field and online play');
  await p.click('#scr-pgame .back'); await p.waitForTimeout(300);
  await p.click('#scr-games .back'); await p.waitForTimeout(300);
  ok(await p.isVisible('#btn-games'), 'Back from Games is Practice');
  await p.click('#scr-practice .back'); await p.waitForTimeout(300);
  ok(await p.isVisible('#btn-practice'), 'and back again is the menu');

  const ready = async () => { for (let k = 0; k < 400; k++) { await p.waitForTimeout(120); const ph = await p.evaluate(() => __golf.G && __golf.G.phase); if (ph === 'ready') return true; if (ph === 'intro') await p.evaluate(() => __golf.skip && __golf.skip()); } return false; };
  const shoot = async (club, pw, aim = 0) => {
    await p.evaluate(([club, pw, aim]) => { const G = __golf.G; G.clubId = club; G.aim = aim; __golf.readyAt(); window.__golfFast = 4; __golf.keyboardSwing(pw, 0, 'straight'); }, [club, pw, aim]);
    for (let k = 0; k < 400; k++) { await p.waitForTimeout(100); if (await p.evaluate(() => !__golf.G.anim && __golf.G.phase !== 'flight')) break; }
    const line = await p.evaluate(() => __golf.G.lastShot && __golf.G.lastShot.gameLine);
    await ready(); await p.waitForTimeout(200);
    return { line, gs: await p.evaluate(() => __golf.glassState()) };
  };
  await p.evaluate(() => __golf.startRound('practice', 'all', 'glass', { seed: 1000 }));
  await ready(); await p.waitForTimeout(500);
  let gs = await p.evaluate(() => __golf.glassState());
  ok(gs && gs.view && gs.view.n === 550 && gs.view.icons >= 20, `the field is drawn: ${gs && gs.view && gs.view.n} blocks, ${gs && gs.view && gs.view.icons} special ones`);
  ok(gs.aim && !gs.preview, 'the aim shows direction only: no flight and no landing spot');
  const w1 = gs.wind;
  // Ann: a 7 iron down the middle
  const a1 = await shoot('7i', 0.95);
  ok(a1.gs.state[0].shots.length === 1 && a1.gs.state[0].shots[0] > 0 && a1.gs.state[0].spent >= 3, `Ann's first ball skips across the glass: ${a1.line}, ${a1.gs.state[0].spent} blocks`);
  ok(a1.gs.turn === 1 && a1.gs.view.spent === 0, `then it is Bo's turn, on a fresh copy of the field (${a1.gs.view.spent} spent)`);
  ok(JSON.stringify(a1.gs.wind) === JSON.stringify(w1), 'Bo gets the same wind on the same ball');
  // the replay of Ann's shot shows her blocks as they were, then lights them again
  const rp = await p.evaluate(async () => {
    const before = __golf.view.glassInfo().spent; document.getElementById('hud-rp').click();
    await new Promise(r => setTimeout(r, 150)); const at0 = __golf.view.glassInfo().spent;
    const t0 = performance.now(); let lit = 0; while (performance.now() - t0 < 30000) { await new Promise(r => setTimeout(r, 100)); lit = Math.max(lit, __golf.view.glassInfo().spent); const R = __golf.G.shotRP; if (!R || R.ended) break; }
    document.getElementById('rp-back').click(); await new Promise(r => setTimeout(r, 150));
    return { before, at0, lit, after: __golf.view.glassInfo().spent };
  });
  ok(rp.at0 === 0 && rp.lit >= 3 && rp.after === 0, `the replay lights the blocks again as the ball reaches them, and back at the shot Bo's field is as it was (${JSON.stringify(rp)})`);
  // Bo plays the same shot: the same blocks pay him too
  const b1 = await shoot('7i', 0.95);
  ok(b1.gs.state[1].shots[0] === a1.gs.state[0].shots[0], `Bo's same shot pays the same on his own field (${b1.gs.state[1].shots[0]} and ${a1.gs.state[0].shots[0]})`);
  ok(b1.gs.turn === 0 && b1.gs.view.spent === a1.gs.state[0].spent, 'back to Ann, with her spent blocks showing');
  ok(JSON.stringify(b1.gs.wind) !== JSON.stringify(w1), 'the wind changes for the next ball');
  // the blocks Ann spent pay nothing if she touches them again (a boost tile is never spent)
  const again = await p.evaluate(() => { const g = __golf.G.game, st = g.state[0], sp = new Set(st.spent); return { pts: __golf.GLASS.scoreShot(g.field, st.spent.map(i => ({ i, t: 0 })), sp).pts, boostSpent: st.spent.some(i => g.field.tiles[i].sp === 'boost') }; });
  ok(again.pts === 0 && !again.boostSpent, `touching her spent blocks again pays ${again.pts}`);
  const a2 = await shoot('7i', 0.95);
  ok(a2.gs.state[0].shots.length === 2, `Ann's second ball: ${a2.line}`);
  // a wild shank misses the glass
  await p.evaluate(() => { window.__golfFast = 4; __golf.G.clubId = 'PW'; __golf.readyAt(); __golf.keyboardSwing(0.5, 0, 'straight', null, 1, 1); });
  for (let k = 0; k < 300; k++) { await p.waitForTimeout(100); if (await p.evaluate(() => !__golf.G.anim && __golf.G.phase !== 'flight')) break; }
  const sh = await p.evaluate(() => ({ line: __golf.G.lastShot.gameLine, pts: __golf.glassState().state[1].shots[1] }));
  ok(sh.line && (sh.pts === 0 || sh.pts > 0), `a shank: ${sh.line}`);
  await ready();
  // finish the game: the results card
  for (let k = 0; k < 40; k++) {
    const st = await p.evaluate(() => { const g = __golf.glassState(); return g ? g.state : null; });
    if (!st || await p.evaluate(() => __golf.G.phase === 'card')) break;
    await shoot(['5i', '8i', 'D', 'PW', '3W'][k % 5], 0.7 + (k % 4) * 0.08, ((k % 3) - 1) * 0.08);
    if (await p.evaluate(() => __golf.G.phase === 'card' || !document.getElementById('scorecard').classList.contains('hidden'))) break;
  }
  const card = await p.evaluate(() => ({ shown: !document.getElementById('scorecard').classList.contains('hidden'), text: document.getElementById('sc-body').textContent, state: __golf.glassState() }));
  ok(card.shown && /Glass field: results/i.test(card.text) && /Total/.test(card.text), 'at the end the results card lists every ball and the totals');
  ok(card.state.state.every(st => st.shots.length === st.balls && st.balls >= 8), `everyone played all their balls (${card.state.state.map(st => st.shots.length + '/' + st.balls).join(', ')})`);
  await p.evaluate(() => { document.getElementById('scorecard').classList.add('hidden'); __golf.quit && __golf.quit(); });

  // the aim guide on a course: full by default, direction only when picked, full again on the monthly challenge
  await p.evaluate(() => __golf.startRound(0, 'front')); await ready(); await p.waitForTimeout(500);
  const full = await p.evaluate(() => !!__golf.G.preview);
  await p.evaluate(() => { __golf.S.aimGuide = 'line'; __golf.readyAt(); }); await p.waitForTimeout(300);
  const line = await p.evaluate(() => !!__golf.G.preview);
  ok(full && !line, `on a course the full guide shows by default (${full}), and Direction only takes it away (${!line})`);
  await p.evaluate(() => { __golf.S.aimGuide = 'full'; });
  await p.evaluate(() => { __golf.S.aimGuide = 'line'; __golf.G.challenge = __golf.G.challenge || { test: true }; __golf.readyAt(); }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !!__golf.G.preview), 'the monthly challenge keeps the full guide whatever the setting');
  await p.evaluate(() => { __golf.S.aimGuide = 'full'; __golf.G.challenge = null; });
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
