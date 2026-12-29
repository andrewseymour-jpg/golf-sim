// Hands free: a 9-hole round played on made-up body tracking only (swings, putts and raised hands), with no key,
// click or touch after the course is picked. The camera runs (a fake one); the made-up frames go through the same
// swing detector and hand controls as real ones. Checks: hand controls aim, curve and set spin on the tee; the
// scorecard counts down and moves on by itself; a hand out holds it and a hand over the head goes on; all 9 holes
// get a score and the final card shows; no page errors. Also calibration: swings count with a big "got it", it
// goes on to the driver swings and finishes by itself.
//   node tests/handsfree.e2e.cjs        (needs the game served at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
  await ctx.addInitScript(() => {
    localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'camera', model: 'lite', quality: 0, flyover: true, players: ['Ann'], wind: 'off', sound: false, replay: false, putting: 'swing', readBall: false, holeReplay: true }));
    window.__trackerTest = { hold: true };
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/supabase/, r => r.abort());
  await p.goto('http://localhost:8123/?local=1&cpu=1&keepq=1', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(1500);
  // the made-up body, fed straight into the tracker at 30 frames a second of its own clock
  await p.evaluate(async () => {
    const S = await import('/tests/synth.mjs'); window.__S = S; window.__tt = 100;
    window.__feed = (seq) => { const tr = __golf.tracker(); window.__tt = S.play(seq, f => tr.feedFrameTest(f), { t0: window.__tt }); };
  });
  const feed = (expr) => p.evaluate(e => { const S = window.__S; window.__feed(eval(e)); }, expr);
  const DBG = !!process.env.DBG;
  const st = () => p.evaluate(() => { const G = __golf.G; return G ? { ph: G.phase, hole: G.hole, strokes: G.strokes, club: G.clubId, card: !document.getElementById('scorecard').classList.contains('hidden'), next: document.getElementById('sc-next').textContent, aim: G.aim, bend: G.bend, spin: G.spin, auto: !!__golf.autoNext, held: !!(__golf.autoNext && __golf.autoNext.held), final: !!G.finished, scores: G.players[0].scores.slice() } : null; });
  // first, calibration (it sets how hard the made-up swings hit, as it would for a real player); the menu button
  // and the carries typed in are the only touches
  await p.evaluate(() => document.getElementById('btn-calib').click()); await p.waitForTimeout(2500);
  await p.evaluate(() => { document.getElementById('cb-c7').value = '150'; document.getElementById('cb-c7').dispatchEvent(new Event('input')); document.getElementById('cb-cd').value = '230'; document.getElementById('cb-cd').dispatchEvent(new Event('input')); document.getElementById('cb-go').click(); });
  let sawGot = false;
  for (let i = 0; i < 5; i++) { await feed('S.swingSeq()'); sawGot = sawGot || await p.evaluate(() => !document.getElementById('calib-got').classList.contains('hidden') && /Got it/.test(document.getElementById('calib-got').textContent)); }
  const ask = await p.evaluate(() => ({ step: __golf.CB.step, auto: !!__golf.autoNext }));
  ok(sawGot && ask.step === 'askD' && ask.auto, `calibration: each swing shows a big "Got it", then it counts down to the driver swings (${ask.step}, countdown ${ask.auto})`);
  await p.waitForTimeout(7000);
  const dr = await p.evaluate(() => __golf.CB.step);
  ok(dr === 'sD', `calibration goes on to the driver swings by itself (${dr})`);
  for (let i = 0; i < 3; i++) await feed('S.swingSeq({ speed: 1.25 })');
  await p.waitForTimeout(700);
  const dn = await p.evaluate(() => ({ step: __golf.CB.step, auto: !!__golf.autoNext, close: (document.getElementById('cb-close') || {}).textContent }));
  ok(dn.step === 'done' && dn.auto && /Done \(\d+\)/.test(dn.close), `calibration finishes and counts down to close (${dn.step}, "${dn.close}")`);
  await feed('[S.standing(2.8), S.handAt("L", "top", 1.0), S.standing(0.5)]'); await p.waitForTimeout(600);
  const cl = await p.evaluate(() => document.getElementById('scr-calib').classList.contains('on'));
  ok(!cl, 'a hand over the head closes the calibration');
  // the start: Play a course, Front 9 of Eagle Crest, and this computer's camera. Nothing is pressed after this.
  await p.click('#btn-play'); await p.selectOption('#sel-holes', 'front');
  const ei = await p.evaluate(() => [...document.querySelectorAll('#course-list .course b')].findIndex(e => /Owl's Perch Pines|Eagle Crest/.test(e.textContent)));
  await p.click(`#course-list .course >> nth=${ei}`);
  // "How will you be playing?": this computer's camera. It checks it can see you, then starts by itself.
  await p.evaluate(() => document.querySelector('[data-how="webcam"]').click()); await p.waitForTimeout(1500);
  await feed('[S.standing(4)]');
  await p.evaluate(() => { window.__golfFast = 6; });
  let s = null; for (let k = 0; k < 120; k++) { s = await st(); if (s && s.ph === 'ready') break; await p.waitForTimeout(500); }
  ok(s && s.ph === 'ready', `the flyover ends by itself and the first shot is ready (${s && s.ph})`);
  // hand controls on the tee
  await feed('[S.standing(1.2), S.handAt("L", "out", 1.0), S.standing(0.6)]'); let a = await st();
  // the draw and fade scale: a held hand steps it 5% at a time (fires at 0.75 s, then every 0.5 s)
  await feed('[S.handAt("L", "high", 2.0), S.standing(0.6)]'); let c = await st();
  const zv = await p.evaluate(() => { const v = document.querySelector('#hud-zones .zv'); return { t: v.textContent, on: !v.classList.contains('hidden'), arrow: !!document.querySelector('#hud-zones [data-z="highL"] svg'), word: document.querySelector('#hud-zones [data-z="highL"] b').textContent }; });
  ok(Math.abs(c.bend - 0.15) < 0.001 && zv.on && zv.t === 'Fade 15%' && zv.arrow && zv.word === 'Fade', `holding the left hand up steps the curl 5% at a time (${c.bend}), shown as "${zv.t}" with an arrow and the word ${zv.word}`);
  // the other hand comes back down the same scale, rests at straight for about a second, then starts the other way
  const steps = await p.evaluate(() => { const out = [], tr = __golf.tracker(), S = window.__S; let t = window.__tt;
    window.__tt = S.play([S.handAt('R', 'high', 3.6)], f => { tr.feedFrameTest(f); out.push(__golf.G.bend); }, { t0: t });
    const ch = []; out.forEach((v, i) => { if (!i || v !== out[i - 1]) ch.push([+(i / 30).toFixed(2), v]); }); return ch; });
  await feed('[S.standing(0.6)]');
  const zero = steps.find(s => s[1] === 0), neg = steps.find(s => s[1] < 0);
  ok(zero && neg && neg[1] === -0.05 && neg[0] - zero[0] > 0.9 && neg[0] - zero[0] < 1.75, `holding the other hand up comes back to straight, rests there, then draws (${JSON.stringify(steps)})`);
  await feed('[S.handAt("L", "high", 1.0), S.standing(0.6)]');
  await feed('[S.handAt("R", "top", 1.0), S.standing(0.6)]'); let d = await st();
  ok(a.aim < 0 && d.spin === 1, `hand controls: left hand out aims left (${a.aim.toFixed(2)}), a hand over the head sets spin (${d.spin})`);
  const labels = await p.evaluate(() => [...document.querySelectorAll('#hud-zones .zp:not(.hidden) span')].map(e => e.textContent).join(', '));
  ok(/Aim left/.test(labels) && /Aim right/.test(labels) && /Spin/.test(labels), `the spots show on the big screen: ${labels}`);
  await p.evaluate(() => { __golf.G.bend = 0; });
  await feed('[S.standing(0.4), S.handAt("R", "top", 1.0), S.standing(0.4), S.handAt("R", "top", 1.0), S.standing(0.4)]');   // back to straight and no spin
  // play: a full swing when the ball is off the green, a putt sized to the distance on it
  let same = 0, swings = 0, heldOnce = false, wentOn = false, cardAuto = false, t0 = Date.now(), lastHole = -1, putts = 0;
  while (Date.now() - t0 < 1500 * 1000) {
    s = await st(); if (!s) break;
    if (s.final) break;
    if (s.card) {
      if (s.auto && /in \d+/.test(s.next)) cardAuto = true;
      if (!heldOnce && s.auto && !s.held) {
        await feed('[S.standing(2.8), S.handAt("R", "out", 1.0), S.standing(0.5)]'); const h = await st(); heldOnce = h.held;
        await p.waitForTimeout(1500); const h2 = await st();
        ok(h.held && h2.card, `a hand out to the side holds the scorecard (held ${h.held}, still showing ${h2.card})`);
        await feed('[S.handAt("L", "top", 1.0), S.standing(0.5)]'); await p.waitForTimeout(1200); const h3 = await st(); wentOn = !h3.card && h3.hole === s.hole + 1;
        ok(wentOn, `a hand over the head goes on to the next hole (hole ${h3.hole + 1})`);
      }
      await p.waitForTimeout(1000); continue;
    }
    if (s.ph === 'ready') {
      if (s.club === 'P') {
        const D = await p.evaluate(() => { const G = __golf.G; return Math.hypot(G.H.pin.x - G.ball.x, G.H.pin.d - G.ball.d); });
        await feed(`[S.standing(0.3), ...S.puttSeq(${Math.max(0.02, Math.min(0.2, 0.02 + D * 0.012)).toFixed(3)})]`); putts++;
      } else {
        // like a player: a full swing when the pin is beyond the club's full carry, a shorter, softer one inside it
        const f = await p.evaluate(() => { const G = __golf.G, D = Math.hypot(G.H.pin.x - G.ball.x, G.H.pin.d - G.ball.d), row = __golf.clubTable().find(r => r.id === G.clubId); return row ? Math.min(1, D / Math.max(1, row.carry)) : 1; });
        await feed(f > 0.92 ? 'S.swingSeq()' : `S.swingSeq({ top: ${Math.round(-160 * Math.max(0.34, f))}, back: ${(0.9 * Math.max(0.6, f)).toFixed(2)} })`);
      }
      swings++;
      const after = await st(); same = after && after.strokes === s.strokes && after.hole === s.hole && after.ph === 'ready' ? same + 1 : 0;
      if (same > 6) { ok(false, `swings stopped counting on hole ${s.hole + 1} (club ${s.club})`); console.log('  at the stop: ' + JSON.stringify(await p.evaluate(() => { const t = __golf.tracker(); return { state: t.diag ? t.diag().state : null, det: t.limits, armed: t.armed, ev: __golf.EVENTS.slice(-8), status: document.getElementById('hud-status').textContent, screens: [...document.querySelectorAll('.screen.on')].map(e => e.id) }; }))); break; }
      if (DBG) { await p.waitForTimeout(2500); console.log(JSON.stringify(await p.evaluate(() => { const G = __golf.G, x = G.lastShot || {}; return { h: G.hole, c: G.clubId, lab: x.label, carry: x.carry && Math.round(x.carry), tot: x.total && Math.round(x.total), st: G.strokes, ph: G.phase }; }))); } await p.waitForTimeout(700); continue;
    }
    await p.waitForTimeout(600);
  }
  s = await st();
  ok(cardAuto, 'the scorecard counts down to the next hole by itself');
  ok(s && s.final && s.scores.filter(x => x != null).length === 9, `all 9 holes played and the final card is up, with no key or touch (${s && s.scores.join(' ')}; ${swings} swings, ${putts} putts)`);
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await p.screenshot({ path: '/tmp/handsfree-final.png' });
  await b.close();
  console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})();
