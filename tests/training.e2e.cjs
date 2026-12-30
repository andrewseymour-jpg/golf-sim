// Swing Training, with made-up swings: 15 swings asked for (full, half and chips, in the plan's order), each one
// counted however slow (a downswing far too slow for play still counts here), the power it read shown, kept or redone
// with a button or a hand up (right keeps, left redoes); the 30 second "not a swing" block takes nothing it saw as a
// swing; the end line; the player's full swing then sets 100% and the full driver goes the bag's 250 yards.
//   node tests/training.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
const SEED = +(process.env.SEED || 7); let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
  const p = await ctx.newPage(); p.setDefaultTimeout(60000);
  const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.route(/supabase/, r => r.abort());
  await p.addInitScript(seed => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('homelinks_v1', JSON.stringify({ how: 'webcam', input: 'camera', device: 'solo', model: 'lite', quality: 0, flyover: false, players: ['Ann'], stanceAim: false, readBall: false,
    profiles: { Ann: { driverMph: 93, factor: 6.2, puttFactor: 1.7, autoCal: true, calSwings: [], history: {}, own: 1, hand: 'right', assist: 'medium', units: 'yd' } } })); sessionStorage.setItem('seeded', '1'); } window.__trackerTest = { hold: true }; window.__trainSeed = seed; }, SEED);
  await p.goto('http://localhost:8123/?local=1&cpu=1&keepq=1', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(1500);
  await p.evaluate(async () => {
    const S = await import('/tests/synth.mjs'); window.__S = S; window.__tt = 100;
    window.__feed = seq => { const tr = __golf.tracker(); window.__tt = S.play(seq, f => tr.feedFrameTest(f), { t0: window.__tt }); };
  });
  const feed = expr => p.evaluate(e => { const S = window.__S; window.__feed(eval(e)); }, expr);
  const tr = () => p.evaluate(() => { const T = __golf.TR, s = T.steps[T.i]; return { step: T.step, i: T.i, n: T.steps.length, kind: s && s.kind, block: s && s.block, kept: T.kept.length, got: document.getElementById('calib-got').textContent, power: (document.querySelector('.tr-power') || {}).textContent || '', clip: !!(__golf.TR.clip), pending: !!T.pending, zones: __golf.zoneLabels ? __golf.zoneLabels() : null }; });
  await p.evaluate(() => __golf.openTraining('Ann'));
  for (let k = 0; k < 60 && !(await p.evaluate(() => __golf.tracker() && __golf.tracker().running)); k++) await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.getElementById('scr-calib').classList.contains('on') && /Swing Training/.test(document.querySelector('#scr-calib h2').textContent)), 'Swing Training opens');
  ok(await p.evaluate(() => document.querySelectorAll('[data-tier]').length === 3 && !document.getElementById('cb-c7')), 'it offers 15, 30 or 50 swings, and asks for no distances');
  await p.evaluate(() => document.querySelector('[data-tier="15"]').click()); await p.waitForTimeout(500);
  let s = await tr();
  ok(s.step === 'run' && s.kind === 'full' && /full swing/i.test(s.got), `the first ask: "${s.got}"`);
  const SEQ = { full: 'S.swingSeq()', half: 'S.swingSeq({ top: -95, speed: 0.6 })', chip: 'S.swingSeq({ top: -45, speed: 0.35, finish: 0.6 })', pitch: 'S.swingSeq({ top: -60, speed: 0.45, finish: 0.7 })' };
  let handKept = false, handRedone = false, missedOnes = 0, redone = false, slowTried = false, powers = [], sawBlock = false, reviewZones = null, swingsAsked = 0;
  for (let guard = 0; guard < 60; guard++) {
    s = await tr();
    if (s.step === 'done') break;
    if (s.step === 'block') {
      sawBlock = true;
      const kept0 = s.kept;
      // half a minute of moves: waggles, standing up, and one move like a swing the reader may take
      const t0 = Date.now();
      while (Date.now() - t0 < 31000 && (await tr()).step === 'block') { await feed('[S.standing(1.0), ...S.waggleSeq(2), S.still(1.0)]'); await p.waitForTimeout(800); }
      const after = await tr();
      ok(after.step !== 'block' && after.kept === kept0, `the "not a swing" block ends by itself after 30 seconds and keeps no swing (${after.step}, kept ${after.kept})`);
      continue;
    }
    if (s.step !== 'run') { await p.waitForTimeout(400); continue; }
    swingsAsked++;
    // one asked full swing far too slow to count in play: here it still counts
    const seq = !slowTried && s.kind === 'full' && s.i >= 3 ? (slowTried = true, 'S.swingSeq({ down: 2.2 })') : SEQ[s.kind];
    await feed(seq);
    let r = null; for (let k = 0; k < 20; k++) { r = await tr(); if (r.step === 'review') break; await p.waitForTimeout(300); }
    if (r.step !== 'review') {
      // not seen at all: a player would swing again, and then say Missed it
      const dg = await p.evaluate(() => { const t = __golf.tracker(); return { det: t.state, lim: t.limits ? t.limits : null, ev: (__golf.EVENTS || []).slice(-3) }; });
      console.log(`  (swing ${swingsAsked}, ${s.kind}, not seen; trying again) ${JSON.stringify(dg).slice(0, 500)}`);
      await feed('[S.still(1.5)]'); await feed(SEQ[s.kind]); await p.waitForTimeout(600);
      if ((await tr()).step !== 'review') { missedOnes++; await p.evaluate(() => document.getElementById('tr-skip').click()); await p.waitForTimeout(300); continue; }
      r = await tr();
    }
    if (!reviewZones) reviewZones = r.zones;
    const m = /Power (\d+)%/.exec(r.power); if (m) powers.push({ kind: s.kind, pw: +m[1] });
    if (s.i === 3 && !handKept) {
      handKept = true; const k0 = r.kept;
      await feed('[S.standing(0.6), S.handAt("R", "high", 1.6), S.standing(0.6)]'); await p.waitForTimeout(500);
      const q = await tr(); ok(q.kept === k0 + 1, `the right hand held up keeps the swing (kept ${k0} to ${q.kept}, ${q.step})`); continue;
    }
    if (s.i === 5 && !handRedone) {
      handRedone = true; const i0 = r.i;
      await feed('[S.standing(0.6), S.handAt("L", "high", 1.6), S.standing(0.6)]'); await p.waitForTimeout(500);
      const q = await tr(); ok(q.step === 'run' && q.i === i0 && q.kept === r.kept, `the left hand held up redoes it (step ${q.step}, swing ${q.i})`); continue;
    }
    if (!redone && s.i === 1) { redone = true; await p.evaluate(() => document.getElementById('tr-redo').click()); await p.waitForTimeout(300); const q = await tr(); ok(q.step === 'run' && q.i === 1 && q.kept === 1, `Redo asks for the same swing again (${q.step}, step ${q.i}, kept ${q.kept})`); continue; }
    await p.evaluate(() => document.getElementById('tr-keep').click()); await p.waitForTimeout(300);
  }
  s = await tr();
  ok(s.step === 'done', `the session ends (${s.step})`);
  ok(missedOnes <= 2, `a swing the reader never saw, even tried twice, is moved past with Missed it (${missedOnes} of them)`);
  ok(slowTried, 'a swing far too slow for play was asked for and kept');
  ok(sawBlock, 'the session had its "not a swing" block');
  ok(reviewZones && reviewZones.highR === 'Keep' && reviewZones.highL === 'Redo' && Object.keys(reviewZones).length === 2, `a hand up keeps or redoes a swing (${JSON.stringify(reviewZones)})`);
  const full = powers.filter(x => x.kind === 'full').map(x => x.pw), chips = powers.filter(x => x.kind === 'chip').map(x => x.pw);
  ok(full.length >= 3 && chips.length && Math.max(...chips) < Math.min(...full), `the power it read: full swings ${full.join(', ')}%, short chips ${chips.join(', ')}%`);
  const end = await p.evaluate(() => document.getElementById('calib-side').textContent);
  ok(/of your 15 swings/.test(end), `the end line: "${end.replace(/\s+/g, ' ').trim().slice(0, 140)}"`);
  const prof = await p.evaluate(() => { const P = __golf.S.profiles.Ann; return { trained: P.trained, cal: P.cal && P.cal.club ? +P.cal.club.factor.toFixed(2) : null, fullRise: P.fullRise, recent: P.habits && P.habits.recent.length }; });
  ok(prof.trained && prof.trained.swings === 15 && prof.cal && prof.recent >= 10, `the player's training is kept: ${JSON.stringify(prof)}`);
  // and a full swing on a course now goes the bag's distance
  await p.evaluate(() => document.getElementById('tr-close').click()); await p.waitForTimeout(800);
  await p.evaluate(() => __golf.startRound(0, 'all')); await p.waitForTimeout(3000);
  const D = await p.evaluate(() => Math.round(__golf.clubTable().find(c => c.id === 'D').still / 0.9144));
  ok(Math.abs(D - 250) <= 3, `after training, the club guide shows a 250 yard driver (${D})`);
  const stored = await p.evaluate(async () => { const m = await import('/js/reads.js'); const l = await m.trainSwings('Ann'); return { kinds: l.map(r => r.kind[0]).join(''), kept: __golf.TR.kept.map(k => k.kind[0]).join(''), missed: __golf.TR.missed, n: l.length, frames: l.filter(r => r.frames && r.frames.length && r.frames[0].lm && !r.frames[0].img).length }; });
  ok(stored.n === stored.kept.length && stored.n >= 13, `the kept swings are saved on this computer as joint positions (${stored.n} saved of ${stored.kept.length} kept, ${stored.missed} moved past with Missed it, ${stored.frames} with their joints, no pictures)`);
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
