// Live shots in an online match (Andrew, Dec 28): no turns and no chat; each friend's ball on the hole you're on shows
// with their name, their shot flies with a tracer as they hit it without touching your camera, aim or meter, and a
// gentle note between shots says when friends are up ahead or the group is a hole back. Two players, then four, in
// tabs of one browser (the live link runs between tabs here; on the real site it runs over Supabase Realtime).
// Also: what arrives from others is checked; a player who has gone quiet or finished drops out; an older version
// that sends no spots is fine; two balls at one spot share one marker; the Match reminders setting turns the notes off.
//   node tests/live-shots.e2e.cjs        (needs the game served at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SET = n => ({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: [n], wind: 'off', sound: false });
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  const waitReady = async p => { for (let k = 0; k < 240; k++) { await p.evaluate(() => { const s = document.getElementById('scr-how'); if (s && s.classList.contains('on')) document.querySelector('[data-how="keys"]').click(); }); const ph = await p.evaluate(() => __golf.G && __golf.G.phase); if (ph === 'intro') await p.keyboard.press('Space'); if (ph === 'ready') return true; await p.waitForTimeout(150); } return false; };
  const join = async (name, url) => {
    const p = await ctx.newPage(); await p.route(/supabase/, r => r.abort()); p.on('pageerror', e => errs.push(name + ': ' + e.message));
    await p.addInitScript(s => { if (!localStorage.getItem('homelinks_v1')) localStorage.setItem('homelinks_v1', JSON.stringify(s)); }, SET(name));
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(1300);
    return p;
  };
  // Ann makes a match on Owl's Perch Pines, Bob joins by the link
  const A = await join('Ann', 'http://localhost:8123/?keepq=1&local=1');
  await A.click('#btn-online'); await A.fill('#on-nick', 'Ann'); await A.click('#on-new'); await A.waitForTimeout(400);
  const ci = await A.evaluate(() => [...document.querySelectorAll('#course-list .course b')].findIndex(e => /Owl/.test(e.textContent)));
  await A.click(`#course-list .course >> nth=${ci}`); await A.waitForTimeout(800);
  const code = (await A.textContent('#on-lobby .code')).trim(), link = await A.inputValue('#on-link');
  const tee = async (p, nick) => { for (let k = 0; k < 60 && !(await p.evaluate(() => !!(window.__golf && document.getElementById('scr-online').classList.contains('on')))); k++) await p.waitForTimeout(500); if (nick) await p.evaluate(n => { const e = document.getElementById('on-nick'); e.value = n; e.dispatchEvent(new Event('input', { bubbles: true })); }, nick); console.log('  ' + (nick || 'Ann') + ' screens: ' + await p.evaluate(() => [...document.querySelectorAll('.screen.on')].map(e => e.id).join(',') + ' nick visible ' + !!document.getElementById('on-nick').offsetParent)); await p.evaluate(() => document.getElementById('on-tee').click()); return waitReady(p); };
  const B = await join('Bob', link + '&local=1&keepq=1');
  await tee(A); await tee(B, 'Bob');
  ok(await A.evaluate(() => __golf.G.match && __golf.G.match.setup.code) === code && await B.evaluate(() => __golf.G.match && __golf.G.match.setup.code) === code, `Ann and Bob in match ${code}`);
  await B.waitForTimeout(1500);
  // Ann hits: Bob sees the tracer fly and then her ball with her name; Bob's own shot is untouched
  const bobBefore = await B.evaluate(() => ({ ph: __golf.G.phase, m: __golf.M.phase, ball: { ...__golf.G.ball }, look: __golf.view.look.on, aim: __golf.G.aim }));
  await A.evaluate(() => { window.__golfFast = 4; window.__golfStopAt = { x: 6, d: 180 }; __golf.keyboardSwing(0.8, 0, 'good'); });
  let traced = 0; for (let k = 0; k < 60; k++) { await B.waitForTimeout(250); traced = Math.max(traced, await B.evaluate(() => __golf.view.peerTrailsLive())); if (traced && await B.evaluate(() => __golf.view.peerCount()) > 0) break; }
  const seen = await B.evaluate(() => ({ marks: __golf.peerMarkers(), n: __golf.view.peerCount() }));
  ok(traced >= 1, `Bob sees Ann's shot fly with a tracer (${traced} live)`);
  ok(seen.n === 1 && seen.marks.length === 1 && seen.marks[0].name === 'Ann' && Math.abs(seen.marks[0].x - 6) < 0.2 && Math.abs(seen.marks[0].d - 180) < 0.2, `then her ball where it stopped, with her name (${JSON.stringify(seen.marks)})`);
  const bobAfter = await B.evaluate(() => ({ ph: __golf.G.phase, m: __golf.M.phase, ball: { ...__golf.G.ball }, look: __golf.view.look.on, aim: __golf.G.aim }));
  ok(JSON.stringify(bobAfter) === JSON.stringify(bobBefore), `Bob's ball, aim, meter and camera are as they were (${JSON.stringify(bobAfter)})`);
  await B.screenshot({ path: (process.env.SHOTS || '/tmp/shots') + '/live-bob-sees-ann.png' });
  const annSees = await A.evaluate(() => ({ marks: __golf.peerMarkers() }));
  ok(annSees.marks.length === 1 && annSees.marks[0].name === 'Bob' && Math.abs(annSees.marks[0].d) < 1, `Ann sees Bob's ball on the tee (${JSON.stringify(annSees.marks)})`);
  // Ann moves on to hole 3; Bob is still on 1: his note between shots says she's ahead, hers says the group is back
  await A.evaluate(() => { window.__golfStopAt = null; const P = __golf.G.players[0]; P.scores[0] = 4; P.scores[1] = 4; __golf.goHole(2); }); await waitReady(A);
  await A.evaluate(() => __golf.matchSend ? 0 : 0);
  await A.waitForTimeout(400);
  // (her position reaches Bob with her next message: the hello every 20 s, or right away when anyone asks)
  await B.evaluate(() => { __golf.G.match.nudged = null; });
  await A.evaluate(() => { const mt = __golf.G.match; mt.saidHi = 0; mt.room.send('hello', { nick: mt.nick, card: __golf.myCard(), hole: __golf.G.hole, strokes: 0, done: false, pos: { h: __golf.G.hole, x: 0, d: 0, n: 0, holed: false } }); });
  await B.waitForTimeout(600);
  await B.evaluate(() => __golf.matchNudge()); await B.waitForTimeout(200);
  const bobNote = await B.evaluate(() => { const t = document.getElementById('toast'); return t.classList.contains('hidden') ? '' : t.textContent; });
  ok(bobNote === 'Ann is up ahead on 3', `Bob's note: "${bobNote}"`);
  ok(await B.evaluate(() => __golf.peerMarkers().length) === 0, 'Ann\'s marker leaves Bob\'s hole once she is on another');
  await B.evaluate(() => __golf.matchNudge()); await B.waitForTimeout(3000);
  await B.evaluate(() => { document.getElementById('toast').classList.add('hidden'); __golf.matchNudge(); });
  ok(await B.evaluate(() => document.getElementById('toast').classList.contains('hidden')), 'at most one note a hole');
  await A.evaluate(() => { __golf.G.match.nudged = null; __golf.matchNudge(); });
  const annNote = await A.evaluate(() => { const t = document.getElementById('toast'); return t.classList.contains('hidden') ? '' : t.textContent; });
  ok(annNote === 'The group is 2 holes back, if you\'d like to wait', `Ann's note: "${annNote}"`);
  // the setting turns the notes off
  await A.evaluate(() => { __golf.S.matchNudge = false; __golf.G.match.nudged = null; document.getElementById('toast').classList.add('hidden'); __golf.matchNudge(); });
  ok(await A.evaluate(() => document.getElementById('toast').classList.contains('hidden')), 'with Match reminders off, no note');
  await A.evaluate(() => { __golf.S.matchNudge = true; });
  // what arrives is checked: junk from a third tab changes nothing and breaks nothing
  const C = await ctx.newPage(); await C.goto('http://localhost:8123/blank.html').catch(() => { }); await C.goto('about:blank').catch(() => { });
  await B.evaluate(c => {
    const bc = new BroadcastChannel('hlm-' + c), send = (ev, d) => bc.postMessage({ ev, p: { from: 'zz' + Math.random(), d } });
    send('shot', { nick: 'Eve', pos: { h: 0, x: 1e9, d: 5 }, fl: [[0, 0, 0], ['a', 1, 2]] });
    send('shot', { nick: 12, pos: { h: 0, x: 1, d: 5 } });
    send('shot', { nick: 'x'.repeat(200), pos: { h: 0, x: 1, d: 5 } });
    send('hello', { nick: 'Mal', pos: { h: 99, x: 1, d: 5 } });
    send('shot', { nick: 'Fay', pos: { h: 0, x: 2, d: 60, n: 1 }, fl: Array.from({ length: 500 }, () => [0, 0, 0]) });
    // an older version: a shot with no spot or flight at all
    send('shot', { nick: 'Old', card: [], hole: 0, strokes: 1 });
    setTimeout(() => bc.close(), 500);
  }, code);
  await B.waitForTimeout(1200);
  const afterJunk = await B.evaluate(() => ({ marks: __golf.peerMarkers().map(m => m.name), trails: __golf.view.peerTrailsLive(), peers: Object.keys(__golf.G.match.peers) }));
  ok(afterJunk.marks.join() === 'Fay', `only the sound spot shows (Fay's; the bad spot, bad names and a hole that doesn't exist are dropped): ${JSON.stringify(afterJunk)}`);
  // two balls at one spot share one marker; someone who has gone quiet, or finished, drops out
  await B.evaluate(c => { const bc = new BroadcastChannel('hlm-' + c); bc.postMessage({ ev: 'hello', p: { from: 'q1', d: { nick: 'Gus', pos: { h: 0, x: 2.5, d: 60.4, n: 1 } } } }); setTimeout(() => bc.close(), 300); }, code);
  await B.waitForTimeout(700);
  const shared = await B.evaluate(() => __golf.peerMarkers());
  ok(shared.length === 1 && /Fay, Gus|Gus, Fay/.test(shared[0].name), `two balls a metre apart share one marker (${JSON.stringify(shared)})`);
  await B.evaluate(() => { const P = __golf.G.match.peers; P.Fay.at -= 70000; P.Gus.done = true; });
  ok(await B.evaluate(() => __golf.peerMarkers().length) === 0, 'a player gone quiet for a minute, or finished, leaves no marker');
  await B.evaluate(() => { const P = __golf.G.match.peers; delete P.Fay; delete P.Gus; delete P.Old; delete P.Eve; });
  // four players: Cal and Dee join; after each hits once, everyone on hole 1 sees the others
  await B.evaluate(() => { for (const k of Object.keys(localStorage)) if (/save|round|resume/i.test(k)) localStorage.removeItem(k); });
  const D1 = await join('Cal', link + '&local=1&keepq=1'); await tee(D1, 'Cal');
  await D1.evaluate(() => { for (const k of Object.keys(localStorage)) if (/save|round|resume/i.test(k)) localStorage.removeItem(k); });
  const D2 = await join('Dee', link + '&local=1&keepq=1'); await tee(D2, 'Dee');
  await D1.waitForTimeout(1500);
  // (each shot is watched to the end in its own tab: this test browser all but stops a tab that is behind the others)
  for (const [p, x] of [[D1, -8], [D2, 10]]) {
    await p.bringToFront(); await p.evaluate(x => { window.__golfFast = 4; window.__golfStopAt = { x, d: 150 }; __golf.keyboardSwing(0.7, 0, 'good'); }, x);
    for (let k = 0; k < 120; k++) { await p.waitForTimeout(250); if (await p.evaluate(() => __golf.G.phase === 'ready' && __golf.G.strokes === 1)) break; }
  }
  await B.bringToFront();
  for (let k = 0; k < 80; k++) { await B.waitForTimeout(250); if (await B.evaluate(() => __golf.peerMarkers().length) >= 2) break; }
  const four = await B.evaluate(() => __golf.peerMarkers().map(m => m.name).sort());
  ok(four.join() === 'Cal,Dee', `Bob on hole 1 sees Cal and Dee, and not Ann on hole 3 (${four.join()})`);
  for (let k = 0; k < 80; k++) { await D1.waitForTimeout(250); if (await D1.evaluate(() => __golf.peerMarkers().length) >= 2) break; }
  const calSees = await D1.evaluate(() => __golf.peerMarkers().map(m => m.name).sort());
  ok(calSees.join() === 'Bob,Dee', `Cal sees Bob and Dee (${calSees.join()})`);
  if (calSees.join() !== 'Bob,Dee') console.log('  Cal peers: ' + await D1.evaluate(() => JSON.stringify(Object.values(__golf.G.match.peers).map(p => [p.nick, p.pos, Date.now() - p.at]))) + ' Dee: ' + await D2.evaluate(() => JSON.stringify({ ball: __golf.G.ball, ph: __golf.G.phase, n: __golf.G.strokes })));
  const panel = await B.evaluate(() => document.getElementById('hud-match').textContent);
  ok(/Ann/.test(panel) && /Cal/.test(panel) && /Dee/.test(panel), `Bob's match panel lists the other three: "${panel.replace(/\s+/g, ' ').trim()}"`);
  // a phone: nothing of this sits in the middle of the screen
  // (the other three tabs close first: four games drawing at once in this test browser is too slow for a picture)
  for (const p of [A, D1, D2]) await p.close();
  await B.bringToFront(); await B.setViewportSize({ width: 390, height: 844 }); await B.waitForTimeout(1500);
  await B.screenshot({ path: (process.env.SHOTS || '/tmp/shots') + '/live-bob-phone.png', timeout: 60000 }).catch(e => console.log('  (no phone picture: ' + e.message.split('\n')[0] + ')'));
  ok(!errs.length, `no page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`);
  await b.close();
  console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})();
