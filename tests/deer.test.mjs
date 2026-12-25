// the deer: a planted foot stays put while the body walks over it, every foot reaches the ground each stride, a
// four-beat walk, the front knee and the hind hock bend the way a deer's do, all four hooves on the ground standing
// and grazing, the nose down in the grass when it grazes, about the size of a white-tail, and light enough for a phone
import * as THREE from '../vendor/three.module.min.js';
const { buildDeer, animateDeer, DEER_LEGS } = await import('../js/deer.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const v = new THREE.Vector3(), w = new THREE.Vector3(), x = new THREE.Vector3(), dt = 1 / 60, speed = 0.5;
for (const buck of [false, true]) {
  const m = buildDeer({ buck });
  for (let i = 0; i < 200; i++) animateDeer(m, dt, { moved: 0, moving: false, graze: false, look: 0, ground: [0, 0, 0, 0] });
  m.updateMatrixWorld(true);
  const base = m.userData.legs.map(l => (l.hoof.getWorldPosition(v), v.y));
  ok(base.every(y => Math.abs(y) < 0.01), `${buck ? 'buck' : 'doe'} standing: all four hooves on the ground (${base.map(y => y.toFixed(3)).join(', ')})`);
  // which way the joints point: standing, the front knee sits a little forward of the line from shoulder to hoof and
  // the hind hock well behind it
  const bend = m.userData.legs.map(l => { l.hip.getWorldPosition(v); l.knee.getWorldPosition(w); l.hoof.getWorldPosition(x);
    const t = (w.y - v.y) / (x.y - v.y), lz = v.z + (x.z - v.z) * t; return w.z - lz; });   // + is behind (the deer faces -z)
  ok(DEER_LEGS.every((L, k) => L.front ? bend[k] < 0.005 : bend[k] > 0.03), `the front knees are straight or a touch forward, the hocks point back (${bend.map(b => b.toFixed(3)).join(', ')})`);
  // walking: planted feet stay put, every foot down most of the time, a four-beat order, and a lifted front foot folds
  // back under the knee (its hoof behind the knee) while a lifted hind foot swings forward under the hock
  let z = 0, maxSlide = 0, lows = [0, 0, 0, 0], order = [], prev = [null, null, null, null], fold = [0, 0, 0, 0], N = 60 * 10;
  for (let i = 0; i < N; i++) {
    z -= speed * dt; m.position.z = z;
    animateDeer(m, dt, { moved: speed * dt, moving: true, graze: false, look: null, ground: [0, 0, 0, 0] }); m.updateMatrixWorld(true);
    m.userData.legs.forEach((leg, k) => {
      leg.hoof.getWorldPosition(v); const y = v.y, wz = v.z; leg.knee.getWorldPosition(w);
      const down = y < 0.004, up = y > 0.05;
      if (i > 120 && down && prev[k] && prev[k].down) maxSlide = Math.max(maxSlide, Math.abs(wz - prev[k].z));
      if (down) lows[k]++;
      if (i > 120 && up && prev[k] && !prev[k].up) order.push(k);
      if (y > 0.08 && DEER_LEGS[k].front && wz > w.z) fold[k]++;
      prev[k] = { down, up, z: wz };
    });
  }
  ok(maxSlide < 0.004, `planted feet stay put while it walks (most a foot moves on the ground in a frame: ${maxSlide.toFixed(4)} m)`);
  ok(lows.every(n => n > N * 0.5), `every foot spends most of the stride on the ground (${lows.map(n => (n / N).toFixed(2)).join(', ')})`);
  const seq = order.slice(0, 8).map(k => DEER_LEGS[k].name).join(' ');
  ok(/LH LF RH RF|LF RH RF LH|RH RF LH LF|RF LH LF RH/.test(seq), `four-beat walk: ${seq}`);
  ok(fold[1] > 20 && fold[3] > 20, `a lifted front foot folds back under the knee (${fold[1]}, ${fold[3]} frames)`);
  // grazing: hooves down, nose in the grass
  for (let i = 0; i < 400; i++) animateDeer(m, dt, { moved: 0, moving: false, graze: true, look: null, ground: [0, 0, 0, 0] });
  m.updateMatrixWorld(true);
  const hs = m.userData.legs.map(l => (l.hoof.getWorldPosition(v), v.y));
  ok(hs.every(y => Math.abs(y) < 0.015), `grazing: all four hooves on the ground (${hs.map(y => y.toFixed(3)).join(', ')})`);
  const nose = new THREE.Vector3(0, -0.045, -0.26).applyMatrix4(m.userData.head.matrixWorld);
  const fz = Math.min(...m.userData.legs.filter(l => l.L.front).map(l => (l.hoof.getWorldPosition(v), v.z)));
  ok(nose.y > 0.0 && nose.y < 0.14 && nose.z < fz - 0.08, `grazing: nose down in the grass ahead of its front feet (${nose.y.toFixed(2)} m up, ${(fz - nose.z).toFixed(2)} m ahead)`);
  const box = new THREE.Box3().setFromObject(buildDeer({ buck })), size = box.getSize(new THREE.Vector3());
  ok(size.y > 1.35 && size.y < (buck ? 2.05 : 1.85) && size.z > 1.35 && size.z < 1.9, `size about right for a white-tail (${size.x.toFixed(2)} wide, ${size.y.toFixed(2)} tall, ${size.z.toFixed(2)} long)`);
  let tris = 0; m.traverse(o => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  ok(tris < 4500, `light enough for a phone: ${Math.round(tris)} triangles`);
}
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
