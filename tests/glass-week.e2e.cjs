// This week's glass field: the same seed for everyone this week; at the end the results card asks for each player's
// name and posts the score (the leaderboard server is faked here); the game page shows the week's best.
//   node tests/glass-week.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 660 } }); p.setDefaultTimeout(120000);
  const errs = [], posted = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/supabase/, r => r.abort());
  await p.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, async r => {
    const fn = r.request().url().match(/rpc\/(\w+)/)[1], body = JSON.parse(r.request().postData() || '{}');
    if (fn === 'hl_practice_submit') { posted.push(body); return r.fulfill({ status: 200, contentType: 'application/json', body: '2' }); }
    if (fn === 'hl_practice_top') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ place: 1, nickname: 'Dana', input: 'keys', score: 9100, shots: [1], played: '2026-12-29' }, ...posted.map(x => ({ place: 2, nickname: x.p_nickname, input: x.p_input, score: x.p_shots.reduce((a, b) => a + b, 0), shots: x.p_shots, played: '2026-12-29' }))]) });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await p.addInitScript(() => { localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Player 1'], sound: false })); });
  await p.goto('http://localhost:8123/?keepq=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf, null, { timeout: 60000 });
  await p.evaluate(() => { window.__golfConfig && 0; });
  const week = await p.evaluate(() => __golf.GLASS.weekSeed());
  // (weeks change at midnight on Monday in Halifax, Dec 31: with the golf challenge)
  const hfx = (() => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Halifax', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date()).map(x => [x.type, x.value])); return Date.UTC(+p.year, +p.month - 1, +p.day); })();
  ok(week === 1000 + Math.floor((hfx - Date.UTC(2026, 11, 28)) / (7 * 864e5)), `this week's field is number ${week}`);
  await p.evaluate(w => __golf.startRound('practice', 'all', 'glass', { week: true, seed: w }), week);
  for (let k = 0; k < 200; k++) { await p.waitForTimeout(150); if (await p.evaluate(() => __golf.G.phase) === 'ready') break; }
  const f1 = await p.evaluate(() => __golf.glassState().seed);
  ok(f1 === week, 'it plays the week\'s field');
  // play it out quickly (a stopping spot on the glass would score nothing: real shots)
  for (let k = 0; k < 16; k++) {
    if (await p.evaluate(() => !document.getElementById('scorecard').classList.contains('hidden'))) break;
    await p.evaluate(k => { const G = __golf.G; G.clubId = ['7i', '5i', 'D', 'PW'][k % 4]; __golf.readyAt(); window.__golfFast = 5; __golf.keyboardSwing(0.85, 0, 'straight'); }, k);
    for (let j = 0; j < 400; j++) { await p.waitForTimeout(100); const s = await p.evaluate(() => ({ ph: __golf.G.phase, card: !document.getElementById('scorecard').classList.contains('hidden') })); if (s.card || s.ph === 'ready') break; }
  }
  const card = await p.evaluate(() => ({ shown: !document.getElementById('scorecard').classList.contains('hidden'), name: (document.querySelector('[data-pgn="0"]') || {}).value }));
  ok(card.shown && card.name === '', `the results card asks for a name (a stand-in like Player 1 isn't offered: "${card.name}")`);
  await p.click('[data-pgp="0"]'); await p.waitForTimeout(300);
  ok(posted.length === 0 && /nickname/i.test(await p.textContent('#pg-post-msg')), 'with no name it asks for one first');
  await p.fill('[data-pgn="0"]', 'Andrew'); await p.click('[data-pgp="0"]'); await p.waitForTimeout(800);
  const pb = posted[0] || {};
  ok(pb.p_game === 'glass' && pb.p_week === week && pb.p_nickname === 'Andrew' && pb.p_input === 'keys' && Array.isArray(pb.p_shots) && pb.p_shots.length >= 8, `it posts the score with each ball (${JSON.stringify(pb).slice(0, 160)})`);
  ok(/2nd in this week/.test(await p.textContent('#pg-post-msg')) && /Dana/.test(await p.textContent('#pg-week-top')), 'and shows the place and the week\'s best');
  await p.evaluate(() => { document.getElementById('scorecard').classList.add('hidden'); __golf.quit(); __golf.openPGame('glass'); }); await p.waitForTimeout(800);
  ok(/Dana/.test(await p.textContent('#pg-board')), 'the game page shows this week\'s best');
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
