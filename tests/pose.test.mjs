// Which body the camera follows (Andrew, Dec 28: a bed behind him was read as a person lying down): only someone
// standing, the same one from look to look, and a body lying down gets its head covered so the tracker looks again.
//   node tests/pose.test.mjs
import { upright, choosePose, createPosePicker, coverOnBody } from '../js/pose.js';
const A = 16 / 9;
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
// a body from its hips (x in picture widths, y in heights), trunk length (heights) and the trunk's lean from upright
// (degrees: 0 standing, 45 bent over a ball down the line, 90 lying on its side); feet: whether the ankles show
function bodyAt(hx, hy, len, lean = 0, feet = true) {
  const lm = Array.from({ length: 33 }, () => ({ x: hx, y: hy, visibility: 0.2 }));
  const a = lean * Math.PI / 180, dx = Math.sin(a) * len / A, dy = -Math.cos(a) * len;
  const set = (i, x, y, v = 0.95) => lm[i] = { x, y, visibility: v };
  set(23, hx + 0.02 / A, hy); set(24, hx - 0.02 / A, hy);
  set(11, hx + dx + 0.03 / A, hy + dy); set(12, hx + dx - 0.03 / A, hy + dy);
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) set(i, hx + dx * 1.35, hy + dy * 1.35);
  // legs carry on from the hips, the other way from the shoulders, but stay under a standing body
  const lx = lean >= 70 ? -dx * 1.6 : 0, ly = lean >= 70 ? -dy * 1.6 : len * 1.7;
  set(27, hx + lx + 0.02 / A, hy + ly, feet ? 0.9 : 0.1); set(28, hx + lx - 0.02 / A, hy + ly, feet ? 0.9 : 0.1);
  return { lm, wl: null };
}
const player = bodyAt(0.5, 0.56, 0.2), bed = bodyAt(0.3, 0.7, 0.24, 88);
ok(upright(player.lm, A), 'a golfer standing face-on counts as standing');
ok(upright(bodyAt(0.5, 0.56, 0.2, 45).lm, A), 'a golfer bent over the ball down the line (45 degrees) counts as standing');
ok(upright(bodyAt(0.5, 0.56, 0.2, 20, false).lm, A), 'feet out of the picture still counts');
ok(!upright(bed.lm, A), 'a body lying on its side does not count');
ok(!upright(bodyAt(0.5, 0.6, 0.2, 75, false).lm, A), 'a body lying with its feet out of the picture does not count');
ok(choosePose([bed, player], null, A) && choosePose([bed, player], null, A).lm === player.lm, 'with a bigger body lying behind, the standing golfer is chosen');
ok(choosePose([bed], null, A) === null, 'only a body lying down: nobody');
// staying on the player
{
  const pk = createPosePicker(), other = bodyAt(0.85, 0.5, 0.17);
  let got = pk.pick([player], 0, A);
  got = pk.pick([other, player], 0.033, A);
  ok(got && got.lm === player.lm, 'a second person standing further off: the camera stays on the player');
  got = pk.pick([other], 0.066, A);
  ok(got === null, 'the player lost for a moment and only the other person in view: wait for the player, don\'t jump');
  got = pk.pick([player], 0.1, A);
  ok(got && got.lm === player.lm, 'the player back: followed again');
}
// covers
{
  const pk = createPosePicker();
  pk.pick([bed], 0, A); pk.pick([bed], 0.033, A);
  ok(pk.covers.length === 5, `a body lying down two looks running gets a cover on its head, and its trunk and legs are covered while nobody standing is found (${pk.covers.length})`);
  const c = pk.covers[0];
  ok(c && Math.abs(c.x - bed.lm[0].x) < 0.02 && Math.abs(c.y - bed.lm[0].y) < 0.02, 'the cover sits on its head');
  ok(c && !coverOnBody(c, player.lm, A), 'the cover is clear of the standing player\'s head');
  pk.pick([player], 0.1, A);
  ok(pk.covers.length === 1, 'once the player is found only the head cover stays, while the player plays');
  // the player bending down where they stood (teeing up): no cover
  const pk2 = createPosePicker();
  pk2.pick([player], 0, A);
  for (let i = 1; i < 10; i++) pk2.pick([bodyAt(0.5, 0.6, 0.2, 80, false)], i * 0.033, A);
  ok(pk2.covers.length === 0, 'the player bending down to tee up gets no cover');
  // the player walks to where a cover is: it goes
  const pk3 = createPosePicker();
  pk3.pick([bed], 0, A); pk3.pick([bed], 0.033, A);
  const cv = pk3.covers[0], walker = bodyAt(cv.x, cv.y + 0.27, 0.2);
  pk3.pick([walker], 0.1, A);
  ok(pk3.covers.length === 0, 'a cover the player walks into goes');
  for (let i = 0; i < 20; i++) pk3.pick([bodyAt(0.1 + i * 0.04, 0.7, 0.2, 88)], 1 + i * 0.033, A);
  pk3.pick([player], 2, A);
  ok(pk3.covers.length <= 4, `never more than four head covers (${pk3.covers.length})`);
}
console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
