// All-time boards, levels on scores and ghost holes (Andrew, Dec 31: "all scores ever achieved should go on
// leaderboard for the games or courses", with the level each score counts as, "the easiest" setting used; and ghosts
// as "the best 5 performing times a hole was played, under the same skill level and conditions", each the whole hole).
// The leaderboard server is faked here:
//  - a nine's all-time board asks for its own board and the weekly challenge that played it, shows 25 rounds, then
//    25 more, with levels, dates and a small trophy on challenge rounds; the way-of-playing and level filters ask the
//    server for just those
//  - before the new script, the board shows each player's best as before, with a short note
//  - game boards list every score ever posted; Golf Poker in poker order with its five cards
//  - Settings says which level scores count as when the settings are customised
//  - a hole's ghosts are asked for by the hole's print, way of playing, level and conditions, and show five whole holes
//   node tests/alltime.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const LV = ['beginner', 'intermediate', 'advanced', null];
const ALL = Array.from({ length: 60 }, (_, i) => ({ place: i + 1, total: 60, course: i % 7 === 0 ? 'wc-1000' : 'margaree:back', nickname: 'P' + (i + 1), input: ['keys', 'stick', 'club'][i % 3], strokes: 34 + Math.floor(i / 4), to_par: -2 + Math.floor(i / 4), played: '2027-01-0' + (1 + (i % 2)), auto_putt: false, kb_shots: 0, taken_back: 0, level: LV[i % 4] }));
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  async function open({ vw = [1000, 660], phone = false, missing = false, settings = null, pokerRows = null } = {}) {
    const c = await b.newContext({ viewport: { width: vw[0], height: vw[1] }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1 }); const p = await c.newPage(); p.setDefaultTimeout(120000);
    p.on('pageerror', e => errs.push(e.message)); await p.clock.install({ time: new Date('2027-01-02T12:00:00-04:00') });
    p.calls = [];
    await p.route(/supabase/, r => r.abort());
    await p.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => {
      const fn = r.request().url().match(/rpc\/(\w+)/)[1], q = JSON.parse(r.request().postData() || '{}'); p.calls.push({ fn, q });
      const reply = (s, d) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(d) });
      if (missing && /hl_board_all|hl_practice_all|hl_board_hole_ghosts/.test(fn)) return reply(404, { message: 'Could not find the function public.' + fn + ' in the schema cache' });
      if (fn === 'hl_board_all') { const rows = ALL.filter(x => (!q.p_input || x.input === q.p_input) && (!q.p_level || x.level === q.p_level)); return reply(200, rows.slice(q.p_offset, q.p_offset + q.p_limit).map(x => ({ ...x, total: rows.length }))); }
      if (fn === 'hl_board_top') return reply(200, ALL.slice(0, 5));
      if (fn === 'hl_practice_all') {
        if (q.p_game === 'poker') return reply(200, (pokerRows || []).map((x, i) => ({ ...x, place: i + 1, total: pokerRows.length })));
        return reply(200, Array.from({ length: 30 }, (_, i) => ({ place: i + 1, total: 30, nickname: 'G' + (i + 1), input: 'keys', score: 5000 - i * 100, shots: [1, 2, 3, 4, 5, 6, 7, 8], week: 1000, played: '2027-01-01', level: LV[i % 4] })));
      }
      if (fn === 'hl_board_hole_ghosts') return reply(200, Array.from({ length: 5 }, (_, i) => ({ nickname: 'Ghost' + (i + 1), input: q.p_input, strokes: 3 + (i > 2 ? 1 : 0), to_par: -1 + i, holes: 9, played: '2027-01-01', shots: [[1 + i, 120], [0.5 * i, 260], [0.2, 300]] })));
      return reply(200, []);
    });
    await p.addInitScript(s => localStorage.setItem('homelinks_v1', JSON.stringify(s)), settings || { device: 'solo', input: 'keyboard', how: 'keys', quality: 0, flyover: false, players: ['Ann'], sound: false, nick: 'Ann', nicks: { Ann: 'P3' } });
    await p.goto('http://localhost:8123/?keepq=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf, null, { timeout: 90000 }); await p.waitForTimeout(800);
    return { c, p };
  }
  const settle = p => p.waitForFunction(() => !/Loading/.test(document.getElementById('bd-body').textContent), null, { timeout: 20000 }).catch(() => {});
  const view = p => p.evaluate(() => ({ rows: document.querySelectorAll('#bd-body table.bd-all tr').length - 1, lvls: document.querySelectorAll('#bd-body .lvl').length, wk: document.querySelectorAll('#bd-body .bd-wk').length, dates: [...document.querySelectorAll('#bd-body td.bd-date')].filter(t => t.textContent.trim()).length, foot: (document.querySelector('#bd-body .bd-foot') || {}).innerText || '', more: !!document.getElementById('bd-more'), lvBar: !document.getElementById('bd-lv').classList.contains('hidden'), text: document.getElementById('bd-body').innerText.slice(0, 200) }));

  // ---- a nine's all-time board
  let { c, p } = await open();
  await p.evaluate(() => { const m = __golf.COURSES.find(c => c.id === 'margaree'); __golf.openBoard(m, __golf.BOARD.boardKey(m, 'back'), 9, null); }); await settle(p);
  let call = p.calls.filter(x => x.fn === 'hl_board_all').pop();
  ok(call && /^margaree(-v\d+)?:back,wc-1000$/.test(call.q.p_courses.join()) && call.q.p_holes === 9, `Margaree's back nine asks for its own board and this week's challenge (${call && call.q.p_courses})`);
  let r = await view(p);
  ok(r.rows === 25 && r.lvls >= 18 && r.wk >= 3 && r.dates === 25 && /25 of 60/.test(r.foot) && r.more && r.lvBar, `it shows 25 of 60 rounds, with levels, dates and trophies on challenge rounds (${JSON.stringify(r)})`);
  await p.click('#bd-more'); await settle(p); await p.waitForTimeout(300); r = await view(p);
  ok(r.rows === 50 && /50 of 60/.test(r.foot), `Show More adds 25 (${r.rows}, ${r.foot})`);
  await p.click('#bd-tabs [data-in="stick"]'); await settle(p); await p.waitForTimeout(300);
  await p.click('#bd-lv [data-lv="advanced"]'); await settle(p); await p.waitForTimeout(300);
  call = p.calls.filter(x => x.fn === 'hl_board_all').pop(); r = await view(p);
  ok(call.q.p_input === 'stick' && call.q.p_level === 'advanced' && r.rows === 5 && !r.more, `Stick and Advanced ask the server for just those (${JSON.stringify(call.q)}, ${r.rows} rows)`);
  const mine = await p.evaluate(() => document.querySelectorAll('#bd-body tr.me').length);
  await p.screenshot({ path: '/tmp/gl/at/course-laptop.png' });
  // the weekly challenge board stays each player's best, grouped, with no level filter
  await p.evaluate(() => { document.getElementById('board').classList.add('hidden'); document.querySelector('#bd-tabs [data-in=""]').click(); document.getElementById('mc-board').click(); }); await settle(p); await p.waitForTimeout(300);
  r = await view(p);
  ok(!r.lvBar && (await p.evaluate(() => document.querySelectorAll('#bd-body .bd-group').length)) >= 1, `the weekly challenge board keeps its groups and has no level filter`);
  // games: every score ever posted
  await p.evaluate(() => { const s = document.getElementById('bd-course'); const i = [...s.options].findIndex(o => /Glass Field \(all time\)/.test(o.textContent)); s.value = String(i); s.dispatchEvent(new Event('change')); }); await settle(p); await p.waitForTimeout(300);
  r = await p.evaluate(() => ({ n: document.querySelectorAll('#bd-body .bd-game .lp').length, lv: document.querySelectorAll('#bd-body .bd-game .lvl').length, foot: (document.querySelector('#bd-body .bd-foot') || {}).innerText || '' }));
  call = p.calls.filter(x => x.fn === 'hl_practice_all').pop();
  ok(call && call.q.p_game === 'glass' && r.n === 25 && r.lv >= 18 && /25 of 30/.test(r.foot), `Glass Field (all time): every score, 25 at a time, with levels (${JSON.stringify(r)})`);
  await c.close();

  // ---- Golf Poker's all-time list in poker order, with the five cards
  ({ c, p } = await open());
  const shots = await p.evaluate(() => { const P = __golf.POKER, A = r => ({ lane: 0, row: r }); const card = (l, r) => ({ lane: l, row: r });
    return { trips: P.postShots([card(0, 12), card(1, 12), card(2, 12), card(0, 3), card(1, 5), card(2, 7), card(3, 9)]), pair: P.postShots([card(0, 11), card(1, 11), card(2, 2), card(0, 4), card(1, 6), card(2, 8), card(3, 9)]) }; });
  await c.close();
  ({ c, p } = await open({ pokerRows: [{ nickname: 'Pair', input: 'keys', score: shots.pair.reduce((a, b) => a + b, 0), shots: shots.pair, week: 1000, played: '2027-01-01', level: 'beginner' }, { nickname: 'Trips', input: 'stick', score: shots.trips.reduce((a, b) => a + b, 0), shots: shots.trips, week: 1000, played: '2027-01-02', level: 'advanced' }] }));
  await p.evaluate(() => { __golf.openBoard(null, 'game:poker', 0, null); }); await settle(p); await p.waitForTimeout(400);
  r = await p.evaluate(() => ({ names: [...document.querySelectorAll('#bd-body .pk-lp b')].map(e => e.textContent).filter(t => /Pair|Trips/.test(t)), cards: document.querySelectorAll('#bd-body .pk-lp .pk-card, #bd-body .pk-lp [class*="card"]').length, lv: document.querySelectorAll('#bd-body .pk-lp .lvl').length }));
  ok(r.names.join() === 'Trips,Pair' && r.lv === 2, `Golf Poker (all time) is in poker order, three of a kind first, with levels (${JSON.stringify(r)})`);
  await c.close();

  // ---- before the new script: each player's best, with a note
  ({ c, p } = await open({ missing: true }));
  await p.evaluate(() => { const m = __golf.COURSES.find(c => c.id === 'margaree'); __golf.openBoard(m, __golf.BOARD.boardKey(m, 'back'), 9, null); }); await settle(p); await p.waitForTimeout(300);
  r = await view(p);
  ok(r.rows === 5 && /new leaderboard script/.test(r.text + (await p.textContent('#bd-body'))), `without the new script the board shows each player's best, as before, with a note`);
  await c.close();

  // ---- Settings: customised, and which level scores count as
  ({ c, p } = await open({ settings: { device: 'solo', input: 'keyboard', how: 'keys', quality: 0, flyover: false, players: ['Ann'], sound: false, profiles: { Ann: { name: 'Ann', assist: 'medium', own: 1 } }, aimGuide: 'full', wind: 'off', gimme: 0.9, greens: 'medium', firm: 'normal' } }));
  await p.evaluate(() => __golf.openSettings('play')); await p.waitForTimeout(400);
  r = await p.evaluate(() => ({ now: __golf.levelNow(), counts: (document.querySelector('#set-level .level-counts') || {}).textContent || '', custom: !!document.querySelector('#set-level .custom.on') }));
  ok(r.now === 'custom' && r.custom && /Scores count as Beginner/.test(r.counts), `all Intermediate but no wind: Custom, and "${r.counts}"`);
  // ---- the round's level: the easiest used, and the hole's ghosts
  await p.evaluate(() => __golf.startRound(__golf.COURSES.find(c => c.id === 'eaglecrest'), 'front'));
  await p.waitForFunction(() => __golf.G && __golf.G.phase === 'ready', null, { timeout: 90000 }); await p.waitForTimeout(1500);
  call = p.calls.filter(x => x.fn === 'hl_board_hole_ghosts').pop();
  ok(call && /^eaglecrest-v2\.[a-z0-9]+$/.test(call.q.p_print) && call.q.p_input === 'keys' && call.q.p_level === 'beginner' && call.q.p_cond === 'w:off,g:medium,f:normal' && call.q.p_limit === 5, `the first hole's ghosts are asked for by its print, keyboard, Beginner and the conditions (${JSON.stringify(call && call.q)})`);
  // (ghosts show for a few seconds once they're switched on, then fade while you aim)
  await p.evaluate(() => { __golf.S.ghosts = true; __golf.applySetting('ghosts'); });
  await p.waitForFunction(() => (__golf.view.ballInfo().othersPx || []).length >= 15, null, { timeout: 12000 }).catch(() => {});
  r = await p.evaluate(() => { const v = __golf.view.ballInfo(); return { ghosts: v.othersPx ? v.othersPx.length : null }; });
  ok(r.ghosts === 15, `five whole holes show as ghosts, 15 balls (${r.ghosts})`);
  await c.close();

  // ---- phone and projector pictures of an all-time board
  for (const [name, vw, phone] of [['phone', [390, 664], true], ['projector', [1920, 1080], false]]) {
    ({ c, p } = await open({ vw, phone }));
    await p.evaluate(() => { const m = __golf.COURSES.find(c => c.id === 'margaree'); __golf.openBoard(m, __golf.BOARD.boardKey(m, 'back'), 9, null); }); await settle(p); await p.waitForTimeout(400);
    r = await p.evaluate(() => { const t = document.querySelector('#bd-body table'), box = document.getElementById('bd-body').getBoundingClientRect(); return { wide: t ? Math.round(t.getBoundingClientRect().width - box.width) : 99, over: document.documentElement.scrollWidth > innerWidth }; });
    ok(r.wide <= 1 && !r.over, `${name}: the all-time table fits (${JSON.stringify(r)})`);
    await p.screenshot({ path: `/tmp/gl/at/course-${name}.png` });
    await p.evaluate(() => { const s = document.getElementById('bd-course'); const i = [...s.options].findIndex(o => /Glass Field \(all time\)/.test(o.textContent)); s.value = String(i); s.dispatchEvent(new Event('change')); }); await settle(p); await p.waitForTimeout(400);
    await p.screenshot({ path: `/tmp/gl/at/game-${name}.png` });
    await p.evaluate(() => { document.getElementById('board').classList.add('hidden'); __golf.openSettings('play'); }); await p.waitForTimeout(300);
    await p.evaluate(() => { __golf.S.wind = 'off'; __golf.openSettings('play'); }); await p.waitForTimeout(300);
    await p.screenshot({ path: `/tmp/gl/at/level-${name}.png` });
    await c.close();
  }
  ok(!errs.length, `no page errors ${errs.slice(0, 2).join(' | ')}`);
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
