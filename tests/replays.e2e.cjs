// The replay bank, with the server faked in the page: save from the replay bar, the name check, the list, watch, delete.
// Run: node tests/replays.e2e.cjs [WxH] [mobile]
// the replay bank in the browser, with the server's functions faked in the page (our network can't reach Supabase)
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => { const b = await chromium.launch({ executablePath: '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const vp = (process.argv[2] || '1280x720').split('x').map(Number);
  const p = await b.newPage({ viewport: { width: vp[0], height: vp[1] }, isMobile: !!process.argv[3], hasTouch: !!process.argv[3] });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const db = { rows: [], n: 0 };
  await p.route(/supabase\.co/, r => /rpc\//.test(r.request().url()) ? r.fallback() : r.abort());
  await p.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, async route => {
    const fn = route.request().url().match(/rpc\/(\w+)/)[1], body = JSON.parse(route.request().postData() || '{}');
    const reply = (code, data) => route.fulfill({ status: code, contentType: 'application/json', body: JSON.stringify(data) });
    if (process.env.MISSING) return reply(404, { message: 'Could not find the function public.' + fn + ' in the schema cache' });
    if (fn === 'hl_replay_save') { db.n++; db.rows.unshift({ id: db.n, created_at: new Date().toISOString(), course: body.p_course, course_name: body.p_course_name, hole: body.p_hole, hole_no: body.p_hole_no, par: body.p_par, title: body.p_title, nickname: body.p_nickname, input: body.p_input, sig: body.p_sig, build: body.p_build, cond: body.p_cond, data: body.p_data, device: body.p_device }); db.last = body; return reply(200, db.n); }
    if (fn === 'hl_replay_list') return reply(200, db.rows.map(({ data, cond, device, ...r }) => r));
    if (fn === 'hl_replay_get') { const r = db.rows.find(x => x.id === body.p_id); return reply(200, r ? [r] : []); }
    if (fn === 'hl_replay_delete') { const k = db.rows.findIndex(x => x.id === body.p_id && x.device === body.p_device); if (k >= 0) db.rows.splice(k, 1); return reply(200, k >= 0); }
    return reply(200, []);
  });
  await p.addInitScript(() => { window.__debugScene = true; localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Player 1'], wind: 'off', sound: false })); });
  await p.goto('http://localhost:8123/?keepq=1'); await p.waitForFunction(() => window.__golf);
  const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
  // play a shot on Owl's Perch hole 1, open the replay button, save
  await p.evaluate(() => __golf.startRound(__golf.COURSES.find(k => k.id === 'eaglecrest'), 'all')); await p.waitForFunction(() => __golf.G && __golf.G.phase === 'ready', null, { timeout: 60000 });
  await p.evaluate(() => { window.__golfFast = 8; const G = __golf.G; G.autoClub = false; G.clubId = 'D'; __golf.keyboardSwing(1, 0, 'shape', 0, 1, 0, { Pf: -0.06 }); });
  await p.waitForFunction(() => __golf.G.phase === 'ready' && __golf.G.lastRec, null, { timeout: 60000 });
  await p.evaluate(() => { window.__golfFast = 1; }); await p.waitForTimeout(500);
  await p.keyboard.press('v'); await p.waitForTimeout(600);
  ok(await p.isVisible('#rp-save'), 'Save shows on the replay bar');
  await p.click('#rp-save'); await p.waitForTimeout(300);
  ok(await p.isVisible('#rpsave'), 'the save box opens');
  const t0 = await p.inputValue('#rs-title'), n0 = await p.inputValue('#rs-name'), m0 = await p.textContent('#rs-msg');
  ok(/^Hole 1: Driver, \d+ yards$/.test(t0) && n0 === '' && /Player 1/.test(m0), `title made for it, and "Player 1" asked for a name ("${t0}", "${n0}", "${m0}")`);
  await p.fill('#rs-name', 'Player 2'); await p.click('#rs-go'); await p.waitForTimeout(300);
  ok(/own name/.test(await p.textContent('#rs-msg')) && db.n === 0, 'a stand-in name is not saved');
  await p.fill('#rs-title', 'Big <b>curl</b> off the tee'); await p.fill('#rs-name', 'Andy'); await p.keyboard.type(''); await p.click('#rs-go');
  await p.waitForFunction(() => /Saved/.test(document.getElementById('rs-msg').textContent), null, { timeout: 10000 });
  const L = db.last;
  ok(L && L.p_nickname === 'Andy' && L.p_title === 'Big bcurl/b off the tee' && L.p_course === 'eaglecrest-v2' && L.p_hole === 1 && L.p_input === 'keys' && L.p_cond && L.p_cond.cid === 'eaglecrest', `saved with its name, a cleaned title, course and hole (${L && [L.p_title, L.p_course, L.p_hole, L.p_input].join(' | ')})`);
  const keys = L ? Object.keys(L.p_data).sort().join(',') : '', size = L ? JSON.stringify(L.p_data).length : 0;
  ok(keys === 'auto,e,end,l,p,s,tf,v' && size < 30000, `only the ball's path and bounces are sent (${keys}; ${size} bytes)`);
  ok(!/clip|frame|video|image|pose|canvas/i.test(JSON.stringify(L)), 'no swing clip or picture in it');
  await p.waitForTimeout(2600);
  ok(!(await p.isVisible('#rpsave')), 'the box closes after saving');
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  // the shot path as played, to compare with the bank's replay
  const played = await p.evaluate(() => { const r = __golf.G.lastRec; return { n: r.path.length, end: r.path[r.path.length - 1], mid: r.path[Math.floor(r.path.length / 2)], t: r.end }; });
  await p.evaluate(() => __golf.quit()); await p.waitForTimeout(500);
  // the bank from the menu
  ok(await p.isVisible('#btn-replays'), 'Replays on the main menu');
  const box = await p.evaluate(() => { const r = [...document.querySelectorAll('#scr-menu button.big')].filter(b => b.offsetParent).map(b => b.getBoundingClientRect()); let o = 0; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) if (r[i].left < r[j].right && r[j].left < r[i].right && r[i].top < r[j].bottom && r[j].top < r[i].bottom) o++; return { o, bottom: Math.max(...r.map(x => x.bottom)), h: innerHeight }; });
  ok(box.o === 0, `menu buttons don't overlap (${JSON.stringify(box)})`);

  await p.click('#btn-replays'); await p.waitForTimeout(700);
  const rowTxt = await p.textContent('#rb-body');
  ok(/Big bcurl\/b off the tee/.test(rowTxt) && /Andy/.test(rowTxt) && /Owl's Perch Pines, hole 1/.test(rowTxt) && await p.isVisible('[data-rbdel]'), `the bank lists it, with Delete for the one saved here (${rowTxt.slice(0, 90)})`);

  // a name with markup from someone else shows as text
  db.n++; db.rows.unshift({ ...db.rows[0], id: db.n, title: '<img src=x onerror=alert(1)>', nickname: 'Zed', device: 'other' });
  await p.click('#rb-tabs [data-sort=player]'); await p.waitForTimeout(600);
  const html = await p.innerHTML('#rb-body');
  ok(!/<img/.test(html) && /&lt;img/.test(html) && (await p.$$('[data-rbdel]')).length === 1, 'titles show as text; no Delete on someone else\'s');
  ok(/rb-g/.test(html), 'by player: grouped under each name');
  // watch
  await p.click(`[data-rbwatch="1"]`);
  await p.waitForFunction(() => __golf.G && __golf.G.mode === 'bank' && __golf.G.shotRP, null, { timeout: 60000 });
  const w = await p.evaluate(() => { const r = __golf.G.lastRec; return { n: r.path.length, end: r.path[r.path.length - 1], t: r.end, back: document.getElementById('rp-back').textContent, save: !document.getElementById('rp-save').classList.contains('hidden') }; });
  ok(Math.hypot(w.end.x - played.end.x, w.end.z - played.end.z) < 0.05 && Math.abs(w.t - played.t) < 0.02, `it plays the same flight (ends ${w.end.x.toFixed(2)},${w.end.z.toFixed(2)} vs ${played.end.x.toFixed(2)},${played.end.z.toFixed(2)}; ${w.n} of ${played.n} points kept)`);
  ok(w.back === 'Back to replays' && !w.save, 'Back to replays, and no Save on a saved one');
  await p.waitForTimeout(2500);

  await p.click('#rp-back'); await p.waitForTimeout(800);
  ok(await p.isVisible('#bank') && await p.evaluate(() => !__golf.G), 'Back returns to the list');
  // delete
  await p.click('[data-rbdel]'); await p.waitForTimeout(150); await p.click('[data-rbdel]'); await p.waitForTimeout(600);
  ok(!db.rows.some(r => r.id === 1), 'Delete (pressed twice) removes it');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); })();
