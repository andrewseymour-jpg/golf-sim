// How much calibration helps: a simulated population of players, cameras and swings.
// This models the known error sources; it is not a measurement of real swings.
//   camera set-up (angle, height, distance): a fixed bias per set-up, about 8%
//   body size: the reader measures in torso lengths and assumes a 0.5 m torso
//   implement: hands move faster with a light stick (about 10%) or with nothing (about 15%)
//   each swing: reading noise about 3% (from var.test at 30 fps), plus the golfer's own swing-to-swing spread about 3%
//   self-reported carries: off by up to about 5 yards
import { CLUBS, clubById, defaultPlayer, calibrateFrom, swingFactor, lever, bodyScale, speedForCarry, IMPLEMENTS } from '../js/shot.js';
import { flight } from '../js/physics.js';
const YD = 0.9144;
let seed = 7; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const N = (sd) => { let u = 0; for (let i = 0; i < 6; i++) u += R(); return (u - 3) * sd * Math.SQRT2; };
const env = { height: () => 0, inBounds: () => true };
const carryOf = (club, cs) => -flight({ speed: cs * club.smash, launch: club.launch, dir: 0, back: club.spin, side: 0 }, { x: 0, y: 0, z: 0 }, 0, env).land.z;
const c7 = clubById('7i'), cD = clubById('D');
const rows = { none: [], height: [], cal7: [], cal7D: [] };
for (let n = 0; n < 160; n++) {
  // a golfer
  const H = 155 + R() * 40, torso = 0.0029 * H * (1 + N(0.04));
  const carry7 = (110 + R() * 65) * YD;
  const cs7 = speedForCarry(c7, carry7);
  const g = 1 + N(0.15);                     // how speed grows through their bag
  const csD = cs7 / Math.pow(c7.k, g);
  const impl = ['club', 'stick', 'air'][n % 3];
  const camBias = Math.exp(N(0.08));
  const implBias = (1 / IMPLEMENTS[impl].k) * (1 + N(0.04));
  // the true hand speed in m/s for a club speed (a fixed ratio is fine for the comparison)
  const hand = (cs, club) => cs / (6.2 * club.k) * (club.id === 'D' ? 1.05 : 1) / (club.id === 'D' ? Math.pow(1, 1) : 1);
  const read = (cs, club) => hand(cs, club) * camBias * implBias * (0.5 / torso) * (1 + N(0.03)) * (1 + N(0.03));
  const told7 = carry7 + N(3) * YD, toldD = carryOf(cD, csD) + N(4) * YD;
  const base = Object.assign(defaultPlayer(), { implement: impl });
  const err = (p, scaled) => {
    // a normal swing with each club, read once, run through this player's profile
    const out = {};
    for (const club of [c7, cD]) {
      const trueCs = club === c7 ? cs7 : csD;
      let hs = read(trueCs, club); if (scaled) hs *= bodyScale(p);
      const est = hs * swingFactor(p) * lever(p, club);
      out[club.id] = (carryOf(club, est) - carryOf(club, trueCs)) / YD;
    }
    return out;
  };
  rows.none.push(err(base, false));
  rows.height.push(err(Object.assign({}, base, { heightCm: H }), true));
  const ph = Object.assign({}, base, { heightCm: H });
  const sw7 = Array.from({ length: 5 }, () => read(cs7, c7) * bodyScale(ph));
  const swD = Array.from({ length: 3 }, () => read(csD, cD) * bodyScale(ph));
  rows.cal7.push(err(calibrateFrom(ph, impl, sw7, told7, null, null), true));
  rows.cal7D.push(err(calibrateFrom(ph, impl, sw7, told7, swD, toldD), true));
}
const stat = (arr, k) => { const v = arr.map(r => Math.abs(r[k])).sort((a, b) => a - b); return `median ${v[v.length >> 1].toFixed(0)} yd, 9 in 10 within ${v[Math.floor(v.length * 0.9)].toFixed(0)} yd`; };
const names = { none: 'no calibration', height: 'height only', cal7: '5 swings with a 7 iron', cal7D: '7 iron plus 3 driver swings' };
for (const k of Object.keys(rows)) console.log(names[k].padEnd(30), '7 iron:', stat(rows[k], '7i').padEnd(36), 'driver:', stat(rows[k], 'D'));
