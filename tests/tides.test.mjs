// Tides: on a beach the sea's edge moves out at low tide (a wide strip of sand) and in at high tide (to about half the
// beach); a cliff's foot, holes with no beach and the middle tide play exactly as before; high water never reaches the
// fairway, the first cut, the green or the tee; and only courses by the sea get a tide.
// Run: node tests/tides.test.mjs
import { buildHole } from '../js/course.js';
import { COURSES } from '../js/courses.js';
import { pickConditions } from '../js/weather.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const PLAY = ['fairway', 'first', 'green', 'fringe', 'tee'];
let beachHoles = 0, wider = 0, closer = 0, reach = [], same = [], moved = [];
for (const c of COURSES) c.holes.forEach((h, i) => {
  const spec = { ...h, _no: i + 1, _teeVar: !['holly', 'margaree'].includes(c.id) }, seed = (c.seed || 1) * 1000 + i + 1;
  const M = buildHole(spec, c.style, i + 1, seed), L = buildHole({ ...spec, _tide: 1 }, c.style, i + 1, seed), Hi = buildHole({ ...spec, _tide: -1 }, c.style, i + 1, seed);
  let nSandM = 0, nSandL = 0, nWatM = 0, nWatH = 0, diff = 0;
  for (let d = -20; d < M.total + 40; d += 3) for (let x = -90; x <= 90; x += 3) {
    const sm = M.surface(x, d), sl = L.surface(x, d), sh = Hi.surface(x, d);
    const beach = v => v === 'sand' || v === 'mud';   // (the Fundy shore's beach is red mud)
    if (beach(sm)) nSandM++; if (beach(sl)) nSandL++; if (sm === 'water') nWatM++; if (sh === 'water') nWatH++;
    if (sm !== sl || sm !== sh) diff++;
    if (sh === 'water' && PLAY.includes(sm)) reach.push(`${c.id} ${i + 1} at ${x},${d}: ${sm}`);
  }
  if (L.tideBeach) { beachHoles++; if (nSandL > nSandM) wider++; if (nWatH > nWatM) closer++; }
  else if (diff) moved.push(`${c.id} ${i + 1} (${diff} points)`);
});
ok(beachHoles >= 20, `holes with a beach that the tide moves: ${beachHoles}`);
ok(wider === beachHoles, `low tide leaves more sand or mud flat on every one (${wider} of ${beachHoles})`);
ok(closer === beachHoles, `high tide brings the sea closer on every one (${closer} of ${beachHoles})`);
ok(!reach.length, `high water never reaches the fairway, first cut, green or tee ${reach.slice(0, 4).join('; ')}`);
ok(!moved.length, `holes with no beach (cliffs, lakes, inland) play the same at any tide ${moved.slice(0, 4).join('; ')}`);
// the middle tide is the course as it always was
{ const c = COURSES.find(c => c.id === 'oldcourse'), h = c.holes[3], spec = { ...h, _no: 4, _teeVar: true };
  const A = buildHole(spec, c.style, 4, 4004), B = buildHole({ ...spec, _tide: 0 }, c.style, 4, 4004); let d0 = 0;
  for (let d = 0; d < A.total; d += 2) for (let x = -80; x <= 80; x += 2) { if (A.surface(x, d) !== B.surface(x, d) || Math.abs(A.height(x, d) - B.height(x, d)) > 1e-9) d0++; }
  ok(d0 === 0, 'the middle tide plays exactly as before'); }
// which courses get one
const tides = c => { const s = new Set(); for (let k = 0; k < 60; k++) s.add(pickConditions(c, k * 7919 + 3).tide || 0); return [...s].sort(); };
const sea = COURSES.filter(c => c.holes.some((h, i) => buildHole({ ...h, _no: i + 1, _teeVar: true, _tide: 1 }, c.style, i + 1, 1).tideBeach));
ok(sea.every(c => tides(c).length === 3), `every course with a beach gets low, middle and high tides over many rounds (${sea.map(c => c.id).join(', ')})`);
ok(pickConditions(sea[0], 5, 'clear').tide === undefined, 'with "always clear midday" the tide stays in the middle');
console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
