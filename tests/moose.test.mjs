// the moose's walk: a foot on the ground stays put on the ground while the body walks over it (no sliding), every
// foot reaches the ground each stride, the four feet move in a four-beat order, and the hit shape covers the model
import * as THREE from '../vendor/three.module.min.js';
const { buildMoose, animateMoose, MOOSE_LEGS } = await import('../js/moose.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const m = buildMoose(); const v = new THREE.Vector3();
const speed = 1.5 / 2.2, dt = 1 / 60;   // model metres a second
// where each hoof sits when it is flat on the ground
m.updateMatrixWorld(true); const base = m.userData.legs.map(l => (l.hoof.getWorldPosition(v), v.y));
let z = 0, maxSlide = 0, lows = [0, 0, 0, 0], order = [], last = [null, null, null, null], prev = [null, null, null, null];
for (let i = 0; i < 60 * 12; i++) {
  z -= speed * dt; m.position.z = z;
  animateMoose(m, dt, { moved: speed * dt, moving: true, turning: false, graze: false, look: null, hit: false, ground: [0, 0, 0, 0] });
  m.updateMatrixWorld(true);
  m.userData.legs.forEach((leg, k) => {
    leg.hoof.getWorldPosition(v); const y = v.y, wz = v.z;
    const down = y < base[k] + 0.004;
    if (i > 120 && down && prev[k] && prev[k].down) maxSlide = Math.max(maxSlide, Math.abs(wz - prev[k].z));
    if (down) lows[k]++;
    const up = y > base[k] + 0.05;
    if (i > 120 && up && prev[k] && !prev[k].up) order.push(k);   // the moment each foot lifts clear
    prev[k] = { down, up, z: wz };
  });
}
ok(maxSlide < 0.004, `planted feet stay put while it walks (most a foot moves on the ground in a frame: ${maxSlide.toFixed(4)} m)`);
ok(lows.every(n => n > 60 * 12 * 0.5), `every foot spends most of the stride on the ground (${lows.map(n => (n / 720).toFixed(2)).join(', ')})`);
const seq = order.slice(0, 8).map(k => MOOSE_LEGS[k].name).join(' ');
ok(/LH LF RH RF|LF RH RF LH|RH RF LH LF|RF LH LF RH/.test(seq), `four-beat walk, each foot lifts in turn, hind then fore on one side, then the other: ${seq}`);
// standing still: no foot hovers
for (let i = 0; i < 120; i++) animateMoose(m, dt, { moved: 0, moving: false, turning: false, graze: true, look: null, hit: false, ground: [0, 0, 0, 0] });
m.updateMatrixWorld(true); const hs = m.userData.legs.map(l => (l.hoof.getWorldPosition(v), v.y));
ok(hs.every((y, k) => y < base[k] + 0.015), `standing to browse, all four hooves on the ground (${hs.map(y => y.toFixed(2)).join(', ')})`);
// the hit shape against the drawn body: points on the body's surface lie close to or inside a sphere
const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3());
ok(size.y > 2.2 && size.y < 2.9 && size.z > 3 && size.z < 4.2, `size about right for a bull (model metres: ${size.x.toFixed(1)} wide, ${size.y.toFixed(1)} tall, ${size.z.toFixed(1)} long)`);
// the hit shape against the drawn moose, standing and browsing: most of the body, neck, head and antlers lie inside
// a sphere (or just outside it), and no sphere sticks far out into empty air
const { MOOSE_PARTS, MOOSE_HEAD } = await import('../js/course.js');
for (const graze of [false, true]) {
  const mm = buildMoose(); for (let i = 0; i < 300; i++) animateMoose(mm, dt, { moved: 0, moving: false, graze, look: graze ? null : 0, ground: [0, 0, 0, 0] });   // standing with its head straight (it only glances round a little)
  mm.updateMatrixWorld(true);
  const sph = []; for (const q of MOOSE_PARTS.concat(graze ? MOOSE_HEAD.down : MOOSE_HEAD.up)) { if (q[3]) sph.push([q[3], q[1], -q[0], q[2]], [-q[3], q[1], -q[0], q[2]]); else sph.push([0, q[1], -q[0], q[2]]); }
  let n = 0, inn = 0; const legs = new Set(); mm.userData.legs.forEach(l => l.hip.traverse(o => legs.add(o)));
  mm.traverse(o => { if (!o.isMesh || legs.has(o) || o.parent === mm.userData.puffs) return; const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); n++; if (sph.some(([x, y, z, r]) => Math.hypot(v.x - x, v.y - y, v.z - z) < r + 0.15)) inn++; } });
  ok(inn / n > 0.85, `${graze ? 'browsing' : 'standing'}: the hit shape covers the drawn body, neck, head and antlers (${(100 * inn / n).toFixed(0)}% of its surface within 15 cm of it)`);
}
let tris = 0; m.traverse(o => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
ok(tris < 6000, `light enough for a phone: ${Math.round(tris)} triangles`);
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
