// Stance aiming: the body's turn at address read from the tracker's 3D points, against square, gives the aim.
// Made-up stances at 0, 5, 10, 15, 20 and 30 degrees both ways, face-on and down the line, right- and left-handed,
// with tracker-like noise (each point's depth wobbling by 3 to 5 cm a reading, plus a drift of 1.5 cm a stance), the
// middle of 20 readings at address. Checks: the aim goes the right way for every set-up, a turn of 10 degrees or more
// is never read the wrong way, the typical miss is under 2.5 degrees, and small turns read as nothing.
import { turnOf, stanceAim, createStanceReader, heldTurn, SENS } from '../js/stance.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const gauss = R => { let u = 0, v = 0; while (!u) u = R(); v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
// camera frame, seen from above: x across the picture (right +), z away from the camera. A golfer whose target line
// points along `dir` (radians from +x toward +z); the lead side is along dir, the trail side behind it.
// Right-handed, the lead side is the left; left-handed, the right.
function frame(dir, lefty, R, n) {
  const c = Math.cos(dir), s = Math.sin(dir), lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.95 })), wl = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0 }));
  const put = (lead, trail, half, sd, bias) => { const [li, ti] = lefty ? [trail, lead] : [lead, trail];
    wl[li] = { x: c * half + gauss(R) * sd * 0.5, y: 0, z: s * half + gauss(R) * sd + bias }; wl[ti] = { x: -c * half + gauss(R) * sd * 0.5, y: 0, z: -s * half + gauss(R) * sd }; };
  // the player's left: 11, 23, 27; right: 12, 24, 28. lead = left for a right-hander
  put(11, 12, 0.19, 0.03, n.sh); put(23, 24, 0.15, 0.035, n.hip); put(27, 28, 0.2, 0.05, n.ft);
  return { lm, wl };
}
// the game's aim: + = right of the target. Looking along the target line, a right-hander's right is the camera side
// when face-on (toward -z); generally, right of a direction is that direction turned clockwise seen from above (here
// toward -z from +x, i.e. a smaller angle)
const SETUPS = { 'face-on, right-handed': [0, false], 'face-on, left-handed': [Math.PI, true], 'down the line, right-handed': [Math.PI / 2, false], 'down the line, left-handed': [Math.PI / 2, true] };
let wrongBig = 0, noneBig = 0, wrongDir = 0, misses = [], small = [];
for (const [name, [dir0, lefty]] of Object.entries(SETUPS)) {
  const line = [];
  // square, as the game learns it: one still moment standing square
  const R0 = rng(99 + dir0 * 10 + (lefty ? 5 : 0)), rd0 = createStanceReader();
  const bias0 = { sh: gauss(R0) * 0.015, hip: gauss(R0) * 0.015, ft: gauss(R0) * 0.015 };
  for (let i = 0; i < 20; i++) { const f = frame(dir0, lefty, R0, bias0); rd0.feed(i / 20, f.lm, f.wl, 'address'); }
  const square = rd0.raw();
  for (const deg of [0, 5, -5, 10, -10, 15, -15, 20, -20, 30, -30]) {
    const got = [];
    for (let k = 0; k < 200; k++) {
      const R = rng(k * 131 + deg * 7 + dir0 * 1000 + (lefty ? 3 : 0)), n = { sh: gauss(R) * 0.015, hip: gauss(R) * 0.015, ft: gauss(R) * 0.015 };
      const rd = createStanceReader();
      // aiming `deg` right of the target turns the target line clockwise (to a smaller angle)
      for (let i = 0; i < 20; i++) { const f = frame(dir0 - deg * Math.PI / 180, lefty, R, n); rd.feed(i / 20, f.lm, f.wl, 'address'); }
      const a = stanceAim(rd.raw(), square, 'high');   // (how well the turn is read: the near one-for-one setting)
      got.push(a);
      if (Math.abs(deg) >= 10 && a * deg < 0) wrongBig++; if (Math.abs(deg) >= 10 && a === 0) noneBig++;
      if (Math.abs(deg) >= 10) misses.push(Math.abs(Math.abs(a) - Math.abs(deg)) + (Math.sign(a) !== Math.sign(deg) ? 99 : 0));
      if (deg === 0) small.push(Math.abs(a));
    }
    const s = got.slice().sort((x, y) => x - y), med = s[100];
    if (Math.abs(deg) >= 10 && Math.sign(med) !== Math.sign(deg)) wrongDir++;
    line.push(`${deg > 0 ? '+' : ''}${deg}: ${med.toFixed(1)}`);
  }
  console.log(`  ${name.padEnd(30)} turned (right +) and the aim it gives, middle of 200: ${line.join('  ')}`);
}
misses.sort((a, b) => a - b); small.sort((a, b) => a - b);
const typ = misses[misses.length >> 1], p90 = misses[Math.floor(misses.length * 0.9)];
ok(wrongDir === 0, 'every set-up aims the way the body turned');
ok(wrongBig === 0, `a turn of 10 degrees or more is never read the wrong way (${wrongBig} of ${misses.length}; read as no turn ${noneBig})`);
ok(typ < 2.5, `the typical miss at 10 degrees and more is ${typ.toFixed(1)} degrees (9 in 10 within ${p90.toFixed(1)}; the dead band takes about 1.5 off at 10)`);
ok(small[Math.floor(small.length * 0.7)] === 0, `standing square reads as no turn at all 7 times in 10 or more (${small.filter(v => v === 0).length} of ${small.length})`);
// points the tracker isn't sure of are left out; too few, and there is no reading
{ const R = rng(5), f = frame(0, false, R, { sh: 0, hip: 0, ft: 0 }); [11, 12, 23, 24].forEach(i => f.lm[i].visibility = 0.2); ok(turnOf(f.lm, f.wl) === null, 'with only the ankles seen there is no reading'); }
// the settings (Andrew, Dec 30: "a little too sensitive"): Normal calmer than before, High as before, Low calmer still
{
  const A = (t, k) => Math.abs(stanceAim(t, 0, k)), old = t => t <= 4 ? 0 : Math.min(30, t - 16 / t);
  ok([3, 8, 15, 30].every(t => Math.abs(A(t, 'high') - old(t)) < 1e-9), 'High is the old setting');
  ok(A(3, 'normal') === 0 && A(5, 'normal') === 0, 'Normal: a turn of 5 degrees or less moves nothing');
  ok(A(8, 'normal') > 1.5 && A(8, 'normal') < 3, `Normal: turned 8 degrees aims ${A(8, 'normal').toFixed(1)} (was ${old(8).toFixed(1)})`);
  ok(A(15, 'normal') > 7 && A(15, 'normal') < 9, `Normal: turned 15 degrees aims ${A(15, 'normal').toFixed(1)} (was ${old(15).toFixed(1)})`);
  ok(A(30, 'normal') > 22 && A(30, 'normal') < 27 && A(36, 'normal') === 30, `Normal: turned 30 degrees aims ${A(30, 'normal').toFixed(1)}, and 30 is still reached at 36`);
  let mono = true, jump = 0;
  for (const k of ['low', 'normal']) for (let t = 0; t < 45; t += 0.25) { const d = A(t + 0.25, k) - A(t, k); if (d < -1e-9) mono = false; jump = Math.max(jump, d); }
  for (let t = 0; t < 45; t += 0.25) if (A(t + 0.25, 'high') < A(t, 'high') - 1e-9) mono = false;
  ok(mono && jump < 0.4, `Low and Normal grow smoothly with the turn, never jumping (largest step ${jump.toFixed(2)} for a quarter degree)`);
  ok([8, 15, 30].every(t => A(t, 'low') < A(t, 'normal') && A(t, 'normal') < A(t, 'high')), 'Low is calmer than Normal, Normal than High');
  ok(stanceAim(-15, 0, 'normal') === -stanceAim(15, 0, 'normal'), 'the same both ways');
  ok(heldTurn(10.9, 10) === 10 && heldTurn(8.4, 10) === 8.4 && heldTurn(9, null) === 9, 'a sway under 1.5 degrees keeps the line; a real turn moves it');
}
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
