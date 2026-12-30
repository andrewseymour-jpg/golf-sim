// Golf poker's walls (Dec 30): a ball hit at a wall on purpose should be no better a way to pick a card than aiming at
// the card. For shots with the same small misses in power and direction, how often does a ball aimed at a card
// take that card, against how often a ball aimed off the table takes any one card? Real flights, walls and all.
//   node tests/pokerwall.test.mjs
import * as P from '../js/poker.js';
import { flight } from '../js/physics.js';
let f = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) f++; };
const YD = 0.9144, C9 = 122 * YD, T = P.tableOf(C9);
const env = { height: () => 0, inBounds: () => true, rock: (x, y, z) => P.wallAt(x, y, z, T), wind: null };
const fly = (speed, deg) => flight({ speed, launch: 21, dir: 0, back: 8400, side: 0 }, { x: 0, y: 0.03, z: 0 }, deg * Math.PI / 180, env);
// the full 9 iron's ball speed (no wall in the way: aim straight)
let lo = 10, hi = 80; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (-fly(m, 0).land.z < C9) lo = m; else hi = m; } const V = lo;
let s = 12345; const R = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, gauss = () => { let a = 0; for (let i = 0; i < 6; i++) a += R(); return a - 3; };
// a player's misses: about 5% in power and 2.5 degrees in direction (one sigma)
const shoot = (pw, deg) => { const fl = fly(V * Math.sqrt(pw) * (1 + 0.05 * gauss()), deg + 2.5 * gauss()); return { spot: P.spotAt(fl.land.x, -fl.land.z, T), walled: !!(fl.wallT && fl.wallT.length) }; };
const N = 400;
// aimed at a card: each spot, the power and direction that land on its middle
let hitAim = 0, tries = 0;
for (let row = 0; row < P.ROWS; row++) for (let col = 0; col < P.COLS; col++) {
  const c = P.cellOf(col, row, T), deg = Math.atan2(c.x, c.d) * 180 / Math.PI;
  let pl = 0.02, ph = 1.3; for (let k = 0; k < 30; k++) { const m = (pl + ph) / 2, fl = fly(V * Math.sqrt(m), deg); if (Math.hypot(fl.land.x, fl.land.z) < Math.hypot(c.x, c.d)) pl = m; else ph = m; }
  for (let i = 0; i < N / 10; i++) { const r = shoot(pl, deg); tries++; if (!r.spot.short && r.spot.slot === row * P.COLS + col) hitAim++; }
}
const pAim = hitAim / tries;
// aimed at a wall: hard and long at the back wall, hard and wide at a side wall; the best any one spot gets
let best = 0, bestWhat = '';
for (const [pw, deg] of [[1.25, 0], [1.4, 0], [1.25, 25], [1.25, 32], [0.9, 35], [1.1, 38], [0.7, 45], [1.0, 28]]) {
  const cnt = {}; let walled = 0;
  for (let i = 0; i < N; i++) { const r = shoot(pw, deg); if (r.walled) walled++; if (!r.spot.short) cnt[r.spot.slot] = (cnt[r.spot.slot] || 0) + 1; }
  const top = Math.max(0, ...Object.values(cnt)) / N;
  console.log(`     at the wall, power ${pw}, ${deg} deg: ${Math.round(walled / N * 100)}% hit the wall, the likeliest card ${Math.round(top * 100)}%`);
  if (top > best) { best = top; bestWhat = `${pw} power, ${deg} deg`; }
}
console.log(`     aimed at a card: ${Math.round(pAim * 100)}% take it`);
ok(best < pAim, `aiming at a card (${Math.round(pAim * 100)}%) beats any wall shot for picking a card (best ${Math.round(best * 100)}%, ${bestWhat})`);
console.log(f ? f + ' FAILED' : 'all passed');
