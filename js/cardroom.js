// Golf poker's card room (Andrew, Dec 30: "The background environment of poker should be black with maybe some
// overhead lights and poker chips in the background"). A dark room round the felt table: a black floor that fades
// into the dark, a row of low brass lamps hanging over the table with warm pools of light on the felt (painted light,
// no real lights, so it costs next to nothing), and giant stacks of poker chips standing in the dark beyond the rails.
// Nothing stands inside the table's walls or over its middle, so the ball's flight, the camera and the bounce are never
// in the way. T: the table (poker.tableOf), with d0 where the felt starts.
import * as THREE from '../vendor/three.module.min.js';

// a soft round pool of warm light, for laying on the felt (added on top of it, brightest in the middle)
function poolTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,236,205,0.30)'); gr.addColorStop(0.45, 'rgba(255,226,190,0.15)'); gr.addColorStop(0.8, 'rgba(255,214,170,0.04)'); gr.addColorStop(1, 'rgba(255,210,160,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// the floor: near black, a little lighter under the table, falling away to black
function floorTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  gr.addColorStop(0, '#1a1410'); gr.addColorStop(0.55, '#0c0a08'); gr.addColorStop(1, '#000000');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// a chip's edge: its colour with the classic white stripes round the rim, in a few soft painted strokes
function chipTex(col) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d');
  g.fillStyle = col; g.fillRect(0, 0, 256, 32);
  g.fillStyle = 'rgba(255,248,235,0.92)'; for (let x = 6; x < 256; x += 42) g.fillRect(x, 3, 16, 26);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, 256, 3); g.fillRect(0, 29, 256, 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1); return t;
}
function chipTop(col) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = col; g.beginPath(); g.arc(64, 64, 64, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,248,235,0.9)'; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; g.save(); g.translate(64, 64); g.rotate(a); g.fillRect(48, -6, 15, 12); g.restore(); }
  g.strokeStyle = 'rgba(255,248,235,0.75)'; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 36, 0, 7); g.stroke();
  g.fillStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); g.arc(64, 64, 33, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const CHIPS = ['#b8323a', '#2f5fa8', '#2f8a5a', '#1d1d22', '#e9e2d0', '#7b3fa0'];

export function buildCardRoom(T, y0 = 0) {
  const g = new THREE.Group();
  const cx = 0, cz = -(T.d0 + T.wallD) / 2, len = T.wallD - T.d0;
  // the floor, out into the dark
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshBasicMaterial({ map: floorTex(), fog: false }));
  fl.rotation.x = -Math.PI / 2; fl.position.set(cx, y0 - 0.02, cz); g.add(fl);
  // the lamps: a row down each side, hanging just outside the rails and well above the felt, each a brass shade with a
  // warm glowing underside on a long dark cord; their pools of light are painted on the felt across the cards' rows,
  // brightest over the middle and far rows so the far cards read best. Outside the rails, they never cover a card in
  // any view, and from the tee they hang in the top corners like a real card room's.
  const brass = new THREE.MeshLambertMaterial({ color: '#8a6a3a' }), dark = new THREE.MeshBasicMaterial({ color: '#0a0806' });
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2b0').multiplyScalar(1.5), side: THREE.DoubleSide });
  const pool = new THREE.MeshBasicMaterial({ map: poolTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const shadeGeo = new THREE.ConeGeometry(3.4, 2.6, 28, 1, true), capGeo = new THREE.CircleGeometry(3.3, 28), cordGeo = new THREE.CylinderGeometry(0.07, 0.07, 60, 6);
  const H = 17, side = T.wallX + 5;
  const along = [0.2, 0.5, 0.8].map(f => T.front + (T.back - T.front) * f);
  for (const d of along) for (const x of [-side, side]) {
    const sh = new THREE.Mesh(shadeGeo, brass); sh.position.set(x, y0 + H, -d); g.add(sh);
    const cap = new THREE.Mesh(capGeo, glow); cap.rotation.x = Math.PI / 2; cap.position.set(x, y0 + H - 1.25, -d); g.add(cap);
    const cord = new THREE.Mesh(cordGeo, dark); cord.position.set(x, y0 + H + 31.3, -d); g.add(cord);
  }
  const rowsD = [T.front + (T.back - T.front) * 0.45, T.front + (T.back - T.front) * 0.85];
  for (const d of rowsD) for (const x of [-T.half * 0.5, T.half * 0.5]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(T.half * 1.5, T.half * 1.5), pool); p.rotation.x = -Math.PI / 2; p.position.set(x, y0 + 0.06, -d); p.renderOrder = 3; g.add(p);
  }
  // giant chip stacks in the dark beyond the rails: along both sides and behind the far end, a little uneven, never
  // inside the walls. Each stack is chips of one colour, some leaning a touch.
  const chipH = 0.9, R = 3.6;
  const sideGeo = new THREE.CylinderGeometry(R, R, chipH * 0.96, 32, 1, true), topGeo = new THREE.CircleGeometry(R, 32);
  const mats = CHIPS.map(c => ({ side: new THREE.MeshLambertMaterial({ map: chipTex(c) }), top: new THREE.MeshLambertMaterial({ map: chipTop(c) }) }));
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const stacks = [], footPool = pool.clone(); footPool.opacity = 0.5;
  for (let k = 0; k < 7; k++) stacks.push({ x: T.wallX + 12 + rnd() * 10, d: T.d0 + 10 + k * (len / 7) + rnd() * 6 });
  for (let k = 0; k < 7; k++) stacks.push({ x: -(T.wallX + 12 + rnd() * 10), d: T.d0 + 14 + k * (len / 7) + rnd() * 6 });
  for (let k = 0; k < 6; k++) stacks.push({ x: -T.wallX + k * (2 * T.wallX / 5) + (rnd() - 0.5) * 6, d: T.wallD + 14 + rnd() * 10 });
  for (const s of stacks) {
    const m = mats[Math.floor(rnd() * mats.length)], n = 5 + Math.floor(rnd() * 14), stack = new THREE.Group();
    const sides = new THREE.InstancedMesh(sideGeo, m.side, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < n; i++) { e.set(0, rnd() * 6.3, 0); q.setFromEuler(e); v.set((rnd() - 0.5) * 0.35, chipH * (i + 0.5), (rnd() - 0.5) * 0.35); M.compose(v, q, one); sides.setMatrixAt(i, M); }
    sides.instanceMatrix.needsUpdate = true; stack.add(sides);
    const top = new THREE.Mesh(topGeo, m.top); top.rotation.x = -Math.PI / 2; top.position.y = chipH * n; stack.add(top);
    stack.position.set(s.x, y0, -s.d); stack.rotation.z = (rnd() - 0.5) * 0.05; g.add(stack);
    // a faint warm pool on the floor round its foot, so it stands out of the dark
    const fp = new THREE.Mesh(new THREE.PlaneGeometry(R * 3, R * 3), footPool); fp.rotation.x = -Math.PI / 2; fp.position.set(s.x, y0 + 0.01, -s.d); g.add(fp);
  }
  return { group: g };
}
