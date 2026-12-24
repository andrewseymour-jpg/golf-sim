// Themed obstacles, drawn to match the shapes the ball hits (PROPS in course.js). Low-poly and bright, like the
// rest of the course. Each model is built in metres with y up; the model's +z faces back toward the tee.
import * as THREE from '../vendor/three.module.min.js';
import { toon } from './look.js';
import { paintMat, sweep, radii, join, mat, rod, paint, lumpy, vnoise, hash3, C } from './propkit.js';

const mats = {};
const M = (c, opts) => mats[c + (opts ? JSON.stringify(opts) : '')] || (mats[c + (opts ? JSON.stringify(opts) : '')] = toon(c, 0, opts));
const glowM = c => mats['glow' + c] || (mats['glow' + c] = new THREE.MeshBasicMaterial({ color: c }));
function mesh(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }
// candy stripes on any geometry: a spiral of red and white by height and angle
function stripes(geo, k = 2.4, red = '#d8242f', white = '#fbf6f2') {
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color(red), b = new THREE.Color(white);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ang = Math.atan2(z, x) / Math.PI;
    const c = (Math.floor(y * k + ang * 1.2 + 100) % 2) ? a : b; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
}
const GIFT = ['#d8242f', '#1f8a4c', '#2f6fd0', '#e2a72c', '#8a3fc0'], RIBBON = ['#f7e27a', '#ffffff', '#f2c2d0'];

function gift(w, h, dpt, i) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(w, h, dpt), M(GIFT[i % GIFT.length]), 0, h / 2, 0));
  const rb = M(RIBBON[i % RIBBON.length]);
  g.add(mesh(new THREE.BoxGeometry(w * 1.02, h * 1.02, dpt * 0.16), rb, 0, h / 2, 0));
  g.add(mesh(new THREE.BoxGeometry(w * 0.16, h * 1.02, dpt * 1.02), rb, 0, h / 2, 0));
  for (const s of [-1, 1]) { const bow = mesh(new THREE.TorusGeometry(Math.min(w, dpt) * 0.16, Math.min(w, dpt) * 0.05, 6, 10), rb, s * Math.min(w, dpt) * 0.15, h + 0.05, 0); bow.rotation.y = s * 0.6; g.add(bow); }
  return g;
}

const BUILD = {
  snowman() {
    const g = new THREE.Group(), snow = M('#f4f8fb');
    for (const [y, r] of [[0.95, 0.95], [2.2, 0.68], [3.15, 0.48]]) { const b = mesh(new THREE.IcosahedronGeometry(r, 1), snow, 0, y, 0); g.add(b); }
    const coal = M('#26262b');
    for (const s of [-1, 1]) g.add(mesh(new THREE.IcosahedronGeometry(0.06, 0), coal, s * 0.17, 3.28, 0.42));
    for (const y of [2.0, 2.3, 2.6]) g.add(mesh(new THREE.IcosahedronGeometry(0.07, 0), coal, 0, y, 0.66 - Math.abs(y - 2.2) * 0.15));
    const nose = mesh(new THREE.ConeGeometry(0.08, 0.5, 6), M('#f08a24'), 0, 3.13, 0.66); nose.rotation.x = Math.PI / 2; g.add(nose);
    const hat = M('#1e1e24'); g.add(mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 12), hat, 0, 3.55, 0)); g.add(mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.55, 12), hat, 0, 3.85, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.1, 12), M('#d8242f'), 0, 3.65, 0));
    const scarf = mesh(new THREE.TorusGeometry(0.47, 0.11, 6, 14), M('#d8242f'), 0, 2.78, 0); scarf.rotation.x = Math.PI / 2; g.add(scarf);
    const tail = mesh(new THREE.BoxGeometry(0.2, 0.55, 0.08), M('#d8242f'), 0.25, 2.5, 0.5); tail.rotation.z = 0.2; g.add(tail);
    const wood = M('#6a4a2e');
    for (const s of [-1, 1]) { const arm = mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.3, 5), wood, s * 1.05, 2.55, 0); arm.rotation.z = s * -1.0; g.add(arm); }
    return g;
  },
  cane() {
    const g = new THREE.Group(), mat = M('#ffffff', { mat: { vertexColors: true } });
    const shaft = stripes(new THREE.CylinderGeometry(0.26, 0.26, 4.8, 10, 24), 2.2); shaft.translate(0, 2.4, 0);
    g.add(mesh(shaft, mat));
    const hook = new THREE.TorusGeometry(0.5, 0.26, 8, 16, Math.PI);
    { const p = hook.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color('#d8242f'), b = new THREE.Color('#fbf6f2');
      for (let i = 0; i < p.count; i++) { const ang = Math.atan2(p.getY(i), p.getX(i)), c = Math.floor(ang * 3.2) % 2 ? a : b; col.set([c.r, c.g, c.b], i * 3); }
      hook.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
    g.add(mesh(hook, mat, 0.5, 4.8, 0));
    return g;
  },
  gift() { return gift(1.4, 1.2, 1.4, 0); },
  gifts() {
    const g = new THREE.Group();
    [[-0.9, 0, 0.2, 1.4, 1.2, 1.4, 0], [0.8, 0, -0.3, 1.1, 1.0, 1.1, 1], [0.1, 0, 1.3, 1.2, 1.5, 1.0, 2], [-0.6, 1.2, 0.1, 0.9, 0.7, 0.9, 3]].forEach(([x, y, z, w, h, d, i]) => { const b = gift(w, h, d, i); b.position.set(x, y, -z); b.rotation.y = i * 0.3; g.add(b); });
    return g;
  },
  house() {
    const g = new THREE.Group(), cake = M('#b8743c'), icing = M('#fbf4ec');
    g.add(mesh(new THREE.BoxGeometry(6, 4, 5), cake, 0, 2, 0));
    // roof: two slabs of icing meeting at a ridge
    for (const s of [-1, 1]) { const r = mesh(new THREE.BoxGeometry(3.6, 0.35, 5.6), icing, s * 1.55, 4.75, 0); r.rotation.z = s * -0.55; g.add(r); }
    const gable = new THREE.Shape(); gable.moveTo(-3, 0); gable.lineTo(3, 0); gable.lineTo(0, 1.9); gable.closePath();
    for (const z of [-2.5, 2.5]) { const gm = mesh(new THREE.ShapeGeometry(gable), cake, 0, 4, z); gm.material = M('#b8743c', { mat: { side: THREE.DoubleSide } }); g.add(gm); }
    g.add(mesh(new THREE.BoxGeometry(1.2, 2.1, 0.1), M('#7a3f1c'), 0, 1.05, 2.55));
    for (const s of [-1, 1]) { g.add(mesh(new THREE.BoxGeometry(1.0, 1.0, 0.1), M('#ffd86a'), s * 1.8, 2.4, 2.55)); g.add(mesh(new THREE.BoxGeometry(1.2, 0.14, 0.14), icing, s * 1.8, 2.95, 2.6)); }
    // gumdrops along the eaves
    const gum = ['#d8242f', '#1f8a4c', '#e2a72c', '#2f6fd0'];
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) g.add(mesh(new THREE.IcosahedronGeometry(0.17, 0), M(gum[i % 4]), s * 3.05, 4.05, -2.2 + i * 0.63));
    const cane = BUILD.cane(); cane.scale.setScalar(0.5); cane.position.set(-0.9, 0, 2.7); g.add(cane);
    const cane2 = BUILD.cane(); cane2.scale.setScalar(0.5); cane2.position.set(0.9, 0, 2.7); cane2.rotation.y = Math.PI; g.add(cane2);
    return g;
  },
  wall() {
    const g = new THREE.Group(), snow = M('#eef4f8');
    for (let i = 0; i < 8; i++) { const b = mesh(new THREE.IcosahedronGeometry(0.62, 0), snow, -3.5 + i, 0.55, 0); b.scale.set(1, 0.9, 1); g.add(b); const c = mesh(new THREE.IcosahedronGeometry(0.5, 0), snow, -3.0 + i, 1.15, 0.05 * (i % 2)); g.add(c); }
    g.add(mesh(new THREE.BoxGeometry(8, 0.6, 1.1), snow, 0, 0.3, 0));
    return g;
  },
  sleigh() {
    // Santa's sleigh: a swept, curling body in lacquered red with gold scrolls, a padded seat, curled gold runners,
    // a sack spilling presents and a bell
    const parts = [], red = C('#c8202c');
    const side = new THREE.Shape(); side.moveTo(-1.9, 0.35); side.lineTo(1.4, 0.35); side.quadraticCurveTo(2.0, 0.4, 2.1, 1.0); side.quadraticCurveTo(2.15, 1.7, 1.7, 1.9); side.quadraticCurveTo(1.35, 1.95, 1.4, 1.6); side.quadraticCurveTo(1.45, 1.25, 0.9, 1.2); side.lineTo(-0.4, 1.2); side.quadraticCurveTo(-0.8, 1.2, -1.0, 1.55); side.quadraticCurveTo(-1.35, 2.2, -1.9, 2.1); side.quadraticCurveTo(-2.2, 1.9, -2.0, 1.6); side.lineTo(-1.9, 0.35);
    for (const sx of [-1, 1]) { const sg = new THREE.ExtrudeGeometry(side, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 10 }); sg.rotateY(-Math.PI / 2); paint(sg, (p, n) => Math.abs(n.x) < 0.5 ? C('#e8b83a') : red.clone()); parts.push({ g: sg, m: mat(sx * 0.95 + (sx > 0 ? 0.06 : -0.06), 0, 0) });
      // gold scroll on the side
      parts.push({ g: new THREE.TorusGeometry(0.28, 0.035, 4, 14, Math.PI * 1.6), m: mat(sx * 1.03, 0.85, 0.3, 0, Math.PI / 2), color: '#e8b83a' }, { g: new THREE.TorusGeometry(0.16, 0.035, 4, 12, Math.PI * 1.5), m: mat(sx * 1.03, 0.85, -0.3, 0, Math.PI / 2, 2), color: '#e8b83a' });
      // runners: a long bar curling up at the front
      const run = []; for (let i = 0; i <= 12; i++) { const t = i / 12; run.push(t < 0.8 ? [sx * 0.8, 0.1, 1.6 - t / 0.8 * 3.6] : [sx * 0.8, 0.1 + Math.sin((t - 0.8) / 0.2 * Math.PI * 0.8) * 0.8, -2.0 - Math.sin((t - 0.8) / 0.2 * Math.PI * 0.5) * 0.4 + ((t - 0.8) / 0.2) * 0.2]); }
      parts.push({ g: sweep(run, () => [0.06, 0.06], () => C('#e8b83a'), { seg: 6, steps: 30 }) });
      for (const z of [-1.0, 0.2, 1.2]) parts.push({ g: rod([sx * 0.8, 0.12, z], [sx * 0.85, 0.45, z], 0.05, 0.05, 5), color: '#e8b83a' }); }
    parts.push({ g: new THREE.BoxGeometry(1.95, 0.12, 3.2), m: mat(0, 0.4, 0), color: '#9a1820' }, { g: new THREE.BoxGeometry(1.9, 0.9, 0.12), m: mat(0, 0.85, 1.45), color: '#c8202c' });
    // padded seat and back
    parts.push({ g: lumpy(new THREE.BoxGeometry(1.8, 0.3, 1.0, 4, 1, 3).toNonIndexed(), 0.05, 3), m: mat(0, 0.62, 0.7), color: '#2f6a3a' }, { g: lumpy(new THREE.BoxGeometry(1.8, 0.8, 0.25, 4, 2, 1).toNonIndexed(), 0.05, 3), m: mat(0, 1.2, 1.25, -0.15), color: '#2f6a3a' });
    // the sack and presents
    parts.push({ g: lumpy(new THREE.SphereGeometry(0.7, 10, 8).toNonIndexed(), 0.12, 2.2), m: mat(0, 1.05, -0.4, 0, 0, 0, 1.05, 0.9, 1), color: '#8a5a36' }, { g: new THREE.TorusGeometry(0.2, 0.06, 4, 10), m: mat(0, 1.75, -0.4, Math.PI / 2), color: '#d8b04a' });
    for (const [x, y, z, w, c] of [[0.5, 1.0, -0.9, 0.42, '#2f6fd0'], [-0.55, 0.95, -1.0, 0.36, '#e2a72c'], [0.2, 1.45, -0.9, 0.3, '#1f8a4c']]) { parts.push({ g: new THREE.BoxGeometry(w, w, w), m: mat(x, y, z, 0, x), color: c }, { g: new THREE.BoxGeometry(w * 1.02, w * 1.02, w * 0.18), m: mat(x, y, z, 0, x), color: '#f7e27a' }); }
    parts.push({ g: new THREE.SphereGeometry(0.14, 8, 6), m: mat(0, 1.6, -2.05), color: '#e8b83a' });
    const m = new THREE.Mesh(join(parts), paintMat('sleigh', { flat: true })); m.castShadow = m.receiveShadow = true;
    const g = new THREE.Group(); g.add(m); return g;
  },
  dino() {
    // a long-necked plant eater: one smooth body from nose to tail tip, pillar legs with toenails, a striped back,
    // a pale belly and a face. Local +z is toward the tee, so the head (at -z) looks down the hole. The neck sways slowly.
    const g = new THREE.Group(), hide = C('#b8743c'), back = C('#7a4626'), belly = C('#ecd4a2'), spot = C('#5c3420'), tc = new THREE.Color();
    const skin = (p, n, t) => {
      tc.copy(hide).lerp(back, Math.max(0, n.y) * 0.75);
      // dark bands across the back, broken up
      const band = Math.sin(p.z * 1.35 + vnoise(p.x, p.y * 0.5, p.z * 0.5) * 2.2);
      if (n.y > 0.2 && band > 0.55) tc.lerp(spot, 0.7 * Math.min(1, (n.y - 0.2) * 2.5));
      if (vnoise(p.x * 1.6, p.y * 1.6, p.z * 1.6) > 0.78 && n.y > -0.3) tc.lerp(spot, 0.45);
      tc.lerp(belly, Math.min(0.85, Math.max(0, -n.y - 0.4) * 1.8));
      return tc.clone().offsetHSL(0, 0, (vnoise(p.x * 5, p.y * 5, p.z * 5) - 0.5) * 0.06);
    };
    const legSkin = (p, n) => { tc.copy(hide).lerp(back, 0.15 + 0.3 * Math.max(0, n.y)); if (p.y < 0.6) tc.multiplyScalar(0.8); return tc.clone().offsetHSL(0, 0, (vnoise(p.x * 4, p.y * 4, p.z * 4) - 0.5) * 0.08 - 0.04 * Math.sin(p.y * 7)); };
    // the body and tail, from the base of the neck to the tail tip
    const body = sweep([[0, 5.6, -3.6], [0, 5.5, -2.2], [0, 5.0, 0], [0, 5.3, 2.1], [0, 4.6, 4.4], [0.3, 3.4, 6.6], [0.9, 2.4, 8.6], [1.8, 1.7, 10.4], [2.8, 1.3, 11.6]],
      radii([[1.5, 1.6], [2.3, 2.2], [2.45, 2.1], [2.2, 2.25], [1.45, 1.4], [0.85, 0.8], [0.5, 0.45], [0.26, 0.24], [0.08, 0.08]]), skin, { uniform: true, seg: 14, steps: 44, capLen: 0.4,
        squash: (t, a) => 1 + 0.08 * Math.cos(a * 2) * (t < 0.45 ? 1 : 0) });
    // legs: thick pillars, thigh to foot, with three pale toenails each
    const parts = [{ g: body }];
    for (const [x, z, fr] of [[1.3, -1.8, 1], [-1.3, -1.8, 1], [1.35, 2.0, 0], [-1.35, 2.0, 0]]) {
      const sx = Math.sign(x), top = fr ? 4.6 : 4.9;
      // starts inside the body so the joint blends in, no pale belly colour on a leg
      parts.push({ g: sweep([[x * 0.62, top + 0.5, z + (fr ? 0 : 0.2)], [x * 0.9, top - 1.0, z + (fr ? 0.1 : 0.4)], [x * 1.0, 1.7, z - (fr ? 0.05 : 0.1)], [x * 1.02, 0.35, z - 0.05]],
        radii(fr ? [[1.05, 1.25], [0.86, 0.95], [0.6, 0.62], [0.68, 0.7]] : [[1.3, 1.6], [1.08, 1.15], [0.64, 0.66], [0.72, 0.74]]), legSkin, { uniform: true, seg: 10, steps: 12, capLen: 0.25 }) });
      for (let k = -1; k <= 1; k++) parts.push({ g: new THREE.SphereGeometry(0.16, 6, 4), m: mat(x * 1.02 + k * 0.28, 0.16, z - 0.6 + Math.abs(k) * 0.08, 0, 0, 0, 1, 0.8, 1.3), color: '#efe4cc' });
      void sx;
    }
    const bodyM = new THREE.Mesh(join(parts), paintMat('dino')); bodyM.castShadow = bodyM.receiveShadow = true; g.add(bodyM);
    // the neck and head, built about the base of the neck so they can sway
    const neckG = new THREE.Group(); neckG.position.set(0, 5.6, -3.4); g.add(neckG);
    const nk = sweep([[0, 0, 0.4], [0, 0.9, -0.7], [0, 2.6, -1.5], [0, 4.4, -2.1], [0, 5.8, -2.9], [0, 6.25, -3.9], [0, 6.05, -4.9]],
      radii([[1.55, 1.65], [1.1, 1.15], [0.82, 0.86], [0.66, 0.7], [0.6, 0.66], [0.62, 0.58], [0.34, 0.3]]), skin, { uniform: true, seg: 12, steps: 30, capLen: 0.5,
        squash: (t, a) => 1 + (t > 0.78 ? 0.12 * Math.max(0, Math.cos(a)) : 0) });
    const face = [{ g: nk }];
    for (const sx of [-1, 1]) {
      face.push({ g: new THREE.SphereGeometry(0.13, 8, 6), m: mat(sx * 0.47, 6.38, -4.05), color: '#fbf6ea' }, { g: new THREE.SphereGeometry(0.075, 6, 4), m: mat(sx * 0.53, 6.39, -4.08), color: '#1a1410' });
      face.push({ g: new THREE.SphereGeometry(0.16, 6, 4), m: mat(sx * 0.42, 6.55, -4.0, 0, 0, 0, 1.4, 0.5, 1.1), color: '#6a3a1f' });   // brow
      face.push({ g: new THREE.SphereGeometry(0.05, 5, 4), m: mat(sx * 0.16, 6.32, -5.18), color: '#3a2214' });                       // nostril
    }
    face.push({ g: rod([-0.33, 5.86, -4.2], [0, 5.86, -5.2], 0.025, 0.025, 3), color: '#4a2a18' }, { g: rod([0.33, 5.86, -4.2], [0, 5.86, -5.2], 0.025, 0.025, 3), color: '#4a2a18' });   // mouth line
    const neckM = new THREE.Mesh(join(face), paintMat('dino')); neckM.castShadow = neckM.receiveShadow = true; neckG.add(neckM);
    neckG.userData.wag = { ax: 'y', a: 0.06, sp: 0.35, a2: 0.02 };
    return g;
  },
  ribs() {
    // the bones of something enormous: five tapering rib arches with knobbly joints, a backbone of vertebrae with spines,
    // a horned skull resting at the end. One mesh, aged bone with darker cracks.
    const parts = [], bone = (p, n) => C('#efe4c8').lerp(C('#c9b78e'), Math.max(0, -n.y) * 0.4 + vnoise(p.x * 1.2, p.y * 1.2, p.z * 1.2) * 0.35).offsetHSL(0, 0, (vnoise(p.x * 6, p.y * 6, p.z * 6) > 0.8 ? -0.12 : 0));
    for (const [k, z] of [-6, -3, 0, 3, 6].entries()) for (const sx of [-1, 1]) {
      const sc = 1 - Math.abs(z) * 0.025, pts = [];
      for (let i = 0; i <= 8; i++) { const a = 2.8 - i * 0.35; pts.push([sx * Math.cos(Math.min(a, Math.PI / 2 + 0.02)) * 7.5 * sc + sx * (i > 6 ? 0.1 : 0), 0.4 + Math.sin(a) * 8.5 * sc, z + Math.sin(i * 0.4) * 0.25]); }
      pts.reverse(); pts[pts.length - 1][0] = sx * 0.55;
      parts.push({ g: sweep(pts, t => [0.34 + 0.22 * t + 0.12 * Math.sin(t * 9) * (1 - t), 0.4 + 0.25 * t], bone, { seg: 7, steps: 22, capLen: 0.8 }) });
      parts.push({ g: lumpy(new THREE.IcosahedronGeometry(0.7, 1), 0.18, 1.4, k + sx), m: mat(sx * 7.5 * sc, 0.45, z, 0, 0, 0, 1, 0.7, 1), color: '#d7c8a2' });
    }
    // backbone: vertebrae with a spine sticking up from each
    for (let i = 0; i <= 12; i++) { const z = -8 + i * 1.33, y = 8.9 - Math.pow((i - 5) / 7, 2) * 0.6;
      parts.push({ g: new THREE.CylinderGeometry(0.62, 0.62, 0.95, 8), m: mat(0, y, z, Math.PI / 2), color: i & 1 ? '#e8dcbe' : '#dccfac' });
      parts.push({ g: new THREE.ConeGeometry(0.25, 1.6 - Math.abs(i - 5) * 0.08, 5), m: mat(0, y + 1.1, z + 0.15, 0.25), color: '#e3d6b4' });
      for (const sx of [-1, 1]) parts.push({ g: new THREE.ConeGeometry(0.15, 0.9, 4), m: mat(sx * 0.75, y, z, 0, 0, -sx * Math.PI / 2), color: '#d7c8a2' }); }
    // tail bones trailing off behind, half buried
    for (let i = 0; i < 6; i++) parts.push({ g: new THREE.CylinderGeometry(0.42 - i * 0.05, 0.42 - i * 0.05, 0.8, 7), m: mat(0.3 * i, 8.0 - i * 1.4, 8.6 + i * 0.9, Math.PI / 2 - 0.9), color: '#e3d6b4' });
    // the skull: a long snout, eye holes, horns and teeth
    const sk = sweep([[0, 8.0, -8.6], [0, 7.6, -9.8], [0, 6.9, -11.4], [0, 6.4, -12.6]], radii([[1.4, 1.5], [1.55, 1.3], [1.0, 0.85], [0.62, 0.55]]), bone, { uniform: true, seg: 10, steps: 12, capLen: 0.5 });
    parts.push({ g: sk });
    for (const sx of [-1, 1]) { parts.push({ g: new THREE.SphereGeometry(0.42, 8, 6), m: mat(sx * 1.05, 7.95, -10.0, 0, 0, 0, 0.6, 1, 1.2), color: '#2e2418' });
      parts.push({ g: sweep([[sx * 0.9, 8.6, -9.0], [sx * 1.6, 9.6, -9.4], [sx * 1.9, 10.6, -10.4]], t => [0.34 * (1 - t) + 0.05, 0.34 * (1 - t) + 0.05], () => C('#d8c9a0'), { seg: 6, steps: 8 }) });
      for (let k = 0; k < 4; k++) parts.push({ g: new THREE.ConeGeometry(0.1, 0.45, 4), m: mat(sx * (0.6 - k * 0.08), 6.05, -10.8 - k * 0.45, Math.PI), color: '#f4ecd6' }); }
    const m = new THREE.Mesh(join(parts), paintMat('bone', { flat: true })); m.castShadow = m.receiveShadow = true;
    const g = new THREE.Group(); g.add(m); return g;
  },
  eggs() {
    // a woven nest of sticks with three speckled eggs
    const parts = [];
    for (let k = 0; k < 26; k++) { const a = k / 26 * Math.PI * 2 + hash3(k, 1, 1) * 0.3, r = 1.15 + hash3(k, 2, 1) * 0.35, y = 0.12 + hash3(k, 3, 1) * 0.42;
      parts.push({ g: rod([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a + 0.9) * (r + 0.1), y + (hash3(k, 4, 1) - 0.5) * 0.3, Math.sin(a + 0.9) * (r + 0.1)], 0.07, 0.05, 4), color: ['#8a6a3a', '#6e5230', '#a07c48'][k % 3] }); }
    parts.push({ g: new THREE.CylinderGeometry(1.3, 1.0, 0.25, 12), m: mat(0, 0.12, 0), color: '#7a5c32' });
    for (const [x, z, base, sd] of [[0.5, 0, '#f2ead0', 1], [-0.5, -0.2, '#e3edd2', 2], [0, 0.6, '#f4e2c8', 3]]) {
      const e = new THREE.SphereGeometry(0.55, 12, 9); e.scale(0.85, 1.18, 0.85); paint(e, v => C(base).offsetHSL(0, 0, vnoise(v.x * 9 + sd, v.y * 9, v.z * 9) > 0.74 ? -0.28 : (v.y < -0.2 ? -0.06 : 0)));
      parts.push({ g: e, m: mat(x, 0.66, z, (hash3(sd, 1, 2) - 0.5) * 0.4, 0, (hash3(sd, 3, 2) - 0.5) * 0.4) }); }
    const m = new THREE.Mesh(join(parts), paintMat('eggs')); m.castShadow = m.receiveShadow = true; const g = new THREE.Group(); g.add(m); return g;
  },
  volcano() {
    // a smoking volcano on the skyline (scenery only)
    const g = new THREE.Group();
    const cone = mesh(new THREE.CylinderGeometry(18, 110, 120, 9, 1, true), M('#5a4a42'), 0, 55, 0); cone.castShadow = false; g.add(cone);
    const snowless = mesh(new THREE.CylinderGeometry(18.5, 30, 18, 9, 1, true), M('#3e322e'), 0, 107, 0); snowless.castShadow = false; g.add(snowless);
    const lava = mesh(new THREE.CircleGeometry(18, 9), glowM('#ff7a2a'), 0, 114, 0); lava.rotation.x = -Math.PI / 2; g.add(lava);
    for (let i = 0; i < 4; i++) { const f = mesh(new THREE.BoxGeometry(3, 60, 1), glowM('#e8562a'), Math.cos(i * 1.6) * 40, 70, Math.sin(i * 1.6) * 40); f.rotation.set(0.42 * Math.sin(i * 1.6), i * 1.6, 0.42 * Math.cos(i * 1.6)); f.castShadow = false; g.add(f); }
    g.userData.smoke = { y: 120, r: 16 };
    return g;
  },
  // ---------- pirate cove ----------
  ship() {
    // a three-masted wreck: a curved, planked hull with a stove-in side and its ribs showing, raised decks fore and aft,
    // a snapped foremast, torn sails, rigging, weed and barnacles below the old waterline. Bow toward -z.
    const parts = [], wood = ['#7a4f2c', '#6c4426', '#83572f', '#5f3b21'], c = new THREE.Color();
    const Z0 = -9, Z1 = 7.6, L = Z1 - Z0;
    const W = t => 2.7 * (t < 0.36 ? Math.pow(Math.sin(t / 0.36 * Math.PI / 2), 0.75) : 1 - 0.2 * Math.pow((t - 0.36) / 0.64, 2));
    const keel = t => t < 0.16 ? Math.pow((0.16 - t) / 0.16, 1.6) * 1.9 : 0;
    const gun = t => 3.25 + 1.1 * Math.pow(1 - t, 4) + 1.0 * Math.max(0, (t - 0.74) / 0.26);
    const NZ = 34, NS = 18;
    const hole = (x, y, z) => x > 0 && z > -1.6 && z < 2.2 && y > 0.9 && y < 2.6 && (Math.pow((z - 0.3) / 1.9, 2) + Math.pow((y - 1.75) / 0.85, 2)) < 1 - 0.25 * vnoise(z * 3, y * 3, 1);
    {
      const P = [], Cc = [], idx = [], grid = [];
      for (let i = 0; i <= NZ; i++) {
        const t = i / NZ, z = Z0 + t * L, w = W(t), k = keel(t), gy = gun(t); const row = [];
        for (let j = 0; j <= NS * 2; j++) {
          const s = j / NS - 1, as = Math.abs(s);
          let x = Math.sign(s) * w * (1 - Math.pow(1 - as, 2.1)) * (1 - 0.07 * Math.max(0, (as - 0.82) / 0.18));
          const y = k + (gy - k) * Math.pow(as, 1.25);
          // planks: rows from keel to gunwale, butt joints staggered
          const plank = Math.floor(as * 11), seg = Math.floor(z / 2.4 + plank * 0.41);
          c.set(wood[(plank + seg) & 3]).offsetHSL(0, -0.02, (hash3(plank, seg, 3) - 0.5) * 0.08);
          if (as * 11 - plank < 0.12) c.multiplyScalar(0.72);                       // the dark seam between planks
          if (y < 1.0) { const wt = Math.min(1, (1.0 - y) / 0.6); c.lerp(C('#3f5a34'), 0.55 * wt); if (vnoise(x * 4, y * 4, z * 4) > 0.72) c.set('#d8d2c2'); }   // weed and barnacles
          if (y > gy - 0.25) c.set('#4a2e18');                                       // the rail cap
          P.push(x, y, z); Cc.push(c.r, c.g, c.b); row.push(P.length / 3 - 1);
        }
        grid.push(row);
      }
      for (let i = 0; i < NZ; i++) for (let j = 0; j < NS * 2; j++) {
        const a = grid[i][j], b = grid[i][j + 1], c2 = grid[i + 1][j], d = grid[i + 1][j + 1];
        const mx = (P[a * 3] + P[d * 3]) / 2, my = (P[a * 3 + 1] + P[d * 3 + 1]) / 2, mz = (P[a * 3 + 2] + P[d * 3 + 2]) / 2;
        if (hole(mx, my, mz)) continue;
        idx.push(a, c2, b, b, c2, d);
      }
      // the flat stern (transom) with its windows
      const last = grid[NZ], ctr = P.length / 3; P.push(0, gun(1) * 0.55, Z1); Cc.push(...C('#5a381f').toArray());
      for (let j = 0; j < NS * 2; j++) idx.push(ctr, last[j], last[j + 1]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(idx); g.computeVertexNormals();
      parts.push(g);
    }
    // decks: main deck, a raised forecastle and a stern castle, all planked lengthwise
    const deck = (t0, t1, lift, inset) => {
      const P = [], Cc = [], idx = [], n = 14;
      for (let i = 0; i <= n; i++) {
        const t = t0 + (t1 - t0) * i / n, z = Z0 + t * L, w = W(t) * inset, y = gun(t) - 0.42 + lift;
        for (let j = 0; j <= 8; j++) { const x = -w + 2 * w * j / 8; P.push(x, y, z); c.set(wood[(j + Math.floor(z / 3.1 + j * 0.5)) & 3]).offsetHSL(0, 0, 0.06); if ((j & 1) && hash3(j, i, 9) > 0.7) c.multiplyScalar(0.8); Cc.push(c.r, c.g, c.b); }
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) { const a = i * 9 + j; idx.push(a, a + 1, a + 9, a + 1, a + 10, a + 9); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    parts.push(deck(0.05, 0.98, 0, 0.9), deck(0.06, 0.3, 1.0, 0.82), deck(0.74, 0.99, 1.3, 0.86));
    // the walls under the raised decks, with a door and a lantern
    for (const [z, h, w] of [[-4.3, 1.0, 2.2], [3.3, 1.3, 2.35]]) { parts.push({ g: new THREE.BoxGeometry(w * 2, h, 0.18), m: mat(0, gun((z - Z0) / L) - 0.42 + h / 2, z), color: '#5e3a20' }); parts.push({ g: new THREE.BoxGeometry(0.7, 0.9, 0.06), m: mat(0, gun((z - Z0) / L) - 0.42 + 0.45, z + (z > 0 ? -0.12 : 0.12)), color: '#2b1a0e' }); }
    // stern windows and gold trim
    for (let k = -2; k <= 2; k++) { parts.push({ g: new THREE.BoxGeometry(0.42, 0.5, 0.06), m: mat(k * 0.62, 3.75, Z1 + 0.02), color: k ? '#e7c46a' : '#f2d27a' }); parts.push({ g: new THREE.BoxGeometry(0.3, 0.36, 0.08), m: mat(k * 0.62, 3.75, Z1 + 0.03), color: '#20242c' }); }
    parts.push({ g: new THREE.BoxGeometry(4.0, 0.12, 0.1), m: mat(0, 4.25, Z1 + 0.02), color: '#d2a84a' }, { g: new THREE.BoxGeometry(3.6, 0.1, 0.1), m: mat(0, 3.3, Z1 + 0.02), color: '#d2a84a' });
    // gun ports with their lids hanging open, both sides
    for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) {
      const z = -3.4 + k * 1.9; if (sx > 0 && z > -1.8 && z < 2.4) continue; const t = (z - Z0) / L, x = sx * W(t) * 0.985, y = gun(t) - 0.95;
      parts.push({ g: new THREE.BoxGeometry(0.1, 0.42, 0.5), m: mat(x, y, z), color: '#1c140c' });
      parts.push({ g: new THREE.BoxGeometry(0.08, 0.08, 0.62), m: mat(x + sx * 0.03, y + 0.25, z), color: '#d2a84a' }, { g: new THREE.BoxGeometry(0.08, 0.08, 0.62), m: mat(x + sx * 0.03, y - 0.25, z), color: '#d2a84a' });
    }
    // the broken ribs inside the hole
    for (let k = 0; k < 4; k++) { const z = -1.0 + k * 0.85, t = (z - Z0) / L, w = W(t); parts.push({ g: rod([w * 0.95, 0.7, z], [w * 0.82, 2.4 - hash3(k, 1, 2) * 0.7, z], 0.1, 0.07, 5), color: '#4a2d17' }); parts.push({ g: rod([w * 0.82, 2.4 - hash3(k, 1, 2) * 0.7, z], [w * 0.95, 2.6 + hash3(k, 2, 2) * 0.5, z + 0.2], 0.07, 0.04, 4), color: '#5a3820' }); }
    // splintered planks hanging off the hole
    for (let k = 0; k < 5; k++) { const z = -1.4 + k * 0.8; parts.push({ g: new THREE.BoxGeometry(0.06, 0.24, 1.1), m: mat(2.72 + hash3(k, 4, 1) * 0.15, 2.4 - k * 0.15, z, 0.2, 0.3 * hash3(k, 7, 7), -0.6 - hash3(k, 3, 3)), color: wood[k & 3] }); }
    // masts: the main mast standing, the mizzen leaning, the foremast snapped off with its top lying on the deck
    const mast = [[0, 0, 12.2, 0, 0], [4.6, 0, 9.4, 0.06, 0.08], [-4.4, 0, 6.1, -0.05, 0]];
    for (const [z, , h, lx, lz] of mast) parts.push({ g: rod([0, 2.5, z], [lz * h, h, z + lx * h], 0.3, 0.2, 7), color: '#4e3019' });
    parts.push({ g: rod([0.2, 6.1, -4.4], [1.9, 4.0, -7.6], 0.2, 0.14, 6), color: '#4e3019' });                // the snapped top
    parts.push({ g: new THREE.ConeGeometry(0.34, 0.6, 6), m: mat(0, 6.25, -4.4, 0.3, 0, 0.2), color: '#c9a274' });   // splintered stump
    // yards across the masts, one hanging
    parts.push({ g: rod([-3.6, 7.0, 0], [3.6, 7.0, 0], 0.14, 0.14, 5), color: '#4e3019' }, { g: rod([-2.8, 10.0, 0], [2.8, 10.0, 0], 0.11, 0.11, 5), color: '#4e3019' });
    parts.push({ g: rod([-2.6, 8.4, 4.75], [2.2, 6.2, 4.6], 0.1, 0.1, 5), color: '#4e3019' });
    // crow's nest
    parts.push({ g: new THREE.CylinderGeometry(0.75, 0.55, 0.55, 10, 1, true), m: mat(0, 10.9, 0), color: '#5a3820' }, { g: new THREE.CylinderGeometry(0.6, 0.6, 0.08, 10), m: mat(0, 10.65, 0), color: '#4a2d17' });
    // bowsprit
    parts.push({ g: rod([0, 4.6, -8.4], [0, 6.2, -12.4], 0.2, 0.1, 6), color: '#4e3019' });
    // rigging: shrouds from the mast tops to the rails, and stays fore and aft
    const rope = '#2b2218';
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { parts.push({ g: rod([0, 10.6, 0], [sx * 2.6, gun(0.54) - 0.1, -0.9 + k * 0.9], 0.025, 0.025, 3), color: rope }); parts.push({ g: rod([0, 8.9, 4.8], [sx * 2.35, gun(0.8) - 0.1, 3.9 + k * 0.7], 0.022, 0.022, 3), color: rope }); }
    parts.push({ g: rod([0, 11.8, 0], [0, 6.0, -12.2], 0.03, 0.03, 3), color: rope }, { g: rod([0, 11.6, 0], [0, 9.0, 4.7], 0.03, 0.03, 3), color: rope }, { g: rod([0, 9.2, 4.7], [0, 5.6, 7.4], 0.03, 0.03, 3), color: rope });
    // lanterns on the stern, a ship's wheel
    parts.push({ g: new THREE.OctahedronGeometry(0.22, 0), m: mat(1.8, 4.8, 7.4), color: '#f2c55a' }, { g: new THREE.OctahedronGeometry(0.22, 0), m: mat(-1.8, 4.8, 7.4), color: '#f2c55a' });
    parts.push({ g: new THREE.TorusGeometry(0.45, 0.05, 4, 12), m: mat(0, 5.0, 5.6), color: '#5a3820' }, { g: rod([0, 4.0, 5.7], [0, 5.0, 5.7], 0.08, 0.08, 4), color: '#4a2d17' });
    // barnacle clusters and a figurehead knot at the bow
    for (let k = 0; k < 46; k++) { const t = 0.08 + hash3(k, 1, 5) * 0.86, z = Z0 + t * L, s = hash3(k, 2, 5) > 0.5 ? 1 : -1, y = 0.25 + hash3(k, 3, 5) * 0.8, as = Math.pow(Math.max(0.01, (y - keel(t)) / (gun(t) - keel(t))), 1 / 1.25), x = s * W(t) * (1 - Math.pow(1 - as, 2.1));
      parts.push({ g: lumpy(new THREE.IcosahedronGeometry(0.1 + hash3(k, 4, 5) * 0.14, 0), 0.3, 6, k), m: mat(x, y, z), color: hash3(k, 6, 5) > 0.3 ? '#d9d3c4' : '#9aa08a' }); }
    parts.push({ g: new THREE.IcosahedronGeometry(0.45, 1), m: mat(0, 4.3, -8.9, 0, 0, 0, 0.6, 0.9, 1.1), color: '#c9a24a' });
    const hullG = join(parts), g = new THREE.Group();
    const body = new THREE.Mesh(hullG, paintMat('ship', { side: THREE.DoubleSide, flat: true })); body.castShadow = body.receiveShadow = true; g.add(body);
    // torn sails and a tattered flag
    const sail = (w, h, x, y, z, tear, seed) => {
      const sg = new THREE.PlaneGeometry(w, h, 10, 8); sg.translate(0, -h / 2, 0);
      const p = sg.attributes.position, keep = [];
      for (let i = 0; i < p.count; i++) { const sx = p.getX(i) / w + 0.5, sy = -p.getY(i) / h; p.setZ(i, Math.sin(sx * Math.PI) * Math.sin(sy * Math.PI * 0.8) * 0.9 + (hash3(i, seed, 1) - 0.5) * 0.08); if (sy > 0.95) p.setY(i, p.getY(i) + h * tear * vnoise(sx * 6, seed, 0)); }
      const gi = sg.toNonIndexed(), q = gi.attributes.position, P = [];
      for (let i = 0; i < q.count; i += 3) { const mx = (q.getX(i) + q.getX(i + 1) + q.getX(i + 2)) / 3 / w + 0.5, my = -(q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3 / h; if (vnoise(mx * 3.2 + seed, my * 3.2, seed) > 0.74 && my > 0.25) continue; for (let k = 0; k < 3; k++) P.push(q.getX(i + k), q.getY(i + k), q.getZ(i + k)); }
      const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); out.computeVertexNormals();
      paint(out, v => C('#e9dcc0').offsetHSL(0, 0, (vnoise(v.x * 0.9, v.y * 0.9, seed) - 0.5) * 0.16 - Math.max(0, -v.y / h) * 0.08));
      out.translate(x, y, z); return out;
    };
    const sails = join([sail(6.6, 2.6, 0, 6.9, 0.15, 0.25, 1), sail(5.0, 2.1, 0, 9.9, 0.12, 0.35, 2), sail(3.8, 1.8, 0.1, 8.2, 4.8, 0.4, 3)]);
    const sm = new THREE.Mesh(sails, paintMat('sail', { side: THREE.DoubleSide })); sm.castShadow = true; g.add(sm);
    const fg = new THREE.PlaneGeometry(1.6, 1.0, 8, 5), fp = fg.attributes.position;
    for (let i = 0; i < fp.count; i++) { const u = fp.getX(i) / 1.6 + 0.5; fp.setZ(i, Math.sin(u * 5) * 0.12 * u); if (u > 0.85) fp.setY(i, fp.getY(i) * (0.6 + 0.4 * hash3(i, 2, 2))); }
    const fgi = fg.toNonIndexed(); paint(fgi, v => { const dx = v.x - 0.05, dy = v.y - 0.08; const skull = dx * dx / 0.05 + dy * dy / 0.06 < 1 && !((Math.abs(dx - 0.13) < 0.07 || Math.abs(dx + 0.13) < 0.07) && Math.abs(dy - 0.06) < 0.06); const bones = Math.abs(Math.abs(dx) - Math.abs(dy + 0.3) * 1.4) < 0.05 && dy < -0.15 && dy > -0.42; return C(skull || bones ? '#ecebe4' : '#17171b'); });
    fgi.translate(0.8, 12.45, 0); const flag = new THREE.Mesh(fgi, paintMat('flag', { side: THREE.DoubleSide, flat: true })); g.add(flag);
    return g;
  },
  cannon() {
    // a ship's gun on its wooden carriage: a cast barrel with rings and a flared muzzle, iron-banded wheels, a pile of shot
    const parts = [], iron = '#2a2c31', wood = '#6a4628';
    const prof = [[0.0, 0.0], [0.26, 0.0], [0.3, 0.12], [0.27, 0.3], [0.25, 0.32], [0.25, 0.5], [0.28, 0.52], [0.28, 0.6], [0.22, 0.64], [0.2, 1.2], [0.23, 1.24], [0.23, 1.3], [0.19, 1.34], [0.18, 1.8], [0.24, 1.86], [0.24, 1.98], [0.12, 1.98], [0.12, 1.9]];
    const bar = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r * 1.25, y * 1.25)), 12);
    paint(bar.toNonIndexed ? bar : bar, v => C(iron).offsetHSL(0, 0, (vnoise(v.x * 8, v.y * 8, v.z * 8) - 0.5) * 0.08));
    parts.push({ g: bar, m: mat(0, 0.98, 0.95, -Math.PI / 2 + 0.12) });
    parts.push({ g: new THREE.SphereGeometry(0.17, 8, 6), m: mat(0, 1.05, 1.08), color: iron });                                  // the cascabel knob
    // carriage: two stepped cheeks, an axle, a transom
    for (const sx of [-1, 1]) {
      const sh = new THREE.Shape([[-1.0, 0], [0.9, 0], [0.9, 0.45], [0.4, 0.45], [0.4, 0.7], [-0.2, 0.7], [-0.2, 0.95], [-1.0, 0.95]].map(([a, b]) => new THREE.Vector2(a, b)));
      const ch = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false }); ch.rotateY(Math.PI / 2); parts.push({ g: ch, m: mat(sx * 0.42 - 0.08, 0.28, 0), color: wood });
      for (const z of [-0.65, 0.6]) { parts.push({ g: new THREE.CylinderGeometry(0.3, 0.3, 0.16, 12), m: mat(sx * 0.62, 0.3, z, 0, 0, Math.PI / 2), color: '#5a3a20' }, { g: new THREE.TorusGeometry(0.29, 0.04, 4, 12), m: mat(sx * 0.7, 0.3, z, 0, Math.PI / 2), color: iron }); }
      parts.push({ g: new THREE.BoxGeometry(0.06, 0.06, 1.7), m: mat(sx * 0.42, 0.75, 0), color: iron });
    }
    for (const z of [-0.65, 0.6]) parts.push({ g: new THREE.CylinderGeometry(0.07, 0.07, 1.4, 6), m: mat(0, 0.3, z, 0, 0, Math.PI / 2), color: iron });
    parts.push({ g: new THREE.BoxGeometry(0.75, 0.28, 0.3), m: mat(0, 0.5, -0.8), color: '#5a3a20' }, { g: new THREE.BoxGeometry(0.55, 0.18, 0.6), m: mat(0, 0.78, 0.65, 0.3), color: '#5a3a20' });
    // cannonballs stacked beside it, a coil of rope
    for (const [x, y, z] of [[1.0, 0.16, 0.2], [1.3, 0.16, 0.2], [1.15, 0.16, 0.46], [1.15, 0.42, 0.29]]) parts.push({ g: new THREE.IcosahedronGeometry(0.16, 1), m: mat(x, y, z), color: '#1f2024' });
    parts.push({ g: new THREE.TorusGeometry(0.3, 0.06, 5, 14), m: mat(-1.0, 0.07, 0.4, Math.PI / 2), color: '#a88a5a' }, { g: new THREE.TorusGeometry(0.2, 0.06, 5, 12), m: mat(-1.0, 0.17, 0.4, Math.PI / 2), color: '#a88a5a' });
    const m = new THREE.Mesh(join(parts), paintMat('cannon', { flat: true })); m.castShadow = m.receiveShadow = true;
    const g = new THREE.Group(); g.add(m); g.userData.cannon = { x: 0, y: 1.25, z: -1.7 }; return g;
  },
  chest() {
    // a treasure chest: planked, iron-strapped, studded, with a curved lid propped open on gold, gems and a pearl string
    const parts = [], wood = ['#7a4a26', '#6a3f20', '#86532b'];
    for (let k = 0; k < 4; k++) parts.push({ g: new THREE.BoxGeometry(1.6, 0.24, 1.1), m: mat(0, 0.12 + k * 0.24, 0), color: wood[k % 3] });
    parts.push({ g: new THREE.BoxGeometry(1.5, 0.05, 1.0), m: mat(0, 0.96, 0), color: '#3a2412' });
    // the lid: a half cylinder of planks, swung open on the back hinge
    const lid = new THREE.CylinderGeometry(0.55, 0.55, 1.62, 10, 1, false, 0, Math.PI); lid.rotateZ(Math.PI / 2); lid.rotateX(-Math.PI / 2);
    paint(lid, v => C(wood[Math.floor((Math.atan2(v.y, v.z) + 3.2) * 2.2) % 3]));
    parts.push({ g: lid, m: mat(0, 1.0, -0.55, -1.95) });
    // iron straps and corner plates with studs
    for (const x of [-0.62, 0, 0.62]) { parts.push({ g: new THREE.BoxGeometry(0.12, 1.0, 1.14), m: mat(x, 0.5, 0), color: '#3d3d44' }); for (const y of [0.25, 0.7]) for (const sz of [-1, 1]) parts.push({ g: new THREE.SphereGeometry(0.04, 5, 4), m: mat(x, y, sz * 0.58), color: '#cfa33a' }); }
    parts.push({ g: new THREE.BoxGeometry(0.26, 0.32, 0.06), m: mat(0, 0.82, 0.58), color: '#d8ad3c' }, { g: new THREE.BoxGeometry(0.1, 0.12, 0.08), m: mat(0, 0.78, 0.6), color: '#2a2a2e' });
    // the hoard: a mound of coins, a goblet, gems
    const mound = lumpy(new THREE.SphereGeometry(0.75, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0.08, 3); mound.scale(1, 0.45, 0.68);
    paint(mound, v => C('#e8bf3a').offsetHSL(0, 0, vnoise(v.x * 14, v.y * 14, v.z * 14) > 0.6 ? 0.12 : -0.04));
    parts.push({ g: mound, m: mat(0, 0.94, 0) });
    for (let k = 0; k < 9; k++) parts.push({ g: new THREE.CylinderGeometry(0.11, 0.11, 0.03, 8), m: mat(Math.cos(k * 2.4) * (0.95 + hash3(k, 1, 1) * 0.5), 0.02 + (k % 3) * 0.03, 0.75 + Math.sin(k * 2.4) * 0.35 + hash3(k, 2, 1) * 0.2, (hash3(k, 3, 1) - 0.5) * 0.6), color: '#e8bf3a' });
    for (const [x, z, c] of [[-0.35, 0.1, '#d8242f'], [0.3, -0.15, '#2f9a5a'], [0.05, 0.25, '#3a6fe0']]) parts.push({ g: new THREE.OctahedronGeometry(0.1, 0), m: mat(x, 1.2, z), color: c });
    parts.push({ g: new THREE.LatheGeometry([[0, 0], [0.12, 0], [0.04, 0.05], [0.04, 0.25], [0.16, 0.32], [0.18, 0.5]].map(([a, b]) => new THREE.Vector2(a, b)), 8), m: mat(0.45, 1.02, 0.1, 0, 0, -0.2), color: '#e2b43a' });
    for (let k = 0; k < 10; k++) parts.push({ g: new THREE.SphereGeometry(0.045, 5, 4), m: mat(-0.75 + k * 0.08, 0.95 - Math.sin(k / 9 * Math.PI) * 0.45, 0.6 + Math.sin(k) * 0.02), color: '#f4f0ea' });
    const m = new THREE.Mesh(join(parts), paintMat('chest', { flat: true })); m.castShadow = m.receiveShadow = true;
    const g = new THREE.Group(); g.add(m); return g;
  },
  palm() {
    const g = new THREE.Group(), bark = M('#9a7a52'), frond = M('#3f9a3a', { mat: { side: THREE.DoubleSide } });
    for (let i = 0; i < 8; i++) { const t = mesh(new THREE.CylinderGeometry(0.28 - i * 0.012, 0.34 - i * 0.012, 1.05, 7), bark, i * 0.12, 0.5 + i * 0.98, 0); t.rotation.z = -0.12; g.add(t); }
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * Math.PI * 2, f = mesh(new THREE.PlaneGeometry(1.0, 4.2, 1, 4), frond, 0.96 + Math.cos(a) * 1.9, 7.4, Math.sin(a) * 1.9);
      const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, -0.06 * (y + 2.1) * (y + 2.1)); } f.geometry.computeVertexNormals();
      f.rotation.set(-1.15, -a + Math.PI / 2, 0, 'YXZ'); g.add(f);
    }
    for (let i = 0; i < 3; i++) g.add(mesh(new THREE.IcosahedronGeometry(0.22, 0), M('#6a4a2a'), 0.96 + Math.cos(i * 2) * 0.35, 7.0, Math.sin(i * 2) * 0.35));
    return g;
  },
  waterfall() {
    // a jungle cliff of rounded grey rock, ferns and trees on top, a waterfall down its face into a foaming pool
    // (scenery, kept out of play)
    const g = new THREE.Group(), rocks = [M('#7d847c', { flat: true }), M('#6b726b', { flat: true }), M('#8a9088', { flat: true })], moss = M('#3f8f34'), leaf = M('#2f7a2c');
    const rk = (x, y, z, sx, sy, sz, i) => { const m = mesh(new THREE.DodecahedronGeometry(1, 0), rocks[i % 3], x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(i * 0.7, i * 1.3, i * 0.4); g.add(m); return m; };
    // the wall: big boulders stacked, leaving a notch in the middle where the water comes over
    [[-7, 4, -3, 6, 5, 4], [7, 4, -3, 6, 5.5, 4], [-6, 10, -4, 5, 4.5, 3.5], [6.5, 10.5, -4, 5.5, 5, 3.5], [-2.6, 15, -5, 3.6, 3.2, 3], [3.2, 15.4, -5, 3.6, 3.4, 3], [0, 5, -5, 4, 6, 3], [0, 11, -5.5, 3.2, 4.5, 3]].forEach((b, i) => rk(...b, i));
    // greenery along the top and down the sides
    for (let i = 0; i < 9; i++) { const a = i / 8; g.add(mesh(new THREE.IcosahedronGeometry(1.6 + (i % 3) * 0.5, 0), i % 2 ? moss : leaf, -9 + a * 18, 17.5 + Math.sin(i * 1.7) * 1.2, -5 + Math.cos(i) * 1.2)); }
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) g.add(mesh(new THREE.IcosahedronGeometry(1.8, 0), i % 2 ? moss : leaf, sx * (10.5 + i * 0.6), 2 + i * 5, -2 - i));
    // the water: two curtains of white streaks over clear blue, soft at the edges, sliding down at different speeds
    const curtain = (seed, alpha) => {
      const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const c = cv.getContext('2d');
      const gr = c.createLinearGradient(0, 0, 64, 0);
      gr.addColorStop(0, 'rgba(170,220,240,0)'); gr.addColorStop(0.18, `rgba(170,220,240,${alpha})`); gr.addColorStop(0.82, `rgba(170,220,240,${alpha})`); gr.addColorStop(1, 'rgba(170,220,240,0)');
      c.fillStyle = gr; c.fillRect(0, 0, 64, 256);
      let q = seed; const rn = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
      for (let i = 0; i < 90; i++) { const x = 6 + rn() * 52, w = 1 + rn() * 3.5, y = rn() * 256, L = 20 + rn() * 70; const g2 = c.createLinearGradient(0, y, 0, y + L); g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(0.5, `rgba(255,255,255,${0.55 + rn() * 0.45})`); g2.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g2; c.fillRect(x, y, w, L); c.fillRect(x, y - 256, w, L); }
      const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; return tex;
    };
    for (const [k, seed, alpha, speed, z] of [[0, 7, 0.55, 1.4, -1.25], [1, 19, 0.0, 2.3, -1.0]]) {
      const tex = curtain(seed, alpha), geo = new THREE.PlaneGeometry(1, 1, 1, 8), pp = geo.attributes.position;
      for (let i = 0; i < pp.count; i++) { const y = pp.getY(i) + 0.5; pp.setX(i, pp.getX(i) * (3.4 + 2.6 * (1 - y) + k * 0.4)); pp.setY(i, y * 16.6); pp.setZ(i, 2.6 * (1 - y) * (1 - y) - 0.3 + k * 0.15); }
      const sheet = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      sheet.position.set(0, 0.2, z); sheet.renderOrder = 2 + k; g.add(sheet); sheet.userData.flow = { tex, speed };
    }
    // white water where it comes over the lip and where it lands
    { const lip = mesh(new THREE.IcosahedronGeometry(1, 1), M('#f4fbff'), 0, 16.7, -1.3); lip.scale.set(2.2, 0.45, 0.9); g.add(lip); }
    for (let i = 0; i < 5; i++) { const b = mesh(new THREE.IcosahedronGeometry(1, 1), M('#eef8fc'), (i - 2) * 1.6, 0.6, 1.6 + (i % 2) * 0.8); b.scale.set(1.3, 0.55, 1.1); g.add(b); }
    const pool = mesh(new THREE.CircleGeometry(7, 20), M('#3ab8cc'), 0, 0.14, 4.5); pool.rotation.x = -Math.PI / 2; g.add(pool);
    const foam = mesh(new THREE.CircleGeometry(3, 16), M('#f4fbff'), 0, 0.18, 2.2); foam.rotation.x = -Math.PI / 2; g.add(foam);
    foam.userData.steam = { y: 0.8, col: '#ffffff', big: 2.6 };
    return g;
  },
  kraken() {
    // the kraken's arms rising out of the bay: each one thick where it leaves the water, tapering as it climbs,
    // swaying in an S and curling over at the tip, with rows of pale suckers on the inside of the curl. Scenery only.
    const g = new THREE.Group(), tc = new THREE.Color();
    const skin = (p, n) => tc.set('#7a2f62').lerp(C('#a04a80'), vnoise(p.x * 0.6, p.y * 0.6, p.z * 0.6) * 0.6).lerp(C('#c87aa8'), Math.max(0, -n.y) * 0.3).offsetHSL(0, 0, (vnoise(p.x * 3, p.y * 3, p.z * 3) > 0.72 ? -0.07 : 0)).clone();
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * Math.PI * 2 + 0.3, R = 7.5 + hash3(k, 1, 1) * 3, bx = Math.cos(a) * R, bz = Math.sin(a) * R, H2 = 9 + hash3(k, 2, 1) * 4;
      const ox = Math.cos(a), oz = Math.sin(a), sx = -oz, sz = ox, pts = [];
      for (let i = 0; i <= 14; i++) {
        const u = i / 14, sway = Math.sin(u * Math.PI * 1.4 + k) * 1.2 * u;
        // straight up out of the water, then the top third curls outward and over
        const c = Math.max(0, (u - 0.62) / 0.38), ang = c * c * Math.PI * 1.25, cr = 2.6 * (1 - c * 0.45);
        const up = -3 + Math.min(u, 0.62) / 0.62 * H2 + Math.sin(ang) * cr, out = (1 - Math.cos(ang)) * cr;
        pts.push([bx + ox * out + sx * sway, up, bz + oz * out + sz * sway]);
      }
      const rad = t => { const r = 1.55 * Math.pow(1 - t, 0.8) + 0.08; return [r, r * 0.92]; };
      const parts = [{ g: sweep(pts, rad, skin, { seg: 12, steps: 46, capLen: 1.4 }) }];
      const curve = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q)));
      for (let i = 0; i < 26; i++) {
        const u = 0.18 + i / 26 * 0.78, q = curve.getPointAt(u), tg = curve.getTangentAt(u);
        // the inside of the arm: toward the tower's middle low down, toward the curl's centre higher up
        const inward = new THREE.Vector3(-ox, 0, -oz).projectOnPlane(tg).normalize(), rr = rad(u)[0];
        for (const off of [-0.32, 0.32]) {
          const side = new THREE.Vector3().crossVectors(tg, inward).normalize().multiplyScalar(off * rr);
          const s0 = q.clone().addScaledVector(inward, rr * 0.9).add(side), sr = Math.max(0.07, rr * 0.22);
          const sg = new THREE.CylinderGeometry(sr, sr * 1.1, sr * 0.7, 8); sg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), inward));
          parts.push({ g: sg, m: mat(s0.x, s0.y, s0.z), color: '#efb8d0' });
        }
      }
      const arm = new THREE.Mesh(join(parts), paintMat('kraken')); arm.castShadow = true;
      const piv = new THREE.Group(); piv.position.set(bx, -2, bz); arm.position.set(-bx, 2, -bz); piv.add(arm); g.add(piv);
      piv.userData.wag = { ax: k % 2 ? 'x' : 'z', a: 0.045, sp: 0.4 + k * 0.07 };
      // a ring of foam where the arm leaves the water
      const foam = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.35, 4, 16), M('#f2f6f8')); foam.position.set(bx, -0.2, bz); foam.rotation.x = Math.PI / 2; g.add(foam);
    }
    return g;
  },

  // ---------- haunted hills ----------
  deadtree() {
    // a crooked dead tree: one twisting trunk swept from a flared, rooted base, splitting into gnarled limbs and
    // twigs; grey-brown bark with dark cracks, a hollow knot. Leans toward +x like its collision shape.
    const parts = [], bark = (p, n) => C('#4a403b').lerp(C('#2a2421'), vnoise(p.x * 3, p.y * 0.8, p.z * 3) * 0.8).offsetHSL(0, 0, Math.max(0, n.y) * 0.05 + (Math.sin(p.y * 11 + vnoise(p.x * 4, p.y, p.z * 4) * 6) > 0.85 ? -0.06 : 0));
    parts.push({ g: sweep([[0, -0.2, 0], [0.05, 1.2, 0.05], [0.12, 2.4, -0.1], [0.4, 3.6, 0.05], [0.62, 4.6, -0.05], [0.92, 5.6, 0.1], [1.05, 6.4, 0.2]], radii([[0.85, 0.85], [0.55, 0.55], [0.47, 0.47], [0.4, 0.4], [0.33, 0.33], [0.24, 0.24], [0.08, 0.08]]), bark, { uniform: true, seg: 8, steps: 22, capLen: 0.5, squash: (t, a) => 1 + 0.12 * Math.sin(a * 3 + t * 9) }) });
    // roots
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + 0.4; parts.push({ g: sweep([[Math.cos(a) * 0.3, 0.4, Math.sin(a) * 0.3], [Math.cos(a) * 0.9, 0.05, Math.sin(a) * 0.9], [Math.cos(a + 0.2) * 1.5, -0.15, Math.sin(a + 0.2) * 1.5]], t => [0.28 * (1 - t) + 0.05, 0.22 * (1 - t) + 0.04], bark, { seg: 6, steps: 8 }) }); }
    // limbs with forks and twigs
    const limb = (p0, dir, len, r, depth) => {
      const p1 = [p0[0] + dir[0] * len, p0[1] + dir[1] * len, p0[2] + dir[2] * len], mid = [(p0[0] + p1[0]) / 2 + (hash3(len, r, depth) - 0.5) * len * 0.3, (p0[1] + p1[1]) / 2 + len * 0.08, (p0[2] + p1[2]) / 2];
      parts.push({ g: sweep([p0, mid, p1], t => [r * (1 - t * 0.7), r * (1 - t * 0.7)], bark, { seg: 5, steps: 6 }) });
      if (depth > 0) for (const s of [-1, 1]) { const d2 = [dir[0] + s * 0.5 * dir[2] + s * 0.3, dir[1] + 0.25, dir[2] - s * 0.5 * dir[0]]; const L = Math.hypot(...d2); limb(p1, d2.map(v => v / L), len * 0.55, r * 0.5, depth - 1); }
    };
    limb([0.2, 3.2, 0], [-0.82, 0.5, 0.25], 2.0, 0.17, 2); limb([0.55, 4.2, 0], [0.85, 0.45, -0.25], 1.9, 0.15, 2); limb([0.75, 5.1, 0.05], [-0.4, 0.75, -0.55], 1.5, 0.11, 1); limb([0.95, 5.7, 0.1], [0.7, 0.6, 0.4], 1.3, 0.09, 1);
    // a hollow knot and a crow
    parts.push({ g: new THREE.SphereGeometry(0.2, 8, 6), m: mat(0.08, 2.0, 0.45, 0, 0, 0, 0.9, 1.3, 0.35), color: '#120e0c' });
    parts.push({ g: new THREE.TorusGeometry(0.22, 0.07, 5, 10), m: mat(0.08, 2.0, 0.42, 0, 0, 0, 0.9, 1.3, 1), color: '#5a4c44' });
    const crow = [{ g: new THREE.SphereGeometry(0.2, 8, 6), m: mat(0, 0, 0, 0, 0, 0, 1, 0.9, 1.5), color: '#16161c' }, { g: new THREE.SphereGeometry(0.12, 7, 5), m: mat(0, 0.16, -0.24), color: '#16161c' }, { g: new THREE.ConeGeometry(0.04, 0.16, 4), m: mat(0, 0.15, -0.4, -Math.PI / 2), color: '#c9a03a' }, { g: new THREE.BoxGeometry(0.14, 0.03, 0.3), m: mat(0, 0.02, 0.28, 0.3), color: '#16161c' }, { g: new THREE.SphereGeometry(0.025, 4, 3), m: mat(0.07, 0.2, -0.3), color: '#e8d04a' }];
    for (const c of crow) parts.push({ g: c.g, m: mat(-1.05, 4.32, 0.52, 0, 0.6).multiply(c.m), color: c.color });
    const m = new THREE.Mesh(join(parts), paintMat('deadtree', { flat: true })); m.castShadow = m.receiveShadow = true;
    const g = new THREE.Group(); g.add(m); return g;
  },
  grave() { return BUILD.graves(1); },
  graves(only) {
    // weathered headstones: a rounded one with a carved cross, a stone cross, a pointed one and a slab, each with
    // a lichen-spotted face, chipped edges, carved lines and grass and a few flowers at the foot
    const parts = [], stone = (base, sd) => (p, n) => C(base).offsetHSL(0, -0.02, (vnoise(p.x * 3 + sd, p.y * 3, p.z * 3) - 0.5) * 0.16).lerp(C('#7d8a5a'), vnoise(p.x * 6, p.y * 6 + sd, p.z * 6) > 0.72 && n.y > -0.2 ? 0.55 : 0);
    const stoneTop = (w, h, th, kind) => {
      const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0);
      if (kind === 'round') { s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); }
      else if (kind === 'point') { s.lineTo(w / 2, h * 0.75); s.lineTo(0, h); s.lineTo(-w / 2, h * 0.75); }
      else { s.lineTo(w / 2 * 0.95, h); s.lineTo(-w / 2 * 0.9, h * 0.97); }
      s.lineTo(-w / 2, 0);
      const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1, curveSegments: 8 }); g.translate(0, 0, -th / 2);
      return lumpy(g.toNonIndexed(), 0.025, 3);
    };
    const list = [[-2.4, 0, 0.1, 1.0, 'round', '#8d8f96'], [-0.8, 0.4, -0.12, 1.25, 'cross', '#9a968c'], [0.9, -0.3, 0.2, 0.9, 'point', '#848a90'], [2.5, 0.2, -0.05, 1.15, 'slab', '#8f8a82']];
    for (const [i, [x, z, tilt, s, kind, base]] of (only ? [list[0]] : list).entries()) {
      const M2 = mat(only ? 0 : x, 0, only ? 0 : -z, (hash3(i, 1, 4) - 0.5) * 0.12, (hash3(i, 2, 4) - 0.5) * 0.4, only ? 0 : tilt);
      const add = (g, m, color) => parts.push({ g: paint(g.index ? g.toNonIndexed() : g, color ? () => C(color) : stone(base, i)), m: M2.clone().multiply(m) });
      if (kind === 'cross') { add(new THREE.BoxGeometry(0.24 * s, 1.5 * s, 0.2), mat(0, 0.75 * s, 0)); add(new THREE.BoxGeometry(0.8 * s, 0.22 * s, 0.2), mat(0, 1.08 * s, 0)); }
      else { add(stoneTop(0.84 * s, 1.25 * s, 0.24, kind), mat(0, 0, 0)); }
      add(new THREE.BoxGeometry(1.0 * s, 0.14, 0.5), mat(0, 0.05, 0.05));                                                          // the plinth
      if (kind !== 'cross') { add(new THREE.BoxGeometry(0.4 * s, 0.05, 0.02), mat(0, 0.8 * s, 0.14), '#4c4d52'); add(new THREE.BoxGeometry(0.5 * s, 0.035, 0.02), mat(0, 0.6 * s, 0.14), '#4c4d52'); add(new THREE.BoxGeometry(0.42 * s, 0.035, 0.02), mat(0, 0.48 * s, 0.14), '#4c4d52');
        if (kind === 'round') { add(new THREE.BoxGeometry(0.05, 0.3, 0.02), mat(0, 1.02 * s, 0.14), '#4c4d52'); add(new THREE.BoxGeometry(0.2, 0.05, 0.02), mat(0, 1.08 * s, 0.14), '#4c4d52'); } }
      for (let k = 0; k < 7; k++) add(new THREE.ConeGeometry(0.05, 0.3 + hash3(i, k, 8) * 0.25, 3), mat((hash3(i, k, 5) - 0.5) * 1.0 * s, 0.12, 0.25 + hash3(k, i, 6) * 0.15, (hash3(k, 1, 7) - 0.5) * 0.5, 0, (hash3(k, 2, 7) - 0.5) * 0.5), '#4f6a35');
      if (i % 2 === 0) for (let k = 0; k < 3; k++) add(new THREE.OctahedronGeometry(0.06, 0), mat(-0.3 + k * 0.22, 0.3, 0.32), ['#b8b0d8', '#e8e0f0', '#c8a0c0'][k]);
    }
    const m = new THREE.Mesh(join(parts), paintMat('stone', { flat: true })); m.castShadow = m.receiveShadow = true;
    const g = new THREE.Group(); g.add(m); return g;
  },
  pumpkin() {
    // a carved jack-o'-lantern: ribbed and lopsided, a curly stalk, a leaf, and a face that glows from inside
    const g = new THREE.Group(), body = new THREE.SphereGeometry(0.66, 20, 12), p = body.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), rib = 1 - 0.09 * Math.pow(Math.abs(Math.sin(a * 5)), 0.6); p.setXYZ(i, v.x * rib * 1.08, v.y * 0.78 * (1 + 0.04 * Math.sin(a * 2)), v.z * rib); }
    body.computeVertexNormals(); paint(body, (q, n) => C('#e8792a').offsetHSL(0, 0, -0.1 * Math.pow(Math.abs(Math.sin(Math.atan2(q.z, q.x) * 5)), 6) - (q.y < -0.3 ? 0.06 : 0) + (vnoise(q.x * 6, q.y * 6, q.z * 6) - 0.5) * 0.05));
    const parts = [{ g: body, m: mat(0, 0.5, 0) }];
    parts.push({ g: sweep([[0, 0.95, 0], [0.04, 1.15, 0.02], [0.14, 1.28, 0.06], [0.24, 1.25, 0.1]], t => [0.09 * (1 - t * 0.6), 0.09 * (1 - t * 0.6)], () => C('#5f7a2e'), { seg: 6, steps: 8 }) });
    parts.push({ g: new THREE.CircleGeometry(0.22, 6), m: mat(-0.2, 1.0, 0.05, -1.2, 0.4), color: '#3f8a34' });
    const m = new THREE.Mesh(join(parts), paintMat('pumpkin')); m.castShadow = m.receiveShadow = true; g.add(m);
    // the face: eyes, a nose and a toothy grin, cut into the front and lit from inside. Each shape is laid onto
    // the pumpkin's own curved surface so it never sticks out past the edge.
    const face = [], probe = new THREE.Mesh(body.clone().translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rc = new THREE.Raycaster(), dirZ = new THREE.Vector3(0, 0, -1);
    probe.updateMatrixWorld();
    const onSurf = (x, y) => { rc.set(new THREE.Vector3(x, y, 3), dirZ); const h = rc.intersectObject(probe)[0]; return h ? h.point.z + 0.02 : 0.6; };
    const polys = [], lay = (shape) => { const pts = shape.getPoints(10).map(v => [v.x, v.y]); if (pts.length > 2 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1e-6) pts.pop(); polys.push(pts); };
    const inside = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    const tri = (cx, cy, w, h, flip) => { const t = new THREE.Shape(); t.moveTo(cx - w / 2, cy - (flip ? 0 : h / 2)); t.lineTo(cx + w / 2, cy - (flip ? 0 : h / 2)); t.lineTo(cx + (flip ? w * 0.1 : 0), cy + h / 2); t.lineTo(cx - w / 2, cy - (flip ? 0 : h / 2)); return t; };
    lay(tri(-0.21, 0.67, 0.27, 0.22)); lay(tri(0.21, 0.67, 0.27, 0.22)); lay(tri(0, 0.53, 0.12, 0.11));
    const sh = new THREE.Shape(); sh.moveTo(-0.3, 0.44); for (let k = 0; k <= 6; k++) { const x = -0.3 + k * 0.1; sh.lineTo(x, 0.44 + (k % 2 ? -0.035 : 0.03) - Math.pow(x / 0.3, 2) * -0.02); } sh.quadraticCurveTo(0.12, 0.28, 0, 0.27); sh.quadraticCurveTo(-0.15, 0.28, -0.3, 0.44);
    lay(sh);
    // each cut shape triangulated, its triangles split until small, and every corner laid on the curved surface:
    // clean straight edges that follow the pumpkin
    { const P = [], L = 0.035;
      const split = (a, b, c) => { const d = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1]); if (Math.max(d(a, b), d(b, c), d(c, a)) < L) { for (const q of [a, b, c]) P.push(q[0], q[1], onSurf(q[0], q[1])); return; }
        const ab = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], bc = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], ca = [(c[0] + a[0]) / 2, (c[1] + a[1]) / 2]; split(a, ab, ca); split(ab, b, bc); split(ca, bc, c); split(ab, bc, ca); };
      for (const pp of polys) { const tris = THREE.ShapeUtils.triangulateShape(pp.map(([x, y]) => new THREE.Vector2(x, y)), []); for (const [a, b, c] of tris) split(pp[a], pp[b], pp[c]); }
      const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); fg.computeVertexNormals(); face.push({ g: fg }); }
    const glow = new THREE.Mesh(join(face.map(f => ({ ...f, color: '#ffd15a' }))), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); g.add(glow);
    return g;
  },
  fence() {
    const g = new THREE.Group(), iron = M('#26262c');
    for (let x = -5; x <= 5.01; x += 0.5) { g.add(mesh(new THREE.BoxGeometry(0.06, 1.5, 0.06), iron, x, 0.75, 0)); g.add(mesh(new THREE.ConeGeometry(0.07, 0.18, 4), iron, x, 1.58, 0)); }
    for (const y of [0.3, 1.25]) g.add(mesh(new THREE.BoxGeometry(10.1, 0.07, 0.07), iron, 0, y, 0));
    return g;
  },
  // ---------- Mars base ----------
  rocket() {
    // a retro rocket on its launch stand: a smooth ogive body with panel lines and rivets, portholes, a striped band,
    // four swept fins, a nozzle with a scorched base, and a gantry tower with a walkway beside it
    const g = new THREE.Group(), parts = [];
    const prof = []; for (let i = 0; i <= 24; i++) { const t = i / 24, y = 1.2 + t * 14.4; const r = t < 0.06 ? 0.8 + t / 0.06 * 0.35 : t < 0.7 ? 1.15 : 1.15 * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.7) / 0.3, 2))) + 0.02; prof.push(new THREE.Vector2(r, y)); }
    const body = new THREE.LatheGeometry(prof, 16).toNonIndexed();
    paint(body, (p, n) => { const y = p.y, a = Math.atan2(p.z, p.x); let c = C('#eef0f2');
      if ((y > 4.0 && y < 4.7) || (y > 12.4 && y < 12.9)) c = C('#d8342c'); if (y > 13.6) c = C('#d8342c');
      if (Math.abs(((y - 1.2) % 2.4) - 1.2) > 1.16 || Math.abs(Math.sin(a * 4)) < 0.03) c.multiplyScalar(0.82);   // panel seams
      return c.offsetHSL(0, 0, n.y * 0.03); });
    parts.push({ g: body });
    for (const y of [8.4, 10.0]) { parts.push({ g: new THREE.CylinderGeometry(0.36, 0.36, 0.1, 14), m: mat(0, y, 1.13, Math.PI / 2), color: '#9aa6b4' }, { g: new THREE.CylinderGeometry(0.27, 0.27, 0.12, 14), m: mat(0, y, 1.15, Math.PI / 2), color: '#5ab8e8' }); }
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, sh = new THREE.Shape([[0, 0], [1.9, -0.6], [2.0, 1.3], [0.1, 3.4]].map(([x, y]) => new THREE.Vector2(x, y)));
      const fg = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 }); fg.translate(0, 0, -0.08);
      parts.push({ g: fg, m: mat(Math.cos(a) * 1.05, 1.1, Math.sin(a) * 1.05, 0, -a), color: '#d8342c' }); }
    parts.push({ g: new THREE.CylinderGeometry(0.75, 1.05, 1.0, 14, 1, true), m: mat(0, 0.75, 0), color: '#3a3c42' }, { g: new THREE.CylinderGeometry(0.5, 0.5, 0.08, 14), m: mat(0, 0.3, 0), color: '#ff8a3a' });
    // launch stand and scorched pad
    parts.push({ g: new THREE.CylinderGeometry(3.4, 3.6, 0.3, 16), m: mat(0, 0.12, 0), color: '#8a7e72' }, { g: new THREE.CylinderGeometry(2.0, 2.0, 0.06, 16), m: mat(0, 0.3, 0), color: '#3a3430' });
    // gantry tower with cross bracing, a walkway arm and a light on top
    const tx = 3.6, top = 15;
    for (const [dx, dz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) parts.push({ g: new THREE.BoxGeometry(0.16, top, 0.16), m: mat(tx + dx, top / 2, dz), color: '#c8562a' });
    for (let y = 1; y < top; y += 2) for (const [a, b] of [[[-0.6, -0.6], [0.6, -0.6]], [[-0.6, 0.6], [0.6, 0.6]], [[0.6, -0.6], [0.6, 0.6]], [[-0.6, -0.6], [-0.6, 0.6]]]) parts.push({ g: rod([tx + a[0], y, a[1]], [tx + b[0], y + 2, b[1]], 0.05, 0.05, 4), color: '#c8562a' });
    parts.push({ g: new THREE.BoxGeometry(2.6, 0.12, 0.7), m: mat(tx - 1.7, 11.0, 0), color: '#9a9aa2' }, { g: new THREE.BoxGeometry(2.6, 0.06, 0.06), m: mat(tx - 1.7, 11.6, 0.33), color: '#9a9aa2' });
    parts.push({ g: new THREE.BoxGeometry(1.4, 0.2, 1.4), m: mat(tx, top, 0), color: '#9a9aa2' });
    const m = new THREE.Mesh(join(parts), paintMat('rocket', { flat: true })); m.castShadow = m.receiveShadow = true; g.add(m);
    const lamp = mesh(new THREE.OctahedronGeometry(0.25, 0), glowM('#ff3a3a'), tx, top + 0.35, 0); g.add(lamp);
    g.userData.steam = { y: 0.6, big: 1.4, col: '#e8e4e0' };
    return g;
  },
  dome() {
    const g = new THREE.Group();
    const d = mesh(new THREE.SphereGeometry(6.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M('#dfe8f0', { mat: { transparent: true, opacity: 0.85 } }), 0, -1.5, 0); g.add(d);
    for (let k = 0; k < 6; k++) { const r = mesh(new THREE.TorusGeometry(6.22, 0.06, 4, 30, Math.PI), M('#8a8e96'), 0, -1.5, 0); r.rotation.y = k * Math.PI / 6; g.add(r); }
    g.add(mesh(new THREE.BoxGeometry(2, 2.4, 3), M('#c8ccd4'), 0, 1.2, 6.4));
    for (let i = 0; i < 6; i++) g.add(mesh(new THREE.IcosahedronGeometry(0.5, 0), M('#3f9a4a'), Math.cos(i) * 3, 0.1, Math.sin(i) * 3));
    return g;
  },
  rover() {
    // a six-wheeled Mars rover: a gold-foil body, a solar deck, rocker arms down to chunky treaded wheels,
    // a mast with a camera head, a high-gain dish and a robot arm with a drill
    const parts = [];
    parts.push({ g: new THREE.BoxGeometry(1.7, 0.6, 2.4), m: mat(0, 1.15, 0), color: '#d9b35a' });
    for (let k = 0; k < 6; k++) parts.push({ g: new THREE.BoxGeometry(1.7, 0.6, 0.02), m: mat(0, 1.15, -1.0 + k * 0.4), color: '#b8902e' });
    parts.push({ g: new THREE.BoxGeometry(2.3, 0.08, 2.8), m: mat(0, 1.5, 0), color: '#2a3a6a' });
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) parts.push({ g: new THREE.BoxGeometry(0.34, 0.02, 0.62), m: mat(-0.95 + i * 0.38, 1.55, -1.05 + j * 0.7), color: (i + j) & 1 ? '#3a5aa8' : '#33509a' });
    for (const sx of [-1, 1]) {
      parts.push({ g: rod([sx * 0.9, 1.0, -0.2], [sx * 1.2, 0.6, -1.2], 0.08, 0.08, 5), color: '#d8d8dc' }, { g: rod([sx * 0.9, 1.0, -0.2], [sx * 1.2, 0.75, 0.5], 0.08, 0.08, 5), color: '#d8d8dc' }, { g: rod([sx * 1.2, 0.75, 0.5], [sx * 1.2, 0.6, 1.25], 0.08, 0.08, 5), color: '#d8d8dc' });
      for (const z of [-1.2, 0.1, 1.25]) { parts.push({ g: new THREE.CylinderGeometry(0.42, 0.42, 0.42, 14), m: mat(sx * 1.25, 0.42, z, 0, 0, Math.PI / 2), color: '#9aa0a8' }); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; parts.push({ g: new THREE.BoxGeometry(0.44, 0.06, 0.1), m: mat(sx * 1.25, 0.42 + Math.sin(a) * 0.42, z + Math.cos(a) * 0.42, a), color: '#5a5e66' }); }
        parts.push({ g: new THREE.CylinderGeometry(0.16, 0.16, 0.46, 8), m: mat(sx * 1.25, 0.42, z, 0, 0, Math.PI / 2), color: '#3a3c42' }); }
    }
    // mast and camera head
    parts.push({ g: new THREE.CylinderGeometry(0.07, 0.09, 1.3, 6), m: mat(0.5, 2.15, -1.0), color: '#e6e6ea' }, { g: new THREE.BoxGeometry(0.55, 0.3, 0.3), m: mat(0.5, 2.9, -1.05), color: '#e6e6ea' });
    for (const sx of [-1, 1]) parts.push({ g: new THREE.CylinderGeometry(0.07, 0.07, 0.06, 10), m: mat(0.5 + sx * 0.14, 2.92, -1.22, Math.PI / 2), color: '#16181e' });
    // high-gain dish and robot arm
    parts.push({ g: new THREE.CylinderGeometry(0.4, 0.06, 0.18, 14, 1, true), m: mat(-0.55, 1.95, 0.6, 0.6), color: '#f0f0f2' }, { g: rod([-0.55, 1.5, 0.6], [-0.55, 1.88, 0.6], 0.05, 0.05, 5), color: '#d8d8dc' });
    parts.push({ g: rod([-0.6, 1.0, -1.25], [-0.75, 1.25, -1.9], 0.06, 0.06, 5), color: '#d8d8dc' }, { g: rod([-0.75, 1.25, -1.9], [-0.7, 0.55, -2.25], 0.05, 0.05, 5), color: '#d8d8dc' }, { g: new THREE.ConeGeometry(0.09, 0.35, 6), m: mat(-0.7, 0.35, -2.27, Math.PI), color: '#7a7e86' });
    const m = new THREE.Mesh(join(parts), paintMat('rover', { flat: true })); m.castShadow = m.receiveShadow = true;
    const g = new THREE.Group(); g.add(m); return g;
  },
  dish() {
    // a radio dish on a tripod mount with struts to a feed horn, a counterweight and cables
    const parts = [], prof = []; for (let i = 0; i <= 8; i++) { const r = i / 8 * 1.25; prof.push(new THREE.Vector2(r, r * r * 0.28)); } for (let i = 8; i >= 0; i--) { const r = i / 8 * 1.25; prof.push(new THREE.Vector2(r, r * r * 0.28 - 0.06)); }
    const bowl = new THREE.LatheGeometry(prof, 20).toNonIndexed();
    paint(bowl, (p, n) => C('#e8eaee').offsetHSL(0, 0, (Math.abs(Math.sin(Math.atan2(p.z, p.x) * 6)) < 0.06 ? -0.12 : 0) + (n.y < 0 ? -0.08 : 0)));
    parts.push({ g: bowl, m: mat(0, 2.75, 0, -0.75) });
    parts.push({ g: rod([0, 2.75, 0], [0, 3.75, -0.95], 0.03, 0.03, 4), color: '#c8ccd4' });
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; parts.push({ g: rod([Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95], [0, 1.6, 0], 0.07, 0.06, 5), color: '#8a8e96' }); }
    parts.push({ g: new THREE.CylinderGeometry(0.22, 0.28, 1.2, 8), m: mat(0, 1.6, 0), color: '#9aa0a8' }, { g: new THREE.BoxGeometry(0.7, 0.5, 0.6), m: mat(0, 2.3, 0), color: '#b8bcc4' });
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2, x = Math.cos(a) * 1.15, z0 = Math.sin(a) * 1.15; parts.push({ g: rod([x, 2.75 + 0.44 + z0 * Math.sin(0.75) * -1 * 0, 0].map((v, i) => i === 1 ? 2.75 + 0.44 * Math.cos(0.75) + z0 * Math.sin(0.75) : i === 2 ? -0.44 * Math.sin(0.75) + z0 * Math.cos(0.75) : v), [0, 3.75, -0.95], 0.025, 0.025, 4), color: '#c8ccd4' }); }
    parts.push({ g: new THREE.ConeGeometry(0.14, 0.32, 6), m: mat(0, 3.8, -1.0, -0.75 + Math.PI), color: '#d8342c' }, { g: new THREE.BoxGeometry(0.4, 0.4, 0.3), m: mat(0, 2.0, 0.55), color: '#5a5e66' });
    const m = new THREE.Mesh(join(parts), paintMat('dish', { flat: true })); m.castShadow = m.receiveShadow = true;
    const g = new THREE.Group(); g.add(m); return g;
  },
  // ---------- wild weather ----------
  hay() { const g = BUILD.hays(); return g; },
  hays() {
    // three round-cornered hay bales, two on the ground and one on top, with twine, straw tufts and loose strands
    const parts = [], bale = (x, y, z, ry, sd) => {
      const b = new THREE.BoxGeometry(1.5, 1.3, 1.8, 6, 5, 7), p = b.attributes.position, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = Math.min(1, Math.max(Math.abs(v.x) / 0.75, Math.abs(v.y) / 0.65, Math.abs(v.z) / 0.9)); const r = 1 - 0.06 * Math.pow(k, 6); p.setXYZ(i, v.x * r + (hash3(i, sd, 1) - 0.5) * 0.05, v.y * r + (hash3(i, sd, 2) - 0.5) * 0.05, v.z * r); }
      const gi = b.toNonIndexed(); gi.computeVertexNormals(); paint(gi, (q, n) => C('#e2c25a').lerp(C('#b8923a'), vnoise(q.x * 5 + sd, q.y * 5, q.z * 9) * 0.6).offsetHSL(0, 0, Math.sin(q.z * 26 + q.y * 3) * 0.03 + n.y * 0.03));
      parts.push({ g: gi, m: mat(x, y, z, 0, ry) });
      for (const tz of [-0.45, 0.45]) parts.push({ g: new THREE.TorusGeometry(0.72, 0.02, 3, 16), m: mat(x, y, z, 0, ry).multiply(mat(0, 0, tz, 0, 0, 0, 1.06, 0.92, 1)), color: '#8a3a2a' });
      for (let k = 0; k < 6; k++) parts.push({ g: new THREE.ConeGeometry(0.03, 0.35, 3), m: mat(x, y, z, 0, ry).multiply(mat((hash3(k, sd, 3) - 0.5) * 1.4, 0.66, (hash3(k, sd, 4) - 0.5) * 1.7, (hash3(k, 1, sd) - 0.5) * 1.6, 0, (hash3(k, 2, sd) - 0.5) * 1.6)), color: '#ecd27a' });
    };
    bale(-1.2, 0.65, 0, 0.05, 1); bale(0.6, 0.65, 0.3, -0.1, 2); bale(-0.3, 1.95, 0.1, 0.25, 3);
    for (let k = 0; k < 14; k++) parts.push({ g: new THREE.ConeGeometry(0.025, 0.4, 3), m: mat((hash3(k, 7, 7) - 0.5) * 4, 0.02, (hash3(k, 8, 7) - 0.5) * 3, Math.PI / 2, hash3(k, 9, 7) * 6), color: '#e2c25a' });
    const m = new THREE.Mesh(join(parts), paintMat('hay', { flat: true })); m.castShadow = m.receiveShadow = true;
    const g = new THREE.Group(); g.add(m); return g;
  },
  windsock() {
    const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.06, 0.08, 5, 6), M('#c8ccd4'), 0, 2.5, 0));
    const sock = mesh(new THREE.CylinderGeometry(0.35, 0.15, 1.8, 10, 4, true), M('#f07a2a', { mat: { side: THREE.DoubleSide } }), 0, 4.7, -0.9); sock.rotation.x = Math.PI / 2 - 0.25; g.add(sock);
    g.userData.sock = sock;
    return g;
  }
};

// a bull moose, low-poly: long legs, a big dark body, a drooping nose and wide flat antlers. Local -z is forward.
// userData: legs (to swing as it walks) and neck (to lower when it grazes, or turn to look at a ball)
// a white-tailed deer: slim, tan, a white flag of a tail, big ears. Scenery only (it grazes at the edge of the woods)
export function buildDeer() {
  const g = new THREE.Group(), coat = M('#a8784a'), dark = M('#6e4e32'), white = M('#f2ece2'), hoof = M('#2a1d16');
  const body = mesh(new THREE.IcosahedronGeometry(1, 1), coat, 0, 0.95, 0); body.scale.set(0.3, 0.32, 0.72); g.add(body);
  const belly = mesh(new THREE.IcosahedronGeometry(1, 0), white, 0, 0.8, 0.05); belly.scale.set(0.22, 0.16, 0.5); g.add(belly);
  const legs = [];
  for (const [x, z] of [[-0.15, -0.45], [0.15, -0.45], [-0.14, 0.5], [0.14, 0.5]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, 0.82, z);
    pivot.add(mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.8, 5), coat, 0, -0.4, 0));
    pivot.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.06, 5), hoof, 0, -0.8, 0));
    g.add(pivot); legs.push(pivot);
  }
  const tail = mesh(new THREE.ConeGeometry(0.08, 0.26, 5), white, 0, 1.08, 0.74); tail.rotation.x = -2.4; g.add(tail);
  const neck = new THREE.Group(); neck.position.set(0, 1.1, -0.58); g.add(neck);
  const nk = mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.55, 6), coat, 0, 0.2, -0.05); nk.rotation.x = 0.35; neck.add(nk);
  const head = mesh(new THREE.BoxGeometry(0.17, 0.18, 0.36), coat, 0, 0.46, -0.24); head.rotation.x = 0.5; neck.add(head);
  neck.add(mesh(new THREE.BoxGeometry(0.1, 0.1, 0.12), dark, 0, 0.36, -0.42));
  for (const sx of [-1, 1]) { const ear = mesh(new THREE.ConeGeometry(0.06, 0.2, 4), coat, sx * 0.11, 0.62, -0.16); ear.rotation.z = -sx * 0.9; neck.add(ear); }
  g.userData = { legs, neck, tail };
  return g;
}
// a harbour seal hauled out on the shore: a fat grey body, a round head that lifts now and then (scenery only)
export function buildSeal() {
  const g = new THREE.Group(), coat = M('#7d8186'), spot = M('#5e6266'), pale = M('#a9adb0');
  const body = mesh(new THREE.IcosahedronGeometry(1, 1), coat, 0, 0.28, 0); body.scale.set(0.38, 0.3, 0.85); g.add(body);
  const back = mesh(new THREE.IcosahedronGeometry(1, 0), spot, 0.05, 0.42, 0.1); back.scale.set(0.22, 0.12, 0.4); g.add(back);
  const tailF = mesh(new THREE.ConeGeometry(0.2, 0.4, 5), coat, 0, 0.18, 0.95); tailF.rotation.x = 1.6; g.add(tailF);
  for (const sx of [-1, 1]) { const f = mesh(new THREE.BoxGeometry(0.28, 0.05, 0.16), spot, sx * 0.38, 0.08, -0.25); f.rotation.y = sx * 0.5; g.add(f); }
  const neck = new THREE.Group(); neck.position.set(0, 0.36, -0.7); g.add(neck);
  const head = mesh(new THREE.IcosahedronGeometry(0.24, 1), coat, 0, 0.08, -0.12); neck.add(head);
  neck.add(mesh(new THREE.IcosahedronGeometry(0.12, 0), pale, 0, 0.02, -0.33));
  g.userData = { neck };
  return g;
}
export function buildMoose() {
  // a bull moose: one smooth body with the shoulder hump, long jointed legs, a heavy drooping muzzle, a dewlap,
  // and wide palmate antlers with tines. Local -z is forward.
  // userData: legs (to swing as it walks) and neck (to lower when it grazes, or turn to look at a ball)
  const g = new THREE.Group(), tc = new THREE.Color();
  const coat = (p, n) => tc.set('#4a3326').lerp(C('#2e2019'), Math.max(0, n.y) * 0.5 + vnoise(p.x * 3, p.y * 3, p.z * 3) * 0.25).lerp(C('#6b5544'), Math.max(0, -n.y - 0.3) * 0.6).clone();
  const body = sweep([[0, 1.75, 1.35], [0, 1.85, 0.8], [0, 1.95, 0.0], [0, 2.15, -0.6], [0, 2.1, -1.05], [0, 1.95, -1.3]], radii([[0.32, 0.38], [0.58, 0.6], [0.62, 0.62], [0.6, 0.72], [0.48, 0.58], [0.3, 0.38]]), coat, { uniform: true, seg: 12, steps: 20, capLen: 0.5 });
  const bm = new THREE.Mesh(body, paintMat('moose')); bm.castShadow = bm.receiveShadow = true; g.add(bm);
  const tail = mesh(new THREE.ConeGeometry(0.07, 0.2, 5), M('#33241b'), 0, 1.75, 1.55); tail.rotation.x = -2.4; g.add(tail);
  const legs = [], legCol = (p) => tc.set('#7a6450').lerp(C('#33241b'), Math.min(1, Math.max(0, (p.y - 0.9) * 1.6))).clone();   // dark coat on the thighs, pale grey-brown lower legs
  for (const [x, z, fr] of [[-0.3, -0.85, 1], [0.3, -0.85, 1], [-0.28, 0.95, 0], [0.28, 0.95, 0]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, 1.55, z);
    const lg = sweep(fr ? [[-x * 0.45, 0.45, 0], [-x * 0.1, -0.2, 0.02], [0, -0.85, 0.05], [0, -1.25, 0.0], [0, -1.5, -0.02]] : [[-x * 0.5, 0.5, -0.05], [-x * 0.12, -0.25, -0.1], [0, -0.75, 0.12], [0, -1.15, 0.05], [0, -1.5, 0.0]],
      radii(fr ? [[0.13, 0.15], [0.12, 0.14], [0.09, 0.095], [0.07, 0.075], [0.078, 0.082]] : [[0.15, 0.18], [0.14, 0.17], [0.095, 0.105], [0.07, 0.075], [0.078, 0.082]]), (p) => legCol({ y: p.y + 1.55 }), { uniform: true, seg: 9, steps: 18, capLen: 0.3 });
    const lm = new THREE.Mesh(lg, paintMat('moose')); lm.castShadow = true; pivot.add(lm);
    pivot.add(mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.09, 6), M('#1f1611'), 0, -1.52, -0.02));
    g.add(pivot); legs.push(pivot);
  }
  const neck = new THREE.Group(); neck.position.set(0, 2.0, -1.05); g.add(neck);
  // the neck runs forward and down into a long head that ends in the heavy, overhanging moose nose
  const nk = sweep([[0, -0.1, 0.15], [0, 0.0, -0.25], [0, 0.08, -0.55], [0, 0.02, -0.8], [0, -0.18, -1.05], [0, -0.38, -1.28], [0, -0.48, -1.42]],
    radii([[0.4, 0.46], [0.32, 0.38], [0.22, 0.27], [0.19, 0.24], [0.17, 0.2], [0.19, 0.22], [0.15, 0.17]]), coat, { uniform: true, seg: 12, steps: 22, capLen: 0.5,
      squash: (t, a) => 1 + (t > 0.62 ? 0.22 * Math.max(0, Math.cos(a)) * Math.min(1, (t - 0.62) * 4) : 0) });
  const nm = new THREE.Mesh(nk, paintMat('moose')); nm.castShadow = true; neck.add(nm);
  { const dw = mesh(new THREE.ConeGeometry(0.09, 0.34, 5), M('#33241b'), 0, -0.3, -0.62); dw.rotation.x = Math.PI; neck.add(dw); }   // the dewlap, hanging from the throat
  const antM = M('#d9c9a0');
  for (const sx of [-1, 1]) {
    neck.add(mesh(new THREE.SphereGeometry(0.04, 6, 4), M('#0e0b09'), sx * 0.16, 0.08, -0.82));      // eye
    neck.add(mesh(new THREE.SphereGeometry(0.035, 5, 4), M('#120d0a'), sx * 0.08, -0.46, -1.52));    // nostril
    const ear = mesh(new THREE.ConeGeometry(0.07, 0.32, 4), M('#33241b'), sx * 0.2, 0.3, -0.5); ear.rotation.z = -sx * 1.0; neck.add(ear);
    // the antler grows from the top of the skull: a short beam out to the side, then a wide cupped palm with tines on its edge
    const base = [sx * 0.1, 0.24, -0.66], tip = [sx * 0.42, 0.36, -0.62];
    neck.add(mesh(rod(base, tip, 0.06, 0.055, 6), antM));
    const palm = new THREE.SphereGeometry(0.42, 10, 6); palm.scale(1.0, 0.16, 0.62);
    const pm = mesh(palm, antM, sx * 0.78, 0.5, -0.6); pm.rotation.set(0, 0, sx * 0.5); neck.add(pm);
    for (let i = 0; i < 6; i++) { const t = i / 5, ang = -0.4 + t * 2.4, ex = Math.cos(ang) * 0.42, ez = Math.sin(ang) * 0.62 * 0.6;
      const tn = mesh(new THREE.ConeGeometry(0.035, 0.24, 4), antM, sx * (0.78 + ex * Math.cos(0.5)), 0.5 + ex * Math.sin(0.5) * 1 + 0.1, -0.6 - ez); tn.rotation.set(0, 0, -sx * (0.5 - ang * 0.2)); neck.add(tn); }
  }
  g.userData.legs = legs; g.userData.neck = neck;
  return g;
}

// launch pads: what stands at a pad and shows what it does. Local -z points at the green.
const PADS = {
  cannon() { const g = BUILD.cannon(); g.scale.setScalar(2.2); return g; },
  geyser() {
    // a ring of hot stones round a steaming vent
    const g = new THREE.Group(), stone = M('#8a7a66'), wet = M('#5fb8c8');
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; const st = mesh(new THREE.IcosahedronGeometry(0.55, 0), stone, Math.cos(a) * 1.6, 0.25, Math.sin(a) * 1.6); st.scale.y = 0.6; g.add(st); }
    g.add(mesh(new THREE.CylinderGeometry(1.2, 1.3, 0.12, 16), wet, 0, 0.06, 0));
    g.userData.steam = { y: 0.4, big: 1 };
    return g;
  },
  rocket() { const g = BUILD.rocket(); g.scale.setScalar(0.42); g.userData.steam = { y: 0.6, big: 0.6 }; return g; },
  portal() {
    // a glowing ring standing on its edge, turning slowly
    const g = new THREE.Group(), ring = mesh(new THREE.TorusGeometry(2.6, 0.32, 10, 36), glowM('#b48cff'), 0, 3.0, 0);
    g.add(ring); const inner = mesh(new THREE.CircleGeometry(2.4, 30), M('#3a1f6a', { mat: { transparent: true, opacity: 0.55, side: THREE.DoubleSide } }), 0, 3.0, 0); g.add(inner);
    for (const sx of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.5, 0.6, 0.8), M('#3a3448'), sx * 2.4, 0.3, 0));
    ring.userData.spin = 0.8;
    return g;
  },
  chimney() {
    // a brick chimney with snow on top, puffing smoke
    const g = new THREE.Group(), brick = M('#b0452e'), mortar = M('#8a3424'), snow = M('#f4f8fb');
    g.add(mesh(new THREE.BoxGeometry(2.2, 4.4, 2.2), brick, 0, 2.2, 0));
    for (let y = 0.6; y < 4.2; y += 0.7) g.add(mesh(new THREE.BoxGeometry(2.24, 0.08, 2.24), mortar, 0, y, 0));
    g.add(mesh(new THREE.BoxGeometry(2.6, 0.4, 2.6), brick, 0, 4.5, 0));
    g.add(mesh(new THREE.BoxGeometry(2.7, 0.3, 2.7), snow, 0, 4.85, 0));
    g.userData.steam = { y: 5.0, big: 0.8, col: '#c8c8cc' };
    return g;
  }
};
export const PAD_COL = { cannon: '#f0b840', geyser: '#58c8e0', rocket: '#ff7a3a', portal: '#a878ff', chimney: '#e04a3a' };
export function buildPad(kind) { return PADS[kind] ? PADS[kind]() : null; }
export function buildProp(kind) { return BUILD[kind] ? BUILD[kind]() : null; }

// a decorated tree: baubles, little lights and a star on top, for a tree of height h and spread r (as the pine model)
export function decorateTree(h, r, seed = 1) {
  const g = new THREE.Group(), cols = ['#d8242f', '#e8b83a', '#2f6fd0', '#e7e7f0', '#c83fa0'];
  const rnd = (i, k) => { const s = Math.sin(i * 12.9898 + k * 78.233 + seed) * 43758.5453; return s - Math.floor(s); };
  const W = 2.1 * r, H = h * 1.05;
  for (let i = 0; i < 70; i++) {
    const u = 0.2 + 0.72 * rnd(i, 1), rad = 0.5 * W * Math.max(0, 1 - (u - 0.16) / 0.8) * 0.92, a = rnd(i, 2) * Math.PI * 2;
    const bauble = i % 3 !== 2;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(bauble ? 0.34 + 0.16 * rnd(i, 3) : 0.18, bauble ? 1 : 0), bauble ? M(cols[i % cols.length]) : glowM(['#fff2a8', '#ffd0d0', '#c8e4ff'][i % 3]));
    m.position.set(Math.cos(a) * rad, u * H, Math.sin(a) * rad); g.add(m);
  }
  const star = new THREE.Shape();
  for (let k = 0; k < 10; k++) { const rr = k % 2 ? 0.45 : 1.0, a = k / 10 * Math.PI * 2 + Math.PI / 2; k ? star.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : star.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  const sg = new THREE.ExtrudeGeometry(star, { depth: 0.25, bevelEnabled: false }); sg.translate(0, 0, -0.125);
  const st = new THREE.Mesh(sg, glowM('#ffd84a')); st.position.set(0, H + 1.2, 0); st.scale.setScalar(1.8); g.add(st);
  return g;
}

// a frozen pond's sheet of ice
export const iceMat = () => mats.ice || (mats.ice = toon('#a9d6ee', 0, { flat: false }));
