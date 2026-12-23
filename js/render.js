// 3D view of a hole: low-poly ground, trees, water, flag, ball, tracer and cameras.
import * as THREE from '../vendor/three.module.min.js';

const C = c => new THREE.Color(c);

function hash(i, j) { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  let quality = 1;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 3000);
  const hemi = new THREE.HemisphereLight(0xdfefff, 0x4a6a2a, 1.1);
  const sun = new THREE.DirectionalLight(0xfff3dd, 1.6);
  sun.position.set(-120, 220, 80);
  scene.add(hemi, sun);
  let holeGroup = null, H = null;
  const ballGroup = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.055, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x444444 }));
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.07, 12), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  ballGroup.add(ball);
  scene.add(ballGroup, shadow);
  // tracer
  const MAXP = 2000;
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3));
  trailGeo.setDrawRange(0, 0);
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: 0xffe36b, transparent: true, opacity: 0.95 }));
  trail.frustumCulled = false;
  scene.add(trail);
  // aim line on the ground
  const aimGeo = new THREE.BufferGeometry();
  aimGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(60 * 3), 3));
  const aimLine = new THREE.Line(aimGeo, new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 1.5, gapSize: 1.2, transparent: true, opacity: 0.7 }));
  aimLine.frustumCulled = false;
  scene.add(aimLine);
  const target = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.6, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }));
  target.rotation.x = -Math.PI / 2;
  scene.add(target);

  function skyTexture(top, bottom) {
    const c = document.createElement('canvas'); c.width = 2; c.height = 256;
    const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, top); gr.addColorStop(0.62, bottom); gr.addColorStop(1, bottom);
    g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  function build(hole, course, extras = {}) {
    if (holeGroup) { scene.remove(holeGroup); holeGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); }); }
    H = hole;
    const st = H.style;
    holeGroup = new THREE.Group();
    scene.background = skyTexture(st.sky[0], st.sky[1]);
    const seaView = course && course.backdrop === 'sea';
    scene.fog = new THREE.Fog(seaView ? new THREE.Color(st.water).lerp(new THREE.Color(st.sky[1]), 0.55) : st.sky[1], seaView ? 350 : 250, seaView ? 2600 : 900);
    const hgt = (x, d) => H.height(x, d);
    const surf = (x, d) => H.surface(x, d);
    // ---------- ground ----------
    const b = H.box, cell = quality >= 1 ? 3.4 : 5;
    const nx = Math.ceil((b.x1 - b.x0) / cell), nd = Math.ceil((b.d1 - b.d0) / cell);
    const vx = new Float32Array((nx + 1) * (nd + 1)), vd = new Float32Array((nx + 1) * (nd + 1)), vy = new Float32Array((nx + 1) * (nd + 1));
    for (let j = 0; j <= nd; j++) for (let i = 0; i <= nx; i++) {
      const k = j * (nx + 1) + i;
      const jx = (i > 0 && i < nx) ? (hash(i, j) - 0.5) * cell * 0.55 : 0, jd = (j > 0 && j < nd) ? (hash(j, i + 7) - 0.5) * cell * 0.55 : 0;
      vx[k] = b.x0 + i * cell + jx; vd[k] = b.d0 + j * cell + jd; vy[k] = hgt(vx[k], vd[k]);
    }
    const pos = [], col = [];
    const cols = { rough: C(st.rough), deep: C(st.deep), fairway: C(st.rough), fringe: C(st.rough), green: C(st.rough), tee: C(st.rough), sand: C(st.rough), water: C('#6b7d4f'), path: C('#b8a888'), ob: C(st.deep) };
    const tmp = new THREE.Color();
    const tri = (a, c2, e) => {
      const cx = (vx[a] + vx[c2] + vx[e]) / 3, cd = (vd[a] + vd[c2] + vd[e]) / 3;
      let s = surf(cx, cd);
      const p = H.project(cx, cd);
      if (s === 'ob' || Math.abs(p.l) > H.corridor - 4) s = 'deep';
      tmp.copy(cols[s] || cols.rough);
      const v = (hash(cx * 0.37, cd * 0.53) - 0.5) * 0.09;
      tmp.offsetHSL(0, 0, v);
      for (const q of [a, c2, e]) { pos.push(vx[q], vy[q], -vd[q]); col.push(tmp.r, tmp.g, tmp.b); }
    };
    for (let j = 0; j < nd; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b1 = a + 1, c2 = a + nx + 1, d2 = c2 + 1;
      if ((i + j) % 2) { tri(a, b1, c2); tri(b1, d2, c2); } else { tri(a, d2, c2); tri(a, b1, d2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    holeGroup.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));

    // ---------- shaped overlays (fairway, green, bunkers, tee) ----------
    const overlayMat = (color, off) => new THREE.MeshLambertMaterial({ color, flatShading: true, polygonOffset: true, polygonOffsetFactor: -off, polygonOffsetUnits: -off * 2 });
    function ribbon(line, w, lift, mat, step = 3) {
      // sample the polyline every few metres
      const pts = [];
      for (let i = 0; i < line.length - 1; i++) {
        const [ax, ad] = line[i], [bx, bd] = line[i + 1];
        const L = Math.hypot(bx - ax, bd - ad), n = Math.max(1, Math.ceil(L / step));
        for (let k = 0; k < n; k++) pts.push([ax + (bx - ax) * k / n, ad + (bd - ad) * k / n]);
      }
      pts.push(line[line.length - 1]);
      const P = [], idx = [];
      pts.forEach((p, i) => {
        const q = pts[Math.min(pts.length - 1, i + 1)], r = pts[Math.max(0, i - 1)];
        let dx = q[0] - r[0], dd = q[1] - r[1]; const L = Math.hypot(dx, dd) || 1; dx /= L; dd /= L;
        const wob = 1 + (hash(i, 3) - 0.5) * 0.12;
        for (const sgn of [-1, -0.5, 0, 0.5, 1]) {
          const x = p[0] + dd * w / 2 * sgn * wob, d = p[1] - dx * w / 2 * sgn * wob;
          P.push(x, hgt(x, d) + lift, -d);
        }
      });
      for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 4; k++) {
        const a = i * 5 + k, b2 = a + 1, c3 = a + 5, d3 = c3 + 1;
        idx.push(a, c3, b2, b2, c3, d3);
      }
      // round ends
      for (const [p, sgnEnd] of [[pts[0], -1], [pts[pts.length - 1], 1]]) {
        const base = P.length / 3; P.push(p[0], hgt(p[0], p[1]) + lift, -p[1]);
        const q = sgnEnd < 0 ? pts[1] : pts[pts.length - 2];
        const ang0 = Math.atan2(q[0] - p[0], q[1] - p[1]) + Math.PI;
        for (let k = 0; k <= 8; k++) {
          const a = ang0 - Math.PI / 2 + Math.PI * k / 8; const x = p[0] + Math.sin(a) * w / 2, d = p[1] + Math.cos(a) * w / 2;
          P.push(x, hgt(x, d) + lift, -d);
          if (k) idx.push(base, base + k, base + k + 1);
        }
      }
      const gg = new THREE.BufferGeometry();
      gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setIndex(idx); gg.computeVertexNormals();
      const m = new THREE.Mesh(gg, mat); m.material.side = THREE.DoubleSide; holeGroup.add(m); return m;
    }
    function blob(cx, cd, rx, rd, rot, lift, mat, segs = 28, wobble = 0.07, yFn = null) {
      const P = [], idx = [];
      const rings = 3;
      P.push(cx, (yFn || hgt)(cx, cd) + lift, -cd);
      for (let r = 1; r <= rings; r++) for (let k = 0; k < segs; k++) {
        const a = k / segs * Math.PI * 2, w = 1 + (r === rings ? (hash(k, cx) - 0.5) * wobble * 2 : 0);
        const u = Math.cos(a) * rx * r / rings * w, v = Math.sin(a) * rd * r / rings * w;
        const c = Math.cos(rot || 0), s = Math.sin(rot || 0);
        const x = cx + u * c + v * s, d = cd - u * s + v * c;
        P.push(x, (yFn || hgt)(x, d) + lift, -d);
      }
      for (let k = 0; k < segs; k++) idx.push(0, 1 + (k + 1) % segs, 1 + k);
      for (let r = 1; r < rings; r++) for (let k = 0; k < segs; k++) {
        const a = 1 + (r - 1) * segs + k, b2 = 1 + (r - 1) * segs + (k + 1) % segs, c3 = a + segs, d3 = b2 + segs;
        idx.push(a, b2, c3, b2, d3, c3);
      }
      const gg = new THREE.BufferGeometry();
      gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setIndex(idx); gg.computeVertexNormals();
      const m = new THREE.Mesh(gg, mat); m.material.side = THREE.DoubleSide; holeGroup.add(m); return m;
    }
    if (H.hasFairway || H.fairway.length) ribbon(H.fairway, H.fw, 0.04, overlayMat(st.fairway, 1));
    if (!extras.range) {
      const G = H.green;
      blob(G.x, G.d, G.rx + 2.4, G.rd + 2.4, -G.rot, 0.05, overlayMat(st.fringe, 2), 32, 0.04);
      blob(G.x, G.d, G.rx, G.rd, -G.rot, 0.07, overlayMat(st.green, 3), 40, 0.02);
    }
    for (const bk of H.bunkers) blob(bk.x, bk.d, bk.r, bk.r * 0.85, hash(bk.x, bk.d) * 3, 0.06, overlayMat(st.sand, 3), 18, 0.12);
    for (const pth of H.paths) ribbon(pth.line, pth.w, 0.05, overlayMat('#c9b48c', 2));
    // tee box
    const teeMesh = new THREE.Mesh(new THREE.BoxGeometry(10, 0.3, 12), new THREE.MeshLambertMaterial({ color: st.tee, flatShading: true }));
    teeMesh.position.set(0, hgt(0, 0) - 0.1, 1); holeGroup.add(teeMesh);
    for (const sx of [-3, 3]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 4), new THREE.MeshLambertMaterial({ color: 0x1f5fd6 })); m.position.set(sx, hgt(0, 0) + 0.15, -0.5); holeGroup.add(m); }

    // ---------- water ----------
    const waterMat = new THREE.MeshLambertMaterial({ color: st.water, transparent: true, opacity: 0.92, emissive: C(st.water).multiplyScalar(0.18) });
    for (const w of H.ponds) {
      const lvl = Math.min(hgt(w.x + w.rx * 1.05, w.d), hgt(w.x - w.rx * 1.05, w.d), hgt(w.x, w.d + w.rd * 1.05), hgt(w.x, w.d - w.rd * 1.05)) - 0.25;
      blob(w.x, w.d, w.rx * 1.02, w.rd * 1.02, -w.rot, 0, waterMat, 36, 0.03, () => lvl);
      if (w.island) { /* the green sits up on its island */ }
    }
    for (const c of H.creeks) {
      const lvlFn = (x, d) => hgt(x, d);
      const m = ribbon(c.line, c.w * 1.05, 0, waterMat, 2);
      // flatten creek water to the lowest bank level along it
      const p = m.geometry.attributes.position; let lo = Infinity;
      for (let i = 0; i < p.count; i++) lo = Math.min(lo, lvlFn(p.getX(i), -p.getZ(i)) );
      for (let i = 0; i < p.count; i++) p.setY(i, Math.max(lo, p.getY(i) - 0.5));
      p.needsUpdate = true;
    }
    for (const z of H.sides) {
      if (z.kind !== 'water' && z.kind !== 'ocean') continue;
      const P = [], idx = [];
      const steps = Math.max(2, Math.ceil((z.s1 - z.s0) / 6));
      const far = z.kind === 'ocean' ? 900 : 70;
      let n = 0;
      for (let k = 0; k <= steps; k++) {
        const s = Math.min(H.total + 20, z.s0 + (z.s1 - z.s0) * k / steps);
        const a = alongLine(H.line, s);
        const nxv = a.hd * z.side, ndv = -a.hx * z.side;
        const x0 = a.x + nxv * (z.off - 1.5), d0 = a.d + ndv * (z.off - 1.5);
        const x1 = a.x + nxv * far, d1 = a.d + ndv * far;
        const lvl = hgt(a.x + nxv * (z.off - 3), a.d + ndv * (z.off - 3)) - (z.kind === 'ocean' ? 4.5 : 0.8);
        P.push(x0, lvl, -d0, x1, lvl, -d1); n++;
      }
      for (let k = 0; k < n - 1; k++) { const a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setIndex(idx); gg.computeVertexNormals();
      const m = new THREE.Mesh(gg, waterMat.clone()); m.material.side = THREE.DoubleSide; holeGroup.add(m);
    }
    if (course && course.backdrop === 'sea') {
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshLambertMaterial({ color: st.water }));
      sea.rotation.x = -Math.PI / 2; sea.position.set(0, -9, -H.total / 2); holeGroup.add(sea);
    }
    // land out to the horizon, under the hills
    if (!(course && course.backdrop === 'sea')) {
      const land = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshLambertMaterial({ color: st.deep }));
      land.rotation.x = -Math.PI / 2; land.position.set(0, -3.5, -H.total / 2); holeGroup.add(land);
    }
    // distant hills
    {
      const R0 = Math.max(b.x1 - b.x0, b.d1 - b.d0) * 0.75 + 180;
      const segs = 48, P = [], idx = [];
      const cx = (b.x0 + b.x1) / 2, cd = (b.d0 + b.d1) / 2;
      for (let k = 0; k <= segs; k++) {
        const a = k / segs * Math.PI * 2; const hh = 25 + 45 * hash(k % segs, 9) + 20 * Math.sin(a * 3);
        const x = cx + Math.sin(a) * R0, d = cd + Math.cos(a) * R0;
        P.push(x, -8, -d, x, hh, -d);
      }
      for (let k = 0; k < segs; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setIndex(idx); gg.computeVertexNormals();
      const hills = new THREE.Mesh(gg, new THREE.MeshLambertMaterial({ color: st.hills, flatShading: true, side: THREE.DoubleSide }));
      if (!(course && course.backdrop === 'sea' && st.gorse)) holeGroup.add(hills);
    }

    // ---------- trees ----------
    const pines = H.trees.filter(t => t.kind === 'pine'), leafs = H.trees.filter(t => t.kind === 'leaf'), gorse = H.trees.filter(t => t.kind === 'gorse');
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), cc = new THREE.Color();
    const trunkG = new THREE.CylinderGeometry(0.18, 0.28, 1, 5);
    const trunks = new THREE.InstancedMesh(trunkG, new THREE.MeshLambertMaterial({ color: 0x6b4a2f, flatShading: true }), pines.length + leafs.length);
    let ti = 0;
    if (pines.length) {
      const cone = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshLambertMaterial({ flatShading: true }), pines.length);
      pines.forEach((t, i) => {
        const y = hgt(t.x, t.d), base = t.h * 0.18;
        ps.set(t.x, y + base + (t.h - base) / 2, -t.d); sc.set(t.r, t.h - base, t.r); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(t.x, t.d) * 6);
        m4.compose(ps, q, sc); cone.setMatrixAt(i, m4);
        cc.set(st.fall ? '#2f5f3a' : '#2e6b3a').offsetHSL((t.tint || 0) * 0.04 - 0.02, 0, (t.tint || 0) * 0.08 - 0.04); cone.setColorAt(i, cc);
        ps.set(t.x, y + base / 2, -t.d); sc.set(1, base, 1); m4.compose(ps, q.identity(), sc); trunks.setMatrixAt(ti++, m4);
      });
      holeGroup.add(cone);
    }
    if (leafs.length) {
      const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), leafs.length);
      const fall = ['#c8642c', '#d9a23a', '#a8401f', '#7a8f35'];
      leafs.forEach((t, i) => {
        const y = hgt(t.x, t.d), base = t.h * 0.35;
        ps.set(t.x, y + base + (t.h - base) / 2, -t.d); sc.set(t.r * 1.1, (t.h - base) / 2, t.r * 1.1); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(t.d, t.x) * 6);
        m4.compose(ps, q, sc); crown.setMatrixAt(i, m4);
        cc.set(st.fall ? fall[Math.floor((t.tint || 0) * 4)] : '#4f8a34').offsetHSL(0, 0, (t.tint || 0) * 0.1 - 0.05); crown.setColorAt(i, cc);
        ps.set(t.x, y + base / 2, -t.d); sc.set(1, base, 1); m4.compose(ps, q.identity(), sc); trunks.setMatrixAt(ti++, m4);
      });
      holeGroup.add(crown);
    }
    if (ti) { trunks.count = ti; holeGroup.add(trunks); }
    if (gorse.length) {
      const bush = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), gorse.length);
      gorse.forEach((t, i) => {
        const y = hgt(t.x, t.d);
        ps.set(t.x, y + t.h * 0.35, -t.d); sc.set(t.r, t.h * 0.6, t.r * 0.9); q.identity(); m4.compose(ps, q, sc); bush.setMatrixAt(i, m4);
        cc.set((t.tint || 0) > 0.75 ? '#9a9a3a' : '#556b2f'); bush.setColorAt(i, cc);
      });
      holeGroup.add(bush);
    }
    // out of bounds stakes
    const obs = [];
    for (let s = 0; s < H.total + 30; s += 18) {
      const a = alongLine(H.line, s);
      for (const sd of [-1, 1]) {
        const off = H.corridor; const x = a.x + a.hd * off * sd, d = a.d - a.hx * off * sd;
        if (H.surface(x - a.hd * 2 * sd, d + a.hx * 2 * sd) !== 'ob') obs.push([x, d]);
      }
    }
    for (const z of H.sides) if (z.kind === 'ob') for (let s = z.s0; s < Math.min(z.s1, H.total + 20); s += 15) { const a = alongLine(H.line, s); obs.push([a.x + a.hd * z.off * z.side, a.d - a.hx * z.off * z.side]); }
    if (obs.length) {
      const stakes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 1, 0.12), new THREE.MeshLambertMaterial({ color: 0xffffff }), obs.length);
      obs.forEach(([x, d], i) => { ps.set(x, hgt(x, d) + 0.5, -d); m4.compose(ps, q.identity(), sc.set(1, 1, 1)); stakes.setMatrixAt(i, m4); });
      holeGroup.add(stakes);
    }
    // flag
    if (H.pin && !extras.range) holeGroup.add(makeFlag(H.pin.x, H.pin.d, hgt(H.pin.x, H.pin.d), '#e8322c'));
    if (extras.range) {
      const colors = ['#e8322c', '#f2c12e', '#2f7de1', '#ffffff', '#8b3fd9'];
      extras.range.forEach((t, i) => {
        blob(t.x, t.d, t.r, t.r, 0, 0.08, overlayMat(st.green, 3), 28, 0.02);
        holeGroup.add(makeFlag(t.x, t.d, hgt(t.x, t.d), colors[i % 5]));
        const sign = makeLabel(String(t.yd), colors[i % 5]);
        sign.position.set(t.x + (t.x > 0 ? 14 : -14), hgt(t.x, t.d) + 3, -t.d); sign.scale.set(5, 2.5, 1); holeGroup.add(sign);
      });
    }
    scene.add(holeGroup);
  }

  function makeFlag(x, d, y, color) {
    const gp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 5), new THREE.MeshLambertMaterial({ color: 0xf5f5f5 }));
    pole.position.set(0, 1.2, 0);
    const flag = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 2.4, 0), new THREE.Vector3(0.9, 2.15, 0), new THREE.Vector3(0, 1.9, 0)]), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    const cup = new THREE.Mesh(new THREE.CircleGeometry(0.11, 14), new THREE.MeshBasicMaterial({ color: 0x1a1a1a }));
    cup.rotation.x = -Math.PI / 2; cup.position.y = 0.08;
    // a tall thin marker so the flag can be seen from far away on the projector
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.08, 16), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5 }));
    glow.position.y = 0.09;
    gp.add(pole, flag, cup, glow);
    gp.position.set(x, y, -d);
    gp.userData.flag = flag;
    return gp;
  }
  function makeLabel(text, color) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(20,30,20,0.75)'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = color; g.fillRect(0, 0, 256, 14);
    g.fillStyle = '#fff'; g.font = 'bold 72px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 74);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.set(8, 4, 1); return s;
  }

  // ---------- ball, tracer, aim ----------
  function setBall(x, y, z, visible = true) {
    ballGroup.position.set(x, y + 0.055, z); ballGroup.visible = visible;
    const gy = H ? H.height(x, -z) : 0;
    shadow.position.set(x, gy + 0.03, z); shadow.visible = visible && y - gy < 60;
    const k = Math.max(1, Math.min(8, camera.position.distanceTo(ballGroup.position) / 14));
    ball.scale.setScalar(k); shadow.scale.setScalar(k * Math.max(0.3, 1 - (y - gy) / 60));
  }
  function setTrail(pts, n) {
    const a = trailGeo.attributes.position.array;
    const m = Math.min(MAXP, n != null ? n : pts.length);
    for (let i = 0; i < m; i++) { a[i * 3] = pts[i].x; a[i * 3 + 1] = pts[i].y + 0.05; a[i * 3 + 2] = pts[i].z; }
    trailGeo.attributes.position.needsUpdate = true; trailGeo.setDrawRange(0, m);
  }
  function setAim(from, heading, dist, visible = true) {
    aimLine.visible = target.visible = visible;
    if (!visible || !H) return;
    const a = aimGeo.attributes.position.array;
    for (let i = 0; i < 60; i++) {
      const s = dist * i / 59; const x = from.x + Math.sin(heading) * s, z = from.z - Math.cos(heading) * s;
      a[i * 3] = x; a[i * 3 + 1] = H.height(x, -z) + 0.15; a[i * 3 + 2] = z;
    }
    aimGeo.attributes.position.needsUpdate = true; aimLine.computeLineDistances();
    const tx = from.x + Math.sin(heading) * dist, tz = from.z - Math.cos(heading) * dist;
    target.position.set(tx, H.height(tx, -tz) + 0.12, tz);
    const k = Math.max(0.3, dist / 120); target.scale.setScalar(k * 2.2);
  }

  // ---------- cameras ----------
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
  let camMode = 'aim', snap = true, fly = null;
  function aimCamera(ball, heading, putting, lookDist) {
    const back = putting ? 2.4 : 4.2, up = putting ? 1.0 : 1.8;
    wantPos.set(ball.x - Math.sin(heading) * back, ball.y + up, ball.z + Math.cos(heading) * back);
    const gy = H.height(wantPos.x, -wantPos.z); if (wantPos.y < gy + 0.8) wantPos.y = gy + 0.8;
    const L = putting ? Math.min(lookDist || 6, 12) : 70;
    wantLook.set(ball.x + Math.sin(heading) * L, ball.y + (putting ? -0.2 : 2), ball.z - Math.cos(heading) * L);
    camMode = 'aim';
  }
  function followCamera(ball, vel) {
    const hv = Math.hypot(vel.x, vel.z) || 1;
    const back = 13, up = 4.5;
    wantPos.set(ball.x - vel.x / hv * back, Math.max(ball.y * 0.85 + up, H.height(ball.x, -ball.z) + 3), ball.z - vel.z / hv * back);
    wantLook.set(ball.x, ball.y, ball.z);
    camMode = 'follow';
  }
  function landingCamera(ball, from) {
    const dx = ball.x - from.x, dz = ball.z - from.z, L = Math.hypot(dx, dz) || 1;
    wantPos.set(ball.x - dx / L * 9 + dz / L * 4, H.height(ball.x, -ball.z) + 3.5, ball.z - dz / L * 9 - dx / L * 4);
    wantLook.set(ball.x, ball.y, ball.z); camMode = 'land';
  }
  function flyover(H2, onDone) {
    const g = H2.green; const gy = H2.height(g.x, g.d);
    fly = { t: 0, dur: 4.2, from: new THREE.Vector3(g.x + 30, gy + 55, -g.d + 60), to: null, look0: new THREE.Vector3(g.x, gy, -g.d), onDone };
    camPos.copy(fly.from); camLook.copy(fly.look0); snap = false;
  }
  function snapCamera() { snap = true; }
  function update(dt, noDraw) {
    if (fly) {
      fly.t += dt; const k = Math.min(1, fly.t / fly.dur), e = k * k * (3 - 2 * k);
      camPos.lerpVectors(fly.from, wantPos, e); camLook.lerpVectors(fly.look0, wantLook, e);
      if (k >= 1) { const cb = fly.onDone; fly = null; cb && cb(); }
    } else if (snap) { camPos.copy(wantPos); camLook.copy(wantLook); snap = false; }
    else {
      const r = camMode === 'follow' ? 1 - Math.pow(0.02, dt) : 1 - Math.pow(0.08, dt);
      camPos.lerp(wantPos, r); camLook.lerp(wantLook, camMode === 'follow' ? 1 - Math.pow(0.001, dt) : r);
    }
    camera.position.copy(camPos); camera.lookAt(camLook);
    if (holeGroup) holeGroup.traverse(o => { if (o.userData.flag) o.userData.flag.rotation.y = Math.sin(performance.now() / 600) * 0.25; });
    if (!noDraw) renderer.render(scene, camera);
  }
  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();
  return {
    build, setBall, setTrail, setAim, aimCamera, followCamera, landingCamera, flyover, snapCamera, update, resize,
    get flying() { return !!fly; },
    skipFly() { if (fly) fly.t = fly.dur; },
    pose(p, l) { fly = null; wantPos.set(p.x, p.y, p.z); wantLook.set(l.x, l.y, l.z); snap = true; },
    setQuality(qv) { quality = qv; renderer.setPixelRatio(qv >= 1 ? Math.min(window.devicePixelRatio || 1, 1.5) : 0.75); resize(); },
    renderer, camera
  };
}

function alongLine(line, s) {
  let acc = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ad] = line[i], [bx, bd] = line[i + 1];
    const L = Math.hypot(bx - ax, bd - ad);
    if (acc + L >= s || i === line.length - 2) {
      const k = L ? (s - acc) / L : 0;
      return { x: ax + (bx - ax) * k, d: ad + (bd - ad) * k, hx: (bx - ax) / (L || 1), hd: (bd - ad) / (L || 1) };
    }
    acc += L;
  }
  return { x: 0, d: 0, hx: 0, hd: 1 };
}
