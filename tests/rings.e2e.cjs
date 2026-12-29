// Hand-control rings: the fill is drawn on every screen frame, not only when a camera reading comes in. Made-up
// frames are fed at about 12 readings a second in real time (a slow camera); the ring's fill is sampled every
// screen frame. Checks: it rises smoothly (many small steps, never back down while the hand stays), reaches full
// about when the spot fires, eases down when the hand goes, aim steps refill from empty, the draw/fade pill shows,
// and the rings are gone from the main menu after quitting.
//   node tests/rings.e2e.cjs        (needs the game served at http://localhost:8123/)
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
  await p.click('#btn-play'); await p.selectOption('#sel-holes', 'front');
  const ei = await p.evaluate(() => [...document.querySelectorAll('#course-list .course b')].findIndex(e => /Owl's Perch Pines/.test(e.textContent)));
  await p.click(`#course-list .course >> nth=${ei}`);
  await p.evaluate(() => document.querySelector('[data-how="webcam"]').click()); await p.waitForTimeout(2500);
  await p.evaluate(() => { const b = document.getElementById('check-start'); if (document.getElementById('scr-check').classList.contains('on')) b.click(); }); await p.waitForTimeout(1500);
  await p.evaluate(() => { const S = window.__S, tr = __golf.tracker(); window.__tt = S.play([S.standing(4)], f => tr.feedFrameTest(f), { t0: 100 }); window.__golfFast = 6; });
  // feed a step in real time, at `hz` readings a second, while sampling one ring's fill every screen frame
  const live = (step, ring, secs, hz = 12) => p.evaluate(({ step, ring, secs, hz }) => new Promise(res => {
    const S = window.__S, tr = __golf.tracker(), st = eval(step), el = document.querySelector(`#hud-zones [data-z="${ring}"]`);
    const out = [], t0 = performance.now(); let tt = window.__tt || 100, fed = 0;
    const iv = setInterval(() => { const u = (performance.now() - t0) / 1000; if (u > st.dur) return;
      const f = S.body(st.at(u / st.dur, u), 0.003); tr.feedFrameTest({ t: tt + u, ...f }); fed++; }, 1000 / hz);
    const frame = () => { const u = (performance.now() - t0) / 1000; out.push([+u.toFixed(3), +(getComputedStyle(el).getPropertyValue('--k') || 0), __golf.G ? __golf.G.aim : 0]);
      if (u < secs) requestAnimationFrame(frame); else { clearInterval(iv); window.__tt = tt + secs + 0.5; res({ out, fed }); } };
    requestAnimationFrame(frame);
  }), { step, ring, secs, hz });
  let s; for (let k = 0; k < 120; k++) { s = await p.evaluate(() => __golf.G && __golf.G.phase); if (s === 'ready') break; if (s === 'intro') await p.evaluate(() => window.__view && 0); await p.waitForTimeout(500); }
  if (s !== 'ready') { await p.screenshot({ path: '/tmp/gl/rings0.png' }); console.log(await p.evaluate(() => [...document.querySelectorAll('.screen.on, .overlay:not(.hidden)')].map(e => e.id).join(','))); }
  ok(s === 'ready', `first shot ready (${s})`);
  // the hand straight up (spin): one fill, then full
  const top = await live('S.handAt("L", "top", 1.2)', 'top', 1.2);
  const rise = top.out.filter(r => r[0] < 0.7).map(r => r[1]);
  const steps = new Set(rise.map(v => v.toFixed(3))).size, back = rise.some((v, i) => i && v < rise[i - 1] - 0.001);
  const fullAt = (top.out.find(r => r[1] >= 0.99) || [99])[0];
  // (in this test browser the screen frames come slowly while readings are fed; the ring should move on every one)
  const rising = top.out.filter(r => r[1] > 0.01 && r[1] < 0.99).length;
  ok(steps - 1 >= rising * 0.6 && rising >= 5 && !back, `the ring moves on nearly every screen frame while it fills (${steps - 1} changes in ${rising} frames), never going back`);
  ok(fullAt > 0.6 && fullAt < 1.05, `it is full when the spot fires (at ${fullAt} s; the hold is 0.75 s)`);
  // the hand taken away: eases down, not a snap
  const down = await live('S.standing(0.8)', 'top', 0.8);
  const mid = down.out.filter(r => r[1] > 0.05 && r[1] < 0.95).length;
  ok(mid >= 4 && down.out[down.out.length - 1][1] === 0, `with the hand gone it eases down (${mid} frames between full and empty), then empty`);
  // aim left held: each step refills from empty
  const aim = await live('S.handAt("L", "out", 2.4)', 'outL', 2.4);
  let refills = 0; aim.out.forEach((r, i) => { if (i && r[1] < aim.out[i - 1][1] - 0.5) refills++; });
  const aims = new Set(aim.out.map(r => r[2].toFixed(3))).size - 1;
  ok(refills >= 2 && aims >= 3, `holding aim left, each of ${aims} steps refills the ring (${refills} refills)`);
  // the shape pill between the draw and fade spots
  await p.evaluate(() => { const S = window.__S, tr = __golf.tracker(); window.__tt = S.play([S.standing(0.6), S.handAt('R', 'high', 1.6), S.standing(0.6)], f => tr.feedFrameTest(f), { t0: window.__tt }); });
  await p.waitForTimeout(800);
  const pill = await p.evaluate(() => { const v = document.querySelector('#hud-zones .zv'), r = v.getBoundingClientRect(); return { t: v.textContent, on: !v.classList.contains('hidden'), r: [r.left, r.top, r.width, r.height], cond: document.getElementById('hud-cond').textContent }; });
  ok(pill.on && /^Draw 10%$/.test(pill.t) && /Draw 10%/.test(pill.cond), `the shape shows between the spots and in the shot info: "${pill.t}" (${pill.cond})`);
  await p.screenshot({ path: '/tmp/gl/rings.png' });
  // quit to the menu: no rings left over it
  await p.evaluate(() => __golf.quit());
  await p.waitForTimeout(1500);
  const left = await p.evaluate(() => ({ g: !!__golf.G, hidden: document.getElementById('hud-zones').classList.contains('hidden'), menu: document.getElementById('scr-menu') && document.getElementById('scr-menu').classList.contains('on') }));
  ok(!left.g && left.hidden, `after quitting, no control rings over the menu (rings hidden ${left.hidden}, menu ${left.menu})`);
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})();
