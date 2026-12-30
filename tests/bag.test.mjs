// The same clubs for everyone: whoever swings, a full swing carries the standard bag's distance (a driver about 250
// yards), and an easy swing goes less, by the same share as before the change.
import { CLUBS, clubById, defaultPlayer, makeShot, clubDistances, expectedClubSpeed, swingFactor, lever, standardBag } from '../js/shot.js';
import { flight } from '../js/physics.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const YD = 0.9144;
let lo = 60, hi = 140;
for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; const d = clubDistances({ ...defaultPlayer(), driverMph: mid, gamma: 1 }).find(c => c.id === 'D').carry / YD; if (d < 250) lo = mid; else hi = mid; }
const STD = (lo + hi) / 2;
const env = { height: () => 0, inBounds: () => true };
const carry = (prof, id, p) => {
  const club = clubById(id);
  const sw = { handSpeed: expectedClubSpeed(prof, club) * p / (swingFactor(prof) * lever(prof, club)), full: p > 0.7, tempo: 3, backswing: 0.9, downswing: 0.3, rise: null, handDip: 0, lift: 0, headLift: 0, sway: 0, shOpen: 0, hipOpen: 0, handLead: 0.05, keyboard: false };
  return { sw, club };
};
// a shot from a hand speed, played with a profile
const fly = (prof, sw, club) => { const s = makeShot(sw, club, prof, club.id === 'D' ? 'tee' : 'fairway', null); return -flight({ speed: s.ballSpeed, launch: s.launch, dir: 0, back: s.back, side: 0 }, { x: 0, y: 0, z: 0 }, 0, env).land.z / YD; };
const kid = { ...defaultPlayer(), driverMph: 61, gamma: 1.7, factor: 2.1, cal: { air: { factor: 11.5 } }, implement: 'air', bag: { D: { carry: 97 } }, autoCal: false };
const big = { ...defaultPlayer(), driverMph: 112, gamma: 0.9, cal: { club: { factor: 7.4 } }, implement: 'club', autoCal: false };
for (const [name, p] of [['a child (61 mph, own driver about 100 yards)', kid], ['a big hitter (112 mph)', big], ['the default player', defaultPlayer()]]) {
  const S = standardBag(p, STD);
  const full = carry(p, 'D', 1), half = carry(p, 'D', 0.6), seven = carry(p, '7i', 1);
  const dFull = fly(S, full.sw, full.club), dHalf = fly(S, half.sw, half.club), d7 = fly(S, seven.sw, seven.club);
  const own = fly(p, full.sw, full.club);
  ok(Math.abs(dFull - 250) < 6, `${name}: their own full driver swing carries ${dFull.toFixed(0)} yards (it went ${own.toFixed(0)} before)`);
  ok(dHalf < dFull * 0.8, `${name}: an easy swing (60% speed) goes less, ${dHalf.toFixed(0)} yards`);
  const std7 = clubDistances({ ...defaultPlayer(), driverMph: STD, gamma: 1 }).find(c => c.id === '7i').carry / YD;
  ok(Math.abs(d7 - std7) < 5, `${name}: a full 7 iron carries ${d7.toFixed(0)} yards, the bag's ${std7.toFixed(0)}`);
}
const tab = clubDistances(standardBag(kid, STD)).map(c => c.id + ' ' + Math.round(c.carry / YD)).join(', ');
console.log('  the bag: ' + tab);
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
