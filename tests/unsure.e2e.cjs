// "Is this a swing?" after a round: a swing the reader turned down during the round (made-up, far too slow) is kept
// as joint positions and shown as a stick figure replay when the round's final card opens; Yes teaches the reader that
// this player's swing looks like that; the box goes away when done, and a round with nothing unsure asks nothing.
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
  const p = await ctx.newPage(); p.setDefaultTimeout(60000); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.route(/supabase/, r => r.abort());
  await p.addInitScript(() => { localStorage.setItem('homelinks_v1', JSON.stringify({ how: 'webcam', input: 'camera', device: 'solo', model: 'lite', quality: 0, flyover: false, players: ['Ann'], stanceAim: false, readBall: false, wind: 'off',
    profiles: { Ann: { driverMph: 93, factor: 6.2, puttFactor: 1.7, autoCal: false, calSwings: [], history: {}, own: 1, hand: 'right', assist: 'medium', units: 'yd', cal: { club: { factor: 6.2, at: 1 } }, implement: 'club' } } })); window.__trackerTest = { hold: true }; });
  await p.goto('http://localhost:8123/?local=1&cpu=1&keepq=1', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(1500);
  await p.evaluate(async () => { const S = await import('/tests/synth.mjs'); window.__S = S; window.__tt = 100; window.__feed = seq => { const tr = __golf.tracker(); window.__tt = S.play(seq, f => tr.feedFrameTest(f), { t0: window.__tt }); }; });
  const feed = e => p.evaluate(x => { const S = window.__S; window.__feed(eval(x)); }, e);
  await p.evaluate(() => document.getElementById('btn-play').click()); await p.waitForTimeout(600);
  await p.evaluate(() => [...document.querySelectorAll('#course-list .course')].find(e => /Owl's Perch/.test(e.textContent)).click()); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('[data-how="webcam"]').click());
  for (let k = 0; k < 60 && !(await p.evaluate(() => __golf.tracker() && __golf.tracker().running)); k++) await p.waitForTimeout(500);
  for (let k = 0; k < 12 && !(await p.evaluate(() => !!__golf.G)); k++) await feed('[S.standing(2)]');
  for (let k = 0; k < 120; k++) { const ph = await p.evaluate(() => __golf.G && __golf.G.phase); if (ph === 'ready') break; if (ph === 'intro') await p.evaluate(() => __golf.skip()); await p.waitForTimeout(250); }
  const strokes0 = await p.evaluate(() => __golf.G.strokes);
  await feed('[S.standing(0.6), ...S.swingSeq({ down: 2.2 })]'); await p.waitForTimeout(500);
  const u = await p.evaluate(() => ({ n: (__golf.G.unsure || []).length, strokes: __golf.G.strokes, near: __golf.S.profiles.Ann.habits ? __golf.S.profiles.Ann.habits.near.length : 0, recent: __golf.S.profiles.Ann.habits ? __golf.S.profiles.Ann.habits.recent.length : 0 }));
  ok(u.n === 1 && u.strokes === strokes0, `a swing far too slow didn't count, and is kept to ask about (${u.n} kept, strokes ${u.strokes})`);
  await p.evaluate(() => __golf.showCard(true)); await p.waitForTimeout(2600);
  const box = await p.evaluate(() => { const b = document.getElementById('unsure'); const c = b && b.querySelector('canvas'); return b ? { text: b.textContent, drawn: c && !c.classList.contains('empty') && c.width > 0 } : null; });
  ok(box && /Is this a swing\?/i.test(box.text) && /didn't count/.test(box.text) && box.drawn, `after the round it asks, with the stick figure replay (${box && box.text.replace(/\s+/g, ' ').slice(0, 90)}, replay ${box && box.drawn})`);
  if (process.env.DBG) console.log(await p.evaluate(() => { const c = document.querySelector('#unsure canvas'); return JSON.stringify({ cw: c.width, ch: c.height, client: [c.clientWidth, c.clientHeight] }); }));
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/unsure.png' });
  await p.evaluate(() => document.querySelector('#unsure [data-a="yes"]').click()); await p.waitForTimeout(400);
  const after = await p.evaluate(() => ({ gone: !document.getElementById('unsure'), recent: __golf.S.profiles.Ann.habits.recent.length }));
  ok(after.gone && after.recent > u.recent, `Yes teaches the reader this swing, and the box closes (learned swings ${u.recent} to ${after.recent})`);
  await p.evaluate(() => { __golf.G.unsure = []; __golf.showCard(true); }); await p.waitForTimeout(2600);
  ok(await p.evaluate(() => !document.getElementById('unsure')), 'a round with nothing unsure asks nothing');
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
