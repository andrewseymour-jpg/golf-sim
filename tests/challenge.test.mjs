// A challenge (December's month, then each week's nine) must play the same from its first day to its last. This takes a fingerprint of this month's
// and next month's challenge: the holes, the locked settings, whether it rains, the shape of the ground and what's
// on it along each hole, and where a set of standard shots and putts come to rest. Each month's fingerprint is
// kept in tests/challenge-lock.json the first time it's seen; after that, any change to a course, the physics,
// the weather or the tides that would alter that month fails here.
//   node tests/challenge.test.mjs            (check, and record months not yet recorded)
// To change a month on purpose before it starts, delete its line in challenge-lock.json and run again.
import fs from 'fs';
import { buildHole, worldEnv } from '../js/course.js';
import { flight, bounceRoll, setConditions, putt } from '../js/physics.js';
import { challenge, LOCK, keepsOldWater } from '../js/challenge.js';
import { isWet, wetConditions } from '../js/weather.js';
const FILE = new URL('./challenge-lock.json', import.meta.url);
const saved = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
let fails = 0, added = 0;
const r3 = v => Math.round(v * 1000) / 1000;
function fingerprint(ch) {
  const c = ch.course;
  let specs = c.holes.map((h, i) => ({ ...h, _no: i + 1 }));
  if (ch.which === 'front') specs = specs.slice(0, 9); if (ch.which === 'back') specs = specs.slice(9);
  setConditions(isWet(ch.cond) ? wetConditions(LOCK.firm, LOCK.greens) : { firm: LOCK.firm, greens: LOCK.greens });
  const parts = [JSON.stringify({ lock: LOCK, wet: isWet(ch.cond), seed: ch.setup.seed, specs })];
  for (const spec of specs) {
    // the game keeps a course's old ponds through a month it's the challenge for (keepsOldWater), so do the same
    const mid = new Date(ch.mid), keep = keepsOldWater(c.id, mid);
    const H = buildHole(keep ? { ...spec, _keepWater: true } : spec, c.style, spec._no, (c.seed || 1) * 1000 + spec._no), env = worldEnv(H);
    const out = [r3(H.pin.x), r3(H.pin.d)];
    // the ground and what it is, on a band either side of the line from the tee to the pin
    const L = Math.hypot(H.pin.x, H.pin.d);
    for (let k = 0; k <= 40; k++) for (const s of [-30, -10, 0, 10, 30]) {
      const t = k / 40, ux = H.pin.x / L, ud = H.pin.d / L, x = H.pin.x * t + ud * s, d = H.pin.d * t - ux * s;
      out.push(r3(H.height(x, d)), H.surface(x, d));
    }
    // standard shots from the tee: where they come to rest
    for (const [sp, la, back, off] of [[66, 12, 2800, 0], [58, 14, 3600, -0.05], [50, 17, 5200, 0.04], [40, 24, 7400, 0]]) {
      const h = Math.atan2(H.pin.x, H.pin.d) + off;
      const f = flight({ speed: sp, launch: la, back }, { x: 0, y: H.height(0, 0), z: 0 }, h, env), r = bounceRoll(f, env);
      out.push(r.result, r3(r.end.x), r3(r.end.z));
    }
    // and a few putts across the green
    for (const [dx, dd, v] of [[4, -6, 2.4], [-5, 3, 2.0], [2, 7, 2.8]]) {
      const st = { x: H.pin.x + dx, y: H.height(H.pin.x + dx, H.pin.d + dd), z: -(H.pin.d + dd) }, hd = Math.atan2(-dx, -dd);
      const r = putt(v, hd, st, env); out.push(r.result, r3(r.end.x), r3(r.end.z));
    }
    parts.push(out.join(','));
  }
  // a short, stable hash of all of it
  let a = 0x811c9dc5 >>> 0, b = 0x01000193; const str = parts.join('|');
  for (let i = 0; i < str.length; i++) { a ^= str.charCodeAt(i); a = Math.imul(a, b) >>> 0; }
  return a.toString(16).padStart(8, '0') + '-' + str.length;
}
// this one and the next, from today, from the last day of December and from the first weeks of 2027
const seen = new Set();
for (const at of [new Date(), new Date('2026-12-31T12:00:00-04:00'), new Date('2027-01-02T12:00:00-04:00'), new Date('2027-01-05T12:00:00-04:00')]) for (const off of [0, 1]) {
  const ch = challenge(off, at); if (!ch || seen.has(ch.ym)) continue; seen.add(ch.ym);
  const fp = fingerprint(ch);
  if (!saved[ch.ym]) { saved[ch.ym] = { course: ch.name, fp }; added++; console.log(`recorded ${ch.ym} ${ch.name}: ${fp}`); }
  else if (saved[ch.ym].fp !== fp) { fails++; console.log(`FAIL ${ch.ym} ${ch.name}: the challenge would play differently (was ${saved[ch.ym].fp}, now ${fp})`); }
  else console.log(`ok   ${ch.ym} ${ch.name} plays the same (${fp})`);
}
if (added) fs.writeFileSync(FILE, JSON.stringify(saved, null, 2) + '\n');
console.log(fails ? 'FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
