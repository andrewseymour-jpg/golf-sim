// Themed obstacles, drawn to match the shapes the ball hits (PROPS in course.js). Low-poly and bright, like the
// rest of the course. Each model is built in metres with y up; the model's +z faces back toward the tee.
import * as THREE from '../vendor/three.module.min.js';
import { toon } from './look.js';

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
    const g = new THREE.Group(), red = M('#c8202a'), gold = M('#e8b83a');
    g.add(mesh(new THREE.BoxGeometry(2.0, 0.9, 3.2), red, 0, 0.95, 0));
    g.add(mesh(new THREE.BoxGeometry(2.0, 1.0, 0.3), red, 0, 1.6, -1.45));
    for (const s of [-1, 1]) { g.add(mesh(new THREE.BoxGeometry(0.12, 0.12, 4.0), gold, s * 0.85, 0.12, 0.1)); const tip = mesh(new THREE.TorusGeometry(0.35, 0.06, 6, 10, Math.PI), gold, s * 0.85, 0.47, 2.1); tip.rotation.y = Math.PI / 2; g.add(tip); for (const z of [-1.1, 1.1]) g.add(mesh(new THREE.BoxGeometry(0.1, 0.45, 0.1), gold, s * 0.85, 0.35, z)); }
    const load = BUILD.gifts(); load.scale.setScalar(0.5); load.position.set(0, 1.4, 0.2); g.add(load);
    return g;
  }
};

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
