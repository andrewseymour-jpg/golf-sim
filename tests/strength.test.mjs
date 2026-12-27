// Every strength from a little chip to full: each counts, power rises with the size of the swing, a chip needs next to
// no follow-through, soft swings never change the player's calibration, and non-swings stay quiet. At 30 and 15 fps.
// Run: node tests/strength.test.mjs
import { createSwingDetector } from '../js/swing.js';
import { swingSeq, waggleSeq, handAt, standing, play } from './synth.mjs';
import { makeShot, clubById, defaultPlayer, autoCalibrate, learnSwing, learnRise, selfCorrect, calibrateFrom } from '../js/shot.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
// [backswing angle, speed, follow-through, backswing time]: a chip, a pitch, a half, three quarters and a full swing
const SIZES = { chip: [-40, 0.36, 0.25, 0.5], pitch: [-60, 0.5, 0.5, 0.6], half: [-90, 0.6, 0.8, 0.7], threeq: [-120, 0.78, 0.9, 0.8], full: [-160, 1, 1.05, 0.9] };
const run = (seq, fps) => { const ev = []; const d = createSwingDetector(e => { if (e.type === 'swing' || e.type === 'reject') ev.push(e); }); play(seq, f => d.feed(f), { fps }); return ev; };
const swingOf = (k, fps, finish) => { const [top, speed, fin, back] = SIZES[k]; return run(swingSeq({ top, speed, finish: finish ?? fin, back }), fps).find(e => e.type === 'swing'); };
for (const fps of [30, 15]) {
  let P = defaultPlayer(); P.implement = 'stick';
  // a few full swings first, so the player's calibration and full backswing are known
  for (let i = 0; i < 4; i++) { const ev = swingOf('full', fps); if (ev) P = learnRise(learnSwing(autoCalibrate(P, ev, clubById('7i')), ev), ev); }
  const f0 = P.factor;
  const pw = {};
  for (const k of Object.keys(SIZES)) {
    const got = []; for (let i = 0; i < 6; i++) { const ev = swingOf(k, fps); if (ev) { got.push(makeShot(ev, clubById('PW'), P, 'fairway', null).power); P = learnRise(learnSwing(autoCalibrate(P, ev, clubById('7i')), ev), ev); } }
    pw[k] = got.length ? got.reduce((a, b) => a + b, 0) / got.length : null;
    if (k === 'threeq') P.fBeforeFull = P.factor;
    ok(got.length >= 5, `${fps} fps: a ${k} swing counts (${got.length} of 6), power ${pw[k] != null ? Math.round(pw[k] * 100) + '%' : '-'}`);
  }
  const order = Object.keys(SIZES).map(k => pw[k] || 0);
  ok(order.every((v, i) => !i || v > order[i - 1] + 0.05), `${fps} fps: power rises with the size of the swing (${order.map(v => Math.round(v * 100) + '%').join(', ')})`);
  ok(pw.chip < 0.35 && pw.half > 0.35 && pw.half < 0.8 && pw.full > 0.85, `${fps} fps: a chip is soft, a half swing in the middle, a full swing full`);
  ok(Math.abs(P.fBeforeFull / f0 - 1) < 0.005, `${fps} fps: chips, pitches and half swings don't change the calibration (scale moved ${((P.fBeforeFull / f0 - 1) * 100).toFixed(2)}%)`);
  // a chip with almost no follow-through still counts
  { let n = 0; for (let i = 0; i < 6; i++) if (swingOf('chip', fps, 0.05)) n++; ok(n >= 5, `${fps} fps: a chip that stops at the ball counts (${n} of 6)`); }
  // a full swing that stops at the ball does not (a check-swing), nor do waggles, raised hands or standing about
  { let n = 0; for (let i = 0; i < 6; i++) if (swingOf('full', fps, 0.02)) n++; ok(n <= 1, `${fps} fps: a full swing stopped at the ball doesn't count (${n} of 6)`); }
  for (const [name, seq] of [['waggles', waggleSeq(5)], ['hand raised high', [standing(1), handAt('R', 'high'), standing(1)]], ['hand out to the side', [standing(1), handAt('L', 'out'), standing(1)]], ['standing about', [standing(4)]]]) {
    let n = 0; for (let i = 0; i < 8; i++) n += run(seq, fps).filter(e => e.type === 'swing').length;
    ok(n === 0, `${fps} fps: ${name} never counts (${n} in 8)`);
  }
}
// a calibration made from soft swings: full swings read far over 100%, and after a few the scale comes down
{
  const full = []; for (let i = 0; i < 5; i++) { const ev = swingOf('full', 30); if (ev) full.push(ev); }
  const half = []; for (let i = 0; i < 5; i++) { const ev = swingOf('half', 30); if (ev) half.push(ev.handSpeed); }
  let P = calibrateFrom(Object.assign(defaultPlayer(), { fullRise: 3.3 }), 'stick', half, 140 * 0.9144);
  const pw0 = makeShot(full[0], clubById('7i'), P, 'fairway', null).power;
  for (let rep = 0; rep < 4; rep++) for (const ev of full) P = selfCorrect(P, ev, clubById('7i'));
  console.log('   (scale corrected', P.selfCorrected || 0, 'times; swings', full.length, ', last hot', P.hot, ')');
  const pw1 = makeShot(full[0], clubById('7i'), P, 'fairway', null).power;
  ok(pw0 > 1.3 && pw1 < pw0 * 0.85 && pw1 > 0.95, `a scale set from soft swings corrects itself after a few full swings (full swing ${Math.round(pw0 * 100)}% before, ${Math.round(pw1 * 100)}% after)`);
}
console.log(fails ? fails + ' failed' : 'all passed');
