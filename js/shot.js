// Turns a swing (and the wiffle ball reading, if any) into a golf shot.
// The camera can't see the club face, so direction comes from body clues, and the game smooths
// small errors (set by the assist level) while letting big mistakes through.

import { flight, putt as rollPutt, greenRoll, puttSpeed } from './physics.js?v=fffd6c067b';

export const CLUBS = [
  { id: 'D',  name: 'Driver', k: 1.00, smash: 1.47, launch: 12.5, spin: 2700, loft: 10.5 },
  { id: '3W', name: '3 wood', k: 0.95, smash: 1.45, launch: 11.5, spin: 3600, loft: 15 },
  { id: '5W', name: '5 wood', k: 0.92, smash: 1.43, launch: 12.5, spin: 4200, loft: 19 },
  { id: '4H', name: 'Hybrid', k: 0.90, smash: 1.41, launch: 13, spin: 4500, loft: 22 },
  { id: '5i', name: '5 iron', k: 0.87, smash: 1.37, launch: 13, spin: 5200, loft: 26 },
  { id: '6i', name: '6 iron', k: 0.85, smash: 1.35, launch: 14.5, spin: 6000, loft: 30 },
  { id: '7i', name: '7 iron', k: 0.83, smash: 1.33, launch: 16.5, spin: 6800, loft: 34 },
  { id: '8i', name: '8 iron', k: 0.81, smash: 1.31, launch: 18.5, spin: 7600, loft: 38 },
  { id: '9i', name: '9 iron', k: 0.79, smash: 1.28, launch: 21, spin: 8400, loft: 42 },
  { id: 'PW', name: 'Pitching wedge', k: 0.77, smash: 1.25, launch: 24, spin: 9200, loft: 46 },
  { id: 'GW', name: 'Gap wedge', k: 0.75, smash: 1.22, launch: 27, spin: 9800, loft: 50 },
  { id: 'SW', name: 'Sand wedge', k: 0.73, smash: 1.18, launch: 31, spin: 10200, loft: 56 },
  { id: 'P',  name: 'Putter', k: 0, smash: 0, launch: 0, spin: 0, loft: 3 }
];
export const clubById = id => CLUBS.find(c => c.id === id) || CLUBS[6];

// Player profile: how hand speed turns into club speed. Driver club speed for an average golfer: about 93 mph.
export function defaultPlayer() {
  return { driverMph: 93, factor: 6.2, puttFactor: 1.7, autoCal: true, calSwings: [], assist: 'medium', hand: 'right', gimme: 0.9, history: {} };
}

const ASSIST = {
  low:    { speedKeep: 0.85, dirDead: 1.0, dirGain: 1.0,  curveGain: 1.0,  faultMult: 0.85, puttHelp: 0.1, topNeed: 1.0 },
  medium: { speedKeep: 0.6,  dirDead: 2.5, dirGain: 0.8,  curveGain: 0.75, faultMult: 1.0,  puttHelp: 0.35, topNeed: 1.1 },
  high:   { speedKeep: 0.4,  dirDead: 4.0, dirGain: 0.6,  curveGain: 0.5,  faultMult: 1.25, puttHelp: 0.55, topNeed: 1.6 }
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// what an average swing looks like before we know the player
const BASE0 = { handDip: 0, lift: 0, headLift: 0, openGap: 0.3, handLead: 0.05, sway: 0.15 };

// Remember this player's usual swing: medians of their recent full swings
export function learnSwing(player, swing) {
  if (!swing.full || swing.putt || swing.keyboard || (swing.rise != null && swing.rise < 0.82 * fullRise(player))) return player;   // part swings set up and move differently
  const p = Object.assign({}, player);
  const hist = (p.baseHist || []).concat([{ handDip: swing.handDip, lift: swing.lift, headLift: swing.headLift || 0, openGap: swing.shOpen - swing.hipOpen, handLead: swing.handLead, sway: swing.sway || 0 }]).slice(-12);
  p.baseHist = hist;
  const b = { n: hist.length };
  for (const k of Object.keys(BASE0)) { const v = hist.map(h => h[k]).sort((x, y) => x - y); b[k] = v[Math.floor(v.length / 2)]; }
  p.base = b;
  return p;
}
const MPH = 2.23694;

// Club head speed (m/s) the player would make with a normal full swing of this club
export function expectedClubSpeed(player, club) { return player.driverMph / MPH * lever(player, club); }

// ---- what you swing, and calibration ----
// The camera follows your hands, not the club. A light stick lets the hands move faster for the same effort
// than a real club does, and an empty-handed swing faster again, so each one gets its own scale.
export const IMPLEMENTS = {
  club:  { name: 'A real club (add a wiffle ball for the truest start line)', short: 'Real club', k: 1.0 },
  stick: { name: 'Any stick: a broom, a stick or a trainer. The game takes it to reach the floor', short: 'Any stick', k: 0.9 },
  air:   { name: 'Nothing (an air swing)', short: 'Air swing', k: 0.85 }
};
// how club speed grows from wedge to driver for this player: k^g (g = 1 is the standard bag)
export function lever(player, club) { return Math.pow(club.k, player.gamma || 1); }
// hand speed (m/s, as the camera reads it) to club speed for this club
export function swingFactor(player) {
  const impl = player.implement || 'club', cal = player.cal || {};
  if (cal[impl]) return cal[impl].factor;
  // not calibrated with this one: borrow another calibration and adjust for the weight
  for (const k of Object.keys(cal)) if (cal[k]) return cal[k].factor * IMPLEMENTS[impl].k / IMPLEMENTS[k].k;
  return player.factor * IMPLEMENTS[impl].k;
}
// The same clubs for everyone (Swing Training plan, part 2, Dec 30; Andrew, Dec 29: "all players hit the default
// distance of the clubs like a video game"): the player's own swing still says how hard they swung, measured against
// their own full swing, but a full swing carries the standard bag's distance, a driver about 250 yards. Each scale
// from hand speed to club speed grows by the same share as the driver speed, so the power of a swing is unchanged
// and only where a full one goes is the same for all. Their own club carries (bag) are set aside.
export function standardBag(player, mph) {
  const own = player.driverMph > 1 ? player.driverMph : mph, k = mph / own;
  const cal = {}; for (const [i, c] of Object.entries(player.cal || {})) cal[i] = c ? { ...c, factor: c.factor * k } : c;
  return { ...player, driverMph: mph, gamma: 1, factor: (player.factor || 6.2) * k, cal, bag: {}, std: true };
}
// body scale: the swing reader measures in torso lengths and assumes a 0.5 m torso; a known height fixes that
export function bodyScale(player) { return player.heightCm ? (player.heightCm * 0.0029) / 0.5 : 1; }

// club speed (m/s) that carries a club a given distance on a calm day
export function speedForCarry(club, carryM) {
  let lo = 8, hi = 70;
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    const f = flight({ speed: mid * club.smash, launch: club.launch, dir: 0, back: club.spin, side: 0 }, { x: 0, y: 0, z: 0 }, 0, { height: () => 0, inBounds: () => true });
    if (-f.land.z < carryM) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}
// robust middle and spread of a few swings: drops ones far from the rest
export function robust(vals) {
  const v = vals.slice().sort((a, b) => a - b);
  if (!v.length) return { mid: 0, spread: 0, kept: [] };
  const med = v[Math.floor(v.length / 2)];
  const mad = v.map(x => Math.abs(x - med)).sort((a, b) => a - b)[Math.floor(v.length / 2)] || med * 0.02;
  const kept = v.filter(x => Math.abs(x - med) <= 3 * 1.4826 * mad + med * 0.02);
  const mean = kept.reduce((a, b) => a + b, 0) / kept.length;
  const sd = Math.sqrt(kept.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, kept.length - 1));
  return { mid: mean, spread: sd / mean, kept, dropped: v.length - kept.length };
}
// The calibration: swings with a 7 iron (and, if given, a driver) plus the carries the player really hits.
// Sets this implement's scale, the player's normal speed, and how speed grows through the bag.
// sw7, swD: lists of hand speeds (already scaled for height). carry7, carryD: metres, carryD optional.
export function calibrateFrom(player, impl, sw7, carry7, swD, carryD) {
  const p = Object.assign({}, player, { cal: Object.assign({}, player.cal || {}) });
  const c7 = clubById('7i'), cD = clubById('D');
  const r7 = robust(sw7);
  const cs7 = speedForCarry(c7, carry7);
  let gamma = player.gamma || 1, csD = null, rD = null;
  if (carryD && swD && swD.length) {
    rD = robust(swD);
    csD = speedForCarry(cD, carryD);
    // the hands move a little faster with the driver; the rest of the gain comes from the longer club
    const handRatio = rD.mid / r7.mid, wanted = cs7 / csD;
    gamma = clamp(Math.log(wanted * handRatio) / Math.log(c7.k), 0.4, 2.2);
  } else if (carryD) { csD = speedForCarry(cD, carryD); gamma = clamp(Math.log(cs7 / csD) / Math.log(c7.k), 0.4, 2.2); }
  p.gamma = gamma;
  p.driverMph = (csD || cs7 / Math.pow(c7.k, gamma)) * MPH;
  const factor = cs7 / (Math.pow(c7.k, gamma) * r7.mid);
  p.cal[impl] = { factor, n: r7.kept.length + (rD ? rD.kept.length : 0), spread: r7.spread, spreadD: rD ? rD.spread : null, carry7, carryD: carryD || null, at: Date.now() };
  p.implement = impl;
  p.factor = factor / IMPLEMENTS[impl].k;
  p.autoCal = false;
  p.calSwings = [];
  return p;
}

// Shrink small errors, keep big ones
function shape(v, dead, gain) {
  const a = Math.abs(v), big = dead * 2.5;
  let out;
  if (a <= dead) out = a * 0.25;
  else if (a <= big) out = dead * 0.25 + (a - dead) * gain;
  else out = dead * 0.25 + (big - dead) * gain + (a - big) * 1.1;     // big mistakes come through in full
  return Math.sign(v) * out;
}

// swing: features from swing.js. ball: reading from ball.js or null. lie: surface name.
// how far out the other side a picked shape starts, per degree of bend (camera swings)
export const SHAPE_START = { driver: 0.95, wood: 1.15, iron: 1.0, wedge: 0.9 };
export function makeShot(swing, club, player, lie, ball) {
  const A = ASSIST[player.assist] || ASSIST.medium;
  const handed = player.hand === 'left' ? -1 : 1;
  const notes = [];
  // ---- speed ----
  let measured = swing.handSpeed * swingFactor(player) * lever(player, club);   // club head m/s
  const expected = expectedClubSpeed(player, club);
  // a part swing is a shorter backswing as well as a slower one, so both count. With a full-length backswing the
  // hands' speed alone sets the power (a slow full swing is a soft shot); the shorter the backswing below about 90% of
  // this player's full one, the more its length counts too (up to 40%), which steadies the camera's speed reading on a
  // short swing, and a short swing carries a little more than its share of speed, as a real pitch or chip does
  const lenR = !swing.keyboard && swing.rise != null ? clamp(swing.rise / fullRise(player), 0.05, 1.1) : null;
  if (lenR != null && !swing.putt && lenR < 0.9) {
    const sR = Math.max(0.01, measured / Math.max(1, expected)), w = clamp((0.9 - lenR) / 0.5, 0, 1);
    let pw = Math.pow(sR, 1 - 0.4 * w) * Math.pow(lenR / 0.9, 0.4 * w);
    if (pw < 1) pw = Math.pow(pw, 1 - 0.2 * w);
    measured = expected * pw;
  }
  let clubSpeed;
  // how hard you swing is how hard it goes, smoothly from a soft chip to full. Only a swing close to your normal one
  // is evened out a little toward it (within about 6% fully, fading out by 28%), so small wobbles in a full swing
  // don't change the club's distance, while a deliberately soft or hard swing comes through as it was
  const ratio = measured / Math.max(1, expected);
  const near = clamp(1 - (Math.abs(ratio - 1) - 0.06) / 0.22, 0, 1);
  clubSpeed = expected + (measured - expected) * (1 - (1 - A.speedKeep) * near);
  clubSpeed = clamp(clubSpeed, 2, 62);
  let smash = club.smash, launch = club.launch, spin = club.spin * Math.pow(clamp(clubSpeed / Math.max(10, expected), 0.25, 1.4), 0.85);   // a part swing spins it less
  // ---- your normal swing ----
  // Body clues are measured against this player's own usual swing, so camera height and build don't read as faults.
  // Until a few swings are in, the clues count for less.
  const base = player.base || {};
  const n = (base.n || 0);
  const trust = n >= 3 ? 1 : 0.35 + 0.2 * n;
  const dev = (k, v) => (base[k] != null && n >= 2 ? v - base[k] : v - (BASE0[k] || 0)) * trust;
  // rising or dipping is already measured against your own address, so it counts in full from the first swing
  const devS = (k, v) => base[k] != null && n >= 2 ? v - base[k] : v - (BASE0[k] || 0);
  const dDip = devS('handDip', swing.handDip), dLift = devS('lift', swing.lift), dHead = devS('headLift', swing.headLift || 0);
  const dGap = dev('openGap', (swing.shOpen - swing.hipOpen)), dLead = dev('handLead', swing.handLead), dSway = dev('sway', swing.sway || 0);
  // ---- strike: thin, topped, fat ----
  let strike = 'pure';
  const topScore = Math.max(0, -dDip) * 3 + Math.max(0, dLift) * 1.5 + Math.max(0, dHead) * 0.8;
  const fatScore = Math.max(0, dDip) * 2.4 + Math.max(0, -dLift) * 1.0;
  if (ball && ball.launch != null && ball.conf >= 0.6) {
    if (ball.launch < 4 && club.launch > 8) strike = 'topped';
    else if (ball.launch > club.launch + 22) strike = 'skied';
    else launch = clamp(0.5 * club.launch + 0.5 * ball.launch, club.launch - 10, club.launch + 12);
  }
  if (strike === 'pure') {
    if (topScore > 1.4 * A.topNeed) strike = 'topped';
    else if (topScore > 0.75 * A.topNeed) strike = 'thin';
    else if (fatScore > 1.1 * A.topNeed) strike = 'fat';
  }
  if (strike === 'topped') { smash *= 0.42; launch = 2.5; spin = 900; notes.push('Topped it'); }
  else if (strike === 'thin') { smash *= 0.88; launch = Math.max(4, launch - 5); spin *= 0.55; }
  else if (strike === 'fat') { smash *= 0.62; launch += 3; spin *= 0.85; }
  else if (strike === 'skied') { smash *= 0.55; launch = Math.min(60, club.launch + 28); spin *= 1.3; notes.push('Skied it'); }
  // casting: speed peaks long before impact
  if (swing.full && swing.early > 0.55) { smash *= 0.96; notes.push('Early release'); }
  // ---- direction: path and face from body clues ----
  // shoulders more open than hips at impact = over the top = out-to-in path
  // Shoulder and hip turn seen from the front are noisy, so they only nudge the path a little
  let path = clamp(dGap * 8, -5, 5);                                      // + = in-to-out (to the right), - = out-to-in
  if (swing.pathDeg != null) path = path * 0.7 + clamp(swing.pathDeg, -8, 8) * 0.3;
  // hands ahead = face held open; hands behind (flip) = face shut. Fast, rushed tempo shuts it too.
  let face = clamp(dLead * 9, -7, 7) + path * 0.25;
  if (swing.full && swing.tempo < 2.0) face -= (2.0 - swing.tempo) * 4;
  if (swing.full && swing.early > 0.55) face += 2.5;
  if (dSway > 0.35) face += (dSway - 0.35) * 6;                            // sliding toward the target more than usual leaves it open
  if (ball && ball.dir != null && ball.conf >= 0.6) face = face * 0.3 + ball.dir * 0.7;
  // keyboard swings say their face and path directly
  if (swing.kb) { face = swing.kb.face; path = swing.kb.path; }
  path *= A.faultMult; face *= A.faultMult;
  let startDir = 0.78 * face + 0.22 * path;
  let curve = face - path;                                                // + = curves right
  startDir = clamp(shape(startDir, A.dirDead, A.dirGain), -22, 22);
  curve = clamp(shape(curve, A.dirDead * 1.5, A.curveGain), -14, 14);
  if (strike === 'topped') curve *= 0.3;
  // a shot shape picked on the keyboard: the ball starts out the other side of the line and bends back to it
  // (bend: degrees of curve, - = curves left on screen)
  let shapeStart = 0;
  if (swing.kb && swing.kb.bend) { const bc = swing.kb.bend * handed * (strike === 'topped' ? 0.3 : 1); curve += bc; shapeStart = -bc * (swing.kb.startK != null ? swing.kb.startK : 1) * (club.id === 'PW' || club.id === 'GW' || club.id === 'SW' || club.id === 'LW' ? 1 : 1.2); startDir += shapeStart; }
  // a shape picked with the hand spots or buttons for a camera swing (Andrew, Dec 29: draw and fade "don't seem to do
  // much in sim mode"; they did nothing at all, as only keyboard swings carried them). It adds to the swing's own
  // shape: the ball starts out the other side and curls back toward the line. The start line follows the power, so a
  // part swing, which curls less, isn't simply pushed off line; a chip near the green bends only a touch.
  let shapeBend = 0;
  if (!swing.kb && swing.pick && swing.pick.bend) {
    const pr = clamp(clubSpeed / Math.max(10, expected) * (swing.pick.nearK || 1), 0.15, 1.1);
    const bc = swing.pick.bend * handed * (strike === 'topped' ? 0.3 : 1) * Math.min(1, 0.35 + 0.65 * pr);
    const sk = club.id === 'D' ? SHAPE_START.driver : /^(3W|5W|4H)$/.test(club.id) ? SHAPE_START.wood : /^(PW|GW|SW|LW)$/.test(club.id) ? SHAPE_START.wedge : SHAPE_START.iron;
    curve += bc; shapeBend = bc; shapeStart = -bc * sk * Math.pow(pr, 1.6); startDir += shapeStart;
  }
  // a keyboard shank (a press well outside the strike zones): off the hosel, the ball shoots away low and weak to the
  // golfer's open side and barely curves
  const shankK = swing.kb && swing.kb.shank ? swing.kb.shank : 0;
  if (shankK) { startDir += shankK; curve *= 0.25; smash *= 0.62; launch = Math.max(5, launch - 6); spin *= 0.7; }
  // face-to-path tilts the spin axis about two degrees per degree; side spin follows from the tilt
  // (a picked shape tilts it on top of what the swing did, so it still shows when the swing itself curves a lot)
  const tilt = clamp(clamp((curve - shapeBend) * 2.8, -40, 40) + shapeBend * 2.8, -55, 55) * Math.PI / 180;
  const sideSpin = spin * Math.tan(tilt);
  // spin picked on the keyboard: + = extra backspin (checks up), - = topspin (runs out)
  const spinPick = swing.kb ? swing.kb.spin : swing.pick ? swing.pick.spin : 0;
  if (spinPick) { const k = spinPick; spin *= k > 0 ? 1 + 0.38 * k : 1 + 0.42 * k; if (k < 0) launch -= 1.2; }
  // ---- lie ----
  if (lie === 'first') { smash *= 0.98; spin *= 0.88; }
  else if (lie === 'rough') { smash *= 0.9; spin *= 0.65; notes.push('Out of the rough'); }
  else if (lie === 'native') { smash *= 0.78; spin *= 0.5; launch += 2; notes.push('Out of the long grass'); }
  else if (lie === 'sand') { smash *= club.id === 'SW' || club.id === 'GW' ? 0.72 : 0.6; spin *= 0.5; launch += 2; }
  else if (lie === 'mud') { smash *= club.id === 'SW' || club.id === 'GW' || club.id === 'PW' ? 0.7 : 0.62; spin *= 0.4; launch += 1; }   // the ball sits down in the wet mud
  else if (lie === 'tee' && club.id !== 'D' && club.id !== '3W') { /* irons off a tee: fine */ }
  else if (lie !== 'tee' && club.id === 'D') { smash *= 0.88; launch -= 2; notes.push('Driver off the deck'); }
  // ---- label ----
  // a fat or thin strike flies as one, but isn't named (Andrew, Dec 25): it gets the shape's name like any other
  let label = strike === 'pure' || strike === 'fat' || strike === 'thin' ? '' : strike[0].toUpperCase() + strike.slice(1);
  if (!label) {
    const sd = (startDir - shapeStart) * handed, cv = curve * handed;
    // curve is measured from the golfer's side: + bends away from them (fade, slice) for either hand
    if (Math.abs(cv) > 5.5) label = curve > 0 ? "Slice" : "Hook";
    else if (Math.abs(cv) > 4) label = curve > 0 ? 'Big fade' : 'Big draw';
    else if (Math.abs(cv) > 2) label = curve > 0 ? "Fade" : "Draw";
    if (Math.abs(sd) > 6) label = (sd * handed > 0 ? 'Push' : 'Pull') + (label ? ' ' + label.toLowerCase() : '');
    if (!label) label = Math.abs(sd) < 2 && Math.abs(cv) < 2 ? 'Pure' : 'Solid';
    if (shankK) label = 'Shank';
  }
  return {
    club: club.id, clubSpeed, ballSpeed: clubSpeed * smash, launch: clamp(launch, 1, 62),
    dir: startDir * handed, back: spin, side: sideSpin * handed,
    strike, label, notes, measuredSpeed: measured, expectedSpeed: expected, tempo: swing.tempo, power: clubSpeed / Math.max(1, expected),
    launchMeasured: !!(ball && ball.launch != null && ball.conf >= 0.6), dirMeasured: !!(ball && ball.dir != null && ball.conf >= 0.6)
  };
}

// Putts: speed from the stroke, helped toward the right pace by the assist level
export function makePutt(swing, player, distToHole, slopeAlong) {
  const A = ASSIST[player.assist] || ASSIST.medium;
  let speed = swing.handSpeed * player.puttFactor;
  // the speed that would roll the ball just past the hole on a flat green (slow-down set by the green speed)
  const ideal = puttSpeed(distToHole + 0.35) * (1 + clamp(slopeAlong || 0, -0.05, 0.05) * 6);
  if (!swing.kbPutt) speed = speed + (ideal - speed) * A.puttHelp;   // keyboard putts are exactly what you set on the meter
  const dir = clamp(shape((swing.handLead || 0) * 5, 1.2, 0.6), -6, 6);
  return { putt: true, ballSpeed: clamp(speed, 0.2, 9), dir, label: speed > ideal * 1.35 ? 'Too firm' : speed < ideal * 0.7 ? 'Short' : 'Good pace', measured: swing.handSpeed * player.puttFactor, ideal, power: clamp(speed, 0.2, 9) / Math.max(0.05, ideal) };
}

// Calibration: after a few full swings with one club, scale so their average gives the carry the player says they hit
export function calibrate(player, swings, club, carryYards) {
  if (!swings.length) return player;
  const handAvg = swings.reduce((a, s) => a + s.handSpeed, 0) / swings.length;
  // find the club speed that carries that far
  const want = carryYards * 0.9144;
  let lo = 10, hi = 65;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    const f = flight({ speed: mid * club.smash, launch: club.launch, dir: 0, back: club.spin, side: 0 }, { x: 0, y: 0, z: 0 }, 0, { height: () => 0, inBounds: () => true });
    if (-f.land.z < want) lo = mid; else hi = mid;
  }
  const cs = (lo + hi) / 2;
  const p = Object.assign({}, player);
  p.factor = cs / club.k / Math.max(0.5, handAvg);
  p.driverMph = cs / club.k * MPH;
  p.autoCal = false;
  return p;
}

// how far back this player's hands go on a full swing (torso lengths above address), learned from their full swings
export const fullRise = player => player.fullRise || 2.8;
export const FULL_RISE_FLOOR = 0.6;
// a swing that looks like the player's full one: about as long a backswing as their usual full swing. Part swings
// (chips, pitches, half swings) never change the calibration or the learned backswing
export function looksFull(player, swing) { return !!swing.full && !swing.putt && !swing.keyboard && swing.rise != null && swing.rise >= 0.82 * fullRise(player); }
// learn the full backswing from swings that look full (the median of the last 10)
export function learnRise(player, swing) {
  if (swing.putt || swing.keyboard || swing.rise == null || !swing.full || swing.rise < Math.min(1.4, 0.82 * fullRise(player))) return player;
  if (swing.rise < 0.82 * fullRise(player) && (player.riseHist || []).length >= 3) return player;
  const p = Object.assign({}, player); p.riseHist = (p.riseHist || []).concat([swing.rise]).slice(-10);
  // (the floor is low enough for a compact full swing; a player whose swings reach high never comes near it)
  const v = p.riseHist.slice().sort((a, b) => a - b); if (v.length >= 3) p.fullRise = clamp(v[Math.floor(v.length / 2)], FULL_RISE_FLOOR, 4.2);
  return p;
}
// Auto calibration: the first few full swings set the scale so this player's normal swing is the profile's normal swing
export function autoCalibrate(player, swing, club) {
  if (!player.autoCal || !looksFull(player, swing)) return player;
  // well under the speed of the full swings so far: a soft one, whatever its length
  const hs0 = (player.calSwings || []).map(s => s.hs).sort((a, b) => a - b), med0 = hs0.length >= 2 ? hs0[Math.floor(hs0.length / 2)] : 0;
  if (med0 && swing.handSpeed < med0 * 0.78) return player;
  const p = Object.assign({}, player);
  p.calSwings = (p.calSwings || []).concat([{ hs: swing.handSpeed }]).slice(-8);
  if (p.calSwings.length >= 2) {
    const sorted = p.calSwings.map(s => s.hs).sort((a, b) => a - b);
    const med = sorted[Math.floor(sorted.length / 2)];
    // scale so this player's usual swing is the profile's usual speed (for the current implement)
    const f = (p.driverMph / MPH) / Math.max(0.5, med) / IMPLEMENTS[p.implement || 'club'].k;
    // the first 8 full swings set the scale; after that it moves at most a quarter of 1% a swing, so a run of easy
    // swings never makes an easy swing go full distance (no drift in power)
    p.autoN = (p.autoN || 0) + 1;
    p.factor = p.autoN <= 8 || !p.factor ? f : p.factor * clamp(f / p.factor, 0.9975, 1.0025);
  }
  return p;
}

// A scale that reads high: several full-length swings in a row well over 100% (more than 125%) means the saved scale
// was set from soft swings, not that the player got 25% stronger. After the 4th such swing in a row, the scale comes
// down so the middle of those swings reads 105%; a normal swing in between starts the count again. Works for an
// auto scale and for a calibration alike (it only ever lowers it, and never by more than a quarter at a time)
export function selfCorrect(player, swing, club) {
  if (!looksFull(player, swing)) return player;
  const ratio = swing.handSpeed * swingFactor(player) * lever(player, club) / Math.max(1, expectedClubSpeed(player, club));
  const p = Object.assign({}, player);
  if (ratio <= 1.25) { p.hot = 0; p.hotR = []; return p; }
  p.hot = (p.hot || 0) + 1; p.hotR = (p.hotR || []).concat([ratio]).slice(-4);
  if (p.hot < 4) return p;
  const v = p.hotR.slice().sort((a, b) => a - b), med = (v[1] + v[2]) / 2, k = clamp(1.05 / med, 0.75, 1);
  const impl = p.implement || 'club';
  if (p.cal && p.cal[impl]) p.cal = Object.assign({}, p.cal, { [impl]: Object.assign({}, p.cal[impl], { factor: p.cal[impl].factor * k }) });
  else p.factor = (p.factor || 6.2) * k;
  p.hot = 0; p.hotR = []; p.selfCorrected = (p.selfCorrected || 0) + 1;
  return p;
}

// Carry (metres) for a club's normal full swing: used for auto club choice.
// wind (optional): {tail, cross} in m/s relative to the shot, tail + = helping, cross + = blowing to the right
export function clubDistances(player, wind, air) {
  const env = { height: () => 0, inBounds: () => true, surface: () => 'fairway', slope: () => ({ gx: 0, gz: 0 }), wind: wind ? { x: wind.cross || 0, z: -(wind.tail || 0) } : null, g: air ? air.g : undefined, rho: air ? air.rho : undefined };
  return CLUBS.filter(c => c.id !== 'P').map(c => {
    const cs = expectedClubSpeed(player, c);
    const f = flight({ speed: cs * c.smash, launch: c.launch, dir: 0, back: c.spin, side: 0 }, { x: 0, y: 0, z: 0 }, 0, env);
    return { id: c.id, carry: -f.land.z, apex: f.apex };
  });
}
