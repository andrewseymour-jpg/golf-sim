// Setting up a round as a first-time player: "How will you be playing?" after picking a course, and only the setup
// that way needs. Counts the presses for each way. Covers: keyboard; this computer's camera (a quick check that it
// sees you, then it starts by itself); the phone as the camera (the big screen's QR code opens the game on the phone
// already linked as the camera; both screens say when linked; the round starts by itself once the phone sees you);
// the link dropping in the middle of a round (it says so, and the phone opened again links back with the round
// kept); a phone opened first ("Use this phone as the camera"); what the screen says when the link server can't be
// reached or turns the room down; the last way offered first next time; and Player setup (profiles, who's playing).
// Two tabs here stand in for the big screen and the phone (linked between tabs); made-up body tracking only.
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = 'http://localhost:8123/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SHOTS = process.env.SHOTS || '/tmp/setup-shots';
require('fs').mkdirSync(SHOTS, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const errs = [];
  const newCtx = (o = {}) => b.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'], ...o });
  const open = async (ctx, q, name, set) => {
    const p = await ctx.newPage(); p.setDefaultTimeout(60000);
    p.on('pageerror', e => errs.push(name + ': ' + e.message));
    await p.addInitScript(s => { if (s && !sessionStorage.getItem('seeded')) { localStorage.setItem('homelinks_v1', JSON.stringify(s)); sessionStorage.setItem('seeded', '1'); } window.__trackerTest = { hold: true }; }, set || null);
    await p.goto(URL + q, { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(1500); return p;
  };
  const on = p => p.evaluate(() => [...document.querySelectorAll('.screen.on')].map(e => e.id).join(',') || 'playing');
  const press = async (p, sel, count) => { await p.evaluate(s => { const el = document.querySelector(s); if (!el) throw new Error('no ' + s); el.click(); }, sel); count.n++; await p.waitForTimeout(350); };
  const until = async (p, fn, arg, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.evaluate(fn, arg)) return true; await p.waitForTimeout(250); } return false; };
  const phase = p => p.evaluate(() => __golf.G && __golf.G.phase);
  const synth = p => p.evaluate(async () => { const S = await import('/tests/synth.mjs'); window.__S = S; window.__feed = (seq, t0) => { const tr = __golf.tracker(); return S.play(seq, f => tr.feedFrameTest({ ...f, draw: true }), { t0: t0 ?? performance.now() / 1000 }); }; });
  // stand in view for a few seconds (frames timed to the page's clock, as the tracker reads them)
  const standInView = (p, sec = 4) => p.evaluate(sec => new Promise(res => { const S = window.__S, tr = __golf.tracker(), t1 = performance.now() + sec * 1000; const tick = () => { tr.feedFrameTest({ t: performance.now() / 1000, ...S.body({ hands: S.arc(0) }) }); if (performance.now() < t1) setTimeout(tick, 60); else res(); }; tick(); }), sec);
  const pick = async (p, name, count) => { await press(p, '#btn-play', count); await p.waitForTimeout(500); const i = await p.evaluate(n => [...document.querySelectorAll('#course-list .course b')].findIndex(e => e.textContent.includes(n)), name); await press(p, `#course-list .course:nth-of-type(1)`, { n: 0 }); void i; };
  const pickCourse = async (p, name, count) => {
    await press(p, '#btn-play', count); await p.waitForTimeout(600);
    await p.evaluate(n => { const c = [...document.querySelectorAll('#course-list .course')].find(e => e.querySelector('b') && e.querySelector('b').textContent.includes(n)); c.click(); }, name); count.n++; await p.waitForTimeout(500);
  };
  void pick;

  // ---- 1. keyboard ----
  { const ctx = await newCtx(); const p = await open(ctx, '?local=1&keepq=1&cpu=1', 'keys'); const c = { n: 0 };
    ok(await on(p) === 'scr-menu', 'a first visit opens on the menu, with no "what is this device" question first');
    ok(await p.evaluate(() => !!document.getElementById('btn-players') && getComputedStyle(document.getElementById('btn-players')).display !== 'none'), 'the menu has Player setup');
    ok(await p.evaluate(() => document.getElementById('btn-setup').classList.contains('hidden') && document.getElementById('btn-input').classList.contains('hidden')), 'no Camera setup or Controls buttons on the menu');
    await p.screenshot({ path: SHOTS + '/menu.png' });
    await pickCourse(p, "Owl's Perch", c);
    ok(await on(p) === 'scr-how', 'picking a course asks "How will you be playing?"');
    const cards = await p.evaluate(() => [...document.querySelectorAll('#how-cards [data-how]')].map(e => e.dataset.how));
    ok(cards.join() === 'webcam,phone,keys', `three ways on a computer: ${cards.join(', ')}`);
    await p.screenshot({ path: SHOTS + '/how.png' });
    await press(p, '[data-how="keys"]', c);
    ok(await until(p, () => __golf.G && (__golf.G.phase === 'intro' || __golf.G.phase === 'ready')), `keyboard: the round starts after ${c.n} presses`);
    console.log('  presses, keyboard: ' + c.n);
    // next time: keyboard first, marked Last time
    await p.evaluate(() => __golf.quit()); await p.waitForTimeout(500);
    await pickCourse(p, 'Snow Globe', { n: 0 });
    const first = await p.evaluate(() => { const e = document.querySelector('#how-cards [data-how]'); return e.dataset.how + ':' + e.classList.contains('last') + ':' + /Last time/.test(e.textContent); });
    ok(first === 'keys:true:true', `the last way is offered first next time, marked "Last time" (${first})`);
    await ctx.close();
  }

  // ---- 2. this computer's camera ----
  { const ctx = await newCtx(); const p = await open(ctx, '?local=1&keepq=1&cpu=1', 'webcam'); const c = { n: 0 };
    await pickCourse(p, "Owl's Perch", c);
    await press(p, '[data-how="webcam"]', c);
    ok(await on(p) === 'scr-check', 'the camera way shows the quick camera check');
    ok(await until(p, () => __golf.tracker() && __golf.tracker().running, null, 30000), 'the camera starts');
    ok(await p.evaluate(() => !!document.querySelector('#check-swing [data-impl]')), 'it asks once what you are swinging');
    ok(await p.evaluate(() => !document.getElementById('check-calib').classList.contains('hidden')), 'calibration is offered, as it hasn\'t been done');
    await press(p, '#check-swing [data-impl="stick"]', c);
    await synth(p);
    const standing = standInView(p, 6);
    ok(await until(p, () => /Starting in/.test(document.getElementById('check-go').textContent), null, 6000), 'once it sees you head to feet, it counts down by itself');
    await p.screenshot({ path: SHOTS + '/check.png' });
    ok(await until(p, () => __golf.G && (__golf.G.phase === 'intro' || __golf.G.phase === 'ready'), null, 8000), `camera: the round starts by itself after ${c.n} presses`);
    await standing;
    console.log('  presses, this computer\'s camera: ' + c.n + ' (the first time; what you swing is asked once)');
    ok(await p.evaluate(() => __golf.S.profiles['Player 1'].implement === 'stick'), 'what you swing is kept on the player');
    await ctx.close();
  }

  // ---- 3. the phone as the camera, by its QR code; the link drops and comes back ----
  { const ctx = await newCtx(); const scr = await open(ctx, '?local=1&keepq=1&cpu=1', 'screen', { flyover: false, wind: 'off', sound: false, replay: false, readBall: false, model: 'lite', quality: 0 }); const c = { n: 0 };
    await pickCourse(scr, "Owl's Perch", c);
    await press(scr, '[data-how="phone"]', c);
    ok(await on(scr) === 'scr-pair', 'the phone way shows the QR code and room code');
    const code = await scr.evaluate(() => document.getElementById('pair-code').textContent);
    const qrDark = await scr.evaluate(() => { const g = document.getElementById('pair-qr').getContext('2d'); const d = g.getImageData(0, 0, 360, 360).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 60) n++; return n; });
    ok(/^[A-Z]{4}$/.test(code) && qrDark > 8000, `a room code (${code}) and a QR code drawn in the page (${qrDark} dark pixels)`);
    const url = await scr.evaluate(c => { const u = new URL(location.href); u.search = ''; u.searchParams.set('cam', c); u.searchParams.set('local', '1'); return u.toString(); }, code);
    await scr.screenshot({ path: SHOTS + '/pair.png' });
    // the phone opens the code's link: nothing to press on it
    const ph = await open(ctx, url.replace(URL, '').replace(/^\//, '') + '&cpu=1&keepq=1', 'phone', { model: 'lite', quality: 0, sound: false });
    ok(await on(ph) === 'scr-phone', 'the phone opens straight into being the camera');
    ok(await until(ph, () => /Linked to the big screen/.test(document.getElementById('phone-link').textContent), null, 15000), 'the phone says it is linked');
    ok(await until(scr, () => /Phone linked/.test(document.getElementById('pair-status').textContent) || document.getElementById('scr-check').classList.contains('on'), null, 15000), 'the big screen says the phone is linked');
    ok(await until(scr, () => document.getElementById('scr-check').classList.contains('on'), null, 8000), 'and goes on by itself to the check');
    ok(await ph.evaluate(() => !location.search.includes('cam=')), 'the phone\'s address loses the code, so a reload stays linked');
    await ph.screenshot({ path: SHOTS + '/phone-linked.png' });
    await press(scr, '#check-swing [data-impl="club"]', c);
    await synth(ph); await ph.bringToFront();
    const st = standInView(ph, 7);
    ok(await until(scr, () => /Starting in/.test(document.getElementById('check-go').textContent), null, 6000), 'the big screen sees what the phone sees, and counts down');
    await scr.screenshot({ path: SHOTS + '/check-phone.png' });
    ok(await until(scr, () => __golf.G && (__golf.G.phase === 'intro' || __golf.G.phase === 'ready'), null, 8000), `phone and screen: the round starts by itself after ${c.n} presses on the big screen and none on the phone`);
    await st;
    console.log(`  presses, phone as the camera: ${c.n} on the big screen, 0 on the phone (it opens the QR code's link and allows the camera)`);
    await scr.bringToFront();
    for (let k = 0; k < 40 && (await phase(scr)) !== 'ready'; k++) { if ((await phase(scr)) === 'intro') await scr.evaluate(() => __golf.skip()); await scr.waitForTimeout(400); }
    const before = await scr.evaluate(() => ({ hole: __golf.G.hole, strokes: __golf.G.strokes, ball: JSON.stringify(__golf.G.ball) }));
    // the phone goes away (closed, locked or out of signal)
    await ph.close();
    ok(await until(scr, () => !document.getElementById('link-lost').classList.contains('hidden'), null, 25000), 'mid-round, the big screen says the phone camera dropped out, with the code to link it again');
    await scr.screenshot({ path: SHOTS + '/link-lost.png' });
    // (the two tabs share this browser's storage; a real phone keeps its own, which says it is the camera for this room)
    const ph2 = await open(ctx, '?local=1&cpu=1&keepq=1', 'phone again', { device: 'camera', input: 'camera', room: code, model: 'lite', quality: 0, sound: false });
    ok(await on(ph2) === 'scr-phone', 'opening the game on the phone again goes straight back to being the camera');
    ok(await until(scr, () => document.getElementById('link-lost').classList.contains('hidden'), null, 15000), 'the big screen links again and the message goes');
    const after = await scr.evaluate(() => ({ hole: __golf.G.hole, strokes: __golf.G.strokes, ball: JSON.stringify(__golf.G.ball) }));
    ok(JSON.stringify(after) === JSON.stringify(before), 'the round is kept as it was');
    // the phone stops being the camera with one button
    await ph2.evaluate(() => document.getElementById('phone-stop').click()); await ph2.waitForTimeout(500);
    ok(await on(ph2) === 'scr-menu' && await ph2.evaluate(() => __golf.S.device === 'solo'), 'Stop being the camera takes the phone back to the menu');
    await ctx.close();
  }

  // ---- 4. a phone opened first ----
  { const ctx = await newCtx({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); const p = await open(ctx, '?local=1&keepq=1&cpu=1', 'phone first'); const c = { n: 0 };
    ok(await p.evaluate(() => !document.getElementById('btn-be-camera').classList.contains('hidden')), 'a phone\'s menu has "Use this phone as the camera"');
    await p.screenshot({ path: SHOTS + '/phone-menu.png' });
    await press(p, '#btn-be-camera', c);
    ok(await on(p) === 'scr-phone' && await p.evaluate(() => !!document.getElementById('phone-code')), 'one press makes it the camera, with the room code box and how to scan');
    await p.screenshot({ path: SHOTS + '/phone-join.png' });
    await p.evaluate(() => document.getElementById('phone-stop').click()); await p.waitForTimeout(400);
    await pickCourse(p, "Owl's Perch", { n: 0 });
    const cards = await p.evaluate(() => [...document.querySelectorAll('#how-cards [data-how]')].map(e => e.dataset.how));
    ok(cards.join() === 'touch,phonecam', `on a phone, the ways are tapping or the phone's own camera (${cards.join(', ')})`);
    await p.screenshot({ path: SHOTS + '/phone-how.png' });
    await ctx.close();
  }

  // ---- 5. what the screen says when the link server can't be reached, or turns the room down ----
  { const ctx = await newCtx(); const p0 = await ctx.newPage(); p0.setDefaultTimeout(60000);
    await p0.routeWebSocket(/supabase/, ws => { ws.onMessage(m => { const x = JSON.parse(m); if (x.event === 'phx_join') ws.send(JSON.stringify({ topic: x.topic, event: 'phx_reply', ref: x.ref, payload: { status: 'error', response: { reason: 'Unauthorized: private channels only' } } })); }); });
    await p0.addInitScript(() => { window.__trackerTest = { hold: true }; });
    await p0.goto(URL + '?keepq=1&cpu=1', { waitUntil: 'domcontentloaded' }); await p0.waitForTimeout(1500);
    await pickCourse(p0, "Owl's Perch", { n: 0 }); await press(p0, '[data-how="phone"]', { n: 0 });
    ok(await until(p0, () => /public channels/.test(document.getElementById('pair-status').textContent), null, 10000), 'a room turned down by the server says to allow public channels in Supabase\'s Realtime settings');
    await p0.screenshot({ path: SHOTS + '/pair-refused.png' });
    await p0.close();
    const p1 = await ctx.newPage(); p1.setDefaultTimeout(60000);
    await p1.routeWebSocket(/supabase/, ws => { setTimeout(() => ws.close(), 200); });
    await p1.addInitScript(() => { window.__trackerTest = { hold: true }; });
    await p1.goto(URL + '?keepq=1&cpu=1', { waitUntil: 'domcontentloaded' }); await p1.waitForTimeout(1500);
    await pickCourse(p1, "Owl's Perch", { n: 0 }); await press(p1, '[data-how="phone"]', { n: 0 });
    ok(await until(p1, () => /can't reach the link server/.test(document.getElementById('pair-status').textContent), null, 16000), 'a link server that can\'t be reached says what to check (online, paused project, Realtime on)');
    await ctx.close();
  }

  // ---- 6. player setup: profiles, who's playing ----
  { const ctx = await newCtx(); const p = await open(ctx, '?local=1&keepq=1&cpu=1', 'players', { players: ['Andrew'], hand: 'left', assist: 'high', units: 'm', profiles: { Andrew: { driverMph: 95, factor: 6.2, puttFactor: 1.7, autoCal: false, calSwings: [], history: {}, cal: { club: { factor: 6.2, at: Date.now() } }, implement: 'club', heightCm: 180 } } });
    await press(p, '#btn-players', { n: 0 });
    ok(await on(p) === 'scr-players', 'Player setup opens from the menu');
    const line = await p.evaluate(() => document.querySelector('.player-card span').textContent);
    ok(/Left-handed/.test(line) && /180 cm/.test(line) && /calibrated/.test(line), `existing players keep this device's hand and units, and their calibration (${line})`);
    await p.screenshot({ path: SHOTS + '/players.png' });
    await press(p, '#pl-add', { n: 0 });
    await p.evaluate(() => { const i = document.getElementById('pe-name'); i.value = 'Sam'; i.dispatchEvent(new Event('change')); });
    await p.evaluate(() => document.querySelector('[data-pk="hand"][data-pv="right"]').click());
    await p.evaluate(() => document.querySelector('[data-pk="assist"][data-pv="low"]').click());
    await p.screenshot({ path: SHOTS + '/player-edit.png' });
    const prof = await p.evaluate(() => { const s = __golf.S; return { names: Object.keys(s.profiles), players: s.players, sam: s.profiles.Sam && [s.profiles.Sam.hand, s.profiles.Sam.assist], andrew: [s.profiles.Andrew.hand, s.profiles.Andrew.assist] }; });
    ok(prof.names.join() === 'Andrew,Sam' && prof.sam.join() === 'right,low' && prof.andrew.join() === 'left,high', `each player keeps their own hand and shot help (${JSON.stringify(prof)})`);
    await p.evaluate(() => document.querySelector('#scr-players .back').click()); await p.waitForTimeout(300);
    await pickCourse(p, "Owl's Perch", { n: 0 });
    const who = await p.evaluate(() => [...document.querySelectorAll('#how-who [data-who]')].map(e => e.dataset.who + (e.classList.contains('on') ? '*' : '')).join());
    ok(who === 'Andrew*,Sam*', `with two players set up, it asks who's playing (${who})`);
    await p.evaluate(() => document.querySelector('#how-who [data-who="Sam"]').click()); await p.waitForTimeout(200);
    await p.screenshot({ path: SHOTS + '/how-who.png' });
    await press(p, '[data-how="keys"]', { n: 0 });
    ok(await until(p, () => __golf.G && __golf.G.players.map(x => x.name).join() === 'Andrew'), 'only the players picked play');
    await ctx.close();
  }

  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close();
  console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})();
