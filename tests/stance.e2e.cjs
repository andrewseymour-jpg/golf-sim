// Stance aiming in the game: every shot starts straight at the target, whatever the body's angle to the camera when
// it first settles; turning from there moves the aim line (and the shot goes there), a hand raised to aim doesn't move it, putts ignore it, and the
// setting turns it off.
//   node tests/stance.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
  await ctx.addInitScript(() => {
    localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'camera', model: 'lite', quality: 0, flyover: false, players: ['Ann'], wind: 'off', sound: false, replay: false, putting: 'swing', readBall: false }));
    window.__trackerTest = { hold: true };
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/supabase/, r => r.abort());
  await p.goto('http://localhost:8123/?local=1&cpu=1&keepq=1&norender=1', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(1500);
  await p.evaluate(async () => { window.__S = await import('/tests/synth.mjs'); });
  // made-up frames fed at their own pace, then a moment for the game's 10-a-second stance check to catch up
  const feed = async (expr, wait = 1200) => { await p.evaluate(e => { const S = window.__S, tr = __golf.tracker(); window.__tt = S.play(eval(e), f => tr.feedFrameTest(f), { t0: window.__tt || 100 }); }, expr); };
  // live: frames fed in real time, so the 10-a-second stance check sees the address as it happens
  const live = (expr, secs) => p.evaluate(({ expr, secs }) => new Promise(res => { const S = window.__S, tr = __golf.tracker(), steps = eval(expr); let i = 0, u0 = performance.now(), tt = window.__tt || 100;
    const total = steps.reduce((a, s) => a + s.dur, 0);
    const iv = setInterval(() => { const u = (performance.now() - u0) / 1000; if (u >= total) { clearInterval(iv); window.__tt = tt + total + 0.1; res(); return; }
      let acc = 0, st = steps[0]; for (const s of steps) { if (u < acc + s.dur) { st = s; break; } acc += s.dur; } const f = S.body(st.at((u - acc) / st.dur, u - acc), 0.003); tr.feedFrameTest({ t: tt + u, ...f }); }, 1000 / 20); }), { expr, secs });
  const G = () => p.evaluate(() => ({ ph: __golf.G.phase, stance: __golf.G.stance || 0, sq: __golf.S.stanceSq, status: document.getElementById('hud-status').textContent, cond: document.getElementById('hud-cond').textContent, h: __golf.headingNow(), club: __golf.G.clubId }));
  await p.click('#btn-play'); await p.selectOption('#sel-holes', 'front');
  const ei = await p.evaluate(() => [...document.querySelectorAll('#course-list .course b')].findIndex(e => /Owl's Perch Pines/.test(e.textContent)));
  await p.click(`#course-list .course >> nth=${ei}`);
  await p.evaluate(() => document.querySelector('[data-how="webcam"]').click()); await p.waitForTimeout(2500);
  await p.evaluate(() => { if (document.getElementById('scr-check').classList.contains('on')) document.getElementById('check-start').click(); }); await p.waitForTimeout(1500);
  await feed('[S.standing(3)]');
  let s; for (let k = 0; k < 120; k++) { s = await G(); if (s.ph === 'ready') break; await p.waitForTimeout(500); }
  await p.waitForTimeout(600); s = await G();
  ok(s.ph === 'ready' && !/stand square/i.test(s.status) && Math.abs(s.stance) < 0.01, `no square to learn first; the line starts straight ("${s.status}", ${s.stance})`);
  const addr = '[S.still(2.6, S.arc(0), { aim: AIM })]';
  // (Dec 30, Andrew: "always seems to start far right of the target despite being square"): a player who settles
  // turned 20 degrees from what the camera sees as square still starts straight at the target
  await live('[{ ...S.standing(1.2), at: (u, x) => ({ ...S.standing(1.2).at(u, x), aim: -30 + 50 * u }) }]', 1.2);
  s = await G();
  ok(Math.abs(s.stance) < 0.01, `walking in, turning every way, leaves the line straight (${s.stance})`);
  await live(addr.replace('AIM', '20'), 2.6); await p.waitForTimeout(400);
  s = await G();
  ok(Math.abs(s.stance) < 0.01 && /Stance\s*straight/i.test(s.cond), `settled turned 20 degrees from the camera's square, the line still starts at the target (${s.stance}, "${(s.cond.match(/Stance[^A-Z]*/) || [''])[0]}")`);
  const h0 = s.h;
  // then turning from there moves it: 15 degrees more to the right
  await live(addr.replace('AIM', '35'), 2.6); await p.waitForTimeout(400);
  s = await G();
  const dh = (s.h - h0) * 180 / Math.PI;
  ok(s.stance > 6 && s.stance < 10 && Math.abs(dh - s.stance) < 0.3 && /Stance\d+° right/.test(s.cond), `turned 15 degrees right from there: the line moves ${dh.toFixed(1)} degrees right (stance ${s.stance}), shown as "${(s.cond.match(/Stance[^A-Z]*/) || [''])[0]}"`);
  await live(addr.replace('AIM', '10'), 2.6); await p.waitForTimeout(400);
  s = await G();
  ok(s.stance < -1.8 && s.stance > -5.5, `then 10 degrees left of where it started: ${s.stance} (left)`);
  await live(addr.replace('AIM', '22'), 2.6); await p.waitForTimeout(400);
  s = await G();
  ok(s.stance === 0, `back within a couple of degrees of the start reads as straight: ${s.stance}`);
  await live(addr.replace('AIM', '32'), 2.6); await p.waitForTimeout(300);
  const before = (await G()).stance;
  // a hand raised to aim, with the shoulders turned the other way: the stance aim doesn't move
  await live('[{ ...S.standing(0.6), at: (u, x) => ({ ...S.standing(0.6).at(u, x), aim: 32 }) }, { ...S.handAt("L", "out", 1.2), at: (u, x) => ({ ...S.handAt("L", "out", 1.2).at(u, x), aim: -20 }) }, { ...S.standing(0.6), at: (u, x) => ({ ...S.standing(0.6).at(u, x), aim: 32 }) }]', 2.4); await p.waitForTimeout(300);
  s = await G();
  ok(Math.abs(s.stance - before) < 0.01 && before > 4, `a hand raised to aim (shoulders turned) leaves it (${before} to ${s.stance})`);
  // the shot goes where the line points
  const pre = await p.evaluate(() => ({ b: { ...__golf.G.ball }, h: __golf.headingNow(), st: __golf.G.stance }));
  await p.evaluate(() => { window.__golfFast = 8; });
  await feed('S.swingSeq({ speed: 1.0 }).map(st => ({ ...st, at: (u, x) => ({ ...st.at(u, x), aim: 32 }) }))');
  for (let k = 0; k < 120; k++) { s = await G(); if (s.ph === 'result' || (s.ph === 'ready' && k > 4)) break; await p.waitForTimeout(500); }
  const land = await p.evaluate(() => __golf.lastLand);
  const dirTo = land ? Math.atan2(land.x - pre.b.x, -land.z - pre.b.d) : 0, dT = Math.abs(dirTo - pre.h) * 180 / Math.PI, dS = Math.abs(dirTo - (pre.h - pre.st * Math.PI / 180)) * 180 / Math.PI;
  ok(land && dT < dS && dT < 4, `the shot goes where the turned line points (${dT.toFixed(1)} degrees off it, ${dS.toFixed(1)} off the straight one)`);
  // the next shot starts straight again, however the body is turned when it settles
  for (let k = 0; k < 60; k++) { s = await G(); if (s.ph === 'ready') break; await p.waitForTimeout(500); }
  await live('[S.standing(0.8)]', 0.8); await live(addr.replace('AIM', '-12'), 2.6); await p.waitForTimeout(400);
  s = await G();
  ok(s.ph === 'ready' && Math.abs(s.stance) < 0.01, `the next shot starts straight again, set up turned 12 degrees the other way (${s.stance})`);
  // putts ignore it
  await p.evaluate(() => { const G = __golf.G; G.clubId = 'P'; G.stance = 7; });
  const hp = await p.evaluate(() => { const G = __golf.G, a = __golf.headingNow(); G.stance = 0; const b = __golf.headingNow(); G.clubId = 'D'; return Math.abs(a - b); });
  ok(hp < 1e-9, 'with the putter the stance is left out');
  // Stance sensitivity on High is the quicker setting it had before (Andrew, Dec 30: Normal "a little too sensitive")
  await p.evaluate(() => { __golf.S.stanceSens = 'high'; });
  await live(addr.replace('AIM', '3'), 2.6); await p.waitForTimeout(400);
  s = await G();
  ok(s.stance > 12 && s.stance < 15.5, `on High, turned 15 degrees aims ${s.stance} as before`);
  await p.evaluate(() => { __golf.S.stanceSens = 'normal'; });
  // the setting turns it off
  await p.evaluate(() => { __golf.S.stanceAim = false; __golf.G.stance = 0; });
  await live(addr.replace('AIM', '15'), 2.6); await p.waitForTimeout(300);
  s = await G();
  ok(s.stance === 0, `with Stance aiming off, a turned stance changes nothing (${s.stance})`);
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})();
