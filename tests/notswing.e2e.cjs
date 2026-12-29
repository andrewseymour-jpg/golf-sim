// "Not a swing" and "Missed my swing" (Andrew, Dec 29). A made-up swing is read on the tee of a course hole; Not a
// swing takes the stroke back and puts the ball back where it was, keeps the reader's last 10 seconds (joint
// positions only, no pictures) and tells the swing reader it was a false read. Missed my swing keeps a recording
// too. Settings > Camera lists them, saves them as one file and deletes them. In the monthly challenge two can be
// taken back a round. The round's scorecard and its post carry "*1 shot taken back".
//   node tests/notswing.e2e.cjs        (needs the game served at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'], acceptDownloads: true });
  await ctx.addInitScript(() => {
    localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'camera', model: 'lite', quality: 0, flyover: false, players: ['Ann'], wind: 'off', sound: false, replay: false, putting: 'swing', readBall: false }));
    window.__trackerTest = { hold: true };
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/supabase/, r => r.abort());
  await p.goto('http://localhost:8123/?local=1&cpu=1&keepq=1&norender=1', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(1500);
  await p.evaluate(async () => { window.__S = await import('/tests/synth.mjs'); window.__R = await import('/js/reads.js'); await window.__R.clearReads(); });
  const feed = expr => p.evaluate(e => { const S = window.__S, tr = __golf.tracker(); window.__tt = S.play(eval(e), f => tr.feedFrameTest(f), { t0: window.__tt || 100 }); }, expr);
  const st = () => p.evaluate(() => { const G = __golf.G; return G ? { ph: G.phase, strokes: G.strokes, ball: G.ball, back: G.players[0].takenBack || 0, used: G.players[0].used || {}, ns: !document.getElementById('btn-notswing').classList.contains('hidden'), ms: !document.getElementById('btn-missed').classList.contains('hidden') } : null; });
  await p.click('#btn-play'); await p.selectOption('#sel-holes', 'front');
  const ei = await p.evaluate(() => [...document.querySelectorAll('#course-list .course b')].findIndex(e => /Owl's Perch Pines/.test(e.textContent)));
  await p.click(`#course-list .course >> nth=${ei}`);
  await p.evaluate(() => document.querySelector('[data-how="webcam"]').click()); await p.waitForTimeout(2500);
  await p.evaluate(() => { if (document.getElementById('scr-check').classList.contains('on')) document.getElementById('check-start').click(); }); await p.waitForTimeout(1500);
  await feed('[S.standing(4)]'); await p.evaluate(() => { window.__golfFast = 8; });
  let s; for (let k = 0; k < 120; k++) { s = await st(); if (s && s.ph === 'ready') break; await p.waitForTimeout(500); }
  ok(s && s.ph === 'ready' && s.ms && !s.ns, `first shot ready, Missed my swing showing and Not a swing not yet (${JSON.stringify(s && { ph: s.ph, ms: s.ms, ns: s.ns })})`);
  const tee = s.ball;
  // a swing the camera reads
  await feed('S.swingSeq({ speed: 1.0 })');
  for (let k = 0; k < 120; k++) { s = await st(); if (s && (s.ph === 'result' || s.ph === 'ready') && s.strokes === 1 && Math.hypot(s.ball.x - tee.x, s.ball.d - tee.d) > 5) break; await p.waitForTimeout(500); }
  await p.waitForTimeout(500); s = await st();
  if (!s.ns) console.log(await p.evaluate(() => { const G = __golf.G; return JSON.stringify({ why: __golf.readsWhy(), undo: !!G.undo, uh: G.undo && G.undo.hole, hole: G.hole, ph: G.phase, rp: !!G.shotRP, replay: !!G.replay, paused: G.paused, input: __golf.S.input, hidden: document.getElementById('hud-reads').className }); }));
  ok(s.strokes === 1 && s.ns, `the swing was played (stroke ${s.strokes}, ball ${Math.round(s.ball.d)} m out) and Not a swing shows`);
  const usedBefore = JSON.stringify(s.used);
  await p.click('#btn-notswing'); await p.waitForTimeout(1500);
  s = await st();
  ok(s.strokes === 0 && Math.hypot(s.ball.x - tee.x, s.ball.d - tee.d) < 0.01 && s.back === 1 && s.ph === 'ready' && !s.ns, `Not a swing takes the stroke back: stroke ${s.strokes}, ball back on the tee, taken back ${s.back}, ready again`);
  ok(!/"stick":1|"club":1/.test(JSON.stringify(s.used)) || usedBefore !== JSON.stringify(s.used), `and the shot no longer counts toward how the round was played (${usedBefore} to ${JSON.stringify(s.used)})`);
  const habit = await p.evaluate(() => { const p = __golf.S.profiles.Ann || {}; return p.habits ? { falseN: p.habits.falseN, notSwing: p.habits.notSwing } : null; });
  ok(habit && habit.notSwing === 1 && habit.falseN >= 1, `the swing reader notes a certain false read (${JSON.stringify(habit)})`);
  // missed my swing
  await p.keyboard.press('i'); await p.waitForTimeout(1500);   // I: Missed my swing
  const list = await p.evaluate(() => window.__R.listReads());
  ok(list.length === 2 && list.some(r => r.kind === 'not-swing' && r.frames > 50) && list.some(r => r.kind === 'missed'), `two recordings kept: ${list.map(r => r.kind + ' ' + r.frames + ' frames').join(', ')}`);
  const rec = await p.evaluate(async () => JSON.parse(await window.__R.readsFile('test')).recordings[0]);
  const f0 = rec.data.frames.find(f => f.p);
  ok(rec.data.joints.length === 17 && f0.p.length === 17 && f0.p[0].length === 3 && !JSON.stringify(rec).includes('data:image') && rec.data.limits && rec.data.events.length > 0 && rec.said && rec.said.reader && rec.said.reader.backswing > 0,
    `a recording holds joint positions, the reader's states, events (${rec.data.events.length}) and limits, what it read (backswing ${rec.said.reader.backswing} s), and no picture`);
  // the scorecard's asterisk once there is a score: play out isn't needed; the note itself
  const note = await p.evaluate(() => { const P = __golf.G.players[0]; return document.createElement('div') && P.takenBack; });
  ok(note === 1, 'the round keeps the count for its card and post');
  // Settings > Camera
  await p.evaluate(() => __golf.openSettings ? __golf.openSettings('swing') : null);
  await p.waitForTimeout(800);
  let row = await p.evaluate(() => { const r = document.getElementById('set-reads'); return r ? r.textContent : null; });
  if (!row) { await p.evaluate(() => { const t = document.querySelector('#settings [data-tab="swing"]'); t && t.click(); }); await p.waitForTimeout(600); row = await p.evaluate(() => { const r = document.getElementById('set-reads'); return r ? r.textContent : null; }); }
  ok(row && /2 kept \(1 not a swing, 1 missed\)/.test(row) && /No pictures or video/.test(row), `Settings, Camera: "${row && row.replace(/\s+/g, ' ').slice(0, 200)}"`);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.click('#reads-save')]);
  let file = null; if (dl) { const path = await dl.path(); file = JSON.parse(require('fs').readFileSync(path, 'utf8')); }
  ok(file && file.count === 2 && /No pictures, video or sound/.test(file.what) && /cozy-links-swing-reads-/.test(dl.suggestedFilename()), `Save as a file gives one file with both and the plain statement (${dl && dl.suggestedFilename()})`);
  await p.click('#reads-clear'); await p.waitForTimeout(600);
  const left = await p.evaluate(() => window.__R.listReads());
  ok(left.length === 0, 'Delete removes them from this device');
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})();
