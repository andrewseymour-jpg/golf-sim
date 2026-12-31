// The weekly challenges (Andrew, Dec 31: "add a weekly poker and glass games to the main screen, make the round of
// golf 9 holes and make it weekly too instead of monthly"), checked on a faked clock:
//  - tonight, Dec 31 just before midnight in Halifax: still December's Holly Hills month, its board unchanged
//  - just after midnight on Jan 1: Margaree's back nine, 9 holes, locked, 3 days left; poker and glass on the same week
//  - Sunday night to Monday: all three move on together; a round saved on Sunday is not offered back on Monday
//  - the year change at the end of 2027: the week runs on (weeks don't restart with the year)
//   node tests/weekly.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SETTINGS = { device: 'solo', input: 'keyboard', how: 'keys', quality: 0, flyover: false, players: ['Ann'], sound: false };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  async function at(iso, saved, vw = [1000, 660]) {
    const c = await b.newContext({ viewport: { width: vw[0], height: vw[1] } }); const p = await c.newPage(); p.setDefaultTimeout(120000);
    p.on('pageerror', e => errs.push(e.message)); await p.route(/supabase/, r => r.abort());
    await p.clock.install({ time: new Date(iso) });
    await p.addInitScript(([s, sv]) => { localStorage.setItem('homelinks_v1', JSON.stringify(s)); if (sv) localStorage.setItem('homelinks_resume_v1', sv); }, [SETTINGS, saved || null]);
    await p.goto('http://localhost:8123/?keepq=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf, null, { timeout: 90000 }); await p.waitForTimeout(800);
    return { c, p };
  }
  // a square opens "How will you be playing?": pick the keyboard, then wait for the first shot
  const play = async (p, sel) => { await p.click(sel); await p.waitForTimeout(400); await p.evaluate(() => { const h = document.querySelector('#scr-how.on [data-how="keys"]'); if (h) h.click(); });
    for (let k = 0; k < 240; k++) { await p.waitForTimeout(250); if (await p.evaluate(() => !!(__golf.G && __golf.G.phase === 'ready'))) return true; } return false; };
  const info = p => p.evaluate(() => { const ch = __golf.CH.challenge(0), box = document.getElementById('mc-box'); return { key: ch && ch.key, name: ch && ch.name, course: ch && ch.course.id, holes: ch && ch.holes, left: ch && ch.daysLeft, weekly: ch && ch.weekly, week: __golf.GLASS.weekSeed(), squares: [...box.querySelectorAll('.mc-sq b')].map(e => e.textContent), text: box.innerText, resume: !document.getElementById('resume-box').classList.contains('hidden') }; });

  // tonight: December's month, unchanged
  let { c, p } = await at('2026-12-31T23:59:30-04:00'); let r = await info(p);
  ok(r.key === 'mc-2026-12' && r.course === 'holly' && r.holes === 9 && !r.weekly && r.left === 1, `Dec 31, 11:59 PM: still December on Holly Hills, last day (${JSON.stringify([r.key, r.name, r.left])})`);
  ok(r.week === 1000 && r.squares.join() === 'Golf,Golf Poker,Glass Field', `the main screen has Golf, Golf Poker and Glass Field, poker and glass on week ${r.week}`);
  await c.close();

  // just after midnight on New Year's Day: the first weekly nine
  ({ c, p } = await at('2027-01-01T00:00:30-04:00')); r = await info(p);
  ok(r.key === 'wc-1000' && r.course === 'margaree' && r.name === 'Margaree Bluffs, back 9' && r.holes === 9 && r.weekly && r.left === 3, `Jan 1, 12:00 AM: Margaree's back nine, weekly, 3 days left (${JSON.stringify([r.key, r.name, r.left])})`);
  ok(r.week === 1000 && /This Week/.test(r.text) && /3 days left/.test(r.text), 'poker and glass stay on the same week, and the box says This Week, 3 days left');
  const last = await p.evaluate(() => { const l = __golf.CH.challenge(-1); return l && l.key; });
  ok(last === 'mc-2026-12', `last week's winners come from December's board (${last})`);
  // the golf square starts the locked nine
  await play(p, '#mc-play');
  r = await p.evaluate(() => { const G = __golf.G; if (!G) return {}; return { key: G.challenge && G.challenge.key, board: G.boardKey, gimme: __golf.setting('gimme'), wind: __golf.setting('wind'), sky: G.cond && G.cond.sky, tide: G.H && G.H.tide || 0, guide: !!G.preview || __golf.setting('aimGuide') }; });
  ok(r.key === 'wc-1000' && r.board === 'wc-1000' && r.tide === 0 && r.sky !== 'rain' && r.sky !== 'fog', `the Golf square plays it on its own board, no tide, rain or fog (${JSON.stringify(r)})`);
  await c.close();

  // poker and glass from the main screen go straight into the week's game
  ({ c, p } = await at('2027-01-02T12:00:00-04:00'));
  await play(p, '#mc-glass');
  r = await p.evaluate(() => !__golf.G ? {} : ({ kind: __golf.G.game && __golf.G.game.kind, seed: __golf.glassState && __golf.glassState() && __golf.glassState().seed }));
  ok(r.kind === 'glass' && r.seed === 1000, `Glass Field square: this week's field (${JSON.stringify(r)})`);
  await c.close();

  // Sunday night: start the nine and keep the saved round; on Monday it isn't offered back, and all three moved on
  ({ c, p } = await at('2027-01-03T23:58:00-04:00'));
  r = await info(p); ok(r.key === 'wc-1000' && r.left === 1 && /Last day/.test(r.text), `Sunday Jan 3, 11:58 PM: still the first week, last day`);
  await play(p, '#mc-play'); await p.waitForTimeout(500);
  const saved = await p.evaluate(() => localStorage.getItem('homelinks_resume_v1'));
  ok(saved && JSON.parse(saved).challenge === 'wc-1000', 'the round in progress is saved with its week');
  await c.close();
  ({ c, p } = await at('2027-01-03T23:59:40-04:00', saved)); r = await info(p);
  ok(r.resume, 'later on Sunday the saved round is offered back');
  await c.close();
  ({ c, p } = await at('2027-01-04T00:00:20-04:00', saved)); r = await info(p);
  ok(!r.resume, 'after midnight on Monday the saved round is not offered back');
  ok(r.key === 'wc-1001' && r.course === 'hiddencove' && r.holes === 9 && r.left === 7 && r.week === 1001, `Monday Jan 4, 12:00 AM: golf, poker and glass all on week 1001 (${JSON.stringify([r.key, r.name, r.week, r.left])})`);
  await c.close();

  // the year change: weeks run on
  ({ c, p } = await at('2027-12-31T23:59:00-04:00')); const y1 = await info(p); await c.close();
  ({ c, p } = await at('2028-01-01T00:01:00-04:00')); const y2 = await info(p); await c.close();
  ok(y1.key === y2.key && y1.week === y2.week && y2.holes === 9 && y2.weekly, `New Year 2028: the same week on both sides of midnight (${y1.key}, ${y2.key})`);
  // and a Sunday-to-Monday change in summer time (Halifax is UTC-3 then)
  ({ c, p } = await at('2027-07-04T23:59:00-03:00')); const s1 = await info(p); await c.close();
  ({ c, p } = await at('2027-07-05T00:00:30-03:00')); const s2 = await info(p); await c.close();
  ok(s2.week === s1.week + 1 && s2.key !== s1.key, `in July the week still changes at midnight Monday in Halifax (${s1.week} to ${s2.week})`);

  // the phone fits the three squares above the buttons
  ({ c, p } = await at('2027-01-02T12:00:00-04:00', null, [390, 664]));
  r = await p.evaluate(() => { const sq = [...document.querySelectorAll('.mc-sq')].map(e => e.getBoundingClientRect()); return { n: sq.length, row: sq.length === 3 && Math.abs(sq[0].top - sq[2].top) < 2, inside: sq.every(q => q.left >= 0 && q.right <= innerWidth), over: document.documentElement.scrollWidth > innerWidth }; });
  ok(r.n === 3 && r.row && r.inside && !r.over, `phone: the three squares sit in one row, on the screen (${JSON.stringify(r)})`);
  await c.close();

  // the boards: a week's golf standings are grouped by keyboard, stick and club, as December's are; a course's board is
  // one list (the leaderboard server is faked: a round of each kind on every board)
  async function board(iso, key) {
    const c = await b.newContext({ viewport: { width: 1000, height: 660 } }); const p = await c.newPage(); p.setDefaultTimeout(120000);
    p.on('pageerror', e => errs.push(e.message)); await p.clock.install({ time: new Date(iso) });
    await p.route(/supabase/, r => r.abort());
    await p.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, r => {
      const fn = r.request().url().match(/rpc\/(\w+)/)[1], q = JSON.parse(r.request().postData() || '{}');
      if (fn !== 'hl_board_top' && fn !== 'hl_board_all') return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      const all = [['Kim', 'club', 36], ['Lee', 'stick', 38], ['Max', 'keys', 34]].filter(([, inp]) => !q.p_input || q.p_input === inp);
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(all.map(([nickname, input, strokes], i) => ({ place: i + 1, nickname, input, strokes, par: 36, to_par: strokes - 36, card: [], pars: [], kb_shots: 0, taken_back: 0, level: null, total: all.length, course: q.p_courses ? q.p_courses[0] : q.p_course, played: new Date(iso).toISOString().slice(0, 10) }))) });
    });
    await p.addInitScript(s => localStorage.setItem('homelinks_v1', JSON.stringify(s)), SETTINGS);
    await p.goto('http://localhost:8123/?keepq=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf, null, { timeout: 90000 }); await p.waitForTimeout(800);
    await p.evaluate(k => { const ch = __golf.CH.challenge(0); if (k === 'challenge') document.getElementById('mc-board').click(); else __golf.openBoard(__golf.COURSES.find(c => c.id === 'eaglecrest'), k, 9, 'Owl'); }, key);
    for (let k = 0; k < 40; k++) { await p.waitForTimeout(250); if (await p.evaluate(() => !/Loading/.test(document.getElementById('bd-body').textContent))) break; }
    const r = await p.evaluate(() => ({ groups: [...document.querySelectorAll('#bd-body .bd-group .badge')].map(e => e.className.replace('badge', '').trim()), tables: document.querySelectorAll('#bd-body table').length, names: [...document.querySelectorAll('#bd-body td')].map(t => t.textContent).filter(t => /Kim|Lee|Max/.test(t)), title: document.querySelector('#bd-course option:checked') && document.querySelector('#bd-course option:checked').textContent }));
    await c.close(); return r;
  }
  r = await board('2027-01-02T12:00:00-04:00', 'challenge');
  ok(r.groups.join() === 'club,stick,keys' && r.tables === 3 && r.names.length === 3 && /Weekly Challenge: Margaree Bluffs, back 9/.test(r.title), `a week's golf board is grouped club, stick, keyboard (${JSON.stringify(r)})`);
  r = await board('2026-12-31T12:00:00-04:00', 'challenge');
  ok(r.groups.join() === 'club,stick,keys' && r.tables === 3 && /December Challenge: Holly Hills/.test(r.title), `December's board is grouped as before (${JSON.stringify(r)})`);
  r = await board('2027-01-02T12:00:00-04:00', 'eaglecrest-v2:front');
  ok(!r.groups.length && r.tables === 1 && r.names.length === 3, `a course's all-time board stays one list (${JSON.stringify(r)})`);

  ok(!errs.length, `no page errors ${errs.slice(0, 2).join(' | ')}`);
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
