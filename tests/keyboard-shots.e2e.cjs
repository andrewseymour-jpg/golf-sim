// Keyboard shots in camera rounds (the asterisk on scores, posting with and without the server script: OLD=1) and
// readable typing boxes in light and dark system settings. Run: node tests/keyboard-shots.e2e.cjs
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => { const b = await chromium.launch({ executablePath: '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
  for (const scheme of ['light', 'dark']) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 }, colorScheme: scheme }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    let posted = null; const old = !!process.env.OLD;
    await p.route(/supabase\.co/, r => /rpc\//.test(r.request().url()) ? r.fallback() : r.abort());
    await p.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, async route => { const fn = route.request().url().match(/rpc\/(\w+)/)[1], body = JSON.parse(route.request().postData() || '{}');
      const reply = (c, d) => route.fulfill({ status: c, contentType: 'application/json', body: JSON.stringify(d) });
      if (fn === 'hl_board_submit') { if (old && body.p_kb_shots != null) return reply(404, { message: 'Could not find the function public.hl_board_submit in the schema cache' }); posted = body; return reply(200, 1); }
      if (fn === 'hl_board_top') return reply(200, [{ place: 1, nickname: 'Kim', input: 'stick', strokes: 70, to_par: -2, played: '2026-12-28', auto_putt: false, kb_shots: 2 }, { place: 2, nickname: 'Lou', input: 'club', strokes: 72, to_par: 0, played: '2026-12-28', auto_putt: false, kb_shots: 0 }]);
      return reply(200, []); });
    await p.addInitScript(() => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Ann'], wind: 'off', sound: false })));
    await p.goto('http://localhost:8123/?keepq=1'); await p.waitForFunction(() => window.__golf);
    // every box you type in: light text on a dark box
    const check = async where => { const bad = await p.evaluate(() => [...document.querySelectorAll('input:not([type=range]):not([type=checkbox]):not([type=hidden]), select')].filter(el => el.offsetParent).map(el => { const cs = getComputedStyle(el), lum = s => { const m = s.match(/[\d.]+/g).map(Number); const a = m[3] == null ? 1 : m[3]; return { l: (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) / 255, a }; }, fg = lum(cs.color), bg = lum(cs.backgroundColor); return { id: el.id || el.className || el.outerHTML.slice(0, 40), fg: fg.l, bg: bg.l, bga: bg.a }; }).filter(x => x.fg < 0.6 || (x.bga > 0.6 && x.bg > 0.5))); ok(!bad.length, `${scheme}: ${where}: typing boxes readable ${bad.length ? JSON.stringify(bad) : ''}`); };
    // a camera round with 2 Space shots out of 10: stays a stick round with the asterisk
    await p.evaluate(() => __golf.startRound(__golf.COURSES.find(c => c.id === 'eaglecrest'), 'front')); await p.waitForFunction(() => __golf.G && __golf.G.phase === 'ready', null, { timeout: 60000 });
    const r = await p.evaluate(() => { const P = __golf.G.players[0]; P.used = { stick: 8, keys: 2 }; const a = [__golf.roundInput(P), __golf.kbShots(P)]; P.used = { stick: 4, keys: 5 }; const b2 = [__golf.roundInput(P), __golf.kbShots(P)]; P.used = { stick: true, keys: true }; const c = [__golf.roundInput(P), __golf.kbShots(P)]; P.used = { keys: 3 }; const d = [__golf.roundInput(P), __golf.kbShots(P)]; P.used = { stick: 8, keys: 2 }; return { a, b2, c, d }; });
    ok(r.a[0] === 'stick' && r.a[1] === 2 && r.b2[0] === 'keys' && r.b2[1] === 0 && r.c[0] === 'stick' && r.c[1] === 1 && r.d[0] === 'keys', `how a round counts ${JSON.stringify(r)}`);
    await p.evaluate(() => { const G = __golf.G, P = G.players[0]; P.scores = [4, 3, 5, 4, 4, 5, 3, 4, 4]; window.__golfStopAt = null; __golf.showCard(true); });
    await p.waitForTimeout(500);
    const card = await p.innerHTML('#sc-body');
    ok(/kbstar[^>]*title="\*keyboard used for 2 shots"/.test(card), 'the final card has the asterisk with its note');
    ok(/badge stick/.test(card) && /Post as/.test(card), 'it posts as a stick round');
    await check('scorecard post box');
    await p.fill('.post-row input', 'Annie'); await p.click('.post-row button.primary'); await p.waitForTimeout(800);
    ok(posted && posted.p_input === 'stick' && (old ? posted.p_kb_shots == null : posted.p_kb_shots === 2), `posted ${old ? 'without the count (old server)' : 'with p_kb_shots 2'}: ${JSON.stringify(posted && { i: posted.p_input, kb: posted.p_kb_shots })}`);
    await p.click('.kbstar'); await p.waitForTimeout(200);
    ok(/keyboard used for 2 shots/.test(await p.textContent('#toast')), 'a tap shows the note');
    // the leaderboard
    await p.evaluate(() => { document.getElementById('scorecard').classList.add('hidden'); __golf.quit(); }); await p.waitForTimeout(400);
    await p.evaluate(() => __golf.openBoard(__golf.COURSES.find(c => c.id === 'eaglecrest'), 'eaglecrest-v2:front', 9, null)); await p.waitForTimeout(700);
    const bd = await p.innerHTML('#bd-body');
    ok((bd.match(/kbstar/g) || []).length === 1 && /70<span class="kbstar"/.test(bd), 'the leaderboard shows the asterisk on the one score with keyboard shots');
    await check('leaderboard');
    await p.evaluate(() => document.getElementById('board').classList.add('hidden'));
    // the replay save box and the online nickname
    await p.click('#btn-online').catch(() => { }); await p.waitForTimeout(500); await check('online');
    await p.evaluate(() => { document.getElementById('rpsave').classList.remove('hidden'); }); await p.fill('#rs-title', 'Hello'); await check('replay save box');

    ok(!errs.length, 'no page errors ' + errs.join(' | '));
    await p.close();
  }
  await b.close(); })();
