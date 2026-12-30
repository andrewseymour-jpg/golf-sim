// The ready sound: with the camera reading the swing, a soft chime when the game shows "Ready" (set over the ball for a second; you're
// still at address), then a calm pulse for as long as it stays ready. A waggle or a moment of lost tracking doesn't
// stop it or chime again; the backswing fades it at once and the swing ends it; the next shot chimes again; "Chime
// only" plays no pulse and "Off" plays nothing. Also with the phone as the camera (the sound on the big screen).
// Made-up body tracking, fed in real time.
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const BASE = { how: 'webcam', input: 'camera', device: 'solo', model: 'lite', quality: 0, flyover: false, players: ['Ann'], wind: 'off', replay: false, readBall: false, holeReplay: false,
  profiles: { Ann: { driverMph: 93, factor: 6.2, puttFactor: 1.7, autoCal: false, calSwings: [], history: {}, implement: 'club', cal: { club: { factor: 6.2, at: 1 } }, own: 1, hand: 'right', assist: 'medium', units: 'yd' } } };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
  const errs = [];
  const open = async (set, name) => {
    const p = await ctx.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', e => errs.push(name + ': ' + e.message)); await p.route(/supabase/, r => r.abort());
    await p.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('homelinks_v1', JSON.stringify(s)); sessionStorage.setItem('seeded', '1'); } window.__trackerTest = { hold: true }; }, set);
    await p.goto('http://localhost:8123/?local=1&cpu=1&keepq=1', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(1500);
    // play made-up steps into the tracker as they happen, at 30 frames a second on the page's own clock
    await p.evaluate(async () => {
      const S = await import('/tests/synth.mjs'); window.__S = S;
      window.__live = (steps, lose) => new Promise(res => {
        // the page runs slowly here, so each tick catches up with every frame a 30 fps camera would have sent since
        const tr = __golf.tracker(); let i = 0, u = 0; const t0 = performance.now(); let tf = Math.max(t0 / 1000, (window.__lastT || 0) + 1 / 30);
        const tick = () => {
          const now = performance.now() / 1000;
          while (tf <= now) {
            while (i < steps.length && u >= steps[i].dur) { u -= steps[i].dur; i++; }
            if (i >= steps.length) { window.__lastT = tf; res(); return; }
            const f = S.body(steps[i].at(u / steps[i].dur, u), 0.004);
            if (lose && lose((tf * 1000) - t0)) { f.lm[15].visibility = 0.2; f.lm[16].visibility = 0.2; }
            tr.feedFrameTest({ t: tf, ...f, draw: true });
            u += 1 / 30; tf += 1 / 30;
          }
          window.__lastT = tf; setTimeout(tick, 20);
        };
        tick();
      });
    });
    return p;
  };
  const rs = p => p.evaluate(() => __golf.readyState());
  const live = (p, expr, lose) => p.evaluate(([e, l]) => { const S = window.__S; return window.__live(eval(e), l ? eval(l) : null); }, [expr, lose || null]);
  const toReady = async p => { for (let k = 0; k < 120; k++) { const ph = await p.evaluate(() => __golf.G && __golf.G.phase); if (ph === 'ready') return true; if (ph === 'intro') await p.evaluate(() => __golf.skip()); await p.waitForTimeout(400); } return false; };

  // ---- this computer's camera ----
  const p = await open(BASE, 'solo');
  await p.evaluate(() => { document.getElementById('btn-play').click(); });
  await p.waitForTimeout(600);
  await p.evaluate(() => [...document.querySelectorAll('#course-list .course')].find(e => /Owl's Perch Pines|Eagle Crest/.test(e.textContent)).click());
  await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('[data-how="webcam"]').click());
  for (let k = 0; k < 60 && !(await p.evaluate(() => __golf.tracker() && __golf.tracker().running)); k++) await p.waitForTimeout(500);
  // stand in view until the camera check has seen you and started the round
  for (let k = 0; k < 12 && !(await p.evaluate(() => !!__golf.G)); k++) await live(p, '[S.standing(2)]');
  ok(await toReady(p), 'the round starts and the first shot is ready');
  const s0 = await rs(p);
  ok(!s0.pulsing, `standing up out of the stance: no ready sound (${JSON.stringify(s0)})`);
  await live(p, '[S.standing(0.6), { dur: 5.0, at: () => ({ hands: S.arc(0) }) }]');
  if (process.env.DBG) console.log(await p.evaluate(() => JSON.stringify({ st: __golf.tracker().diag ? __golf.tracker().diag().state : null, det: __golf.tracker().state, dev: __golf.S.device, input: __golf.S.input, rs: __golf.S.readySound, cur: [...document.querySelectorAll('.screen.on')].map(e => e.id), ph: __golf.G.phase, run: __golf.tracker().running, status: document.getElementById('hud-status').textContent })));
  const s1 = await rs(p);
  ok(s1.chimes === s0.chimes + 1 && s1.pulsing && s1.level === 1, `settled at address: one chime, then the pulse (${JSON.stringify(s1)})`);
  await live(p, '[...S.waggleSeq(2).slice(1), { dur: 1.5, at: () => ({ hands: S.arc(0) }) }]');
  const s2 = await rs(p);
  ok(s2.chimes === s1.chimes && s2.pulsing && s2.level === 1, `two waggles don't stop it or chime again (${JSON.stringify(s2)})`);
  await live(p, '[{ dur: 2.5, at: () => ({ hands: S.arc(0) }) }]', 't => (t > 600 && t < 760) || (t > 1400 && t < 1500)');
  const s3 = await rs(p);
  ok(s3.chimes === s1.chimes && s3.pulsing, `the hands lost from view for a moment, twice: it carries on (${JSON.stringify(s3)})`);
  // the swing: faded as the backswing starts, over once the ball goes
  const swingP = live(p, 'S.swingSeq().slice(1)');
  let sawFade = false;
  for (let k = 0; k < 40; k++) { const st = await p.evaluate(() => ({ r: __golf.readyState(), ph: __golf.G.phase })); if (st.r.level === 0 || !st.r.pulsing) { sawFade = st.r.pulsing ? 'faded' : 'stopped'; break; } await p.waitForTimeout(50); }
  await swingP;
  const s4 = await rs(p);
  ok(!!sawFade && !s4.pulsing, `the backswing fades it out (${sawFade}) and after the swing it is silent (${JSON.stringify(s4)})`);
  ok(await p.evaluate(() => __golf.G.strokes) === 1, 'the swing was played');
  await p.evaluate(() => { window.__golfFast = 8; });
  ok(await toReady(p), 'the next shot is ready');
  await live(p, '[S.standing(0.8), { dur: 3.6, at: () => ({ hands: S.arc(0) }) }]');
  const s5 = await rs(p);
  ok(s5.chimes === s1.chimes + 1 && s5.pulsing, `the next shot chimes again and pulses (${JSON.stringify(s5)})`);
  await live(p, '[S.standing(1.6)]');
  const s6 = await rs(p);
  ok(!s6.pulsing, `stepping out of the stance stops it (${JSON.stringify(s6)})`);
  // chime only, then off
  await p.evaluate(() => { __golf.S.readySound = 'chime'; });
  await live(p, '[{ dur: 3.6, at: () => ({ hands: S.arc(0) }) }]');
  const s7 = await rs(p);
  ok(s7.chimes === s5.chimes + 1 && !s7.pulsing, `"Chime only": a chime and no pulse (${JSON.stringify(s7)})`);
  await live(p, '[S.standing(1.6)]');
  await p.evaluate(() => { __golf.S.readySound = 'off'; });
  await live(p, '[{ dur: 3.6, at: () => ({ hands: S.arc(0) }) }]');
  const s8 = await rs(p);
  ok(s8.chimes === s7.chimes && !s8.pulsing, `"Off": nothing (${JSON.stringify(s8)})`);
  // keyboard play: never
  await p.evaluate(() => { __golf.S.readySound = 'pulse'; __golf.S.input = 'keyboard'; });
  await live(p, '[S.standing(1.0), { dur: 3.6, at: () => ({ hands: S.arc(0) }) }]');
  const s9 = await rs(p);
  ok(s9.chimes === s8.chimes && !s9.pulsing, `playing by keyboard: no ready sound (${JSON.stringify(s9)})`);
  await p.close();

  // ---- the phone as the camera: the sound comes from the big screen ----
  const scr = await open({ ...BASE, how: 'phone', device: 'screen', room: 'RDYS' }, 'screen');
  const ph = await open({ ...BASE, device: 'camera', room: 'RDYS' }, 'phone');
  for (let k = 0; k < 40 && !(await scr.evaluate(() => __golf.handsFree())); k++) await scr.waitForTimeout(500);
  await scr.bringToFront(); await scr.evaluate(() => { __golf.startRound(__golf.COURSES.find(c => c.id === 'eaglecrest'), 'front'); window.__golfFast = 6; });
  ok(await toReady(scr), 'phone and big screen: the first shot is ready');
  const q0 = await rs(scr);
  // (the big screen stays in front, as on a projector; the phone tab feeds its frames in the background)
  await live(ph, '[S.standing(0.8), { dur: 3.2, at: () => ({ hands: S.arc(0) }) }]');
  await scr.waitForTimeout(1500);   // the phone tab runs its timers once a second in the background, so its last news can come late
  const q1 = await rs(scr);
  ok(q1.chimes === q0.chimes + 1 && q1.pulsing, `standing at address in front of the phone: the big screen chimes and pulses (${JSON.stringify(q1)})`);
  await live(ph, '[S.standing(1.6)]');
  const q2 = await rs(scr);
  ok(!q2.pulsing, `stepping away stops it on the big screen (${JSON.stringify(q2)})`);

  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close();
  console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})();
