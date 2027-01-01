// The glass field online: two players on two devices (two tabs here, talking over a local channel with ?local=1)
// start a game from a code, each on the same field and winds; a shot by one is watched by the other before their
// next shot, never more than one between their own (the rest fly at the same moment as tracers); a waiting shot
// doesn't cut into a look round; scores show on the other's screen.
//   node tests/glass-online.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const ctx = await b.newContext({ viewport: { width: 900, height: 560 } });
  const errs = [];
  const open = async (nick) => {
    const p = await ctx.newPage(); p.setDefaultTimeout(120000); p.on('pageerror', e => errs.push(nick + ': ' + e.message));
    await p.route(/supabase/, r => r.abort());
    await p.addInitScript(n => { localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Player 1'], sound: false, nick: n })); }, nick);
    await p.goto('http://localhost:8123/?keepq=1&local=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf, null, { timeout: 60000 }); await p.waitForTimeout(1300);   // (a tab saves its settings up to a second after it loads; two tabs share them)
    return p;
  };
  const A = await open('Ann'), B = await open('Bo');
  const ready = async p => { for (let k = 0; k < 400; k++) { await p.waitForTimeout(120); const ph = await p.evaluate(() => __golf.G && __golf.G.phase); if (ph === 'ready') return true; if (ph === 'intro') await p.evaluate(() => __golf.skip && __golf.skip()); } return false; };
  // Ann starts a game, Bo joins with the code
  await A.bringToFront(); await A.evaluate(() => __golf.openPGame('glass')); await A.click('#pg-new'); await A.waitForTimeout(500);
  const code = await A.evaluate(() => __golf.pgLobby().code);
  await B.bringToFront(); await B.evaluate(() => __golf.openPGame('glass')); await B.fill('#pg-code', code); await B.click('#pg-join'); await B.waitForTimeout(1200);
  await A.bringToFront(); await A.waitForTimeout(600);
  ok(await A.evaluate(() => /Bo/.test(document.getElementById('pg-players').textContent)), `in the lobby for ${code}, Ann sees Bo there`);
  // both start (no "How will you be playing?" for the test: the start goes straight in)
  for (const p of [A, B]) { await p.bringToFront(); await p.evaluate(() => { const c = __golf.pgLobby().code; __golf.startRound('practice', 'all', 'glass', { online: { code: c, nick: __golf.S.nick }, seed: __golf.pgSeed(c) }); }); await ready(p); }
  const sa = await A.evaluate(() => __golf.glassState()), sb = await B.evaluate(() => __golf.glassState());
  ok(sa.seed === sb.seed && JSON.stringify(sa.wind) === JSON.stringify(sb.wind), 'both play the same field and the same first wind');
  const shoot = async (p, club, pw) => {
    await p.bringToFront();
    await p.evaluate(([club, pw]) => { const G = __golf.G; G.clubId = club; G.aim = 0; __golf.readyAt(); window.__golfFast = 4; __golf.keyboardSwing(pw, 0, 'straight'); }, [club, pw]);
    for (let k = 0; k < 400; k++) { await p.waitForTimeout(100); if (await p.evaluate(() => !__golf.G.anim && __golf.G.phase !== 'flight')) break; }
    await ready(p); await p.waitForTimeout(300);
  };
  // Ann hits; Bo, back at his shot, watches it before he can swing
  await shoot(A, '7i', 0.95);
  await B.bringToFront(); await B.evaluate(() => { window.__golfFast = 4; });
  let w = null; for (let k = 0; k < 60; k++) { await B.waitForTimeout(150); w = await B.evaluate(() => ({ ph: __golf.G.phase, pg: __golf.pgState(), spent: __golf.view.glassInfo().spent })); if (w.ph === 'watch') break; }
  ok(w.ph === 'watch', `Bo is shown Ann's shot (${w.ph})`);
  const swingBlocked = await B.evaluate(() => { __golf.keyboardSwing(0.5, 0, 'straight'); return __golf.G.phase === 'watch' && !__golf.G.anim; });
  ok(swingBlocked, 'he can\'t swing while it plays');
  let lit = 0; for (let k = 0; k < 120; k++) { await B.waitForTimeout(150); const g = await B.evaluate(() => ({ ph: __golf.G.phase, spent: __golf.view.glassInfo().spent })); lit = Math.max(lit, g.spent); if (g.ph === 'ready') break; }
  const after = await B.evaluate(() => ({ ph: __golf.G.phase, spent: __golf.view.glassInfo().spent, peers: __golf.pgState().peers, hud: document.getElementById('hud-sub').textContent }));
  ok(lit >= 3 && after.ph === 'ready' && after.spent === 0, `Ann's blocks light up on his screen, then his own field is back as it was (${lit} lit, ${after.spent} spent after)`);
  ok(after.peers.Ann && after.peers.Ann.total > 0 && /Ann/.test(after.hud), `Ann's score shows on Bo's screen (${after.peers.Ann && after.peers.Ann.total})`);
  // Ann hits twice more while Bo looks round: nothing cuts in until he comes back, and then only one watch, both at once
  await B.evaluate(() => __golf.view.look.start && __golf.view.look.start());
  await B.evaluate(() => { const v = document.getElementById('view'); v.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 400, clientY: 300, pointerId: 7 })); v.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 300, clientY: 240, pointerId: 7 })); v.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 300, clientY: 240, pointerId: 7 })); });
  await shoot(A, '5i', 0.9); await shoot(A, 'PW', 0.9);
  await B.bringToFront(); await B.evaluate(() => { window.__golfFast = 4; }); await B.waitForTimeout(1200);
  const during = await B.evaluate(() => ({ look: __golf.view.look.on, ph: __golf.G.phase, q: __golf.pgState().queue }));
  ok(during.look && during.ph === 'ready' && during.q === 2, `while Bo looks round, Ann's two shots wait (${JSON.stringify(during)})`);
  // he swings first (back at his shot): both of Ann's shots have to wait for his next turn... he had already watched one since his last shot
  await B.evaluate(() => { __golf.view.look.end(); __golf.readyAt(); }); await B.waitForTimeout(800);
  const noRepeat = await B.evaluate(() => ({ ph: __golf.G.phase, q: __golf.pgState().queue }));
  ok(noRepeat.ph === 'ready' && noRepeat.q === 2, 'he has already watched one since his last shot, so he can hit now: no second watch in a row');
  // (the watch is noted in the page itself: on a busy machine it can start and end while the test waits for his shot)
  await B.evaluate(() => { window.__seen = { watch: false, q: null, trails: 0 }; window.__seenT = setInterval(() => { if (__golf.G && __golf.G.phase === 'watch') { const s = window.__seen; s.watch = true; s.q = __golf.pgState().queue; s.trails = Math.max(s.trails, __golf.view.peerTrailsLive()); } }, 40); });
  await shoot(B, '7i', 0.95);
  let w2 = null; for (let k = 0; k < 60; k++) { await B.waitForTimeout(150); w2 = await B.evaluate(() => ({ ...window.__seen, ph: __golf.G.phase })); if (w2.watch && w2.trails >= 1) break; }
  await B.evaluate(() => clearInterval(window.__seenT));
  ok(w2.watch && w2.q === 0 && w2.trails >= 1, `after his shot, both of Ann's play in one watch, the second as a tracer (${JSON.stringify(w2)})`);
  for (let k = 0; k < 120; k++) { await B.waitForTimeout(150); if (await B.evaluate(() => __golf.G.phase === 'ready')) break; }
  // Ann sees Bo's shot too
  await A.bringToFront(); await A.evaluate(() => { window.__golfFast = 4; }); let wa = null; for (let k = 0; k < 80; k++) { await A.waitForTimeout(150); wa = await A.evaluate(() => ({ ph: __golf.G.phase, peers: __golf.pgState().peers })); if (wa.ph === 'watch' || (wa.peers.Bo && wa.peers.Bo.n >= 1 && wa.ph === 'ready' && k > 40)) break; }
  ok(wa.peers.Bo && wa.peers.Bo.n === 1, `Ann gets Bo's shot and score (${JSON.stringify(wa.peers.Bo)})`);
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
