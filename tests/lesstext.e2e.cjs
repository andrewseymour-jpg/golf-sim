// Run: node tests/lesstext.e2e.cjs (needs the game at http://localhost:8123/)
// Less text (Andrew, Dec 30): a setting's explanation sits behind a small i, the key list in play folds to "H keys"
// after the first 20 shots and H opens it, the leaderboard's rules sit behind an i, and the level shows as pictures.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => { const b = await chromium.launch({ executablePath: '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/supabase/, r => r.abort());
  await p.addInitScript(() => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Ann'], sound: false, keysShots: 20 })));
  await p.goto('http://localhost:8123/?keepq=1'); await p.waitForFunction(() => window.__golf); await p.waitForTimeout(500);
  await p.evaluate(() => __golf.openSettings('play')); await p.waitForTimeout(300);
  let r = await p.evaluate(() => { const row = [...document.querySelectorAll('#settings .set-row')].find(x => /Gimmes/.test(x.textContent)); const h = row.querySelector('.help'); return { hidden: getComputedStyle(h).display === 'none', i: !!row.querySelector('[data-info]') }; });
  ok(r.i && r.hidden, 'a setting shows a small i, its explanation hidden');
  await p.evaluate(() => [...document.querySelectorAll('#settings .set-row')].find(x => /Gimmes/.test(x.textContent)).querySelector('[data-info]').click());
  r = await p.evaluate(() => { const row = [...document.querySelectorAll('#settings .set-row')].find(x => /Gimmes/.test(x.textContent)); return { shown: getComputedStyle(row.querySelector('.help')).display !== 'none', exp: row.querySelector('[data-info]').getAttribute('aria-expanded'), text: row.querySelector('.help').textContent.slice(0, 40) }; });
  ok(r.shown && r.exp === 'true', `tapping the i shows it ("${r.text}…")`);
  ok(await p.evaluate(() => document.querySelectorAll('#set-level .lchip').length >= 6 && !!document.querySelector('#set-level .level-chips').getAttribute('aria-label')), 'the level shows as small pictures with words, read out in full');
  await p.evaluate(() => { document.querySelector('.screen.on .back').click(); });
  await p.evaluate(() => __golf.startRound(__golf.COURSES.find(c => c.id === 'eaglecrest'), 'front')); await p.waitForFunction(() => __golf.G && __golf.G.phase === 'ready', null, { timeout: 60000 });
  await p.waitForTimeout(500);
  ok(await p.textContent('#hud-keys') === 'H keys', `after 20 shots the key list folds to "${await p.textContent('#hud-keys')}"`);
  await p.keyboard.press('h'); await p.waitForTimeout(200);
  const k = await p.textContent('#hud-keys');
  ok(/arrows aim/.test(k) && /H hide/.test(k), `H opens it ("${k.slice(0, 50)}…")`);
  await p.keyboard.press('h'); await p.waitForTimeout(200);
  ok(await p.textContent('#hud-keys') === 'H keys', 'H again folds it');
  await p.evaluate(() => { __golf.quit(); }); await p.waitForTimeout(300);
  await p.evaluate(() => __golf.openBoard(__golf.COURSES.find(c => c.id === 'eaglecrest'), 'eaglecrest-v2:front', 9, null)); await p.waitForTimeout(400);
  r = await p.evaluate(() => { const m = document.querySelector('#board .more-help'); const before = getComputedStyle(m).display; document.querySelector('#board [data-more-help]').click(); return { before, after: getComputedStyle(m).display }; });
  ok(r.before === 'none' && r.after !== 'none', 'the leaderboard rules open from their i');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0); })();
