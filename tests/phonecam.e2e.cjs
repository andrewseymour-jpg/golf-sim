// Phone as the camera, the game on the big screen (two tabs here, linked between tabs; on the real site over
// Supabase Realtime): a hand held up in front of the phone aims and curves the shot on the big screen, the spot's
// ring fills on the big screen while the hand is held, the phone's picture gets the same spots and labels, a swing
// seen by the phone is played on the big screen, and the scorecard counts down by itself once a phone is linked.
// Made-up body tracking only (fed into the phone's tracker); not a real phone.
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
  const errs = [];
  const open = async (set, name) => {
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(name + ': ' + e.message)); await p.route(/supabase/, r => r.abort());
    await p.addInitScript(s => { localStorage.setItem('homelinks_v1', JSON.stringify(s)); window.__trackerTest = { hold: true }; }, set);
    await p.goto('http://localhost:8123/?local=1&cpu=1&keepq=1', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(1500); return p;
  };
  const base = { input: 'camera', model: 'lite', quality: 0, flyover: false, players: ['Ann'], wind: 'off', sound: false, replay: false, readBall: false, room: 'HFTZ' };
  const scr = await open({ ...base, device: 'screen' }, 'screen');
  const ph = await open({ ...base, device: 'camera' }, 'phone');
  await ph.evaluate(async () => { const S = await import('/tests/synth.mjs'); window.__S = S; window.__tt = 100; window.__feed = seq => { const tr = __golf.tracker(); window.__tt = S.play(seq, f => tr.feedFrameTest({ ...f, draw: true }), { t0: window.__tt }); }; });
  const feed = expr => ph.evaluate(e => { const S = window.__S; window.__feed(eval(e)); }, expr);
  for (let k = 0; k < 40 && !(await scr.evaluate(() => __golf.handsFree())); k++) await scr.waitForTimeout(500);
  ok(await scr.evaluate(() => __golf.handsFree()), 'the big screen knows a phone camera is linked');
  await scr.bringToFront(); await scr.evaluate(() => { __golf.startRound(__golf.COURSES.find(c => c.id === 'eaglecrest'), 'front'); window.__golfFast = 6; });
  for (let k = 0; k < 120 && (await scr.evaluate(() => __golf.G && __golf.G.phase)) !== 'ready'; k++) { await scr.waitForTimeout(500); if ((await scr.evaluate(() => __golf.G && __golf.G.phase)) === 'intro') await scr.evaluate(() => __golf.skip()); }
  await scr.waitForTimeout(1200);
  // the phone draws the big screen's spots on its own picture
  const phLabels = await ph.evaluate(() => JSON.stringify(window.__golf && __golf.tracker() && true));
  await feed('[S.standing(1.2), S.handAt("L", "out", 0.5)]');
  await scr.waitForTimeout(400);
  const mid = await scr.evaluate(() => { const el = document.querySelector('#hud-zones [data-z="outL"]'); return { on: el.classList.contains('on'), k: +getComputedStyle(el).getPropertyValue('--k') || +el.style.getPropertyValue('--k'), shown: !document.getElementById('hud-zones').classList.contains('hidden') }; });
  ok(mid.shown && mid.on && mid.k > 0, `the ring fills on the big screen while the hand is held (${JSON.stringify(mid)})`);
  await feed('[S.handAt("L", "out", 0.6), S.standing(0.6)]'); await scr.waitForTimeout(600);
  const a = await scr.evaluate(() => __golf.G.aim);
  await feed('[S.handAt("R", "high", 1.0), S.standing(0.6)]'); await scr.waitForTimeout(600);
  const bend = await scr.evaluate(() => __golf.G.bend);
  ok(a < 0 && bend === -0.05, `a hand held up in front of the phone aims left (${a.toFixed(2)}) and fades it one 5% step (${bend}) on the big screen`);
  const phonePic = await ph.evaluate(() => { const c = document.getElementById('phone-cam'); const g = c.getContext('2d'); const d = g.getImageData(0, 0, c.width, c.height).data; let y = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 240 && d[i + 1] > 200 && d[i + 2] < 120 && d[i + 3] > 200) y++; return { w: c.width, yellow: y }; });
  await ph.screenshot({ path: '/tmp/phonecam-phone.png' });
  ok(phonePic.yellow > 30, `the phone's picture shows the spots (${phonePic.yellow} yellow pixels)`);
  // a swing in front of the phone is played on the big screen
  const s0 = await scr.evaluate(() => __golf.G.strokes);
  await feed('S.swingSeq()'); await scr.waitForTimeout(1500);
  const s1 = await scr.evaluate(() => ({ strokes: __golf.G.strokes, ph: __golf.G.phase }));
  ok(s1.strokes === s0 + 1, `a swing seen by the phone is played on the big screen (${s0} to ${s1.strokes}, ${s1.ph})`);
  // Not a swing on the big screen: the stroke comes back, and the recording comes from the phone's reader
  await scr.evaluate(async () => { window.__R = await import('/js/reads.js'); await window.__R.clearReads(); });
  for (let k = 0; k < 60; k++) { const ph0 = await scr.evaluate(() => __golf.G.phase); if (ph0 === 'result' || ph0 === 'ready') break; await scr.waitForTimeout(500); }
  await scr.waitForTimeout(600);
  const can = await scr.evaluate(() => __golf.readsWhy().can);
  await scr.evaluate(() => __golf.notASwing()); await scr.waitForTimeout(2500);
  const nb = await scr.evaluate(async () => ({ strokes: __golf.G.strokes, reads: await window.__R.listReads() }));
  ok(can && nb.strokes === s0 && nb.reads.length === 1 && nb.reads[0].frames > 30, `Not a swing on the big screen takes it back (${s1.strokes} to ${nb.strokes}) and keeps the phone's recording (${nb.reads.map(r => r.kind + ' ' + r.frames + ' frames').join(', ')})`);
  // stance aiming through the phone: square once, then a turned stance moves the big screen's line
  await scr.evaluate(() => { __golf.S.stanceSq = {}; });
  await feed('[S.standing(0.6), S.still(2.6, S.arc(0), { aim: 0 })]'); await scr.waitForTimeout(2200);
  const sq = await scr.evaluate(() => __golf.S.stanceSq);
  await feed('[S.standing(0.6), S.still(2.6, S.arc(0), { aim: 15 })]'); let stLog = []; for (let k = 0; k < 16; k++) { await scr.waitForTimeout(250); const v = await scr.evaluate(() => __golf.G.stance || 0); stLog.push(v); if (v > 13) break; }
  const stc = await scr.evaluate(() => __golf.G.stance || 0);
  ok(sq && (sq['face-on:phone'] != null || Object.keys(sq).some(k => k.startsWith('face-on:phone'))) && stc > 10, `stance aiming works through the phone: square learned (${JSON.stringify(sq)}), a 15 degree turn aims ${stc} right`);
  await feed('[S.standing(0.6)]');
  // the scorecard counts down by itself with a phone linked
  await scr.evaluate(() => __golf.showCard(false)); await scr.waitForTimeout(1200);
  const card = await scr.evaluate(() => ({ auto: !!__golf.autoNext, text: document.getElementById('sc-next').textContent }));
  ok(card.auto && /in \d+/.test(card.text), `the scorecard counts down to the next hole ("${card.text}")`);
  await scr.screenshot({ path: '/tmp/phonecam-screen.png' });
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close();
  console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})();
