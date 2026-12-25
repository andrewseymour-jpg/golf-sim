// Resume a round: leave part way through and pick up at the same hole and shot, on the same device.
// Checks: saved after a shot and put back exactly (ball, strokes, wind, players, whose turn); a ball still in the air
// is saved where it comes to rest with the stroke counted; a made-up course comes back the same; an old, broken or
// out-of-date save never breaks the start screen; finishing the round clears the save.
//   node tests/resume.e2e.cjs        (needs the game served at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
const KEY = 'homelinks_resume_v1';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await p.route(/supabase/, r => r.abort());
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Ann', 'Bob'], wind: 'light', sound: false })));
  const load = async () => { await p.goto('http://localhost:8123/?keepq=1'); await p.waitForTimeout(1200); };
  const phase = () => p.evaluate(() => __golf.G && __golf.G.phase);
  const waitReady = async () => { for (let k = 0; k < 200; k++) { await p.evaluate(() => { const s = document.getElementById('scr-how'); if (s && s.classList.contains('on')) document.querySelector('[data-how="keys"]').click(); }); const ph = await phase(); if (ph === 'intro') await p.keyboard.press('Space'); if (ph === 'ready') return true; await p.waitForTimeout(150); } return false; };
  const state = () => p.evaluate(() => { const G = __golf.G; return { hole: G.hole, turn: G.turn, strokes: G.strokes, ball: G.ball, wind: G.wind, players: G.players.map(P => ({ name: P.name, scores: P.scores })), course: __golf.G && document.querySelector('.hud-tl') ? document.querySelector('.hud-tl').textContent : '' }; });
  const shoot = () => p.evaluate(() => { window.__golfFast = 8; __golf.keyboardSwing(0.9, 0, 'good'); });

  // 1. play a shot, leave, come back
  await load();
  await p.evaluate(() => { __golf.startRound(__golf.COURSES.find(c => c.id === 'skull'), 'all'); __golf.goHole(2); });
  await waitReady(); await shoot(); await p.waitForTimeout(300); await waitReady();
  const before = await state();
  const saved = await p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  ok(saved && saved.hole === 2 && saved.strokes === before.strokes && Math.abs(saved.ball.x - before.ball.x) < 1e-6, `saved after the shot: hole ${saved && saved.hole + 1}, strokes ${saved && saved.strokes}`);
  await load();
  const box = await p.evaluate(() => { const r = document.getElementById('resume-box'); return { shown: !r.classList.contains('hidden'), text: r.textContent }; });
  ok(box.shown && /Skull Cove/.test(box.text) && /hole 3, shot 2/.test(box.text), `start screen offers it: "${box.text.replace(/\s+/g, ' ').trim()}"`);
  await p.click('#btn-resume'); await waitReady();
  const after = await state();
  ok(after.hole === before.hole && after.strokes === before.strokes && after.turn === before.turn, `same hole, shot and turn (hole ${after.hole + 1}, ${after.strokes} stroke, ${after.players[after.turn].name} to play)`);
  ok(Math.hypot(after.ball.x - before.ball.x, after.ball.d - before.ball.d) < 0.01, `ball in the same spot (${after.ball.x.toFixed(2)}, ${after.ball.d.toFixed(2)})`);
  ok(JSON.stringify(after.wind) === JSON.stringify(before.wind), `same wind (${before.wind ? before.wind.speed.toFixed(1) : 0})`);
  ok(JSON.stringify(after.players) === JSON.stringify(before.players), 'same players and scores');

  // 2. leave while the ball is in the air: it comes back where it stops, with the stroke counted
  await shoot();
  let flying = null;
  for (let k = 0; k < 40 && !flying; k++) { await p.waitForTimeout(30); flying = await p.evaluate(() => { const G = __golf.G, A = G.anim; if (G.phase !== 'flight' || !A) return null; const r = A.r, s = A.shot; return { strokes: G.strokes, end: { x: r.end.x, d: -r.end.z }, result: r.result, out: !!(s && s.out), holed: r.result === 'holed' || !!(s && s.gimme) }; }); }
  ok(!!flying, 'caught the ball in the air');
  if (flying) {
    await p.evaluate(() => { __golf.saveRound(); });
    await load(); await p.click('#btn-resume'); await waitReady();
    const mid = await state();
    const plain = !flying.holed && flying.result !== 'water' && flying.result !== 'lava' && flying.result !== 'ob' && !flying.out;
    ok(mid.strokes >= flying.strokes, `the stroke counts: ${flying.strokes} before, ${mid.strokes} after (no free retake)`);
    if (plain) ok(Math.hypot(mid.ball.x - flying.end.x, mid.ball.d - flying.end.d) < 0.01, `ball put where it stops (${flying.result})`);
  }

  // 3. a made-up course rebuilds the same
  await p.evaluate(() => { __golf.startRound(__golf.generateCourse(321, 9), 'all'); });
  await waitReady(); await shoot(); await p.waitForTimeout(300); await waitReady();
  const g1 = await p.evaluate(() => ({ name: __golf.G && document.title, hole: __golf.G.hole, pin: __golf.G.H.pin, ball: __golf.G.ball }));
  await load(); await p.click('#btn-resume'); await waitReady();
  const g2 = await p.evaluate(() => ({ hole: __golf.G.hole, pin: __golf.G.H.pin, ball: __golf.G.ball }));
  ok(Math.hypot(g1.pin.x - g2.pin.x, g1.pin.d - g2.pin.d) < 1e-6 && Math.hypot(g1.ball.x - g2.ball.x, g1.ball.d - g2.ball.d) < 0.01, 'made-up course: same hole, pin and ball');

  // 4. old, broken and out-of-date saves never break the start screen
  for (const [label, val] of [['not JSON', '{oops'], ['older version', JSON.stringify({ v: 0, hole: 1 })], ['empty object', '{}'], ['course gone', JSON.stringify({ v: 1, id: 'nope', hole: 0, turn: 0, players: [{ name: 'A', scores: [] }], ball: { x: 0, d: 0 }, strokes: 0, sig: '' })]]) {
    // (leave the round first: closing a page with a round in play saves it, which would replace the test value)
    await p.evaluate(([k, v]) => { __golf.quit(); localStorage.setItem(k, v); }, [KEY, val]); await load();
    const st = await p.evaluate(k => ({ hidden: document.getElementById('resume-box').classList.contains('hidden'), menu: !!document.querySelector('#scr-menu:not(.hidden)'), btn: !!document.getElementById('btn-play') }), KEY);
    ok(st.hidden && st.btn, `${label}: start screen fine, nothing offered`);
  }
  {
    // a hole redesigned since the save: the round is still offered, the scores so far are kept, and the saved hole
    // starts again from its tee (the ball's old spot may now be in the sea)
    await p.evaluate(() => { __golf.startRound(__golf.COURSES.find(c => c.id === 'holly'), 'all'); __golf.goHole(2); });
    await waitReady(); await shoot(); await p.waitForTimeout(300); await waitReady();
    await p.evaluate(k => { const G = __golf.G; G.players.forEach(P => { P.scores[0] = 4; P.scores[1] = 5; }); __golf.saveRound(); __golf.quit(); const d = JSON.parse(localStorage.getItem(k)); d.sig = d.sig.replace(/:\d+(,|$)/, ':999$1'); localStorage.setItem(k, JSON.stringify(d)); }, KEY);
    await load();
    const st = await p.evaluate(() => !document.getElementById('resume-box').classList.contains('hidden'));
    ok(st, 'course changed since: the round is still offered');
    if (st) { await p.click('#btn-resume'); await waitReady(); }
    const rs = await p.evaluate(() => { const G = __golf.G; return G ? { hole: G.hole, strokes: G.strokes, ball: G.ball, s: G.players[0].scores.slice(0, 2) } : null; });
    ok(rs && rs.hole === 2 && rs.strokes === 0 && rs.ball.x === 0 && rs.ball.d === 0 && rs.s[0] === 4 && rs.s[1] === 5, `course changed since: hole 3 starts again from the tee, scores so far kept (${JSON.stringify(rs)})`);
    await p.evaluate(() => __golf.quit());
  }

  // 5. finishing the round clears the save, and a new round replaces it
  await p.evaluate(() => { __golf.startRound(__golf.COURSES.find(c => c.id === 'holly'), 'all'); });
  await waitReady(); await p.waitForTimeout(200);
  const has = await p.evaluate(k => !!localStorage.getItem(k), KEY);
  await p.evaluate(() => __golf.showCard(true)); await p.waitForTimeout(200);
  const gone = await p.evaluate(k => !localStorage.getItem(k), KEY);
  ok(has && gone, 'saved during the round, cleared on the final card');

  ok(errs.length === 0, errs.length ? 'page errors: ' + errs.join(' | ') : 'no page errors');
  console.log(fails ? `${fails} failed` : 'all passed');
  await b.close(); process.exit(fails ? 1 : 0);
})();
