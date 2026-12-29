// The glass field's room (Andrew, Dec 29): a huge dark warehouse with neon. Steel walls and a high roof on trusses,
// neon strips along the walls, the roof and round the field, and big fans on the wall the wind comes from (the reason
// the wind changes from ball to ball), turning as fast as it blows. Everything that glows is unlit colour brighter
// than white, so the game's bloom gives it its halo with no real lights; the only lights are the scene's own two,
// turned down. Nothing blinks: the neon is steady.
import * as THREE from '../vendor/three.module.min.js';

export const ROOM = { x0: -72, x1: 72, d0: -34, d1: 405, h: 52 };

// painted light: the walls and floor carry their own soft glow from the neon (no real lights, so nothing to compute)
function wallTex(glow) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#2a2140'); gr.addColorStop(0.12, glow); gr.addColorStop(0.2, '#1b1d30'); gr.addColorStop(0.75, '#121423'); gr.addColorStop(0.97, '#1a1630'); gr.addColorStop(1, '#2b2250');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  // panel seams
  g.fillStyle = 'rgba(0,0,0,0.35)'; for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 3, 256);
  g.fillStyle = 'rgba(255,255,255,0.035)'; for (let x = 3; x < 256; x += 64) g.fillRect(x, 0, 2, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}
function floorTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#151827'; g.fillRect(0, 0, 256, 256);
  // polished concrete: faint mottling and saw-cut joints
  for (let k = 0; k < 900; k++) { const v = Math.random(); g.fillStyle = `rgba(${v > 0.5 ? '90,100,150' : '0,0,10'},${0.03 + Math.random() * 0.04})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 10, 2 + Math.random() * 10); }
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, 0, 256, 2); g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const neon = (hex, k = 2.6) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return new THREE.MeshBasicMaterial({ color: c, fog: true }); };

export function buildWarehouse(groundY = 0, teeY = groundY) {
  const R = ROOM, g = new THREE.Group(), W = R.x1 - R.x0, L = R.d1 - R.d0, y0 = groundY;
  const steel = new THREE.MeshStandardMaterial({ color: '#1a1d2a', roughness: 0.75, metalness: 0.25 });
  const steelDark = new THREE.MeshStandardMaterial({ color: '#10121b', roughness: 0.8, metalness: 0.3 });
  // the floor: dark polished concrete, a faint sheen
  const ft = floorTex(); ft.repeat.set(W / 12, L / 12);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshBasicMaterial({ map: ft, fog: true }));
  floor.rotation.x = -Math.PI / 2; floor.position.set((R.x0 + R.x1) / 2, y0 - 0.005, -(R.d0 + R.d1) / 2); floor.receiveShadow = false; g.add(floor);
  // the walls, each a single panel with a ribbed look from a darker band every few metres
  const wall = (w, h, x, z, ry, glow) => { const t = wallTex(glow); t.repeat.set(w / 30, 1); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, fog: true })); m.position.set(x, y0 + h / 2, z); m.rotation.y = ry; g.add(m); return m; };
  wall(L, R.h, R.x0, -(R.d0 + R.d1) / 2, Math.PI / 2, '#5a2a63');
  wall(L, R.h, R.x1, -(R.d0 + R.d1) / 2, -Math.PI / 2, '#1f4a63');
  wall(W, R.h, 0, -R.d1, 0, '#3a2b6a');
  wall(W, R.h, 0, -R.d0, Math.PI, '#3a2b6a');
  const ribGeo = new THREE.BoxGeometry(0.6, R.h, 0.6);
  const ribs = new THREE.InstancedMesh(ribGeo, steelDark, 2 * Math.ceil(L / 15) + 2 * Math.ceil(W / 15));
  let n = 0; const m4 = new THREE.Matrix4();
  for (let d = R.d0; d <= R.d1; d += 15) for (const x of [R.x0 + 0.3, R.x1 - 0.3]) { m4.makeTranslation(x, y0 + R.h / 2, -d); ribs.setMatrixAt(n++, m4); }
  for (let x = R.x0; x <= R.x1; x += 15) for (const d of [R.d1 - 0.3, R.d0 + 0.3]) { m4.makeTranslation(x, y0 + R.h / 2, -d); ribs.setMatrixAt(n++, m4); }
  ribs.count = n; ribs.instanceMatrix.needsUpdate = true; g.add(ribs);
  // the roof and its trusses
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshBasicMaterial({ color: '#0c0d18', fog: true })); roof.rotation.x = Math.PI / 2; roof.position.set(0, y0 + R.h, -(R.d0 + R.d1) / 2); g.add(roof);
  const trussGeo = new THREE.BoxGeometry(W, 1.2, 0.5), nT = Math.floor(L / 30) + 1;
  const truss = new THREE.InstancedMesh(trussGeo, steel, nT);
  for (let k = 0; k < nT; k++) { m4.makeTranslation(0, y0 + R.h - 2, -(R.d0 + k * 30)); truss.setMatrixAt(k, m4); }
  truss.instanceMatrix.needsUpdate = true; g.add(truss);
  // neon: along the top of each long wall, at waist height round the room, under every other truss, and a frame round
  // the field itself; cyan and magenta with a little violet, steady
  const cyan = neon('#38e8ff'), magenta = neon('#ff4fd8'), violet = neon('#9b6bff', 2.2);
  const bar = (len, mat, x, y, z, ry = 0, th = 0.22) => { const m = new THREE.Mesh(new THREE.BoxGeometry(len, th, th), mat); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
  for (const [x, mat] of [[R.x0 + 0.5, magenta], [R.x1 - 0.5, cyan]]) {
    bar(L, mat, x, y0 + R.h - 5, -(R.d0 + R.d1) / 2, Math.PI / 2, 0.35);
    bar(L, violet, x, y0 + 1.2, -(R.d0 + R.d1) / 2, Math.PI / 2, 0.18);
  }
  bar(W, cyan, 0, y0 + R.h - 5, -(R.d1 - 0.5), 0, 0.35);
  for (let k = 1; k < nT; k += 2) bar(W - 8, k % 4 === 1 ? magenta : cyan, 0, y0 + R.h - 2.9, -(R.d0 + k * 30), 0, 0.16);
  // the far wall's big neon ring, the room's one landmark, so you can see where the end is
  const ring = new THREE.Mesh(new THREE.TorusGeometry(9, 0.32, 8, 64), magenta); ring.position.set(0, y0 + 22, -(R.d1 - 0.8)); g.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.22, 8, 64), cyan); ring2.position.copy(ring.position); g.add(ring2);
  // the tee: a mat with a neon edge
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), new THREE.MeshBasicMaterial({ color: '#2a2f4a', fog: true })); mat.rotation.x = -Math.PI / 2; mat.position.set(0, teeY + 0.012, 0.5); g.add(mat);
  bar(6, violet, 0, teeY + 0.04, -2.2, 0, 0.06);   // (only its front edge glows: side strips filled the bottom of the view)
  // the fans: three on each wall; the ones on the wall the wind blows from spin with it
  const fans = [];
  const hub = new THREE.CylinderGeometry(1.1, 1.1, 1.2, 20), blade = new THREE.BoxGeometry(0.9, 5.6, 0.16), frameG = new THREE.TorusGeometry(6.3, 0.35, 8, 48);
  const bladeMat = new THREE.MeshStandardMaterial({ color: '#2c3246', roughness: 0.5, metalness: 0.5 });
  const addFan = (x, y, z, ry, side) => {
    const f = new THREE.Group(); f.position.set(x, y, z); f.rotation.y = ry;
    const fr = new THREE.Mesh(frameG, steel); f.add(fr);
    const glow = new THREE.Mesh(new THREE.TorusGeometry(6.75, 0.12, 6, 48), neon('#38e8ff', 1.2)); f.add(glow);
    const rot = new THREE.Group(); f.add(rot);
    const hb = new THREE.Mesh(hub, steelDark); hb.rotation.x = Math.PI / 2; rot.add(hb);
    for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(blade, bladeMat); b.position.set(0, 3.0, 0); const p = new THREE.Group(); p.rotation.z = k * Math.PI * 2 / 5; b.rotation.y = 0.35; p.add(b); rot.add(p); }
    g.add(f); fans.push({ f, rot, glow, side, spin: 0, want: 0 });
  };
  for (const d of [80, 190, 300]) { addFan(R.x0 + 1.2, y0 + 16, -d, Math.PI / 2, 'left'); addFan(R.x1 - 1.2, y0 + 16, -d, -Math.PI / 2, 'right'); }
  for (const x of [-40, 0, 40]) { addFan(x, y0 + 20, -(R.d1 - 1.2), 0, 'far'); addFan(x, y0 + 20, -(R.d0 + 1.2), Math.PI, 'near'); }
  // dir: the way the wind blows toward (as the game's wind arrow), speed in m/s
  function setWind(dir, speed) {
    const wx = Math.sin(dir), wz = -Math.cos(dir);   // where the air goes, in the room
    for (const F of fans) {
      // a fan on a wall pushes air away from that wall: it runs when the wind blows away from its wall
      const push = F.side === 'left' ? wx : F.side === 'right' ? -wx : F.side === 'near' ? -wz : wz;
      F.want = push > 0.3 ? speed * push : 0;
      F.glow.material.color.set('#38e8ff').multiplyScalar(F.want > 0.2 ? 1.8 : 0.5);
    }
  }
  function update(dt) {
    for (const F of fans) { F.spin += (F.want - F.spin) * Math.min(1, dt * 0.8); F.rot.rotation.z += dt * F.spin * 0.9; }
  }
  return { group: g, setWind, update, fans };
}
