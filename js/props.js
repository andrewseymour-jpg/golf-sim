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


// ---------- dinosaur valley ----------
Object.assign(BUILD, {
  dino() {
    // a long-necked plant eater, sandy orange so it stands out against the trees; local +z is toward the tee, so the head (at -z) looks down the hole
    const g = new THREE.Group(), skin = M('#c98a4a'), belly = M('#ecd3a0'), dark = M('#8a4f2a');
    const body = mesh(new THREE.IcosahedronGeometry(1, 2), skin, 0, 4.5, 0); body.scale.set(2.5, 2.3, 4.2); g.add(body);
    const under = mesh(new THREE.IcosahedronGeometry(1, 1), belly, 0, 3.6, 0); under.scale.set(2.0, 1.3, 3.4); g.add(under);
    for (const [x, z] of [[1.3, -1.8], [-1.3, -1.8], [1.3, 1.8], [-1.3, 1.8]]) g.add(mesh(new THREE.CylinderGeometry(0.55, 0.7, 3.4, 8), dark, x, 1.7, z));
    // neck: a chain of shrinking segments rising forward, then the head
    let px = 0, py = 5.8, pz = -3.2;
    for (let i = 0; i < 7; i++) { const r = 0.85 - i * 0.06; const seg = mesh(new THREE.IcosahedronGeometry(r, 1), skin, px, py, pz); g.add(seg); py += 0.95; pz -= 0.5; }
    const head = mesh(new THREE.IcosahedronGeometry(0.75, 1), skin, 0, py + 0.1, pz - 0.2); head.scale.set(0.9, 0.75, 1.3); g.add(head);
    for (const sx of [-1, 1]) g.add(mesh(new THREE.IcosahedronGeometry(0.11, 0), M('#1e1e22'), sx * 0.45, py + 0.3, pz - 0.6));
    // tail: segments falling away behind
    px = 0; py = 4.2; pz = 4.0;
    for (let i = 0; i < 7; i++) { const r = 0.9 - i * 0.11; g.add(mesh(new THREE.IcosahedronGeometry(Math.max(0.2, r), 1), skin, px, py, pz)); py -= 0.32; pz += 0.95; }
    // spots on the back
    for (let i = 0; i < 9; i++) g.add(mesh(new THREE.IcosahedronGeometry(0.35, 0), dark, (i % 3 - 1) * 0.9, 6.5 - Math.abs(i % 3 - 1) * 0.3, -2 + i * 0.5));
    return g;
  },
  ribs() {
    // the bones of something enormous: five rib arches over the fairway and a spine along the top
    const g = new THREE.Group(), bone = M('#efe6cf'), shade = M('#d8ccae');
    for (const z of [-6, -3, 0, 3, 6]) {
      const rib = new THREE.TorusGeometry(1, 0.06, 6, 20, Math.PI * 0.95); rib.scale(7.5, 8.5, 7.5);
      const m = mesh(rib, bone, 0, 0.4, z); m.rotation.z = Math.PI * 0.025; g.add(m);
      for (const sx of [-1, 1]) g.add(mesh(new THREE.IcosahedronGeometry(0.75, 0), shade, sx * 7.5, 0.4, z));
    }
    const spine = mesh(new THREE.CylinderGeometry(0.55, 0.45, 16, 8), bone, 0, 8.9, 0); spine.rotation.x = Math.PI / 2; g.add(spine);
    for (let z = -7.5; z <= 7.5; z += 1.5) g.add(mesh(new THREE.IcosahedronGeometry(0.62, 0), shade, 0, 8.9, z));
    const skull = mesh(new THREE.IcosahedronGeometry(1.6, 1), bone, 0, 7.6, -9.4); skull.scale.set(1, 0.8, 1.5); g.add(skull);
    return g;
  },
  eggs() {
    const g = new THREE.Group(), nest = mesh(new THREE.TorusGeometry(1.3, 0.35, 6, 14), M('#8a6a3a'), 0, 0.2, 0); nest.rotation.x = Math.PI / 2; g.add(nest);
    for (const [x, z, c] of [[0.5, 0, '#f2ead0'], [-0.5, -0.2, '#e8f0d8'], [0, 0.6, '#f4e2c8']]) { const e = mesh(new THREE.IcosahedronGeometry(0.55, 1), M(c), x, 0.6, z); e.scale.set(0.85, 1.15, 0.85); g.add(e); }
    return g;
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
    const g = new THREE.Group(), wood = M('#7a5232'), dark = M('#5a3a22'), sail = M('#efe2c4', { mat: { side: THREE.DoubleSide } });
    const hull = mesh(new THREE.BoxGeometry(5.2, 3.2, 15), wood, 0, 1.6, 0); hull.rotation.z = 0.18; g.add(hull);
    const bow = mesh(new THREE.ConeGeometry(2.6, 4, 4), wood, 0, 1.8, -9); bow.rotation.x = -Math.PI / 2; bow.rotation.y = Math.PI / 4; g.add(bow);
    g.add(mesh(new THREE.BoxGeometry(4.8, 1.2, 4.4), dark, 0, 3.8, -5.5));
    for (const [y, h] of [[0, 1]]) { const mast = mesh(new THREE.CylinderGeometry(0.3, 0.4, 11, 8), dark, 0.4, 6, 0); mast.rotation.z = 0.22; g.add(mast); }
    const s1 = mesh(new THREE.PlaneGeometry(5, 4, 4, 2), sail, 1.4, 7.6, 0.2); s1.rotation.z = 0.2; s1.rotation.y = 0.1; g.add(s1);
    const flag = mesh(new THREE.PlaneGeometry(1.4, 0.9), M('#1a1a1e', { mat: { side: THREE.DoubleSide } }), 1.9, 11.4, 0); g.add(flag);
    for (let i = 0; i < 4; i++) g.add(mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.6, 8), M('#2a2a2e'), 2.7, 2.2, -4 + i * 2.6));
    return g;
  },
  cannon() {
    const g = new THREE.Group(), iron = M('#2e3036'), wood = M('#6a4628');
    g.add(mesh(new THREE.BoxGeometry(1.3, 0.6, 1.8), wood, 0, 0.5, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.18, 10), wood, sx * 0.72, 0.32, sz * 0.6); w.rotation.z = Math.PI / 2; g.add(w); }
    const barrel = mesh(new THREE.CylinderGeometry(0.26, 0.38, 2.4, 10), iron, 0, 1.0, -0.4); barrel.rotation.x = -Math.PI / 2 + 0.25; g.add(barrel);
    g.userData.cannon = { x: 0, y: 1.3, z: -1.6 };
    return g;
  },
  chest() {
    const g = new THREE.Group(), wood = M('#8a5a2c'), gold = M('#f2c240');
    g.add(mesh(new THREE.BoxGeometry(1.6, 0.8, 1.1), wood, 0, 0.4, 0));
    const lid = mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.6, 10, 1, false, 0, Math.PI), wood, 0, 0.8, 0); lid.rotation.z = Math.PI / 2; g.add(lid);
    for (const x of [-0.6, 0, 0.6]) g.add(mesh(new THREE.BoxGeometry(0.12, 1.36, 1.14), gold, x, 0.68, 0));
    for (let i = 0; i < 9; i++) g.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 10), gold, -0.9 + (i % 3) * 0.2 + 1.6 * (i > 4), 0.03 + (i % 2) * 0.05, 0.7 + (i % 4) * 0.15));
    return g;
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
    // arms of something huge, curling up out of the water (scenery only)
    const g = new THREE.Group(), skin = M('#8a3a6a'), under = M('#c87aa0');
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * Math.PI * 2, bx = Math.cos(a) * 9, bz = Math.sin(a) * 9;
      for (let i = 0; i < 12; i++) {
        const u = i / 11, r = 1.3 * (1 - u * 0.8), curl = u * u * 2.4;
        g.add(mesh(new THREE.IcosahedronGeometry(r, 1), i % 3 ? skin : under, bx + Math.cos(a) * curl * 2, -0.5 + u * 9 - Math.max(0, u - 0.7) * 10, bz + Math.sin(a) * curl * 2));
      }
    }
    g.userData.sway = 0.08;
    return g;
  },
  // ---------- haunted hills ----------
  deadtree() {
    const g = new THREE.Group(), bark = M('#3a3230');
    const seg = (x, y, z, len, r, rx, rz) => { const m = mesh(new THREE.CylinderGeometry(r * 0.7, r, len, 6), bark, x, y, z); m.rotation.set(rx, 0, rz); g.add(m); };
    seg(0, 1, 0, 2.2, 0.55, 0, 0.06); seg(0.2, 2.9, 0, 2.0, 0.45, 0, -0.1); seg(0.45, 4.6, 0, 1.8, 0.35, 0, -0.2); seg(0.85, 6.0, 0, 1.4, 0.26, 0, -0.35);
    seg(-0.8, 3.4, 0.2, 2.2, 0.18, 0.2, 0.9); seg(1.2, 3.9, -0.3, 2.0, 0.16, -0.3, -1.0); seg(-0.4, 5.2, -0.6, 1.6, 0.12, -0.8, 0.4); seg(1.6, 5.4, 0.5, 1.5, 0.11, 0.6, -1.1);
    return g;
  },
  grave() { const g = new THREE.Group(), st = M('#8a8a92'); g.add(mesh(new THREE.BoxGeometry(0.9, 1.1, 0.28), st, 0, 0.55, 0)); const top = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.28, 10, 1, false, 0, Math.PI), st, 0, 1.1, 0); top.rotation.set(Math.PI / 2, 0, Math.PI / 2); g.add(top); return g; },
  graves() {
    const g = new THREE.Group();
    [[-2.4, 0, 0.1, 1.0], [-0.8, 0.4, -0.12, 1.25], [0.9, -0.3, 0.2, 0.9], [2.5, 0.2, -0.05, 1.15]].forEach(([x, z, tilt, s]) => { const t = BUILD.grave(); t.position.set(x, 0, -z); t.rotation.z = tilt; t.scale.setScalar(s); g.add(t); });
    return g;
  },
  pumpkin() {
    const g = new THREE.Group(), orange = M('#f07a1a');
    const b = mesh(new THREE.IcosahedronGeometry(0.62, 1), orange, 0, 0.5, 0); b.scale.set(1.15, 0.85, 1.15); g.add(b);
    g.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.3, 6), M('#4a6a2a'), 0, 1.05, 0));
    for (const sx of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.12, 0.16, 3), glowM('#ffd24a'), sx * 0.22, 0.62, 0.66));
    const mouth = mesh(new THREE.BoxGeometry(0.42, 0.1, 0.05), glowM('#ffd24a'), 0, 0.38, 0.68); g.add(mouth);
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
    const g = new THREE.Group(), white = M('#eef0f4'), red = M('#d23a2a'), grey = M('#5a5e66');
    g.add(mesh(new THREE.CylinderGeometry(1.15, 1.15, 13, 14), white, 0, 7.5, 0));
    g.add(mesh(new THREE.ConeGeometry(1.15, 3.2, 14), red, 0, 15.6, 0));
    g.add(mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.6, 14), red, 0, 11.5, 0));
    for (let k = 0; k < 4; k++) { const f = mesh(new THREE.BoxGeometry(0.15, 2.2, 1.6), red, Math.cos(k * Math.PI / 2) * 1.5, 1.6, Math.sin(k * Math.PI / 2) * 1.5); f.rotation.y = -k * Math.PI / 2 + Math.PI / 2; g.add(f); }
    g.add(mesh(new THREE.CylinderGeometry(0.7, 1.0, 1.0, 12), grey, 0, 0.5, 0));
    const win = mesh(new THREE.CircleGeometry(0.35, 14), glowM('#8fd8ff'), 0, 12.6, 1.16); g.add(win);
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
    const g = new THREE.Group(), body = M('#e8e2d8'), wheel = M('#2e2e34');
    g.add(mesh(new THREE.BoxGeometry(2.0, 0.6, 3.0), body, 0, 1.1, 0));
    for (const sx of [-1, 1]) for (const z of [-1.1, 0, 1.1]) { const w = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12), wheel, sx * 1.15, 0.42, z); w.rotation.z = Math.PI / 2; g.add(w); }
    g.add(mesh(new THREE.BoxGeometry(1.4, 0.06, 1.0), M('#2a4a8a'), 0, 1.45, 0.6));
    const mast = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 6), body, 0.6, 1.95, -1.0); g.add(mast);
    g.add(mesh(new THREE.BoxGeometry(0.4, 0.25, 0.3), body, 0.6, 2.6, -1.0));
    return g;
  },
  dish() {
    const g = new THREE.Group(), grey = M('#c8ccd4', { mat: { side: THREE.DoubleSide } });
    g.add(mesh(new THREE.CylinderGeometry(0.2, 0.3, 2.4, 8), M('#8a8e96'), 0, 1.2, 0));
    const d = mesh(new THREE.SphereGeometry(1.4, 16, 6, 0, Math.PI * 2, 0, 0.9), grey, 0, 2.2, 0); d.rotation.x = 0.9; g.add(d);
    return g;
  },
  // ---------- wild weather ----------
  hay() { const g = new THREE.Group(), m = mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.8, 12), M('#e2c062'), 0, 0.65, 0); m.rotation.x = Math.PI / 2; g.add(m); for (const z of [-0.95, 0.95]) { const c = mesh(new THREE.CircleGeometry(0.62, 12), M('#c9a24a'), 0, 0.65, z); c.rotation.y = z > 0 ? 0 : Math.PI; g.add(c); } return g; },
  hays() { const g = new THREE.Group(); [[-1.2, 0, 0], [0.6, 0, -0.3], [-0.3, 1.3, -0.1]].forEach(([x, y, z]) => { const h = BUILD.hay(); h.position.set(x, y, z); g.add(h); }); return g; },
  windsock() {
    const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.06, 0.08, 5, 6), M('#c8ccd4'), 0, 2.5, 0));
    const sock = mesh(new THREE.CylinderGeometry(0.35, 0.15, 1.8, 10, 4, true), M('#f07a2a', { mat: { side: THREE.DoubleSide } }), 0, 4.7, -0.9); sock.rotation.x = Math.PI / 2 - 0.25; g.add(sock);
    g.userData.sock = sock;
    return g;
  }
});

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
  const g = new THREE.Group(), coat = M('#4a3326'), dark = M('#33241b'), leg = M('#6b5544'), antler = M('#d9c9a0'), nose = M('#2a1d16');
  const body = mesh(new THREE.IcosahedronGeometry(1, 1), coat, 0, 1.75, 0.1); body.scale.set(0.62, 0.62, 1.35); g.add(body);
  const hump = mesh(new THREE.IcosahedronGeometry(1, 1), dark, 0, 2.05, -0.65); hump.scale.set(0.55, 0.55, 0.6); g.add(hump);
  const legs = [];
  for (const [x, z] of [[-0.32, -0.8], [0.32, -0.8], [-0.3, 0.95], [0.3, 0.95]]) {
    const pivot = new THREE.Group(); pivot.position.set(x, 1.45, z);
    const up = mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.8, 6), coat, 0, -0.4, 0); pivot.add(up);
    const low = mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.75, 6), leg, 0, -1.08, 0); pivot.add(low);
    const hoof = mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.08, 6), nose, 0, -1.44, 0); pivot.add(hoof);
    g.add(pivot); legs.push(pivot);
  }
  const neck = new THREE.Group(); neck.position.set(0, 2.0, -1.05); g.add(neck);
  const nk = mesh(new THREE.CylinderGeometry(0.26, 0.36, 0.8, 7), coat, 0, 0.05, -0.25); nk.rotation.x = 1.0; neck.add(nk);
  const head = mesh(new THREE.BoxGeometry(0.34, 0.36, 0.75), dark, 0, 0.12, -0.75); head.rotation.x = 0.35; neck.add(head);
  const muzzle = mesh(new THREE.BoxGeometry(0.3, 0.3, 0.32), nose, 0, -0.08, -1.12); muzzle.rotation.x = 0.45; neck.add(muzzle);
  const bell = mesh(new THREE.ConeGeometry(0.08, 0.35, 5), dark, 0, -0.3, -0.62); neck.add(bell);
  for (const sx of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.07, 0.3, 4), dark, sx * 0.2, 0.42, -0.5); ear.rotation.z = -sx * 0.9; neck.add(ear);
    // a palmate antler: a flat paddle with points along its edge
    const a = new THREE.Group(); a.position.set(sx * 0.18, 0.38, -0.55); a.rotation.z = -sx * 0.25;
    const beam = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.4, 5), antler, sx * 0.2, 0.02, 0); beam.rotation.z = -sx * 1.3; a.add(beam);
    const palm = mesh(new THREE.CircleGeometry(0.42, 9, 0, Math.PI), antler, sx * 0.5, 0.12, 0); palm.material = M('#d9c9a0', { mat: { side: THREE.DoubleSide } }); palm.rotation.set(-0.3, 0, -sx * 0.35); a.add(palm);
    for (let i = 0; i < 5; i++) { const t = i / 4 * Math.PI; const tine = mesh(new THREE.ConeGeometry(0.035, 0.22, 4), antler, sx * (0.5 + Math.cos(t) * 0.42), 0.12 + Math.sin(t) * 0.42 + 0.08, 0); tine.rotation.z = Math.cos(t) * -0.9 * sx; a.add(tine); }
    neck.add(a);
  }
  const tail = mesh(new THREE.ConeGeometry(0.07, 0.18, 4), dark, 0, 1.95, 1.5); tail.rotation.x = -2.4; g.add(tail);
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
