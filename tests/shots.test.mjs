import { createSwingDetector } from '../js/swing.js';
import { makeShot, defaultPlayer, clubById, autoCalibrate, clubDistances } from '../js/shot.js';
import { flight, bounceRoll } from '../js/physics.js';
// Body model in image units (height = 1). A right-handed golfer facing the camera: target toward +x.
const A = 16 / 9;
function body(p, noise) {
  const R = () => (Math.random() - 0.5) * 2 * noise;
  const cx = p.cx ?? 0.5 * A, shY = (p.shY ?? 0.36) - (p.lift || 0), hipY = 0.56 - (p.lift || 0) * 0.5;
  const shW = 0.13 * (p.shW ?? 1), hipW = 0.1 * (p.hipW ?? 1), hipX = cx + (p.sway || 0);
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.95 }));
  const set = (i, x, y, v = 0.95) => lm[i] = { x: (x + R()) / A, y: y + R(), visibility: v };
  set(0, cx, shY - 0.11);
  set(11, cx + shW / 2, shY); set(12, cx - shW / 2, shY);
  set(23, hipX + hipW / 2, hipY); set(24, hipX - hipW / 2, hipY);
  set(27, cx + 0.06, 0.93); set(28, cx - 0.06, 0.93);
  const [hx, hy] = p.hands;
  set(13, (cx + hx) / 2 + 0.02, (shY + hy) / 2); set(14, (cx + hx) / 2 - 0.02, (shY + hy) / 2);
  set(15, hx + 0.006, hy, p.handVis ?? 0.95); set(16, hx - 0.006, hy, p.handVis ?? 0.95);
  const wl = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0 }));
  wl[15] = wl[16] = { x: (hx - cx) * 2.5, y: -(hy - shY) * 2.5, z: p.handZ || 0 };
  return { lm, wl, aspect: A };
}
const cx = 0.5 * A, cy = 0.38, r = 0.34;
const arc = th => [cx + r * Math.sin(th), cy + r * Math.cos(th)];
function run(name, seq, fps = 30, noise = 0.003, putt = false) {
  const ev = []; const det = createSwingDetector(e => ev.push(e), { putt });
  let t = 0;
  for (const step of seq) { for (let u = 0; u < step.dur; u += 1 / fps) { det.feed({ t, ...body(step.at(u / step.dur, u), noise) }); t += 1 / fps; } }
  const sw = ev.filter(e => e.type === 'swing'), rj = ev.filter(e => e.type === 'reject');
  return { name, sw, rj };
}
const still = (dur, hands = arc(0), extra = {}) => ({ dur, at: () => ({ hands, ...extra }) });
function swingSeq({ back = 0.9, down = 0.28, top = -160, follow = true, impact = {}, shOpenImp = 0.95, hipOpenImp = 0.6, liftImp = 0, dip = 0 } = {}) {
  const th0 = top * Math.PI / 180;
  return [
    still(1.2),
    { dur: back, at: u => ({ hands: arc(th0 * (1 - Math.cos(u * Math.PI)) / 2), shW: 1 - 0.5 * u, hipW: 1 - 0.25 * u }) },
    { dur: down, at: u => { const th = th0 * (1 - u * u); const [x, y] = arc(th); return { hands: [x, y + dip * u * u * 0.2], shW: 0.5 + (shOpenImp - 0.5) * u, hipW: 0.75 + (hipOpenImp - 0.75) * u, lift: liftImp * u * 0.2 }; } },
    { dur: 0.8, at: u => { const k = Math.min(1, u * 2); return { hands: follow ? arc(-th0 * 1.05 * Math.sin(k * Math.PI / 2)) : arc(0.25 * Math.sin(k * Math.PI)), shW: shOpenImp, hipW: hipOpenImp, lift: liftImp * 0.2 * (1 - k) }; } },
    still(2.0, follow ? arc(-th0 * 1.05) : arc(0))
  ];
}

let player = defaultPlayer();
const env = { height: () => 0, inBounds: () => true, surface: () => 'fairway', slope: () => ({ gx: 0, gz: 0 }) };
const club = clubById('7i');
for (let i = 0; i < 3; i++) { const r = run('cal', swingSeq()); player = autoCalibrate(player, r.sw[0], club); }
console.log('factor', player.factor.toFixed(2), 'club carries', clubDistances(player).map(c => c.id + ' ' + (c.carry / 0.9144).toFixed(0)).join(', '));
const cases = [['normal', {}], ['normal fast', { down: 0.22 }], ['slow lazy', { down: 0.4, back: 1.1 }], ['three-quarter', { top: -115 }], ['chip', { top: -60, back: 0.6, down: 0.3 }], ['topped', { liftImp: 1.2 }], ['fat', { dip: 1 }], ['over the top', { shOpenImp: 0.5, hipOpenImp: 0.6 }], ['quick tempo', { back: 0.45, down: 0.3 }]];
for (const [n, o] of cases) {
  const r = run(n, swingSeq(o));
  if (!r.sw.length) { console.log(n, 'NO SWING', r.rj.map(x=>x.reason)); continue; }
  for (const assist of ['low', 'medium', 'high']) {
    const sh = makeShot(r.sw[0], club, { ...player, assist }, 'fairway', null);
    const f = flight({ speed: sh.ballSpeed, launch: sh.launch, dir: sh.dir, back: sh.back, side: sh.side }, { x: 0, y: 0, z: 0 }, 0, env);
    const b = bounceRoll(f, env);
    console.log(n.padEnd(14), assist.padEnd(6), sh.label.padEnd(12), 'club mph', (sh.clubSpeed * 2.237).toFixed(0), 'launch', sh.launch.toFixed(0), 'dir', sh.dir.toFixed(1), 'curve rpm', sh.side.toFixed(0), 'carry', (-f.land.z / 0.9144).toFixed(0), 'total', (-b.end.z / 0.9144).toFixed(0), 'offline', (b.end.x / 0.9144).toFixed(0));
  }
}
