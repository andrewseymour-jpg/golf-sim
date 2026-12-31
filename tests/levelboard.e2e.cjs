// Run: node tests/levelboard.e2e.cjs (needs the game at http://localhost:8123/)
// The level beside each score (supabase/levels.sql): a round counts as the level it was played at, Custom if the
// settings changed partway; it posts with the level, and still posts normally on a server without the script
// (OLD=1 behaviour is checked too); the course board shows a small badge, the monthly challenge board none.
// And "New player" beside the names: on How will you be playing? and in Swing Training, without leaving the screen.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const ROWS = [{ place: 1, nickname: 'Kim', input: 'stick', strokes: 33, to_par: -3, played: '2026-12-30', auto_putt: false, kb_shots: 0, taken_back: 0, level: 'advanced' },
  { place: 2, nickname: 'Lou', input: 'club', strokes: 36, to_par: 0, played: '2026-12-30', auto_putt: true, kb_shots: 1, taken_back: 0, level: 'intermediate' },
  { place: 3, nickname: 'Mo', input: 'keys', strokes: 38, to_par: 2, played: '2026-12-29', auto_putt: false, kb_shots: 0, taken_back: 0 },
  { place: 4, nickname: 'Nia', input: 'stick', strokes: 40, to_par: 4, played: '2026-12-30', auto_putt: true, kb_shots: 0, taken_back: 0, level: 'beginner' },
  { place: 5, nickname: 'Oz', input: 'keys', strokes: 41, to_par: 5, played: '2026-12-30', auto_putt: false, kb_shots: 0, taken_back: 0, level: 'custom' }];
(async () => {
  const b = await chromium.launch({ executablePath: '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = async (w, h, phone, old, init) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1 });
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.posts = [];
    await p.route(/supabase\.co/, r => /rpc\//.test(r.request().url()) ? r.fallback() : r.abort());
    await p.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, async route => { const fn = route.request().url().match(/rpc\/(\w+)/)[1], body = JSON.parse(route.request().postData() || '{}');
      const reply = (c, d) => route.fulfill({ status: c, contentType: 'application/json', body: JSON.stringify(d) });
      if (fn === 'hl_board_submit') { p.posts.push(body); if (old && body.p_level != null) return reply(404, { message: 'Could not find the function public.hl_board_submit in the schema cache' }); return reply(200, 2); }
      if (fn === 'hl_board_top') return reply(200, ROWS);
      if (fn === 'hl_board_all') return reply(200, ROWS.map(r => ({ ...r, total: ROWS.length, course: 'eaglecrest-v2:front' })));
      return reply(200, []); });
    await p.addInitScript(s => localStorage.setItem('homelinks_v1', JSON.stringify(s)), init || { device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Ann'], sound: false, profiles: { Ann: { name: 'Ann', assist: 'medium' } } });
    await p.goto('http://localhost:8123/?keepq=1'); await p.waitForFunction(() => window.__golf); await p.waitForTimeout(500);
    p.errs = errs; return { c, p };
  };
  // ---- a round's level, and posting it, with and without the script on the server
  for (const old of [false, true]) {
    const { c, p } = await page(1280, 720, false, old);
    await p.evaluate(() => { const G = __golf; G.S.wind = 'windy'; G.S.aimGuide = 'line'; G.S.gimme = 0; G.S.greens = 'fast'; G.S.firm = 'firm'; G.S.putting = 'swing'; G.S.puttingSet = true; G.S.nearGreen = false; G.S.profiles.Ann.assist = 'low'; });
    ok(await p.evaluate(() => __golf.levelNow()) === 'advanced', `${old ? 'old server: ' : ''}settings read as Advanced`);
    await p.evaluate(() => __golf.startRound(__golf.COURSES.find(c => c.id === 'eaglecrest'), 'front')); await p.waitForFunction(() => __golf.G && __golf.G.phase === 'ready', null, { timeout: 60000 });
    await p.evaluate(() => { window.__golfFast = 8; __golf.keyboardSwing(0.5, 0, 'good'); }); await p.waitForFunction(() => __golf.G.phase === 'ready', null, { timeout: 60000 });
    const lv1 = await p.evaluate(() => __golf.G.players[0].lvl);
    ok(lv1 === 'advanced', `a shot on Advanced settings counts the round as Advanced (${lv1})`);
    if (!old) {
      await p.evaluate(() => { __golf.S.wind = 'off'; __golf.applySetting('wind'); __golf.keyboardSwing(0.4, 0, 'good'); }); await p.waitForFunction(() => __golf.G.phase === 'ready', null, { timeout: 60000 });
      const lv2 = await p.evaluate(() => __golf.G.players[0].lvl);
      ok(lv2 === 'beginner', `turning the wind off partway counts the round as Beginner, the easiest level used (${lv2})`);
    }
    await p.evaluate(() => { const P = __golf.G.players[0]; P.scores = [4, 3, 5, 4, 4, 5, 3, 4, 4]; window.__golfStopAt = null; __golf.showCard(true); }); await p.waitForTimeout(500);
    await p.fill('.post-row input', 'Annie'); await p.click('.post-row button.primary'); await p.waitForTimeout(900);
    const want = old ? 'advanced' : 'beginner', last = p.posts[p.posts.length - 1], msg = await p.textContent('.post-row .msg');
    if (old) ok(p.posts.length === 3 && p.posts[0].p_level === want && p.posts[0].p_cond && p.posts[1].p_level === want && p.posts[1].p_cond == null && last.p_level == null && /Posted as Annie/.test(msg), `old server: tries the new script's post, then the level only, then posts as before ("${msg.slice(0, 50)}")`);
    else ok(p.posts.length === 1 && last.p_level === want && /^w:off,g:fast,f:firm/.test(last.p_cond || '') && Array.isArray(last.p_prints) && last.p_prints.length === 9 && last.p_prints.every(x => /^eaglecrest-v2\.[a-z0-9]+$/.test(x)) && /Posted as Annie/.test(msg), `posts with level ${last && last.p_level}, conditions ${last && last.p_cond} and the holes' prints ("${msg.slice(0, 50)}")`);
    ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
    await c.close();
  }
  // ---- the challenge counts as its locked settings' level
  { const { c, p } = await page(1280, 720, false, false);
    await p.evaluate(() => __golf.challengeNow()); await p.waitForFunction(() => __golf.G && __golf.G.phase === 'ready', null, { timeout: 60000 });
    await p.evaluate(() => { window.__golfFast = 8; __golf.keyboardSwing(0.5, 0, 'good'); }); await p.waitForFunction(() => __golf.G.phase === 'ready', null, { timeout: 60000 });
    ok(await p.evaluate(() => __golf.G.players[0].lvl === 'intermediate'), 'a challenge round counts its locked settings: Intermediate');
    await c.close(); }
  // ---- the boards, phone and big screen
  for (const [name, w, h, phone] of [['phone', 390, 664, true], ['projector', 1920, 1080, false]]) {
    const { c, p } = await page(w, h, phone, false);
    await p.evaluate(() => __golf.openBoard(__golf.COURSES.find(c => c.id === 'eaglecrest'), 'eaglecrest-v2:front', 9, null)); await p.waitForTimeout(800);
    const r = await p.evaluate(() => { const t = document.querySelector('#bd-body table'); const tr = t.getBoundingClientRect(), box = document.getElementById('bd-body').getBoundingClientRect();
      return { n: document.querySelectorAll('#bd-body .lvl').length, words: [...document.querySelectorAll('#bd-body .lvl')].map(e => e.innerText.trim()), wide: Math.round(tr.width - box.width), labels: [...document.querySelectorAll('#bd-body .lvl')].every(e => /Level: /.test(e.getAttribute('aria-label'))) }; });
    ok(r.n === 3 && r.labels && r.wide <= 1, `${name}: 3 level badges, the old score and an old Custom none, table fits (${JSON.stringify(r)})`);
    await p.screenshot({ path: `/tmp/gl/lv/board-${name}.png` });
    await p.evaluate(() => { document.getElementById('board').classList.add('hidden'); const ch = __golf.challengeInfo ? null : null; });
    await p.evaluate(() => __golf.openBoard(null, 'mc-2026-12', 9, null)); await p.waitForTimeout(800);
    ok(await p.evaluate(() => document.querySelectorAll('#bd-body .lvl').length === 0 && document.querySelectorAll('#bd-body table').length > 0), `${name}: the monthly challenge board shows no level`);
    await c.close();
  }
  // ---- New player beside the names
  for (const [name, w, h, phone] of [['phone', 390, 664, true], ['laptop', 1366, 768, false]]) {
    const { c, p } = await page(w, h, phone, false, { device: 'solo', input: 'stick', quality: 0, flyover: false, players: ['Ann', 'Sam'], sound: false, profiles: { Ann: { name: 'Ann', assist: 'high', own: 1 }, Sam: { name: 'Sam', assist: 'high', own: 1 } }, wind: 'off', gimme: 1.5, greens: 'slow', firm: 'soft', nearGreen: true, aimGuide: 'full' });
    await p.click('#btn-play'); await p.waitForTimeout(600);
    await p.evaluate(() => document.querySelector('#course-list .course').click()); await p.waitForTimeout(600);
    const what = await p.textContent('#how-what');
    ok(await p.evaluate(() => !document.querySelector('.who-note') && document.querySelectorAll('#how-who .who.on .ico').length === 2), `${name}: picked names carry a tick, no "Tap names" line`);
    await p.click('#how-add'); await p.fill('#how-who .add-who input', 'Zed'); await p.press('#how-who .add-who input', 'Enter'); await p.waitForTimeout(300);
    let r = await p.evaluate(() => ({ scr: document.querySelector('.screen.on').id, players: __golf.S.players, what: document.getElementById('how-what').textContent, on: [...document.querySelectorAll('#how-who .who.on')].map(e => e.textContent.trim()), lv: __golf.levelNow() }));
    ok(r.scr === 'scr-how' && r.players.join() === 'Ann,Sam,Zed' && r.what === what && r.on.includes('Zed'), `${name}: New player adds Zed to the round on the same screen, course kept (${JSON.stringify(r)})`);
    ok(r.lv === 'beginner', `${name}: Zed starts on the level everyone was on (${r.lv})`);
    await p.screenshot({ path: `/tmp/gl/lv/newplayer-${name}.png` });
    for (const n of ['Yu', 'Xia']) { await p.click('#how-add'); await p.fill('#how-who .add-who input', n); await p.press('#how-who .add-who input', 'Enter'); await p.waitForTimeout(300); }
    r = await p.evaluate(() => ({ players: __golf.S.players, all: Object.keys(__golf.S.profiles), toast: document.getElementById('toast').textContent }));
    ok(r.players.length === 4 && r.all.includes('Xia') && !r.players.includes('Xia') && /4 players at most/.test(r.toast), `${name}: a fifth is kept to swap in, not added (${JSON.stringify(r)})`);
    const f = await p.evaluate(() => { const bs = [...document.querySelectorAll('#how-who button')].map(e => e.getBoundingClientRect()); return { out: bs.some(a => a.right > innerWidth + 1), over: bs.some((a, i) => bs.some((c, j) => j > i && a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1)) }; });
    ok(!f.out && !f.over, `${name}: the names and New player fit (${JSON.stringify(f)})`);
    await p.screenshot({ path: `/tmp/gl/lv/newplayer5-${name}.png` });
    // Swing Training
    await p.evaluate(() => { __golf.S.players = ['Ann']; __golf.openTraining(); }); await p.waitForTimeout(600);
    await p.click('#tr-add'); await p.fill('.tr-who .add-who input', 'Wen'); await p.press('.tr-who .add-who input', 'Enter'); await p.waitForTimeout(400);
    r = await p.evaluate(() => ({ who: __golf.TR.player, players: __golf.S.players }));
    ok(r.who === 'Wen' && r.players.includes('Wen'), `${name}: New player in Swing Training trains Wen (${JSON.stringify(r)})`);
    await p.screenshot({ path: `/tmp/gl/lv/train-new-${name}.png` });
    ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
    await c.close();
  }
  await b.close(); console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})();
