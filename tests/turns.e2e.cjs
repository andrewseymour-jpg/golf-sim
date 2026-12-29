// Taking turns in the same room (Andrew, Dec 29: "ask which game style is wanted- skins, turn based, or play whole
// hole per player"). After the course and players, the question comes up with the last pick marked; turn based plays
// everyone off the tee, then the farthest from the hole; each ball keeps its own place and strokes, the others' show
// as named markers; the handoff runs at each change; Not a swing gives the turn back; a saved round picks up with every
// ball in place; skins stops a player who can no longer win or tie; one player and the challenge never see it.
//   node tests/turns.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = process.env.URL || 'http://localhost:8123/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const open = async (players, input = 'keyboard', extra = {}) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
    await ctx.addInitScript(({ players, input, extra }) => {
      if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input, model: 'lite', quality: 0, flyover: false, players, wind: 'off', sound: false, replay: false, putting: 'swing', readBall: false, stanceAim: false, holeReplay: false, ...extra })); }
      window.__trackerTest = { hold: true };
    }, { players, input, extra });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.errs = errs; p.ctx = ctx;
    await p.route(/supabase/, r => r.abort());
    await p.goto(URL + '?local=1&cpu=1&keepq=1&norender=1', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(1500);
    return p;
  };
  const st = p => p.evaluate(() => { const G = __golf.G; return G && { ph: G.phase, turn: G.turn, style: G.style, format: G.format, hole: G.hole, strokes: G.strokes, ball: { ...G.ball }, pb: G.pb && G.pb.map(q => ({ ...q, ball: { ...q.ball } })), names: G.players.map(P => P.name), scores: G.players.map(P => P.scores.slice()), handoff: !!G.handoff, pin: G.H.pin && { x: G.H.pin.x, d: G.H.pin.d } }; });
  const pickCourse = async (p, how = 'keys') => {
    await p.click('#btn-play'); await p.selectOption('#sel-holes', 'front');
    const ei = await p.evaluate(() => [...document.querySelectorAll('#course-list .course b')].findIndex(e => /Owl's Perch Pines/.test(e.textContent)));
    await p.click(`#course-list .course >> nth=${ei}`);
    await p.evaluate(h => document.querySelector(`[data-how="${h}"]`).click(), how); await p.waitForTimeout(1500);
    await p.evaluate(() => { if (document.getElementById('scr-check').classList.contains('on')) document.getElementById('check-start').click(); }); await p.waitForTimeout(800);
  };
  const shoot = async (p, pw = 0.9) => {
    await p.evaluate(pw => { window.__golfFast = 8; __golf.keyboardSwing(pw, 0, 'good'); }, pw);
    for (let k = 0; k < 80; k++) { const s = await st(p); if (s.ph === 'ready' || s.ph === 'card') break; await p.waitForTimeout(250); }
    await p.waitForTimeout(200);
  };
  const waitReady = async p => { for (let k = 0; k < 80; k++) { const s = await st(p); if (s && s.ph === 'ready') return s; await p.waitForTimeout(250); } return st(p); };
  // ---- turn based, three players, keyboard ----
  {
    const p = await open(['Ann', 'Bob', 'Cy']);
    await pickCourse(p);
    const q = await p.evaluate(() => ({ on: document.getElementById('scr-style').classList.contains('on'), last: document.querySelector('#scr-style .choice.last') && document.querySelector('#scr-style .choice.last').dataset.style }));
    ok(q.on && q.last === 'turns', `with three players the question comes up after the course and players, Turn based picked to start (${JSON.stringify(q)})`);
    await p.keyboard.press('1');
    let s = await waitReady(p);
    ok(s.style === 'turns' && s.format === 'stroke' && s.turn === 0, `pressing 1 starts turn based stroke play, Ann first (${s.style}, ${s.format}, turn ${s.turn})`);
    await shoot(p, 0.95); s = await waitReady(p);
    ok(s.turn === 1 && s.strokes === 0 && s.ball.d === 0, `after Ann's tee shot, Bob tees off (turn ${s.turn}, strokes ${s.strokes})`);
    const mk = await p.evaluate(() => __golf.peerMarkersNow());
    ok(mk && mk.length === 1 && mk[0].name === 'Ann', `Ann's ball shows as a named marker (${JSON.stringify(mk && mk.map(m => m.name))})`);
    await shoot(p, 0.6); s = await waitReady(p);
    ok(s.turn === 2 && s.strokes === 0, `then Cy tees off (turn ${s.turn})`);
    await shoot(p, 0.8); s = await waitReady(p);
    const far = s.pb.map((q, i) => ({ i, d: Math.hypot(q.ball.x - s.pin.x, q.ball.d - s.pin.d) })).sort((a, b) => b.d - a.d)[0].i;
    ok(s.turn === far && s.strokes === 1 && s.pb.every(q => q.strokes === 1), `then the farthest from the hole plays (${s.names[s.turn]}, at ${JSON.stringify(s.ball)})`);
    // each ball kept: the one playing is where its own last shot left it
    ok(Math.abs(s.ball.x - s.pb[s.turn].ball.x) < 0.01 && Math.abs(s.ball.d - s.pb[s.turn].ball.d) < 0.01, 'and plays from its own ball');
    // a saved round picks up with every ball where it was
    const before = s; await p.evaluate(() => __golf.saveRound());
    await p.evaluate(() => { __golf.quit(); }); await p.waitForTimeout(500);
    await p.evaluate(() => __golf.resumeRound()); await p.waitForTimeout(800);
    await p.evaluate(() => { const h = document.querySelector('[data-how="keys"]'); if (h && document.getElementById('scr-how').classList.contains('on')) h.click(); });
    s = await waitReady(p);
    ok(s && s.style === 'turns' && s.turn === before.turn && s.pb && s.pb.every((q, i) => Math.abs(q.ball.d - before.pb[i].ball.d) < 0.05), `a saved round picks up taking turns, every ball in place (${s && s.style}, turn ${s && s.turn})`);
    // play the hole out: putts when on the green (the hole ends when everyone is down)
    for (let k = 0; k < 40; k++) { s = await st(p); if (s.ph === 'card' || s.hole !== 0) break; if (s.ph !== 'ready') { await p.waitForTimeout(300); continue; } const d = Math.hypot(s.ball.x - s.pin.x, s.ball.d - s.pin.d); await p.evaluate(d => { const G = __golf.G; if (d < 40) { G.ball = { x: G.H.pin.x, d: G.H.pin.d - 0.3 }; G.clubId = 'P'; G.autoClub = false; } }, d); await shoot(p, d < 40 ? 0.05 : 0.9); }
    s = await st(p);
    ok(s.ph === 'card' && s.scores.every(sc => sc[0] > 0), `everyone finishes the hole, then the card (${JSON.stringify(s.scores.map(x => x[0]))})`);
    ok(!p.errs.length, 'no page errors' + (p.errs.length ? ': ' + p.errs.slice(0, 3).join(' | ') : ''));
    await p.ctx.close();
  }
  // ---- skins: a player who can no longer win or tie stops ----
  {
    const p = await open(['Ann', 'Bob'], 'keyboard', { playStyle: 'skins' });
    await pickCourse(p);
    const last = await p.evaluate(() => document.querySelector('#scr-style .choice.last').dataset.style);
    ok(last === 'skins', `the last pick is remembered (${last})`);
    await p.click('#scr-style [data-style="skins"]');
    let s = await waitReady(p);
    ok(s.style === 'turns' && s.format === 'skins', `Skins plays shot by shot (${s.style}, ${s.format})`);
    // Ann holes in 2; Bob has 2 strokes already and isn't in: he can't win or tie
    await p.evaluate(() => { const G = __golf.G; G.players[0].scores[0] = 2; G.pb[0] = { ball: { x: 0, d: 0 }, prev: null, strokes: 2, done: true }; G.pb[1].strokes = 2; G.pb[1].ball = { x: 3, d: 200 }; G.turn = 1; G.strokes = 2; G.ball = { x: 3, d: 200 }; });
    await p.evaluate(() => __golf.turnsMove()); await p.waitForTimeout(400);
    s = await st(p);
    ok(s.pb[1].done && s.scores[1][0] === 3 && (s.ph === 'card' || s.hole === 0), `Bob stops, counted at 3 (${s.scores[1][0]}), and the hole ends (${s.ph})`);
    ok(!p.errs.length, 'no page errors' + (p.errs.length ? ': ' + p.errs.slice(0, 3).join(' | ') : ''));
    await p.ctx.close();
  }
  // ---- whole hole each: as before ----
  {
    const p = await open(['Ann', 'Bob']);
    await pickCourse(p);
    await p.keyboard.press('3');
    let s = await waitReady(p);
    ok(s.style === 'hole' && !s.pb, `Whole hole each plays as before (${s.style})`);
    await shoot(p, 0.9); s = await waitReady(p);
    ok(s.turn === 0 && s.strokes === 1, `Ann keeps playing after her tee shot (turn ${s.turn}, strokes ${s.strokes})`);
    await p.ctx.close();
  }
  // ---- one player: no question ----
  {
    const p = await open(['Ann']);
    await pickCourse(p);
    const s = await waitReady(p);
    ok(s && s.ph === 'ready' && s.style === 'hole', 'one player goes straight to the tee');
    await p.ctx.close();
  }
  // ---- camera: the handoff at each change, and Not a swing gives the turn back ----
  {
    const p = await open(['Ann', 'Bob'], 'camera');
    await p.evaluate(async () => { window.__S = await import('/tests/synth.mjs'); });
    const feed = expr => p.evaluate(e => { const S = window.__S, tr = __golf.tracker(); window.__tt = S.play(eval(e), f => tr.feedFrameTest(f), { t0: window.__tt || 100 }); }, expr);
    await pickCourse(p, 'webcam');
    await p.keyboard.press('1');
    await feed('[S.standing(3)]');
    let s = await waitReady(p);
    await p.evaluate(() => { window.__golfFast = 8; });
    await feed('[S.standing(0.6)].concat(S.swingSeq({ speed: 1.0 }))');
    for (let k = 0; k < 80; k++) { s = await st(p); if (s.turn === 1) break; await p.waitForTimeout(300); }
    ok(s.turn === 1 && s.handoff, `after Ann's camera swing it's Bob's turn, with the handoff countdown (${s.turn}, ${s.handoff})`);
    await p.evaluate(() => __golf.notASwing()); await p.waitForTimeout(400);
    s = await st(p);
    ok(s.turn === 0 && s.strokes === 0 && s.ball.d === 0 && !s.handoff, `Not a swing gives the turn back to Ann, on the tee (${s.turn}, ${s.strokes})`);
    ok(!p.errs.length, 'no page errors' + (p.errs.length ? ': ' + p.errs.slice(0, 3).join(' | ') : ''));
    await p.ctx.close();
  }
  await b.close(); console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})();
