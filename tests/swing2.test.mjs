import { createSwingDetector } from '../js/swing.js';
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
  const ev = []; const det = createSwingDetector(e => ev.push(e), { putt, ...(process.env.LIMITS === 'short' ? { minRiseFull: 0.58 } : {}) });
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
const results = [];
// ---- should give exactly one swing ----
results.push([run('normal 30fps', swingSeq()), 1]);
results.push([run('normal 60fps', swingSeq(), 60), 1]);
results.push([run('noisy tracking', swingSeq(), 30, 0.007), 1]);
results.push([run('slow tempo', swingSeq({ back: 1.3, down: 0.42 })), 1]);
results.push([run('three-quarter', swingSeq({ top: -115 })), 1]);
results.push([run('chip', swingSeq({ top: -60, back: 0.6, down: 0.3 })), 1]);
results.push([run('topped (stood up)', swingSeq({ liftImp: 1.2 })), 1]);
results.push([run('fat (dipped)', swingSeq({ dip: 1 })), 1]);
results.push([run('over the top', swingSeq({ shOpenImp: 0.55, hipOpenImp: 0.6 })), 1]);
results.push([run('putt', [still(1.2), { dur: 0.6, at: u => ({ hands: [cx - 0.06 * Math.sin(u * Math.PI / 2), cy + r] }) }, { dur: 0.5, at: u => ({ hands: [cx - 0.06 + 0.14 * u, cy + r] }) }, still(1.5, [cx + 0.08, cy + r])], 30, 0.002, true), 1]);
results.push([run('big waggles then a swing', [still(1.2), { dur: 1.6, at: u => ({ hands: arc(-0.35 * Math.abs(Math.sin(u * Math.PI * 2))) }) }, ...swingSeq().slice(0)]), 1]);
// ---- should give no swing ----
results.push([run('standing still', [still(6)]), 0]);
results.push([run('waggle', [still(1), { dur: 2, at: u => ({ hands: [cx + 0.05 * Math.sin(u * 20), cy + r - 0.02 * Math.abs(Math.sin(u * 20))] }) }, still(1)]), 0]);
results.push([run('tee up: bend and stand', [still(1), { dur: 1.2, at: u => ({ hands: [cx + 0.02, cy + r + 0.15 * Math.sin(u * Math.PI)], lift: -0.3 * Math.sin(u * Math.PI) }) }, { dur: 1.0, at: u => ({ hands: [cx + 0.02, cy + r - 0.4 * u] }) }, { dur: 0.6, at: u => ({ hands: [cx + 0.02, cy + r - 0.4 + 0.4 * u] }) }, still(1)]), 0]);
results.push([run('stretch arms up and down fast', [still(1.2), { dur: 0.8, at: u => ({ hands: [cx, cy + r - 0.62 * u] }) }, { dur: 0.25, at: u => ({ hands: [cx, cy + r - 0.62 + 0.62 * u] }) }, still(1.5)]), 0]);
results.push([run('practice takeaway, no downswing', [still(1.2), { dur: 0.8, at: u => ({ hands: arc(-1.2 * u) }) }, { dur: 1.0, at: u => ({ hands: arc(-1.2 * (1 - u)) }) }, still(1.5)]), 0]);
results.push([run('swing with no follow-through (punch at the ground)', swingSeq({ follow: false })), 0]);
results.push([run('walk across the frame', [{ dur: 3, at: u => ({ cx: 0.2 + 1.4 * u, hands: [0.2 + 1.4 * u + 0.05 * Math.sin(u * 30), cy + r - 0.05] }) }]), 0]);
results.push([run('hands lost during downswing', [still(1.2), { dur: 0.9, at: u => ({ hands: arc(-2.8 * (1 - Math.cos(u * Math.PI)) / 2) }) }, { dur: 0.28, at: u => ({ hands: arc(-2.8 * (1 - u * u)), handVis: 0.1 }) }, { dur: 0.6, at: u => ({ hands: arc(2.9 * Math.sin(Math.min(1, u * 2) * Math.PI / 2)), handVis: 0.1 }) }, still(1.5, arc(2.9))]), 0]);
results.push([run('arm wave overhead', [still(1), { dur: 2.5, at: u => ({ hands: [cx + 0.2 * Math.sin(u * 12), cy - 0.25] }) }, still(1)]), 0]);
let bad = 0;
for (const [r, want] of results) {
  const ok = r.sw.length === want;
  if (!ok) bad++;
  const s = r.sw[0];
  console.log((ok ? 'ok ' : 'BAD') + '  ' + r.name.padEnd(48), 'swings', r.sw.length, 'rejects', r.rj.map(x => x.reason).join(',') || '-',
    s ? `speed ${s.handSpeed.toFixed(1)} tempo ${s.tempo.toFixed(1)} rise ${s.rise.toFixed(2)} dip ${s.handDip.toFixed(2)} lift ${s.lift.toFixed(2)} sh ${s.shOpen.toFixed(2)} hip ${s.hipOpen.toFixed(2)} lead ${s.handLead.toFixed(2)}` : '');
}
console.log(bad ? bad + ' FAILED' : 'all passed');
process.exit(bad ? 1 : 0);
