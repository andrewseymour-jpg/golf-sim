// 3D view of a hole: low-poly ground, trees, water, flag, ball, tracer and cameras.
import * as THREE from '../vendor/three.module.min.js';
import { U, moodFor, toon, K, makeSky, treeModels, grassTuft, flowerGeo, mountains, createPost } from './look.js';

const C = c => new THREE.Color(c);
// a little richer than the flat course colours
const rich = c => new THREE.Color(c).offsetHSL(0, 0.06, -0.05);

function hash(i, j) { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  let quality = 1;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 9000);
  const hemi = new THREE.HemisphereLight(0xdfefff, 0x4a6a2a, 1.1);
  const sun = new THREE.DirectionalLight(0xfff3dd, 1.6);
  sun.position.set(-120, 220, 80);
  scene.add(hemi, sun, sun.target);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sun.shadow.camera.left = -90; sun.shadow.camera.right = 90; sun.shadow.camera.top = 90; sun.shadow.camera.bottom = -90;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 700; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  const sky = makeSky(); scene.add(sky);
  const post = createPost(renderer);
  const MODELS = treeModels(), TUFT = grassTuft(), FLOWER = flowerGeo();
  let usePost = true;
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
    setMarks(null); nearAt = null; if (near) near.visible = false;
    if (holeGroup) { scene.remove(holeGroup); holeGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); }); }
    H = hole;
    const st = H.style;
    holeGroup = new THREE.Group();
    const seaView = course && course.backdrop === 'sea';
    // light and air for this course
    const mood = moodFor(H.styleName || (course && course.style));
    const el = mood.sunEl * Math.PI / 180, az = mood.sunAz * Math.PI / 180;
    U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    U.uSunCol.value.set(mood.sun); U.uHazeCol.value.set(mood.haze); U.uHazeDen.value = 1 / (mood.hazeDist * (seaView ? 1.5 : 1));
    sky.material.uniforms.uTop.value.set(mood.sky); sky.material.uniforms.uHor.value.set(mood.horizon); sky.material.uniforms.uCloud.value = mood.cloud;
    sun.color.set(mood.sun); sun.intensity = mood.sunI; hemi.color.set(mood.hemiSky); hemi.groundColor.set(mood.hemiGround); hemi.intensity = mood.hemiI;
    scene.background = null; scene.fog = null;
    const hi = quality >= 1;
    sun.castShadow = hi;
    const sm = quality >= 2 ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== sm) { sun.shadow.mapSize.set(sm, sm); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    const hgt = (x, d) => H.height(x, d);
    const surf = (x, d) => H.surface(x, d);
    // ---------- ground ----------
    const b = H.box, cell = quality >= 2 ? 2.7 : quality >= 1 ? 3.4 : 5;
    const nx = Math.ceil((b.x1 - b.x0) / cell), nd = Math.ceil((b.d1 - b.d0) / cell);
    const vx = new Float32Array((nx + 1) * (nd + 1)), vd = new Float32Array((nx + 1) * (nd + 1)), vy = new Float32Array((nx + 1) * (nd + 1));
    for (let j = 0; j <= nd; j++) for (let i = 0; i <= nx; i++) {
      const k = j * (nx + 1) + i;
      const jx = (i > 0 && i < nx) ? (hash(i, j) - 0.5) * cell * 0.55 : 0, jd = (j > 0 && j < nd) ? (hash(j, i + 7) - 0.5) * cell * 0.55 : 0;
      vx[k] = b.x0 + i * cell + jx; vd[k] = b.d0 + j * cell + jd; vy[k] = hgt(vx[k], vd[k]);
    }
    const pos = [], col = [];
    const cols = { rough: rich(st.rough), deep: rich(st.deep), fairway: rich(st.rough), fringe: rich(st.rough), green: rich(st.rough), tee: rich(st.rough), sand: rich(st.rough), water: C('#6b7d4f'), path: C('#b8a888'), ob: rich(st.deep) };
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
    const groundMesh = new THREE.Mesh(g, toon(0xffffff, K.rough, { mat: { vertexColors: true } }));
    groundMesh.receiveShadow = true;
    holeGroup.add(groundMesh);

    // ---------- shaped overlays (fairway, green, bunkers, tee) ----------
    const overlayMat = (color, off, kind = K.plain) => toon(kind === K.sand || kind === K.path || kind === K.fairway ? C(color) : rich(color), kind, { mat: { polygonOffset: true, polygonOffsetFactor: -off, polygonOffsetUnits: -off * 2 } });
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
      const m = new THREE.Mesh(gg, mat); m.material.side = THREE.DoubleSide; m.receiveShadow = true; holeGroup.add(m); return m;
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
      const m = new THREE.Mesh(gg, mat); m.material.side = THREE.DoubleSide; m.receiveShadow = true; holeGroup.add(m); return m;
    }
    if (H.hasFairway || H.fairway.length) ribbon(H.fairway, H.fw, 0.04, overlayMat(C(st.fairway).lerp(C(st.rough), 0.3).offsetHSL(0, -0.04, -0.02), 1, K.fairway));
    if (!extras.range) {
      const G = H.green;
      blob(G.x, G.d, G.rx + 2.4, G.rd + 2.4, -G.rot, 0.05, overlayMat(st.fringe, 2, K.fringe), 32, 0.04);
      blob(G.x, G.d, G.rx, G.rd, -G.rot, 0.07, overlayMat(st.green, 3, K.green), 40, 0.02);
    }
    for (const bk of H.bunkers) blob(bk.x, bk.d, bk.r, bk.r * 0.85, hash(bk.x, bk.d) * 3, 0.06, overlayMat(st.sand, 3, K.sand), 18, 0.12);
    for (const pth of H.paths) ribbon(pth.line, pth.w, 0.05, overlayMat('#c9b48c', 2, K.path));
    // tee box
    const teeMesh = new THREE.Mesh(new THREE.BoxGeometry(7, 0.3, 8), toon(C(st.tee).multiplyScalar(0.9), K.tee));
    teeMesh.position.set(0, hgt(0, 0) - 0.12, 1.5); teeMesh.receiveShadow = true; holeGroup.add(teeMesh);
    for (const sx of [-3, 3]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x333333 })); m.position.set(sx, hgt(0, 0) + 0.15, -0.5); holeGroup.add(m); }

    // ---------- water ----------
    const waterMat = toon(st.water, K.water, { flat: false, mat: { transparent: true, opacity: 0.94, side: THREE.DoubleSide } });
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
    let oceanLvl = Infinity;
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
        P.push(x0, lvl, -d0, x1, lvl, -d1); n++; oceanLvl = Math.min(oceanLvl, lvl);
      }
      for (let k = 0; k < n - 1; k++) { const a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setIndex(idx); gg.computeVertexNormals();
      const m = new THREE.Mesh(gg, waterMat); holeGroup.add(m);
    }
    // land around the course: it meets the edge of the hole, rolls up into wooded hills, and drops to the sea where there is one
    {
      const ext = 900, cellS = quality >= 2 ? 14 : 24;
      const X0 = b.x0 - ext, X1 = b.x1 + ext, D0 = b.d0 - ext, D1 = b.d1 + ext;
      const cx = (b.x0 + b.x1) / 2, cd = (b.d0 + b.d1) / 2;
      const seaCourse = course && course.backdrop === 'sea';
      const oceans = H.sides.filter(z => z.kind === 'ocean');
      const n2 = (x, d) => Math.sin(x * 0.006 + 1.3) * Math.cos(d * 0.005 + 0.4) * 0.5 + Math.sin(x * 0.013 - d * 0.011 + 2.1) * 0.3 + Math.sin(x * 0.031 + d * 0.027) * 0.2;
      const hillAmp = st.gorse ? 16 : 70;
      const skirtH = (x, d) => {
        const qx = Math.max(b.x0, Math.min(b.x1, x)), qd = Math.max(b.d0, Math.min(b.d1, d));
        const e = Math.hypot(x - qx, d - qd);
        const hb = hgt(qx, qd);
        const k = Math.min(1, e / 320), sm = k * k * (3 - 2 * k);
        let h = hb * (1 - sm) + (6 + hillAmp * (0.55 + 0.45 * n2(x, d)) * Math.min(1, e / 600)) * sm;
        let sea = 0;
        if (oceans.length) { const p = H.project(qx, qd); for (const z of oceans) if (Math.sign(p.l || z.side) === z.side && p.s > z.s0 - 120 && p.s < z.s1 + 260) sea = 1; }
        if (seaCourse && !oceans.length && e > 450) sea = Math.min(1, (e - 450) / 200);
        if (sea) { const kk = Math.min(1, e / 60); h = h * (1 - kk * sea) + (-14) * kk * sea; }
        return { h, e, sea };
      };
      const nX = Math.ceil((X1 - X0) / cellS), nD = Math.ceil((D1 - D0) / cellS);
      const P = [], hs = [];
      for (let j = 0; j <= nD; j++) for (let i = 0; i <= nX; i++) {
        let x = X0 + i * cellS, d = D0 + j * cellS;
        if (i > 0 && i < nX && j > 0 && j < nD) { x += (hash(i, j + 50) - 0.5) * cellS * 0.5; d += (hash(j, i + 90) - 0.5) * cellS * 0.5; }
        const r0 = skirtH(x, d);
        // tuck under the course itself
        const inside = x > b.x0 + 2 && x < b.x1 - 2 && d > b.d0 + 2 && d < b.d1 - 2;
        P.push(x, inside ? r0.h - 3 : r0.h, -d); hs.push(r0);
      }
      const idx = [];
      for (let j = 0; j < nD; j++) for (let i = 0; i < nX; i++) { const a = j * (nX + 1) + i, b2 = a + 1, c3 = a + nX + 1, d3 = c3 + 1; if ((i + j) % 2) idx.push(a, b2, c3, b2, d3, c3); else idx.push(a, d3, c3, a, b2, d3); }
      let gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setIndex(idx); gg = gg.toNonIndexed(); gg.computeVertexNormals();
      {
        // the same faceted look as the course: each triangle a touch lighter or darker
        const pa = gg.attributes.position, ca = new Float32Array(pa.count * 3), base = rich(st.gorse ? st.rough : st.deep), tc = new THREE.Color();
        for (let t = 0; t < pa.count; t += 3) {
          const cx2 = (pa.getX(t) + pa.getX(t + 1) + pa.getX(t + 2)) / 3, cz2 = (pa.getZ(t) + pa.getZ(t + 1) + pa.getZ(t + 2)) / 3;
          tc.copy(base).offsetHSL(0, 0, (hash(cx2 * 0.37, cz2 * 0.53) - 0.5) * 0.09);
          for (let k = 0; k < 3; k++) { ca[(t + k) * 3] = tc.r; ca[(t + k) * 3 + 1] = tc.g; ca[(t + k) * 3 + 2] = tc.b; }
        }
        gg.setAttribute('color', new THREE.BufferAttribute(ca, 3));
      }
      const skirt = new THREE.Mesh(gg, toon(0xffffff, K.rough, { mat: { vertexColors: true } }));
      skirt.receiveShadow = true; skirt.frustumCulled = false; holeGroup.add(skirt);
      // woods on the hills
      const nF = quality >= 2 ? 2600 : quality >= 1 ? 1300 : 400;
      const im1 = new THREE.InstancedMesh(MODELS.pine[1], toon(0xffffff, K.foliage, { mat: { vertexColors: true } }), nF), im2 = new THREE.InstancedMesh(st.gorse ? MODELS.gorse[0] : MODELS.leaf[0], toon(0xffffff, K.foliage, { mat: { vertexColors: true } }), nF);
      let n1 = 0, n2c = 0; const mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), ss = new THREE.Vector3(), pp = new THREE.Vector3(), co = new THREE.Color();
      for (let i = 0; i < nF * 6 && (n1 < nF || n2c < nF); i++) {
        const x = X0 + hash(i, 31) * (X1 - X0), d = D0 + hash(77, i) * (D1 - D0);
        const r0 = skirtH(x, d);
        if (r0.e < 25 || r0.sea || r0.h < -2) continue;
        // woods grow in patches
        if (Math.sin(x * 0.011 + 0.7) + Math.sin(d * 0.009 + 2.2) + 0.6 * Math.sin((x + d) * 0.023) < (st.gorse ? 0.9 : -0.2)) continue;
        const h = (st.gorse ? 2.2 : 9) + (st.gorse ? 1.5 : 10) * hash(i, 5), pine = !st.gorse && hash(i, 9) < (st.fall ? 0.35 : 0.55);
        pp.set(x, r0.h - 0.8, -d); ss.set(h * (st.gorse ? 0.9 : pine ? 0.45 : 0.62), h, h * (st.gorse ? 0.9 : pine ? 0.45 : 0.62)); qq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(i, 2) * 6); mm.compose(pp, qq, ss);
        co.set(pine ? '#2f6a40' : st.gorse ? '#5a7032' : (st.fall ? ['#c8642c', '#d9a23a', '#a8401f', '#6f8a35'][i % 4] : '#4f8f3a')).offsetHSL(0, 0, (hash(i, 4) - 0.5) * 0.08);
        if (pine && n1 < nF) { im1.setMatrixAt(n1, mm); im1.setColorAt(n1++, co); } else if (!pine && n2c < nF) { im2.setMatrixAt(n2c, mm); im2.setColorAt(n2c++, co); }
      }
      im1.count = n1; im2.count = n2c; im1.frustumCulled = im2.frustumCulled = false;
      im1.castShadow = im2.castShadow = quality >= 2;
      holeGroup.add(im1, im2);
      const R0 = Math.max(X1 - X0, D1 - D0) * 0.5;
      holeGroup.add(mountains(cx, cd, R0, mood.mtn, Math.round(Math.abs(H.total * 13 + (H.no || 1) * 7)) + 1));
      if (seaCourse || oceans.length) {
        const sea = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000), toon(st.water, K.water, { flat: false }));
        sea.rotation.x = -Math.PI / 2; sea.position.set(cx, isFinite(oceanLvl) ? oceanLvl - 0.05 : -6, -cd); holeGroup.add(sea);
      }
    }

    // ---------- trees ----------
    const pines = H.trees.filter(t => t.kind === 'pine'), leafs = H.trees.filter(t => t.kind === 'leaf'), gorse = H.trees.filter(t => t.kind === 'gorse');
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), cc = new THREE.Color();
    const treeMat = toon(0xffffff, K.foliage, { mat: { vertexColors: true }, sway: 0.012 });
    const fallC = ['#c8642c', '#d9a23a', '#a8401f', '#7a8f35'];
    const plant = (list, models, size, color) => {
      const groups = models.map(() => []);
      list.forEach((t, i) => groups[Math.floor(hash(t.x * 0.7, t.d * 0.3) * models.length) % models.length].push(t));
      groups.forEach((ts, mi) => {
        if (!ts.length) return;
        const im = new THREE.InstancedMesh(models[mi], treeMat, ts.length);
        ts.forEach((t, i) => {
          const [sx, sy] = size(t);
          ps.set(t.x, hgt(t.x, t.d) - 0.15, -t.d); sc.set(sx, sy, sx * (0.9 + 0.2 * hash(t.d, t.x))); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(t.x, t.d) * 6.28);
          m4.compose(ps, q, sc); im.setMatrixAt(i, m4); im.setColorAt(i, color(t, cc));
        });
        im.castShadow = quality >= 1; im.receiveShadow = true;
        holeGroup.add(im);
      });
    };
    plant(pines, MODELS.pine, t => [t.r * 2.1, t.h * 1.05], (t, c) => c.set(st.fall ? '#2f5f3a' : '#2f6b3e').offsetHSL((t.tint || 0) * 0.04 - 0.02, 0.02, (t.tint || 0) * 0.08 - 0.04));
    plant(leafs, MODELS.leaf, t => [t.r * 1.9, Math.min(t.h, t.r * 3.2)], (t, c) => c.set(st.fall ? fallC[Math.floor((t.tint || 0) * 4) % 4] : '#5a9a3a').offsetHSL(((t.tint || 0) - 0.5) * 0.04, 0.03, (t.tint || 0) * 0.1 - 0.05));
    plant(gorse, MODELS.gorse, t => [t.r * 1.5, t.h * 0.9], (t, c) => c.set((t.tint || 0) > 0.75 ? '#8f9a3a' : '#5a7032'));

    // grass tufts and wild flowers in the rough, thickest near the fairway edges
    const nGrass = quality >= 2 ? 80000 : quality >= 1 ? 24000 : 0;
    if (nGrass) {
      const im = new THREE.InstancedMesh(TUFT, toon(0xffffff, K.grass, { mat: { vertexColors: true, side: THREE.DoubleSide }, sway: 0.25, flat: false }), nGrass);
      const fl = new THREE.InstancedMesh(FLOWER, toon(0xffffff, 0, { mat: { vertexColors: true, side: THREE.DoubleSide }, sway: 2, flat: false }), Math.round(nGrass / 8));
      const rc = C(st.rough).lerp(C('#7fb24a'), 0.35), yc = C('#c9c76a'), fc = [C('#ffffff'), C('#ffe25a'), C('#c9a8f0'), C('#ffb0c8')];
      let n = 0, nf = 0, tries = 0;
      while (n < nGrass && tries++ < nGrass * 6) {
        const x = b.x0 + hash(tries, 1.3) * (b.x1 - b.x0), d = b.d0 + hash(1.7, tries) * (b.d1 - b.d0);
        const s2 = surf(x, d); if (s2 !== 'rough') continue;
        const p = H.project(x, d); const edge = Math.abs(p.l) - H.fw / 2;
        if (Math.abs(p.l) > H.corridor - 3) continue;
        const gd = H.green ? Math.hypot(x - H.green.x, d - H.green.d) - Math.max(H.green.rx, H.green.rd) - 3 : 99;
        const w = Math.max(Math.exp(-Math.max(0, edge - 1) / 14), Math.exp(-Math.max(0, gd) / 10)) * 0.85 + 0.15;
        if (hash(x * 3.1, d * 2.7) > w) continue;
        const hgtT = 0.14 + 0.26 * hash(d, x) * (0.5 + 0.5 * Math.min(1, edge / 10));
        ps.set(x, hgt(x, d) - 0.03, -d); sc.set(hgtT * (1.4 + hash(x, 9)), hgtT, hgtT * (1.4 + hash(9, d))); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(x, d) * 6.28);
        m4.compose(ps, q, sc); im.setMatrixAt(n, m4);
        cc.copy(rc).lerp(yc, Math.pow(hash(d * 0.05, x * 0.05), 3) * 0.4).multiplyScalar(0.95 + 0.25 * hash(x * 0.11, d * 0.13)); im.setColorAt(n, cc); n++;
        if (nf < fl.count && edge > 5 && hash(x * 7.7, d * 5.3) < 0.13) {
          sc.setScalar(0.8 + 0.6 * hash(x, 2)); m4.compose(ps, q, sc); fl.setMatrixAt(nf, m4); fl.setColorAt(nf, fc[Math.floor(hash(d * 0.02, x * 0.03) * 4) % 4]); nf++;
        }
      }
      im.count = n; fl.count = nf; im.receiveShadow = true; im.frustumCulled = fl.frustumCulled = false;
      holeGroup.add(im, fl);
    }
    // a few mossy rocks off the fairway
    {
      const nr = 36, rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), toon('#9a9a92', K.rock), nr);
      let k = 0;
      for (let i = 0; i < 400 && k < nr; i++) {
        const sAlong = 45 + hash(i, 17) * (H.total - 45), a = alongLine(H.line, sAlong), side = hash(i, 3) < 0.5 ? -1 : 1;
        const off = H.fw / 2 + 12 + hash(i, 8) * (H.corridor - H.fw / 2 - 12);
        const x = a.x + a.hd * off * side, d = a.d - a.hx * off * side;
        if (surf(x, d) !== 'rough') continue;
        const r0 = 0.5 + 1.6 * Math.pow(hash(i, 6), 2);
        ps.set(x, hgt(x, d) + r0 * 0.15, -d); sc.set(r0 * 1.3, r0 * 0.7, r0); q.setFromEuler(new THREE.Euler(hash(i, 1), hash(i, 2) * 6, hash(i, 4)));
        m4.compose(ps, q, sc); rocks.setMatrixAt(k++, m4);
      }
      rocks.count = k; rocks.castShadow = quality >= 1; rocks.receiveShadow = true; holeGroup.add(rocks);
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
        blob(t.x, t.d, t.r, t.r, 0, 0.08, overlayMat(st.green, 3, K.green), 28, 0.02);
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

  // ---------- game marks: scoring rings, a pin for closest to the pin, the long drive grid ----------
  let marks = null;
  function setMarks(list) {
    if (marks) { scene.remove(marks); marks.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); marks = null; }
    if (!list || !list.length || !H) return;
    marks = new THREE.Group();
    for (const m of list) {
      if (m.kind === 'ring') {
        const w = Math.max(0.25, m.r * 0.06);
        const ring = new THREE.Mesh(new THREE.RingGeometry(m.r - w, m.r, 48), new THREE.MeshBasicMaterial({ color: m.color || '#ffffff', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
        ring.rotation.x = -Math.PI / 2; ring.position.set(m.x, H.height(m.x, m.d) + 0.14, -m.d); marks.add(ring);
      } else if (m.kind === 'flag') {
        marks.add(makeFlag(m.x, m.d, H.height(m.x, m.d), m.color || '#e8322c'));
      } else if (m.kind === 'line') {
        const pts = [];
        for (let i = 0; i < m.pts.length - 1; i++) {
          const [ax, ad] = m.pts[i], [bx, bd] = m.pts[i + 1], n = Math.max(2, Math.ceil(Math.hypot(bx - ax, bd - ad) / 4));
          for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, d = ad + (bd - ad) * k / n; pts.push(new THREE.Vector3(x, H.height(x, d) + 0.2, -d)); }
        }
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: m.color || '#ffffff', transparent: true, opacity: 0.9 }));
        line.frustumCulled = false; marks.add(line);
      } else if (m.kind === 'label') {
        const sp = makeLabel(m.text, m.color || '#ffffff'); sp.position.set(m.x, H.height(m.x, m.d) + 3, -m.d); sp.scale.set(5, 2.5, 1); marks.add(sp);
      }
    }
    scene.add(marks);
  }
  // flags fly downwind: dir is where the air goes (radians, 0 = toward -z, + to the right), speed in m/s
  let windAng = 0, windSpd = 0;
  function setWind(dir, speed) { windAng = Math.atan2(Math.cos(dir), Math.sin(dir)); windSpd = speed || 0; }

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

  // ---------- thick grass around the ball, rebuilt as the ball moves ----------
  let near = null, nearAt = null;
  function nearGrass(x, d, heading) {
    if (!H || quality < 1) { if (near) near.visible = false; return; }
    if (nearAt && Math.hypot(nearAt.x - x, nearAt.d - d) < 4 && nearAt.H === H) return;
    nearAt = { x, d, H };
    const N = quality >= 2 ? 30000 : 10000;
    if (!near || near.count0 !== N) {
      if (near) { scene.remove(near); near.dispose(); }
      near = new THREE.InstancedMesh(TUFT, toon(0xffffff, K.grass, { mat: { vertexColors: true, side: THREE.DoubleSide }, sway: 0.25, flat: false }), N);
      near.count0 = N; near.frustumCulled = false; near.receiveShadow = true; scene.add(near);
    }
    near.visible = true;
    const cxp = x + Math.sin(heading) * 22, cdp = d + Math.cos(heading) * 22, R = 48;
    const st = H.style, rc = rich(st.rough).lerp(C('#86b84e'), 0.3), yc = C('#c9c76a'), fc = rich(st.fringe);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), cc = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    let n = 0, tries = 0;
    while (n < N && tries++ < N * 3) {
      const a = Math.random() * Math.PI * 2, r = R * Math.sqrt(Math.random());
      const gx = cxp + Math.cos(a) * r, gd = cdp + Math.sin(a) * r;
      const s2 = H.surface(gx, gd);
      if (s2 !== 'rough' && s2 !== 'fringe') continue;
      if (Math.hypot(gx - x, gd - d) < 1.2) continue;
      const tall = s2 === 'rough' ? 0.16 + 0.24 * Math.random() : 0.06 + 0.05 * Math.random();
      ps.set(gx, H.height(gx, gd) - 0.02, -gd); sc.set(tall * (1.3 + Math.random() * 0.6), tall, tall * (1.3 + Math.random() * 0.6)); q.setFromAxisAngle(up, Math.random() * 6.28);
      m4.compose(ps, q, sc); near.setMatrixAt(n, m4);
      cc.copy(s2 === 'rough' ? rc : fc).lerp(yc, Math.pow(Math.random(), 4) * 0.4).multiplyScalar(0.92 + 0.22 * Math.random()); near.setColorAt(n, cc); n++;
    }
    near.count = n; near.instanceMatrix.needsUpdate = true; if (near.instanceColor) near.instanceColor.needsUpdate = true;
  }

  // ---------- cameras ----------
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
  let camMode = 'aim', snap = true, fly = null;
  function aimCamera(ball, heading, putting, lookDist) {
    nearGrass(ball.x, -ball.z, heading);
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
    U.uTime.value += dt;
    sky.position.copy(camPos);
    sun.target.position.copy(camLook); sun.position.copy(camLook).addScaledVector(U.uSunDir.value, 300); sun.target.updateMatrixWorld();
    const wig = Math.sin(performance.now() / (windSpd > 5 ? 260 : 600)) * (windSpd > 0.5 ? 0.12 + Math.min(0.2, windSpd / 40) : 0.25);
    const fl = o => { if (o.userData.flag) o.userData.flag.rotation.y = (windSpd > 0.5 ? windAng : 0) + wig; };
    if (holeGroup) holeGroup.traverse(fl);
    if (marks) marks.traverse(fl);
    if (!noDraw) { if (usePost && quality >= 1) post.render(scene, camera); else renderer.render(scene, camera); }
  }
  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();
  return {
    build, setBall, setTrail, setAim, setMarks, setWind, aimCamera, followCamera, landingCamera, flyover, snapCamera, update, resize,
    get flying() { return !!fly; },
    skipFly() { if (fly) fly.t = fly.dur; },
    pose(p, l) { fly = null; wantPos.set(p.x, p.y, p.z); wantLook.set(l.x, l.y, l.z); snap = true; },
    setQuality(qv) {
      quality = qv;
      renderer.setPixelRatio(qv >= 2 ? Math.min(window.devicePixelRatio || 1, 2) : qv >= 1 ? Math.min(window.devicePixelRatio || 1, 1.5) : 0.75);
      renderer.toneMapping = qv >= 1 && usePost ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
      resize();
    },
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
