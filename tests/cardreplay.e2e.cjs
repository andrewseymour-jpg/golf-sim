// Replays of real shots stay with the hole (Andrew, Dec 29: "When going to auto putt, it's impossible to save the replay
// of an approach shot. Same for a shot that is a gimme"). A camera approach onto the green, then the auto putts: the
// approach is still the shot to replay, through the putts and on the score card, which gets a Replay last shot button
// (V too) that stops the card's countdown and comes back to the card; a shot taken back with Not a swing can't be
// replayed; every kept shot has what a saved replay needs from the time it was hit (hole, wind, club, player).
//   node tests/cardreplay.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = process.env.URL || 'http://localhost:8123/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
  await ctx.addInitScript(() => { localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'camera', model: 'lite', quality: 0, flyover: false, players: ['Ann'], wind: 'light', sound: false, replay: false, readBall: false, stanceAim: false, holeReplay: false })); window.__trackerTest = { hold: true }; });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/supabase/, r => r.abort());
  await p.goto(URL + '?local=1&cpu=1&keepq=1&norender=1', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(1500);
  await p.evaluate(async () => { window.__S = await import('/tests/synth.mjs'); });
  const feed = expr => p.evaluate(e => { const S = window.__S, tr = __golf.tracker(); window.__tt = S.play(eval(e), f => tr.feedFrameTest(f), { t0: window.__tt || 100 }); }, expr);
  const st = () => p.evaluate(() => { const G = __golf.G; return { ph: G.phase, hole: G.hole, strokes: G.strokes, rec: G.lastRec ? { hole: G.lastRec.hole, auto: G.lastRec.auto, who: G.lastRec.meta && G.lastRec.meta.who, ctx: !!(G.lastRec.meta && G.lastRec.meta.ctx && G.lastRec.meta.ctx.cond && 'wind' in G.lastRec.meta.ctx.cond) } : null, n: (G.holeRecs || []).length, card: !document.getElementById('scorecard').classList.contains('hidden'), rp: !!G.shotRP, back: (document.getElementById('rp-back') || {}).textContent, auto: !!__golf.autoNext }; });
  await p.click('#btn-play'); await p.selectOption('#sel-holes', 'front');
  const ei = await p.evaluate(() => [...document.querySelectorAll('#course-list .course b')].findIndex(e => /Owl's Perch Pines/.test(e.textContent)));
  await p.click(`#course-list .course >> nth=${ei}`);
  await p.evaluate(() => document.querySelector('[data-how="webcam"]').click()); await p.waitForTimeout(2500);
  await p.evaluate(() => { if (document.getElementById('scr-check').classList.contains('on')) document.getElementById('check-start').click(); }); await p.waitForTimeout(1500);
  await feed('[S.standing(3)]');
  for (let k = 0; k < 60 && (await st()).ph !== 'ready'; k++) await p.waitForTimeout(400);
  // an approach from just off the green with a wedge: the made-up swing, then the game putts
  await p.evaluate(() => { const G = __golf.G, pin = G.H.pin; G.ball = { x: pin.x + 2, d: pin.d - 70 }; G.strokes = 2; G.clubId = 'SW'; G.autoClub = false; window.__golfFast = 8; __golf.readyAt(); });
  await feed('[S.standing(0.6)].concat(S.swingSeq({ speed: 0.8, top: -110 }))');
  let s; for (let k = 0; k < 80; k++) { s = await st(); if (s.n >= 1 && s.ph !== 'flight') break; await p.waitForTimeout(300); }
  const approach = s.rec;
  ok(approach && !approach.auto && approach.who === 'Ann' && approach.ctx, `the approach is kept with its hole, wind and player (${JSON.stringify(approach)})`);
  // wait for the putts and the card (keep the green on: the putts finish the hole)
  for (let k = 0; k < 120; k++) { s = await st(); if (s.card) break; if (s.ph === 'ready' && k % 10 === 5) await p.evaluate(() => { const G = __golf.G; if (G.H.surface(G.ball.x, G.ball.d) !== 'green') { G.ball = { x: G.H.pin.x, d: G.H.pin.d - 4 }; __golf.readyAt(); } }); await p.waitForTimeout(400); }
  ok(s.card && s.rec && !s.rec.auto && s.n === 1, `after the auto putts the card shows, and the approach is still the last shot (${JSON.stringify(s.rec)}, kept ${s.n})`);
  const btn = await p.evaluate(() => { const b = document.querySelector('#sc-body [data-rp]'); return b ? b.textContent : null; });
  ok(btn && /Replay last shot/.test(btn), `the card has "${btn}"`);
  await p.evaluate(() => document.querySelector('#sc-body [data-rp]').click()); await p.waitForTimeout(500);
  s = await st();
  ok(s.rp && !s.card && !s.auto && /card/.test(s.back || ''), `it plays the approach, the card's countdown stopped ("${s.back}")`);
  await p.evaluate(() => document.getElementById('rp-back').click()); await p.waitForTimeout(400);
  s = await st();
  ok(!s.rp && s.card && s.ph === 'card' && s.hole === 0, 'Back returns to the card, on the same hole');
  await p.keyboard.press('v'); await p.waitForTimeout(400);
  s = await st();
  ok(s.rp, 'V plays it from the card too');
  await p.evaluate(() => document.getElementById('rp-back').click()); await p.waitForTimeout(300);
  // Not a swing: a shot taken back isn't kept
  await p.evaluate(() => document.getElementById('sc-next').click()); await p.waitForTimeout(1500);
  for (let k = 0; k < 60 && (await st()).ph !== 'ready'; k++) await p.waitForTimeout(400);
  await feed('[S.standing(0.6)].concat(S.swingSeq({ speed: 1.0 }))');
  for (let k = 0; k < 80; k++) { s = await st(); if (s.n >= 1 && (s.ph === 'result' || s.ph === 'ready')) break; await p.waitForTimeout(300); }
  ok(s.n === 1 && s.rec, `the next hole keeps its own shots (${s.n}, hole ${s.hole})`);
  await p.evaluate(() => __golf.notASwing()); await p.waitForTimeout(400);
  s = await st();
  ok(s.n === 0 && !s.rec, `a shot taken back with Not a swing can't be replayed (${s.n}, ${JSON.stringify(s.rec)})`);
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})();
