// 3, 9 or 18 holes of an 18-hole course (Andrew, Dec 29): buttons by the course list pick how many, the list beside them
// which ones; three holes keep their real numbers and get their own leaderboard; the choice is remembered; a saved
// round carries on in its stretch; the monthly challenge is untouched.
//   node tests/holes.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = process.env.URL || 'http://localhost:8123/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Ann'], wind: 'off', sound: false })); } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/supabase/, r => r.abort());
  await p.goto(URL + '?local=1&cpu=1&keepq=1&norender=1', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(1500);
  const pick = async (n, which) => {
    await p.click('#btn-play'); await p.waitForTimeout(300);
    await p.click(`.holes-pick [data-hn="${n}"]`);
    if (which) await p.selectOption('#sel-holes', which);
    const ei = await p.evaluate(() => [...document.querySelectorAll('#course-list .course b')].findIndex(e => /Owl's Perch Pines/.test(e.textContent)));
    await p.click(`#course-list .course >> nth=${ei}`);
    await p.waitForTimeout(500);
    await p.evaluate(() => { const h = document.querySelector('[data-how="keys"]'); if (h && document.getElementById('scr-how').classList.contains('on')) h.click(); });
    for (let k = 0; k < 40; k++) { if (await p.evaluate(() => __golf.G && __golf.G.phase === 'ready')) break; await p.waitForTimeout(300); }
    return p.evaluate(() => ({ nos: __golf.specsNow(), key: __golf.G.boardKey, which: __golf.G.which, holeNo: document.getElementById('hud') && document.body.textContent.match(/Hole (\d+)/) && +document.body.textContent.match(/Hole (\d+)/)[1] }));
  };
  const on = await p.evaluate(() => { document.getElementById('btn-play').click(); return [...document.querySelectorAll('.holes-pick [data-hn]')].map(b => b.dataset.hn + (b.classList.contains('on') ? '*' : '')).join(' '); });
  ok(on === '3 9 18*', `three buttons, 18 to start (${on})`);
  await p.evaluate(() => document.querySelector('#scr-courses .back').click());
  let r = await pick(3, 't2');
  ok(r.nos.join(',') === '4,5,6' && /:t2$/.test(r.key) && r.holeNo === 4, `holes 4 to 6 play as 4, 5 and 6, on their own board (${r.nos}, ${r.key}, hud hole ${r.holeNo})`);
  const name = await p.evaluate(() => __golf.partName(__golf.COURSES.find(c => c.id === 'eaglecrest'), 't2'));
  ok(name === ', holes 4 to 6', `named "${name}" on the board and card`);
  // remembered
  await p.evaluate(() => __golf.quit()); await p.waitForTimeout(400);
  const rem = await p.evaluate(() => { document.getElementById('btn-play').click(); return { v: document.getElementById('sel-holes').value, on: document.querySelector('.holes-pick .on') && document.querySelector('.holes-pick .on').dataset.hn }; });
  ok(rem.v === 't2' && rem.on === '3', `the last choice is remembered (${JSON.stringify(rem)})`);
  await p.evaluate(() => document.querySelector('#scr-courses .back').click());
  r = await pick(9, 'back');
  ok(r.nos.length === 9 && r.nos[0] === 10 && /:back$/.test(r.key), `9: the back nine still plays as before (${r.nos[0]} to ${r.nos[8]}, ${r.key})`);
  await p.evaluate(() => __golf.quit()); await p.waitForTimeout(400);
  r = await pick(18);
  ok(r.nos.length === 18 && !/:/.test(r.key), `18: the whole course, on its full board (${r.key})`);
  // a saved round in a stretch picks up there
  await p.evaluate(() => __golf.quit()); await p.waitForTimeout(400);
  r = await pick(3, 't6');
  await p.evaluate(() => { __golf.goHole(1); __golf.saveRound(); __golf.quit(); }); await p.waitForTimeout(400);
  await p.evaluate(() => __golf.resumeRound()); await p.waitForTimeout(800);
  await p.evaluate(() => { const h = document.querySelector('[data-how="keys"]'); if (h && document.getElementById('scr-how').classList.contains('on')) h.click(); });
  for (let k = 0; k < 40; k++) { if (await p.evaluate(() => __golf.G && __golf.G.phase === 'ready')) break; await p.waitForTimeout(300); }
  const rs = await p.evaluate(() => ({ nos: __golf.specsNow(), hole: __golf.G.hole, which: __golf.G.which }));
  ok(rs.nos.join(',') === '16,17,18' && rs.hole === 1 && rs.which === 't6', `a saved round in holes 16 to 18 picks up on 17 (${JSON.stringify(rs)})`);
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})();
