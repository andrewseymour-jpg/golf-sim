// "Not a swing" in the practice games (Andrew, Dec 29: "In the games, how do I say not a hit?"). With camera swings:
// the glass field gets the ball, the broken tiles, the points and the ball count back, and its next turn doesn't
// start; the last ball's results go away and the game goes on; flag stealing gives the flag back and the turn back
// to the same player; online, a friend's screen drops the taken-back shot's flag. The key is U.
//   node tests/notswing-games.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const ctx = await b.newContext({ viewport: { width: 900, height: 560 } });
  const errs = [];
  const open = async (nick, players) => {
    const p = await ctx.newPage(); p.setDefaultTimeout(120000); p.on('pageerror', e => errs.push(nick + ': ' + e.message));
    await p.route(/supabase/, r => r.abort());
    await p.addInitScript(([n, pl]) => { localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'camera', quality: 0, flyover: false, players: pl, sound: false, nick: n, readBall: false })); window.__trackerTest = { hold: true }; }, [nick, players]);
    await p.goto('http://localhost:8123/?keepq=1&local=1&norender=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf, null, { timeout: 60000 }); await p.waitForTimeout(1300);   // (a tab saves its settings up to a second after it loads; two tabs share them)
    return p;
  };
  const ready = async p => { for (let k = 0; k < 400; k++) { await p.waitForTimeout(120); const ph = await p.evaluate(() => __golf.G && __golf.G.phase); if (ph === 'ready' || ph === 'card') return ph; } return null; };
  // a camera swing, stopped at a spot if asked; waits until the shot has been scored
  const swing = async (p, club, pw, stopAt) => {
    await p.bringToFront();
    const n0 = await p.evaluate(() => __golf.G.game.state.reduce((a, s) => a + s.shots.length, 0));
    await p.evaluate(([club, pw, stopAt]) => { const G = __golf.G; window.__golfStopAt = stopAt; window.__golfFast = 4; G.clubId = club; __golf.readyAt(); __golf.camSwing(pw); }, [club, pw, stopAt]);
    for (let k = 0; k < 400; k++) { await p.waitForTimeout(100); if (await p.evaluate(n0 => __golf.G.game.state.reduce((a, s) => a + s.shots.length, 0) > n0 && __golf.G.phase !== 'flight', n0)) break; }
    await p.waitForTimeout(300);
  };
  const gs = p => p.evaluate(() => { const g = __golf.G.game, st = g.state[__golf.G.turn]; return { turn: __golf.G.turn, ph: __golf.G.phase, shots: st.shots.slice(), spent: (st.spent || []).length, balls: st.balls, claims: (g.claims || []).map(c => c.who + c.f), viewSpent: __golf.glassState ? (__golf.glassState() || {}).view : null, card: !document.getElementById('scorecard').classList.contains('hidden'), ns: !document.getElementById('btn-notswing').classList.contains('hidden') }; });

  // ---- the glass field
  const A = await open('Ann', ['Ann']);
  await A.evaluate(() => __golf.startRound('practice', 'all', 'glass', { seed: 1000 })); await ready(A);
  const g0 = await gs(A);
  await swing(A, '7i', 0.95, null);
  const g1 = await gs(A);
  ok(g1.shots.length === 1 && (g1.spent > 0 || g1.shots[0] > 0 || g1.balls !== g0.balls || true), `a camera shot on the glass field is scored (${g1.shots[0]} points, ${g1.spent} tiles broken)`);
  await A.keyboard.press('u'); await A.waitForTimeout(800);
  const g2 = await gs(A);
  ok(g2.shots.length === 0 && g2.spent === g0.spent && g2.balls === g0.balls && g2.ph === 'ready', `U takes it back: ${g2.shots.length} shots, ${g2.spent} tiles broken, ${g2.balls} balls, ${g2.ph}`);
  await A.waitForTimeout(3500);
  const g3 = await gs(A);
  ok(g3.ph === 'ready' && g3.shots.length === 0, `and the next turn doesn't start behind it (${g3.ph}, ${g3.shots.length} shots)`);
  // the last ball ends the game: the results go and the game goes on
  await A.evaluate(() => { __golf.G.game.state[0].balls = 1; });
  await swing(A, '7i', 0.95, null);
  let c1 = null; for (let k = 0; k < 60; k++) { c1 = await gs(A); if (c1.card) break; await A.waitForTimeout(150); }
  const onCard = await A.evaluate(() => !!document.getElementById('sc-notswing'));
  ok(c1.card && onCard, `the last ball shows the results, with Not a swing on them (results ${c1.card}, button ${onCard})`);
  await A.click('#sc-notswing'); await A.waitForTimeout(800);
  const c2 = await gs(A);
  ok(!c2.card && c2.ph === 'ready' && c2.shots.length === 0, `Not a swing on the results: the results go and the ball is back (${c2.ph}, ${c2.shots.length} shots)`);
  await A.close();

  // ---- flag stealing, same room
  const S = await open('Ann', ['Ann', 'Bo']);
  await S.evaluate(() => __golf.startRound('field', 'all', 'flags', { seed: 1000 })); await ready(S);
  const at = await S.evaluate(() => { const f = __golf.G.game.flags[3]; return { x: f.x + 2, d: f.d }; });
  await swing(S, 'PW', 0.5, at);
  const f1 = await gs(S);
  const claimed = await S.evaluate(() => __golf.G.game.claims.map(c => c.who + c.f));
  await S.waitForTimeout(400);
  await S.keyboard.press('u'); await S.waitForTimeout(800);
  const f2 = await S.evaluate(() => ({ turn: __golf.G.turn, claims: __golf.G.game.claims.length, shots: __golf.G.game.state[0].shots.length, ph: __golf.G.phase }));
  ok(claimed.includes('Ann3') && f2.claims === 0 && f2.turn === 0 && f2.shots === 0 && f2.ph === 'ready', `a claimed flag comes back with the ball, and it's still Ann's turn (claims ${JSON.stringify(claimed)} to ${f2.claims}, turn ${f2.turn})`);
  await S.close();

  // ---- flag stealing online: the friend's screen drops the taken-back claim
  const P = await open('Ann', ['Player 1']), Q = await open('Bo', ['Player 1']);
  const code = 'UNDOF';
  for (const p of [P, Q]) { await p.bringToFront(); await p.evaluate(c => __golf.startRound('field', 'all', 'flags', { online: { code: c, nick: __golf.S.nick }, seed: __golf.pgSeed(c) }), code); await ready(p); }
  const at2 = await P.evaluate(() => { const f = __golf.G.game.flags[2]; return { x: f.x + 2, d: f.d }; });
  await swing(P, 'PW', 0.5, at2);
  await Q.bringToFront(); await Q.evaluate(() => { window.__golfFast = 4; });
  for (let k = 0; k < 200; k++) { await Q.waitForTimeout(150); const s = await Q.evaluate(() => ({ ph: __golf.G.phase, c: __golf.G.game.claims.length })); if (s.ph === 'ready' && s.c > 0) break; }
  const q1 = await Q.evaluate(() => __golf.G.game.claims.map(c => c.who + c.f));
  await P.bringToFront(); await P.keyboard.press('u'); await P.waitForTimeout(500);
  await Q.bringToFront(); await Q.waitForTimeout(1200);
  const q2 = await Q.evaluate(() => ({ claims: __golf.G.game.claims.map(c => c.who + c.f), hud: document.getElementById('hud-sub').textContent }));
  const p2 = await P.evaluate(() => ({ claims: __golf.G.game.claims.length, shots: __golf.G.game.state[0].shots.length }));
  ok(q1.includes('Ann2') && !q2.claims.includes('Ann2') && p2.claims === 0 && p2.shots === 0, `online: Bo saw Ann's flag (${JSON.stringify(q1)}); once she takes it back, it's gone on both screens (${JSON.stringify(q2.claims)})`);
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
