// Every way to play, with the keyboard and with the camera: each of the 14 modes (courses alone and in turns, the
// monthly challenge, the range and its games, the practice games, the short game). In each: a full shot with the
// Space meter, a camera swing, Not a swing, a replay and pause (P and Esc both pause and resume) must all work,
// with no page errors and nothing left stuck. Then quitting just after holing out.
//   node tests/modes.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const MODES = [['a course', "__golf.startRound(0,'all')"], ['a course in turns', "__golf.startRound(0,'all')", ['Ann', 'Bo']], ['the monthly challenge', '__golf.challengeNow()'],
  ['the range', "__golf.startRound('range','all','free')"], ['closest to the pin', "__golf.startRound('range','all','ctp')"], ['long drive', "__golf.startRound('range','all','long')"], ['target points', "__golf.startRound('range','all','target')"], ['club distances', "__golf.startRound('range','all','bag')"],
  ['the glass field', "__golf.startRound('practice','all','glass')"], ['flag stealing', "__golf.startRound('field','all','flags')"], ['golf poker', "__golf.startRound('field','all','poker')"],
  ['short game practice', "__golf.startRound('short','all','free')"], ['up and down', "__golf.startRound('short','all','updown')"], ['short game closest', "__golf.startRound('short','all','closest')"]];
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const open = async (input, players, extra) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }); const p = await ctx.newPage(); p.setDefaultTimeout(60000);
    p.errs = []; p.on('pageerror', e => p.errs.push(e.message.slice(0, 90)));
    await p.route(/supabase/, r => r.abort());
    await p.addInitScript(([i, pl, x]) => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: i, quality: 0, flyover: false, players: pl, sound: false, nick: 'Ann', ...x })), [input, players, extra || {}]);
    await p.goto('http://localhost:8123/?keepq=1&local=1&norender=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf);
    return p;
  };
  const ready = async p => { for (let k = 0; k < 150; k++) { await p.waitForTimeout(200); const s = await p.evaluate(() => __golf.G && (__golf.G.phase === 'ready' || __golf.G.phase === 'card') && !__golf.G.handoff ? __golf.G.phase : null); if (s) return true; } return false; };
  const count = p => p.evaluate(() => { const G = __golf.G; return G.mode === 'course' ? G.players.reduce((a, q) => a + (q.scores || []).filter(x => x != null).length * 100, 0) + G.strokes : G.mode === 'short' ? (G.short.i || 0) * 100 + G.strokes : G.game.state.reduce((a, s) => a + s.shots.length + (s.tries || 0) + (s.carries || []).length, 0) + (G.rangeLog ? G.rangeLog.length : 0); });
  for (const input of ['keyboard', 'camera']) for (const [name, start, pl] of MODES) {
    const p = await open(input, pl || ['Ann']); const bad = [];
    try {
      await p.evaluate(s => eval(s), start);
      if (!(await ready(p))) bad.push('never ready');
      await p.evaluate(() => { window.__golfFast = 6; });
      let c0 = await count(p); await p.keyboard.press('Space'); await p.waitForTimeout(700); await p.keyboard.press('Space'); await p.waitForTimeout(900); await p.keyboard.press('Space');
      if (!(await ready(p)) || (await count(p)) <= c0) bad.push('Space shot');
      c0 = await count(p); await p.evaluate(() => { __golf.readyAt(); __golf.camSwing(0.8); });
      if (!(await ready(p)) || (await count(p)) <= c0) bad.push('camera swing');
      c0 = await count(p); await p.keyboard.press('u'); await p.waitForTimeout(900);
      if (!(await ready(p)) || (await count(p)) >= c0) bad.push('Not a swing');
      await p.keyboard.press('r'); await p.waitForTimeout(1200); await p.evaluate(() => __golf.G.shotRP && __golf.G.shotRP && document.getElementById('rp-close') && document.getElementById('rp-close').click());
      await p.waitForTimeout(600); if (await p.evaluate(() => !!__golf.G.shotRP)) { await p.keyboard.press('r'); await p.waitForTimeout(600); }
      if (!(await ready(p))) bad.push('replay');
      for (const key of ['p', 'Escape']) {
        await p.keyboard.press(key); await p.waitForTimeout(400); const on = await p.evaluate(() => __golf.G.paused);
        await p.keyboard.press(key); await p.waitForTimeout(400); const off = await p.evaluate(() => !__golf.G.paused);
        if (!on || !off) bad.push(key + ' pause and resume');
      }
    } catch (e) { bad.push('threw ' + e.message.slice(0, 60)); }
    ok(!bad.length && !p.errs.length, `${input}, ${name}${bad.length ? ': ' + bad.join(', ') : ''}${p.errs.length ? ' · errors: ' + [...new Set(p.errs)].join(' | ') : ''}`);
    await p.context().close();
  }
  // quitting just after holing out, and starting another round at once
  for (const wait of [300, 1000]) {
    const p = await open('keyboard', ['Ann'], { holeReplay: false });
    await p.evaluate(() => __golf.startRound(0, 'all')); await ready(p);
    await p.evaluate(() => { const G = __golf.G, pin = G.H.pin; G.ball = { x: pin.x, d: pin.d - 1.0 }; __golf.readyAt(); window.__golfStopAt = { x: pin.x, d: pin.d }; window.__golfFast = 6; __golf.keyboardSwing(0.3, 0, 'good'); });
    for (let k = 0; k < 100; k++) { await p.waitForTimeout(100); if (await p.evaluate(() => __golf.G && __golf.G.phase === 'holed')) break; }
    await p.waitForTimeout(wait); await p.evaluate(() => { window.__golfStopAt = null; __golf.quit(); __golf.startRound(1, 'all'); });
    await p.waitForTimeout(4000);
    const st = await p.evaluate(() => ({ hole: __golf.G.hole, scores: __golf.G.players[0].scores.filter(x => x != null).length, ph: __golf.G.phase }));
    ok(!p.errs.length && st.hole === 0 && st.scores === 0, `quit ${wait / 1000} s after holing out and start another round: the new round is untouched (${JSON.stringify(st)})${p.errs.length ? ' · errors: ' + p.errs.join(' | ') : ''}`);
    await p.context().close();
  }
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
