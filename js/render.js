// 3D view of a hole: low-poly ground, trees, water, flag, ball, tracer and cameras.
import * as THREE from '../vendor/three.module.min.js';
import { U, moodFor, toon, K, makeSky, treeModels, leafCardMaterial, grassTuft, longGrassTuft, flowerGeo, mountains, createPost, merge } from './look.js?v=415efc387b';
import { buildProp, buildPad, PAD_COL, decorateTree, iceMat, buildDeer, animateDeer, buildSeal } from './props.js?v=d10893dc62';
import { DEER_LEGS } from './deer.js?v=64a12ae098';
import { buildMoose, animateMoose, MOOSE_LEGS } from './moose.js?v=360172b885';
import { createThemeFx } from './themefx.js?v=dbd36c4095';
import { moodWith } from './weather.js?v=81b9e9612c';
import { gullGeometry, gullFlight, softShadow } from './gull.js?v=f49910128d';
import { MOOSE_SCALE, pondR, pondK } from './course.js?v=6ec44e2b31';
import { buildCardRoom } from './cardroom.js?v=84bfe6d4d6';
import { buildWarehouse, ROOM } from './warehouse.js?v=9c9234bdbb';
import { GF, TIERS, SPECIAL, tileX, tileD } from './glass.js?v=2ce9798e4c';

const C = c => new THREE.Color(c);
// a little richer than the flat course colours
const rich = c => new THREE.Color(c).offsetHSL(0, 0.06, -0.05);

function hash(i, j) { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }

export function createView(canvas, opts = {}) {
  // edges are smoothed once: by the picture effects' own 4-sample target on Normal and Best, so the page's canvas
  // only smooths them itself when the game starts on Fast (smoothing both ways cost a second full-size buffer).
  // Switching to Fast later still draws through the effects' smoothed target, so edges stay smooth and colours right.
  const canvasAA = opts.antialias !== false;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: canvasAA, alpha: false, powerPreference: 'high-performance' });
  let quality = 1;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  const scene = new THREE.Scene();
  const BASE_FOV = 55;
  const camera = new THREE.PerspectiveCamera(BASE_FOV, 16 / 9, 0.1, 9000);
  const hemi = new THREE.HemisphereLight(0xdfefff, 0x4a6a2a, 1.1);
  const sun = new THREE.DirectionalLight(0xfff3dd, 1.6);
  sun.position.set(-120, 220, 80);
  scene.add(hemi, sun, sun.target);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // the sun's shadows are redrawn only when something that casts them moves (see update), not every frame
  renderer.shadowMap.autoUpdate = false;
  sun.shadow.camera.left = -90; sun.shadow.camera.right = 90; sun.shadow.camera.top = 90; sun.shadow.camera.bottom = -90;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 700; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  const sky = makeSky(); scene.add(sky);
  const post = createPost(renderer);
  const fx = createThemeFx(scene);
  let hemiBase = 1.1;
  const MODELS = treeModels(), TUFT = grassTuft(), LONG = longGrassTuft(), FLOWER = flowerGeo();
  for (const g of [TUFT, LONG, FLOWER]) g.userData.keep = true;
  // free everything a hole made when the next one is built: geometry, materials, the textures they use (the ground's
  // masks, signs, labels) and instanced meshes' own buffers. Shared models and textures carry userData.keep and stay.
  const freeTex = v => { if (v && v.isTexture && !v.userData.keep) v.dispose(); };
  const freeObj = root => root.traverse(o => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose();
    if (o.material) for (const m of [].concat(o.material)) {
      for (const k of ['map', 'emissiveMap', 'alphaMap', 'normalMap', 'bumpMap', 'aoMap', 'lightMap', 'specularMap', 'gradientMap']) freeTex(m[k]);
      if (m.uniforms) for (const k in m.uniforms) freeTex(m.uniforms[k] && m.uniforms[k].value);
      if (m.userData.uniforms) for (const k in m.userData.uniforms) freeTex(m.userData.uniforms[k] && m.userData.uniforms[k].value);
      m.dispose();
    }
  });
  // the tee cameras of framed holes: standing back over the rough behind the tee at different heights, so what fills
  // the bottom of the view (grass, the tee's back edge, the drop behind a raised tee) differs from hole to hole
  const TEE_CAMS = [{ up: 1.7, back: 6.2, look: -2.2 }, { up: 2.1, back: 7.0, look: -3.0 }, { up: 1.6, back: 5.4, look: -1.8 }, { up: 2.3, back: 6.6, look: -3.4 }, { up: 1.9, back: 7.6, look: -2.6 }];
  // a rounded boulder: a squashed, lumpy sphere
  const ROCK = (() => { const g = new THREE.IcosahedronGeometry(1, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 0.82 + 0.3 * Math.abs(Math.sin(x * 3.1 + y * 1.7) * Math.cos(z * 2.3 - y)); p.setXYZ(i, x * k, Math.max(-0.35, y) * k, z * k); } g.computeVertexNormals(); return g; })();
  ROCK.userData.keep = true;
  let usePost = true;
  // the round's light and sky (weather.js); null is the course's own bright midday
  let weatherNow = null;
  let holeGroup = null, H = null;
  // the course clock (seconds of play, stopped while paused) drives anything that moves on its own, like the moose
  let mooseModels = [], courseT = 0, mooseLook = null;
  const DEER_SCALE = 1.1;
  const ballGroup = new THREE.Group();
  // a white ball with a thin alignment line round it (as many players draw on theirs), so you can see it roll
  const ballTex = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#1d3f8f'; g.fillRect(0, 30, 128, 4);
    g.fillStyle = '#d43a2f'; g.beginPath(); g.arc(32, 22, 3.2, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(96, 42, 3.2, 0, Math.PI * 2); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  // a bright white ball (Andrew, Dec 30: "maybe giving it more contrast would help?"): it read mid grey on grass and
  // vanished on cloud, so it is lit nearly white all round, with a thin soft dark edge right at its outline (drawn
  // behind it, a few percent wider, so it scales with the ball and never reads as a bigger ball or a ring)
  const BALL_EMISSIVE = 0xd2d2d2;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshLambertMaterial({ color: 0xffffff, map: ballTex, emissive: BALL_EMISSIVE, emissiveMap: ballTex }));
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0x1c2a24, side: THREE.BackSide, transparent: true, opacity: 0.55, depthWrite: false });
  const ballEdgeGeo = new THREE.SphereGeometry(1, 16, 10); ballEdgeGeo.userData.keep = true;
  function addEdge(m, op = 0.55) { const e = new THREE.Mesh(ballEdgeGeo, op === 0.55 ? edgeMat : edgeMat.clone()); if (op !== 0.55) e.material.opacity = op; e.scale.setScalar(1.09); e.renderOrder = (m.renderOrder || 0) - 1; e.userData.edge = true; m.add(e); return e; }
  addEdge(ball);
  // drawn after the aim line and its landing mark, so the line never covers the ball
  ball.material.transparent = true; ball.renderOrder = 9; ball.children[0].renderOrder = 8; ball.children[0].material.depthTest = true;
  if (window.__debugScene) { window.__cam = camera; window.__ballMesh = ball; }   // (test pictures check the ball stays in view)
  // (the ball draws after the aim line: renderOrder 9, set above)
  // a clearer contact shadow on the ground under it
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), new THREE.MeshBasicMaterial({ color: 0x0c140c, transparent: true, opacity: 0.5, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  ballGroup.add(ball);
  // the marker that finds the ball from far off: a soft white glow inside a thin dark ring, a fixed size on screen,
  // so it shows on bright grass and pale sky alike (a white glow alone vanished on sunlit fairway)
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 3, 64, 64, 46); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,250,215,0.6)'); gr.addColorStop(1, 'rgba(255,250,215,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.lineWidth = 7; g.strokeStyle = 'rgba(18,30,22,0.5)'; g.beginPath(); g.arc(64, 64, 50, 0, 6.2832); g.stroke();
    g.lineWidth = 3.5; g.strokeStyle = 'rgba(255,236,150,0.9)'; g.beginPath(); g.arc(64, 64, 50, 0, 6.2832); g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, depthTest: false, opacity: 0 }));
  glow.renderOrder = 10; ballGroup.add(glow);
  scene.add(ballGroup, shadow);

  // ---------- thick lines: WebGL draws plain lines one pixel wide, which read as a pencil line on a projector ----------
  // A ribbon that always faces the camera, a set number of pixels wide, with a dark edge so it shows on bright sky
  // and pale water alike, optional dashes, and a soft glow that travels along it (the "pulse").
  const FL = { uRes: { value: new THREE.Vector2(1280, 720) }, uTime: { value: 0 } };
  function fatLine(maxPts, o = {}) {
    const N = maxPts * 2;
    const pos = new Float32Array(N * 3), prv = new Float32Array(N * 3), nxt = new Float32Array(N * 3), side = new Float32Array(N), dist = new Float32Array(N);
    for (let i = 0; i < maxPts; i++) { side[i * 2] = -1; side[i * 2 + 1] = 1; }
    const idx = [];
    for (let i = 0; i < maxPts - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aPrev', new THREE.BufferAttribute(prv, 3));
    g.setAttribute('aNext', new THREE.BufferAttribute(nxt, 3)); g.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
    g.setAttribute('aDist', new THREE.BufferAttribute(dist, 1)); g.setIndex(idx); g.setDrawRange(0, 0);
    const m = new THREE.ShaderMaterial({
      uniforms: { uRes: FL.uRes, uTime: FL.uTime, uWidth: { value: o.width || 4 }, uColor: { value: new THREE.Color(o.color || 0xffffff) },
        uEdge: { value: new THREE.Color(o.edge || 0x1b2a1a) }, uOpacity: { value: o.opacity == null ? 1 : o.opacity },
        uDash: { value: o.dash || 0 }, uGap: { value: o.gap || 0 }, uPulse: { value: o.pulse || 0 }, uSpeed: { value: o.speed || 14 }, uLen: { value: 1 }, uFade: { value: o.fade || 0 } },
      vertexShader: `attribute vec3 aPrev; attribute vec3 aNext; attribute float aSide; attribute float aDist;
        uniform vec2 uRes; uniform float uWidth; varying float vSide; varying float vDist;
        void main() {
          mat4 pm = projectionMatrix * modelViewMatrix;
          vec4 c = pm * vec4(position, 1.0), p = pm * vec4(aPrev, 1.0), n = pm * vec4(aNext, 1.0);
          float asp = uRes.x / uRes.y;
          vec2 sc = c.xy / max(c.w, 1e-4), sp = p.xy / max(p.w, 1e-4), sn = n.xy / max(n.w, 1e-4);
          sc.x *= asp; sp.x *= asp; sn.x *= asp;
          vec2 d = sn - sp; if (length(d) < 1e-6) d = vec2(1.0, 0.0);
          d = normalize(d); vec2 nr = vec2(-d.y, d.x); nr.x /= asp;
          c.xy += nr * aSide * (uWidth / uRes.y) * c.w;
          vSide = aSide; vDist = aDist; gl_Position = c;
        }`,
      fragmentShader: `uniform vec3 uColor; uniform vec3 uEdge; uniform float uOpacity; uniform float uDash; uniform float uGap;
        uniform float uPulse; uniform float uSpeed; uniform float uTime; uniform float uLen; uniform float uFade;
        varying float vSide; varying float vDist;
        void main() {
          float a = abs(vSide);
          if (uDash > 0.0 && mod(vDist - uTime * uSpeed * 0.15, uDash + uGap) > uDash) discard;
          float core = 1.0 - smoothstep(0.45, 0.72, a);
          vec3 col = mix(uEdge, uColor, core);
          float glow = uPulse * pow(0.5 + 0.5 * sin(vDist * 0.12 - uTime * uSpeed * 0.3), 6.0);
          col += glow * vec3(0.35);
          float al = uOpacity * (1.0 - smoothstep(0.85, 1.0, a)) * mix(0.75, 1.0, core);
          if (uFade > 0.0) al *= mix(1.0 - uFade, 1.0, clamp(vDist / max(uLen, 1.0), 0.0, 1.0));
          gl_FragColor = vec4(col, al);
        }`,
      transparent: true, depthWrite: false, depthTest: o.depthTest !== false, side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = o.order || 5;
    // set(pts, n): pts as {x, y, z} objects or a flat array of numbers
    mesh.set = (pts, n, lift = 0) => {
      const flat = typeof pts[0] === 'number', count = Math.min(maxPts, n != null ? n : (flat ? pts.length / 3 : pts.length));
      const P = i => flat ? [pts[i * 3], pts[i * 3 + 1] + lift, pts[i * 3 + 2]] : [pts[i].x, pts[i].y + lift, pts[i].z];
      let L = 0, last = null;
      for (let i = 0; i < count; i++) {
        const c = P(i), pr = P(Math.max(0, i - 1)), nx = P(Math.min(count - 1, i + 1));
        if (last) L += Math.hypot(c[0] - last[0], c[1] - last[1], c[2] - last[2]); last = c;
        for (let k = 0; k < 2; k++) { const j = (i * 2 + k) * 3; pos[j] = c[0]; pos[j + 1] = c[1]; pos[j + 2] = c[2]; prv[j] = pr[0]; prv[j + 1] = pr[1]; prv[j + 2] = pr[2]; nxt[j] = nx[0]; nxt[j + 1] = nx[1]; nxt[j + 2] = nx[2]; dist[i * 2 + k] = L; }
      }
      m.uniforms.uLen.value = L;
      for (const a of ['position', 'aPrev', 'aNext', 'aDist']) g.attributes[a].needsUpdate = true;
      g.setDrawRange(0, Math.max(0, count - 1) * 6);
    };
    mesh.material.opacityBase = m.uniforms.uOpacity.value;
    return mesh;
  }
  // tracer
  const MAXP = 2000;
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXP * 3), 3));
  trailGeo.setDrawRange(0, 0);
  // the tracer in flight, in the aim ribbon's blue (Andrew, Dec 30: "Remove all trajectory lines that aren't the new
  // blue style"), a few pixels wide with a dark edge so it stays easy to follow against bright grass and sky
  const LINE_BLUE = 0xa9e4ff, LINE_EDGE = 0x2c3d4a;
  const trail = fatLine(MAXP, { width: 2.8, color: LINE_BLUE, edge: LINE_EDGE, opacity: 0.96, order: 5 });
  scene.add(trail);
  // aim line on the ground
  // dashes that drift gently toward the target
  // The aim ribbon for camera and touch play (Andrew, Dec 29: "make the direction white line more prominent and
  // interesting"): a wide, soft, cream ribbon with a pastel glow and a thin cool edge, so it reads from across the room
  // on grass, sand, snow or the neon warehouse; soft light flows along it toward the target (no blinking). It is
  // wider near the ball and narrower far off, as if painted on the ground; it fades in just past the ball and out round
  // the hole, so neither is covered; it bends with the shape picked (the shape, not a promise of the landing). The
  // keyboard's own preview lines are separate and unchanged.
  const AIM_N = 72; let aimMarkAt = null;
  const aimLine = (() => {
    const base = fatLine(AIM_N, { width: 1, order: 6, depthTest: false });
    const m = base.material;
    m.uniforms.uColor.value.set(0xa9e4ff); m.uniforms.uEdge.value.set(0x2c3d4a);
    m.uniforms.uGlow = { value: new THREE.Color(0x6cbfeb) }; m.uniforms.uHole = { value: new THREE.Vector3(0, -999, 0) };
    m.uniforms.uIn = { value: new THREE.Vector2(0.35, 1.6) }; m.uniforms.uClear = { value: new THREE.Vector2(0.9, 2.4) };
    m.uniforms.uWidth.value = 20; m.uniforms.uOpacity.value = 0.95; m.uniforms.uSpeed.value = 5;
    m.vertexShader = `attribute vec3 aPrev; attribute vec3 aNext; attribute float aSide; attribute float aDist;
      uniform vec2 uRes; uniform float uWidth; varying float vSide; varying float vDist; varying vec3 vW;
      void main() {
        mat4 pm = projectionMatrix * modelViewMatrix;
        vec4 c = pm * vec4(position, 1.0), p = pm * vec4(aPrev, 1.0), n = pm * vec4(aNext, 1.0);
        float asp = uRes.x / uRes.y;
        vec2 sc = c.xy / max(c.w, 1e-4), sp = p.xy / max(p.w, 1e-4), sn = n.xy / max(n.w, 1e-4);
        sc.x *= asp; sp.x *= asp; sn.x *= asp;
        vec2 d = sn - sp; if (length(d) < 1e-6) d = vec2(1.0, 0.0);
        d = normalize(d); vec2 nr = vec2(-d.y, d.x); nr.x /= asp;
        float w = uWidth * clamp(26.0 / max(c.w, 1.0), 0.42, 1.5) * (uRes.y / 720.0);
        c.xy += nr * aSide * (w / uRes.y) * c.w;
        vSide = aSide; vDist = aDist; vW = position; gl_Position = c;
      }`;
    m.fragmentShader = `uniform vec3 uColor; uniform vec3 uEdge; uniform vec3 uGlow; uniform vec3 uHole; uniform float uOpacity;
      uniform float uSpeed; uniform float uTime; uniform float uLen; uniform vec2 uIn; uniform vec2 uClear;
      varying float vSide; varying float vDist; varying vec3 vW;
      void main() {
        float a = abs(vSide);
        float core = 1.0 - smoothstep(0.16, 0.4, a);
        float halo = 1.0 - smoothstep(0.35, 1.0, a);
        float rim = smoothstep(0.34, 0.44, a) * (1.0 - smoothstep(0.5, 0.64, a));
        // soft light flowing out along the ribbon toward the target
        float f = 0.5 + 0.5 * sin(vDist * 0.42 - uTime * uSpeed);
        f = f * f * f;
        vec3 col = mix(uGlow, uColor, core) + vec3(0.09, 0.09, 0.08) * f * core;
        col = mix(col, uEdge, rim * 0.5);
        float al = uOpacity * max(core, halo * 0.68 + rim * 0.5) * (0.82 + 0.18 * f);
        // in just past the ball, out at the end, and out round the hole
        al *= smoothstep(uIn.x, uIn.y, vDist);
        al *= mix(0.45, 1.0, 1.0 - smoothstep(uLen - min(4.0, uLen * 0.3), uLen, vDist));
        al *= smoothstep(uClear.x, uClear.y, length(vW.xz - uHole.xz));
        if (al < 0.01) discard;
        gl_FragColor = vec4(col, al);
      }`;
    m.needsUpdate = true;
    return base;
  })();
  const aimArr = new Float32Array(AIM_N * 3), fullArr = new Float32Array(AIM_N * 3);   // (fullArr: the shot's whole ground line, under the white arch; not drawn)
  scene.add(aimLine);
  // the landing mark at the end of the ribbon: a soft pastel disc with a bright ring and a cool edge, flat on the ground
  const aimMarkTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 108; const g = c.getContext('2d');
    g.save(); g.translate(128, 54); g.scale(1, 0.4); g.translate(-128, -128);
    const gr = g.createRadialGradient(128, 128, 10, 128, 128, 104); gr.addColorStop(0, 'rgba(255,250,236,0.55)'); gr.addColorStop(0.62, 'rgba(214,238,255,0.28)'); gr.addColorStop(1, 'rgba(214,238,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.fill();
    g.strokeStyle = 'rgba(44,61,74,0.55)'; g.lineWidth = 16; g.beginPath(); g.arc(128, 128, 84, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(255,250,240,0.95)'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 84, 0, 7); g.stroke();
    g.fillStyle = 'rgba(255,250,240,0.9)'; g.beginPath(); g.arc(128, 128, 9, 0, 7); g.fill(); g.restore();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const target = new THREE.Sprite(new THREE.SpriteMaterial({ map: aimMarkTex, transparent: true, depthWrite: false, depthTest: false }));
  target.renderOrder = 6;
  scene.add(target);

  function skyTexture(top, bottom) {
    const c = document.createElement('canvas'); c.width = 2; c.height = 256;
    const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, top); gr.addColorStop(0.62, bottom); gr.addColorStop(1, bottom);
    g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  // back at the menu: the last hole's ground, trees, water and marks are let go (the menu shows its own picture); the
  // next build makes its own. H stays, so anything still asking for the ground's height gets an answer.
  function unloadHole() {
    setMarks(null); setGhosts(null); setGlass(null); clearPeers(); nearAt = null; if (near) near.visible = false; clearDivots();
    if (holeGroup) { scene.remove(holeGroup); freeObj(holeGroup); holeGroup = null; }
    cups.length = 0; grassTiles.length = 0; flagsOf.g = null; flagsOf.list = null; mooseModels = []; SHD.dirty = true;
  }
  function build(hole, course, extras = {}) {
    puttOn = false; ballSnap = true;
    SHD.dirty = true;
    seaLevel = null; mooseModels = [];
    setMarks(null); setGhosts(null); setGlass(null); clearPeers(); nearAt = null; if (near) near.visible = false; clearDivots(); golfer.hide();
    if (holeGroup) { scene.remove(holeGroup); freeObj(holeGroup); }
    H = hole; Hcur = hole;
    const st = H.style;
    holeGroup = new THREE.Group(); cups.length = 0; grassTiles.length = 0; if (window.__debugScene) window.__holeGroup = holeGroup;
    const seaView = course && course.backdrop === 'sea';
    // light and air for this course
    const mood = moodWith(moodFor(H.styleName || (course && course.style)), weatherNow);
    const el = mood.sunEl * Math.PI / 180, az = mood.sunAz * Math.PI / 180;
    U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    U.uSunCol.value.set(mood.sun); U.uHazeCol.value.set(mood.haze); U.uWaterRefl.value = mood.waterRefl != null ? mood.waterRefl : 0.85; U.uHazeDen.value = 1 / (mood.hazeDist * (seaView ? 1.5 : 1));
    sky.material.uniforms.uTop.value.set(mood.sky); sky.material.uniforms.uHor.value.set(mood.horizon); sky.material.uniforms.uCloud.value = mood.cloud; U.uCloudSpd.value = mood.cloudSpd || 1; U.uCloudLow.value = mood.cloudLow || 1; U.uBreeze.value = st.windswept ? 1 : 0;
    sun.color.set(mood.sun); sun.intensity = mood.sunI; hemi.color.set(mood.hemiSky); hemi.groundColor.set(mood.hemiGround); hemi.intensity = mood.hemiI; hemiBase = mood.hemiI;
    scene.background = null; scene.fog = null;
    // sea fog: the painted materials draw it themselves (look.js seaFog); plain ones, like the aim line and the
    // flag's marker, take the scene's own fog, so the fog hides them too when they're far off
    U.uFog.value = mood.fog || 0; U.uFogCol.value.set(mood.fogCol || '#e4eaec'); U.uFogY.value = Math.min(H.height(0, 0), H.waterY ? H.waterY(0, 0) : 0) - 2;
    if (mood.fog) scene.fog = new THREE.FogExp2(mood.fogCol, 0.012);
    const hi = quality >= 1;
    sun.castShadow = hi;
    const sm = quality >= 2 ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== sm) { sun.shadow.mapSize.set(sm, sm); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    const hgt = (x, d) => H.height(x, d);
    // the sea is one flat sheet: read its level all along the coast and take the middle one, so a reading taken from
    // the far side of a narrow point (30 m lower at Margaree 15) can't drop the open sea and bare the sea bed
    let seaMed = null;
    { const L = []; for (const z of H.sides) if (z.kind === 'ocean') for (let k = 0; k <= 12; k++) { const v = H.sideLevel(z, z.s0 + (z.s1 - z.s0) * k / 12); if (v != null) L.push(v); }
      if (L.length) { L.sort((a, b) => a - b); seaMed = L[Math.floor(L.length / 2)]; } }
    // (course.js now gives the sea one level for the whole hole, which play uses too: the picture takes it as it is)
    if (H.seaLevel != null) seaMed = H.seaLevel;
    const seaAt = v => seaMed == null || v == null ? v : H.seaLevel != null ? H.seaLevel : Math.max(seaMed - 0.8, Math.min(seaMed + 0.8, v));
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
    const pos = [], col = [], nrm = [];
    // smooth normals from the height grid, so the turf reads as gently rolling ground, not facets
    const vn = new Float32Array((nx + 1) * (nd + 1) * 3);
    for (let j = 0; j <= nd; j++) for (let i = 0; i <= nx; i++) {
      const k = j * (nx + 1) + i, iL = Math.max(0, i - 1), iR = Math.min(nx, i + 1), jD = Math.max(0, j - 1), jU = Math.min(nd, j + 1);
      const kL = j * (nx + 1) + iL, kR = j * (nx + 1) + iR, kD = jD * (nx + 1) + i, kU = jU * (nx + 1) + i;
      const dhx = (vy[kR] - vy[kL]) / Math.max(0.01, vx[kR] - vx[kL]), dhd = (vy[kU] - vy[kD]) / Math.max(0.01, vd[kU] - vd[kD]);
      const L = Math.hypot(dhx, 1, dhd); vn[k * 3] = -dhx / L; vn[k * 3 + 1] = 1 / L; vn[k * 3 + 2] = dhd / L;
    }
    const cols = { rough: rich(st.rough), deep: rich(st.deep), fairway: rich(st.rough), fringe: rich(st.rough), green: rich(st.rough), tee: rich(st.rough), sand: rich(st.rough), water: C(st.water).lerp(C('#10202a'), 0.45), path: C('#b8a888'), ob: rich(st.deep), lava: C(st.lava || '#2e2c2e') };
    // (the bed under water is dark, so shallow water still reads as water; a pond's sandy bank is its own ring)
    const tmp = new THREE.Color(), cc2 = new THREE.Color(), cc3 = new THREE.Color(), rockC = C(st.rock || '#8c7466');
    // bare banded rock only on real sea cliffs; a pond bank or a gentle slope just darkens a little
    const seaCliff = H.sides.some(z => z.kind === 'ocean' && z.cliff);
    const shoreOK = H.sides.some(z => z.kind === 'ocean' || z.kind === 'water') && !st.snow;   // (ponds have their own sand ring)
    const isleW = H.ponds.find(w => w.island), isleRocky = /pirate|hawaii|lava/.test(H.styleName || ''), isleBeachy = !!(isleW && isleW.beach);
    const dW = new Float32Array((nx + 1) * (nd + 1)).fill(-1);
    const deepRatio = { r: cols.deep.r / Math.max(0.01, cols.rough.r), g: cols.deep.g / Math.max(0.01, cols.rough.g), b: cols.deep.b / Math.max(0.01, cols.rough.b) };
    const deepW = q => {
      if (dW[q] >= 0) return dW[q];
      const x = vx[q], d = vd[q], sv = surf(x, d), pr = H.project(x, d), l = Math.abs(pr.l);
      // where the long rough starts wanders in and out along the hole and blends over about 12 m, so it never draws
      // a ruled line down a dune (a straight edge read as a strip of carpet from a raised camera)
      const wob = 6 * Math.sin(pr.s * 0.043 + 1.3 + Math.sin(x * 0.02)) + 3.5 * Math.sin(pr.s * 0.12 + x * 0.05 + 0.7) + 2.5 * smooth2(x / 9, d / 9);
      const u = Math.max(0, Math.min(1, (l - (H.corridor - 12 + wob)) / 12));
      return (dW[q] = sv === 'lava' ? 0 : sv === 'ob' && l < H.corridor - 14 ? 1 : u * u * (3 - 2 * u));
    };
    const oceanHole = H.sides.some(z => z.kind === 'ocean');
    let bankLv = 0; const bankSand = C(st.sand || '#d8c8a0').multiplyScalar(0.82);
    // the level of the water at a point inside a water outline: a pond's own sheet, or the sea or lake beside the hole
    // a creek's water level beside a point: the ground at the nearest point of its middle line, plus 0.6 m (as its
    // water is laid, below), so its banks are coloured by their own height like any shore
    const creekLvl = (x, d) => {
      for (const c of H.creeks) { let best = 1e9, bx = 0, bd = 0;
        for (let k = 0; k < c.line.length - 1; k++) { const [x0, d0] = c.line[k], [x1, d1] = c.line[k + 1], ux = x1 - x0, ud = d1 - d0, L2 = ux * ux + ud * ud || 1;
          const t = Math.max(0, Math.min(1, ((x - x0) * ux + (d - d0) * ud) / L2)), px = x0 + ux * t, pd = d0 + ud * t, dd = Math.hypot(x - px, d - pd);
          if (dd < best) { best = dd; bx = px; bd = pd; } }
        if (best < c.w * 0.65 + 1) return H.height(bx, bd) + 0.6; }
      return null;
    };
    const nC = new Int8Array((nx + 1) * (nd + 1)).fill(-1), nearCreek = q => nC[q] >= 0 ? nC[q] : (nC[q] = creekLvl(vx[q], vd[q]) != null ? 1 : 0);
    // the surface just beside a creek, across from a point in it: what the ground would be with no creek there
    const creekSide = (x, d) => {
      for (const c of H.creeks) { let best = 1e9, bx = 0, bd = 0;
        for (let k = 0; k < c.line.length - 1; k++) { const [x0, d0] = c.line[k], [x1, d1] = c.line[k + 1], ux = x1 - x0, ud = d1 - d0, L2 = ux * ux + ud * ud || 1;
          const t = Math.max(0, Math.min(1, ((x - x0) * ux + (d - d0) * ud) / L2)), px = x0 + ux * t, pd = d0 + ud * t, dd = Math.hypot(x - px, d - pd);
          if (dd < best) { best = dd; bx = px; bd = pd; } }
        if (best < c.w * 0.65 + 1) { const L = best || 1, ox = best > 0.01 ? (x - bx) / L : 1, od = best > 0.01 ? (d - bd) / L : 0;
          for (const k of [1, -1]) { const s2 = surf(bx + ox * k * (c.w / 2 + 1.5), bd + od * k * (c.w / 2 + 1.5)); if (s2 !== 'water') return s2 === 'ob' ? 'rough' : s2; } }
      }
      return 'rough';
    };
    const waterLvl = (x, d, p, noCreek) => {
      for (const w of H.ponds) if (!w.ice && pondK(x, d, w) < 1.15) return H.pondLevel(w);
      if (!noCreek) { const cl = H.creeks.length ? creekLvl(x, d) : null; if (cl != null) return cl; }
      let lv = null; for (const z of H.sides) { if ((z.kind !== 'ocean' && z.kind !== 'water') || p.s < z.s0 - 25 || p.s > z.s1 + 25) continue; const v = z.kind === 'ocean' ? seaAt(H.sideLevel(z, p.s)) : H.sideLevel(z, p.s); if (v != null) lv = lv == null ? v : Math.max(lv, v); }
      return lv;
    };
    const bW = new Float32Array((nx + 1) * (nd + 1)).fill(-1);
    // how dark the bed is at a corner: by the depth of the water over it, so the shallows pale off smoothly along the
    // shore's own curve (by a yes or no per triangle it drew a jagged dark patch inside every shore)
    const bedW = q => {
      if (bW[q] >= 0) return bW[q];
      const x = vx[q], d = vd[q], lv = waterLvl(x, d, H.project(x, d));
      if (lv == null) return (bW[q] = surf(x, d) === 'water' ? 1 : 0);
      const t = Math.max(0, Math.min(1, (lv - vy[q] - 0.25) / 2.6));
      return (bW[q] = t * t * (3 - 2 * t));
    };
    // how sandy the ground is at a corner next to water: wet sand just above the water's line, fading to grass about
    // 2 m up (a lava coast has no sand: its shore is black rock)
    const sS = new Float32Array((nx + 1) * (nd + 1)).fill(-1), tmpR = new THREE.Color();
    const beachSides = H.sides.filter(z => z.kind === 'ocean' && z.beach && !(z.cliff >= 10 && st.cliffs));
    const shoreSand = q => {
      if (sS[q] >= 0) return sS[q];
      const x = vx[q], d = vd[q], lv = waterLvl(x, d, H.project(x, d), true);   // (not beside a creek: its banks stay turf)
      if (lv == null) return (sS[q] = 0);
      // beside a sandy beach the turf stays turf, and the beach is painted as sand (with its wet edge laid over it):
      // wet sand washed over the grass turned it yellow-brown, and tinted on some triangles and not others it drew
      // a row of pale teeth along the top of the beach
      if (beachSides.length) { const pr = H.project(x, d); if (beachSides.some(z => pr.s > z.s0 - 10 && pr.s < z.s1 + 10 && pr.l * z.side > 0)) { const sv = surf(x, d); if (sv !== 'water') return (sS[q] = 0); } }
      const up = vy[q] - lv, t = Math.max(0, Math.min(1, (up - 0.5) / 1.8));
      return (sS[q] = up < -1.5 ? 0 : 1 - t * t * (3 - 2 * t));
    };
    // how much bare rock shows at a corner: smooth patches, fading in over a few metres
    const rW = new Float32Array((nx + 1) * (nd + 1)).fill(-1);
    const smooth2 = (x, d) => { const ix = Math.floor(x), id = Math.floor(d), fx = x - ix, fd = d - id, u = fx * fx * (3 - 2 * fx), w = fd * fd * (3 - 2 * fd); const h00 = hash(ix, id), h10 = hash(ix + 1, id), h01 = hash(ix, id + 1), h11 = hash(ix + 1, id + 1); return (h00 + (h10 - h00) * u) * (1 - w) + (h01 + (h11 - h01) * u) * w; };
    const rockW = q => {
      if (rW[q] >= 0) return rW[q];
      const x = vx[q], d = vd[q];
      const nz = Math.sin(x * 0.09 + Math.sin(d * 0.05) * 2) * Math.sin(d * 0.08 + Math.cos(x * 0.04) * 2) + 0.5 * smooth2(x / 6, d / 6);
      const k = Math.max(0, Math.min(1, (nz - (1.1 - st.bareRock)) * 1.6));
      return (rW[q] = Math.min(0.7, k * k * (3 - 2 * k) * 0.7 / 0.7));
    };
    // a perched tee's knoll is drawn on its own finer patch of ground (below): the coarse ground is tucked a little
    // under it there, so the knoll's edge doesn't show the big triangles as a sharp point beside the tee
    const knollR = H.perch ? 17 : 0;
    // round an island green the coarse ground sinks a little where it is water, so it never pokes up through the rock
    // shoulder drawn over the island's edge as dark spikes at the waterline
    const isleSink = new Float32Array((nx + 1) * (nd + 1)).fill(-1);
    const vyI = q => { if (!H.ponds.some(w => w.island)) return vy[q]; if (isleSink[q] < 0) { const wI = H.ponds.find(w => w.island); isleSink[q] = pondK(vx[q], vd[q], wI) < 2.2 && surf(vx[q], vd[q]) === 'water' ? 1.4 : 0; } return vy[q] - isleSink[q]; };
    const vyD = q => { if (!knollR) return vyI(q); const t = Math.max(0, Math.min(1, (Math.hypot(vx[q], vd[q]) - (knollR - 4)) / 4)); return vyI(q) - 0.5 * (1 - t * t * (3 - 2 * t)); };
    // the shape of the ground, painted in: hollows and the far side of a dune a little darker, crests a little lighter
    // (on a links, crests go golden with marram grass), steep faces darker still, so ridges and hollows read from the
    // tee under any light rather than one flat tone. From the height grid blurred over about 10 m.
    const relief = new Float32Array((nx + 1) * (nd + 1)), crestA = new Float32Array((nx + 1) * (nd + 1));
    { const R = Math.max(2, Math.round(10 / cell)), W = nx + 1, Hh = nd + 1, t1 = new Float32Array(W * Hh), t2 = new Float32Array(W * Hh);
      for (let j = 0; j < Hh; j++) { let acc = 0, n = 0; for (let i = -R; i <= R; i++) if (i >= 0 && i < W) { acc += vy[j * W + i]; n++; }
        for (let i = 0; i < W; i++) { t1[j * W + i] = acc / n; const o = i - R, ni = i + R + 1; if (o >= 0) { acc -= vy[j * W + o]; n--; } if (ni < W) { acc += vy[j * W + ni]; n++; } } }
      for (let i = 0; i < W; i++) { let acc = 0, n = 0; for (let j = -R; j <= R; j++) if (j >= 0 && j < Hh) { acc += t1[j * W + i]; n++; }
        for (let j = 0; j < Hh; j++) { t2[j * W + i] = acc / n; const o = j - R, nj = j + R + 1; if (o >= 0) { acc -= t1[o * W + i]; n--; } if (nj < Hh) { acc += t1[nj * W + i]; n++; } } }
      for (let q = 0; q < W * Hh; q++) { const cav = vy[q] - t2[q], ny = vn[q * 3 + 1], sl = Math.max(0, Math.min(1, (0.97 - ny) / 0.42));
        // (and a painter's light from up and to the left, so the far side of every rise falls into shade)
        // (the light and the post grade soften these about by half, so they are set strong here)
        const pl = -0.5 * vn[q * 3] + 0.8 * ny + 0.33 * vn[q * 3 + 2], side = Math.max(0.55, Math.min(1.15, 1 + 1.3 * (pl - 0.8)));
        relief[q] = Math.max(0.5, Math.min(1.2, 1 + 0.12 * cav)) * (1 - 0.4 * sl * sl * (3 - 2 * sl)) * side; crestA[q] = st.marram ? Math.max(0, Math.min(0.55, (cav - 0.6) * 0.22)) : 0;
        // on a links, the dunes themselves are golden marram and fescue, the green rough only in the hollows between
        if (st.marram && H.dunes) { const dn = H.duneAt(vx[q], vd[q]) / H.dunes; if (dn > 0.2) crestA[q] = Math.max(crestA[q], Math.min(0.92, (dn - 0.15) * 1.6) * (0.72 + 0.28 * Math.sin(vx[q] * 0.11 + Math.sin(vd[q] * 0.07) * 2))); } } }
    // (a framed hole's raised tee is turf, not a golden dune crest)
    if (H.frameNo) for (let q = 0; q < crestA.length; q++) { const r = Math.hypot(vx[q], vd[q]); if (r < 16) crestA[q] *= Math.max(0, Math.min(1, (r - 7) / 9)); }
    // (golden dune grass and bare rock fade in by each corner's distance out from the fairway, first cut and green,
    // not by which triangle it belongs to: switched on and off triangle by triangle, they drew a saw along the edge of
    // the fairway)
    const pO = new Float32Array((nx + 1) * (nd + 1)).fill(-1), gR = H.green ? Math.max(H.green.rx, H.green.rd) : 0;
    // whether a corner is on sand, by the corner itself: decided by each triangle's middle, the dune grass and rock
    // stopped on one triangle and not the next, a row of pale teeth along the top of a beach or round a bunker
    const cSd = new Int8Array((nx + 1) * (nd + 1)).fill(-1);
    const cornerSand = q => { if (cSd[q] < 0) cSd[q] = surf(vx[q], vd[q]) === 'sand' ? 1 : 0; return cSd[q] === 1; };
    // whether a corner is on the grassy bank just behind a sandy beach: that bank stays turf (tinted as bare rock for
    // its slope it read as a yellow-brown strip beside the sand, and only at some tides)
    const bB = new Int8Array((nx + 1) * (nd + 1)).fill(-1);
    const byBeach = q => { if (bB[q] < 0) { let v = 0; if (beachSides.length) { const pr = H.project(vx[q], vd[q]); for (const z of beachSides) { if (pr.s < z.s0 - 10 || pr.s > z.s1 + 10) continue; const e = (H.shoreGround || H.shore)(z, Math.max(z.s0, Math.min(z.s1, pr.s))); if (e && pr.l * z.side > e.a - z.beach - 16) { v = 1; break; } } } bB[q] = v; } return bB[q] === 1; };
    // the shoulder where the land drops to a beach is not a dune: kept turf, whatever the tide (as a rise it was painted
    // golden dune grass, a yellow-brown strip beside the sand that came and went with the tide); real dunes keep theirs
    if (st.marram && beachSides.length) for (let q = 0; q < crestA.length; q++) if (crestA[q] > 0 && byBeach(q)) {
      const dn = H.dunes ? H.duneAt(vx[q], vd[q]) / H.dunes : 0;
      crestA[q] = dn > 0.2 ? Math.min(0.92, (dn - 0.15) * 1.6) * (0.72 + 0.28 * Math.sin(vx[q] * 0.11 + Math.sin(vd[q] * 0.07) * 2)) : 0;
      if (H.frameNo) { const r = Math.hypot(vx[q], vd[q]); if (r < 16) crestA[q] *= Math.max(0, Math.min(1, (r - 7) / 9)); }
    }
    const playOff = q => { if (pO[q] >= 0) return pO[q]; const x = vx[q], d = vd[q], f = -H.fwInside(x, d) - 2.5, g = H.green ? Math.hypot(x - H.green.x, d - H.green.d) - gR - 3 : 99;
      const u = Math.max(0, Math.min(1, Math.min(f, g) / 6)); return (pO[q] = u * u * (3 - 2 * u)); };
    const marramC = C(st.marram || '#c2b46a');
    // the colour of the land round the hole (the same as the skirt drawn beyond it), on the courses that blend into it
    const edgeCol = H.teeSdf && !st.walls && !st.snow ? (st.gorse ? rich(st.rough) : rich(st.rough).lerp(rich(st.deep), 0.5)).lerp(st.marram ? C(st.marram) : rich(st.rough), st.marram ? 0.3 : 0) : null;
    const tri = (a, c2, e) => {
      const cx = (vx[a] + vx[c2] + vx[e]) / 3, cd = (vd[a] + vd[c2] + vd[e]) / 3;
      let s = surf(cx, cd);
      const p = H.project(cx, cd);
      if (s === 'ob') s = 'rough';   // the deep rough at the edge of the corridor is blended per corner below
      if (s === 'tee' && H.frameNo) s = 'rough';   // (a framed hole's tee shaded like the ground round it: kept one flat colour it showed as a bright, blocky pad)
      // ground inside a water outline that stands above that water's own level is its bank, not its bed: coloured as
      // the bank, so a steep shore or an island's edge never shows the dark water colour poking up as a row of teeth
      if (s === 'water' && !(seaCliff && (vn[a * 3 + 1] + vn[c2 * 3 + 1] + vn[e * 3 + 1]) / 3 < 0.6)) { const lv = waterLvl(cx, cd, p, true); if (lv != null && Math.max(vy[a], vy[c2], vy[e]) > lv + 0.3) { s = 'bank'; bankLv = lv; } }
      // on a sandy beach the bank is just the beach: shaded like the sand beside it, corner for corner (its own wet-sand
      // colouring left a row of pale teeth where it met the beach and the grass)
      if (s === 'bank' && beachSides.length && beachSides.some(z => p.s > z.s0 - 10 && p.s < z.s1 + 10 && p.l * z.side > 0)) s = 'sand';
      // under a creek the ground takes the colour of the turf beside it (the water's own ribbon lies over it); coloured
      // as a sandy bed, its triangles showed through the painted fairway as a row of brighter teeth along the bank
      if (s === 'water' && H.creeks.length && waterLvl(cx, cd, p, true) == null && creekLvl(cx, cd) != null) s = creekSide(cx, cd);
      const bed = s === 'water' && !(seaCliff && (vn[a * 3 + 1] + vn[c2 * 3 + 1] + vn[e * 3 + 1]) / 3 < 0.6);   // the bed of the water, blended per corner by depth (a cove's steep wall stays rock)
      if (bed) s = 'rough';
      // a bank: wet sand or shingle just above the water, rock where it is steep, grass again higher up (black rock on a lava coast)
      if (s === 'bank') { const ny = (vn[a * 3 + 1] + vn[c2 * 3 + 1] + vn[e * 3 + 1]) / 3, yy = (vy[a] + vy[c2] + vy[e]) / 3, up = yy - bankLv;
        tmp.copy(bankSand).lerp(cols.rough, Math.min(1, Math.max(0, (up - 1.2) / 2.5))).lerp(cc2.copy(rockC).offsetHSL(0, -0.02, Math.sin(yy * 1.5) * 0.05), st.lavaOut ? 1 : Math.min(0.85, Math.max(0, (0.85 - ny) / 0.3)));
        // round an island green the bank is the island's own edge: dark wet timber under a bulkhead, dark rock on a rock
        if (isleW && H.green && pondK(cx, cd, isleW) < 1.3) tmp.set('#4a4540').offsetHSL(0, 0, Math.sin(yy * 2.1 + cx * 0.3) * 0.03);
        // per corner: sand at the water's edge fading to grass up the bank by each corner's own height, so the beach
        // follows the shore's curve and blends into the grass beside it (one colour per triangle drew it as torn shards)
        const isleBank = isleW && H.green && pondK(cx, cd, isleW) < 1.3, steepW = st.lavaOut ? 1 : Math.min(0.85, Math.max(0, (0.85 - ny) / 0.3));
        for (const q of [a, c2, e]) {
          // (steepness by corner, not by triangle: one value a triangle drew the beach as pale and dark facets)
          if (isleBank) cc2.copy(tmp); else { const ws = shoreSand(q), stq = st.lavaOut ? 1 : Math.min(0.85, Math.max(0, (0.85 - vn[q * 3 + 1]) / 0.3)); cc2.copy(cols.rough).lerp(bankSand, ws).lerp(tmpR.copy(rockC).offsetHSL(0, -0.02, Math.sin(vy[q] * 1.5) * 0.05), stq);
            // shaded the same way as the ground beside it (relief, deep rough, the edge of the drawn hole), so the bank's
            // corners match its neighbours' and its edge never steps along the triangles
            const w = deepW(q) * (1 - ws), rl = relief[q]; cc2.r *= (1 + (deepRatio.r - 1) * w) * rl; cc2.g *= (1 + (deepRatio.g - 1) * w) * rl; cc2.b *= (1 + (deepRatio.b - 1) * w) * rl;
            if (edgeCol) { const e = Math.min(vx[q] - b.x0, b.x1 - vx[q], vd[q] - b.d0, b.d1 - vd[q]), f = Math.max(0, Math.min(1, e / 35)), w2 = 1 - f * f * (3 - 2 * f); if (w2 > 0) cc2.lerp(edgeCol, w2); } }
          pos.push(vx[q], vyD(q), -vd[q]); col.push(cc2.r, cc2.g, cc2.b); nrm.push(vn[q * 3], vn[q * 3 + 1], vn[q * 3 + 2]);
        } return; }
      tmp.copy(cols[s] || cols.rough);
      // (a steep face inside the sea's outline is the wall of a cove or chasm: bare rock, not the colour of the sea bed)
      const steepWet = s === 'water' && seaCliff && (vn[a * 3 + 1] + vn[c2 * 3 + 1] + vn[e * 3 + 1]) / 3 < 0.6;
      const kept = s === 'fairway' || s === 'first' || s === 'green' || s === 'fringe' || s === 'tee' || s === 'lava' || (s === 'water' && !steepWet);   // the bed of a pond shows at its edge: keep it one clean colour
      // the steep face of a sea cliff shows bare rock, banded
      // (blended in by steepness, so a bank that is only partly steep doesn't come out in stripes)
      // (faded toward the fairway and green by distance, not cut off where the fairway's triangles begin: that cut drew
      // a row of points along the edge of the first cut)
      const pOff = (kept && s !== 'fairway' && s !== 'first') ? 0 : Math.min(playOff(a), playOff(c2), playOff(e));
      // (steep ground shows rock, blended per corner below: one value a triangle drew a sloping beach or bank as pale
      // and dark facets)
      const steepOK = pOff > 0;
      // a rugged cliff: the broken lip of the cliff is bare rock, in uneven bands along the edge
      if (st.cliffs && pOff > 0 && s !== 'sand') for (const z of H.sides) {
        if (z.kind !== 'ocean' || !(z.cliff >= 10) || p.s < z.s0 - 10 || p.s > z.s1 + 10) continue;
        const sh = H.shore(z, Math.max(z.s0, Math.min(z.s1, p.s))); if (!sh) continue;
        const reach = 7 + 6 * hash(Math.floor(p.s / 6), 2.3), u = Math.max(0, Math.min(1, (p.l * z.side - sh.a + reach) / 3));
        const w = pOff * u * u * (3 - 2 * u) * (0.75 + 0.25 * hash(Math.floor(cx / 3), Math.floor(cd / 3)));
        if (w > 0) { const yy = (vy[a] + vy[c2] + vy[e]) / 3; tmp.lerp(cc2.copy(rockC).offsetHSL(0, -0.03, Math.sin(yy * 1.3) * 0.06 - 0.04), w); }
      }
      // a rugged coast: bare rock showing through the thin grass in patches (blended per corner below, so a patch has a
      // soft painted edge, not a saw of triangles)
      const rockable = st.bareRock && s !== 'green' && s !== 'fringe' && s !== 'tee' && s !== 'lava';
      for (const q of [a, c2, e]) {
        // deep rough by corner, not by triangle, so its edge is a soft curve rather than a saw of triangles
        // (a bed corner up on the dry bank takes the colour of the ground it stands on, like the triangles beside it,
        // so the edge of the bed never shows as a row of pale teeth)
        let sq = s, base = tmp;
        if (bed) { const sc0 = surf(vx[q], vd[q]); if (sc0 !== 'water' && (H.creeks.length ? nearCreek(q) : bedW(q) < 0.002)) { sq = sc0 === 'ob' ? 'rough' : sc0; base = cc3.copy(cols[sq] || cols.rough); } }
        if (bed && sq === s) { const bw = bedW(q), sr = st.lavaOut ? rockC : st.snow ? tmp : bankSand; pos.push(vx[q], vyD(q), -vd[q]); col.push(sr.r + (cols.water.r - sr.r) * bw, sr.g + (cols.water.g - sr.g) * bw, sr.b + (cols.water.b - sr.b) * bw); nrm.push(vn[q * 3], vn[q * 3 + 1], vn[q * 3 + 2]); continue; }
        const w = sq === 'lava' ? 0 : deepW(q) * (1 - 0.65 * crestA[q]), fr = 1 + (deepRatio.r - 1) * w, fg = 1 + (deepRatio.g - 1) * w, fb = 1 + (deepRatio.b - 1) * w;
        let r0 = base.r, g0 = base.g, b0 = base.b;
        if (s === 'lava') { const m = 0.8 + 0.45 * hash(Math.floor(vx[q] / 2.5), Math.floor(vd[q] / 2.5)), rust = hash(Math.floor(vx[q] / 9), Math.floor(vd[q] / 9)) > 0.72 ? 1 : 0; r0 *= m + 0.25 * rust; g0 *= m; b0 *= m - 0.05 * rust; }   // broken a'a: patchy, some old rusty flows
        const onSand = cornerSand(q);
        if (steepOK && (seaCliff || !onSand) && !byBeach(q)) { const w = playOff(q) * Math.min(seaCliff ? 1 : 0.3, Math.max(0, (0.84 - vn[q * 3 + 1]) / (seaCliff ? 0.16 : 0.3))); if (w > 0) { cc2.copy(rockC).offsetHSL(0, 0, Math.sin(vy[q] * 1.7) * 0.05); r0 += (cc2.r - r0) * w; g0 += (cc2.g - g0) * w; b0 += (cc2.b - b0) * w; } }
        if (rockable && !onSand) { const rk = rockW(q) * playOff(q); if (rk > 0) { r0 += (rockC.r - r0) * rk; g0 += (rockC.g - g0) * rk; b0 += (rockC.b - b0) * rk; } }
        // (wet sand by the water, faded out toward the fairway by each corner's distance from it, like the dune grass)
        if (shoreOK && sq !== 'sand' && sq !== 'lava' && sq !== 'path') { const ws = shoreSand(q) * playOff(q); if (ws > 0) { const sc = st.lavaOut ? rockC : bankSand; r0 += (sc.r - r0) * ws; g0 += (sc.g - g0) * ws; b0 += (sc.b - b0) * ws; } }
        if (crestA[q] > 0 && !onSand && s !== 'green' && s !== 'fringe' && s !== 'tee' && s !== 'lava') { const m = crestA[q] * playOff(q); if (m > 0.004) { r0 += (marramC.r - r0) * m; g0 += (marramC.g - g0) * m; b0 += (marramC.b - b0) * m; } }
        const rl = relief[q];
        let cr = r0 * fr * rl, cg = g0 * fg * rl, cb = b0 * fb * rl;
        // the last 35 m before the edge of the drawn hole ease into the colour of the land beyond, so the hole never
        // stops in a hard line against it
        if (edgeCol) { const e = Math.min(vx[q] - b.x0, b.x1 - vx[q], vd[q] - b.d0, b.d1 - vd[q]), f = Math.max(0, Math.min(1, e / 35)), w2 = 1 - f * f * (3 - 2 * f);
          if (w2 > 0) { cr += (edgeCol.r - cr) * w2; cg += (edgeCol.g - cg) * w2; cb += (edgeCol.b - cb) * w2; } }
        pos.push(vx[q], vyD(q), -vd[q]); col.push(cr, cg, cb); nrm.push(vn[q * 3], vn[q * 3 + 1], vn[q * 3 + 2]);
      }
    };
    for (let j = 0; j < nd; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b1 = a + 1, c2 = a + nx + 1, d2 = c2 + 1;
      if ((i + j) % 2) { tri(a, b1, c2); tri(b1, d2, c2); } else { tri(a, d2, c2); tri(a, b1, d2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    // where the fairway, fringe, green, sand and paths are, painted into one mask over the hole
    const mask = buildMask(H, b, extras);
    const groundMesh = new THREE.Mesh(g, toon(0xffffff, K.course, { flat: false, mat: { vertexColors: true }, uniforms: {
      uMask: { value: mask.tex }, uMask2: { value: mask.tex2 }, uBox: { value: new THREE.Vector4(b.x0, b.d0, 1 / (b.x1 - b.x0), 1 / (b.d1 - b.d0)) },
      uColRough: { value: rich(st.rough) }, uColFair: { value: st.snow ? rich(st.fairway) : C(st.fairway).lerp(C(st.rough), 0.3).offsetHSL(0, -0.04, -0.02) },
      uColFringe: { value: rich(st.fringe) }, uColGreen: { value: rich(st.green) }, uColSand: { value: C(st.sand) }, uColPath: { value: C(st.mud || '#c9b48c') }, uColFirst: { value: C(st.fairway).lerp(C(st.rough), st.snow ? 0.25 : 0.5).offsetHSL(0, 0, -0.03) }, uColNative: { value: st.nativeCol ? C(st.nativeCol) : C('#a4a658').lerp(C(st.rough), 0.45) }
    } }));
    groundGrid = { b, cell, nx, nd, vx, vd, vy, tee: H.teeBox ? { x0: -Math.min(H.teeBox.hw, H.teeBox.hd) * 0.6, x1: Math.min(H.teeBox.hw, H.teeBox.hd) * 0.6, d0: -2.2, d1: 1.6, y: hgt(0, 0) + 0.03 } : { x0: -3.5, x1: 3.5, d0: -5.5, d1: 2.5, y: hgt(0, 0) + 0.03 } };
    groundMesh.receiveShadow = true;
    holeGroup.add(groundMesh);
    if (knollR) {
      const R = knollR, stp = 0.6, n = Math.ceil(R * 2 / stp), P = [], N = [], Cc = [], idx = [], at = [];
      const rc = cols.rough, rk = C(st.rock || '#8c7466');
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const x = -R + i * stp, d = -R + j * stp, y = hgt(x, d), e = 0.3;
        const dx = (hgt(x + e, d) - hgt(x - e, d)) / (2 * e), dd = (hgt(x, d + e) - hgt(x, d - e)) / (2 * e), L = Math.hypot(dx, 1, dd);
        P.push(x, y + 0.02, -d); N.push(-dx / L, 1 / L, dd / L);
        let k = 0; if (st.bareRock) { const nz = Math.sin(x * 0.09 + Math.sin(d * 0.05) * 2) * Math.sin(d * 0.08 + Math.cos(x * 0.04) * 2) + 0.5 * smooth2(x / 6, d / 6); const kk = Math.max(0, Math.min(1, (nz - (1.1 - st.bareRock)) * 1.6)); k = Math.min(0.7, kk * kk * (3 - 2 * kk)); }
        Cc.push(rc.r + (rk.r - rc.r) * k, rc.g + (rk.g - rc.g) * k, rc.b + (rk.b - rc.b) * k);
        at.push(Math.hypot(x, d) < R);
      }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b1 = a + 1, c3 = a + n + 1, d3 = c3 + 1; if (at[a] && at[b1] && at[c3] && at[d3]) idx.push(a, c3, b1, b1, c3, d3); }
      const kg = new THREE.BufferGeometry(); kg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); kg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); kg.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); kg.setIndex(idx);
      const km = new THREE.Mesh(kg, groundMesh.material); km.receiveShadow = true; holeGroup.add(km);
    }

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
    // how wide the sand is at an angle round a shaped pond, 0 (none: grass to the water) to 1, varying smoothly
    const bankWidth = (w, a) => { const q = 0.5 + 0.32 * Math.sin(a * 2 + w.x * 0.37) + 0.22 * Math.sin(a * 3 - w.d * 0.21 + 1.3) + 0.14 * Math.sin(a * 5 + 2.1);
      return Math.max(0, Math.min(1, (q - 0.32) * 1.9)); };
    // reeds where the grass runs down to the water on a parkland or wetland pond, rocks on a links, coastal or
    // rocky course (a few clumps per pond, one instanced mesh each)
    const REED = (() => { const g = new THREE.ConeGeometry(0.035, 1, 4, 1); g.translate(0, 0.5, 0); return g; })();
    function pondEdge(w, c, sn) {
      const rocky = /links|coastal|capebreton|pirate|mars|lava|hawaii/.test(H.styleName || '') || st.rocky, reeds = !rocky && !/winter|haunted/.test(H.styleName || '');
      const spots = [];
      for (let k = 0; k < 64; k++) { const a = k / 64 * Math.PI * 2; if (bankWidth(w, a) < 0.12 && hash(k, w.x) < 0.55) spots.push(a); }
      if (!spots.length) return;
      const near = (x, d) => H.green && Math.hypot(x - H.green.x, d - H.green.d) < Math.max(H.green.rx, H.green.rd) + 6;
      if (reeds) {
        const n = Math.min(260, spots.length * 14), m = new THREE.InstancedMesh(REED, toon('#7d8c3f', K.foliage || 0, { flat: false }), n), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); let used = 0;
        for (const a of spots) for (let j = 0; j < 14 && used < n; j++) {
          const rr = pondR(w, a) * (0.96 + 0.08 * hash(j, a)), aa = a + (hash(a, j) - 0.5) * 0.08, u = Math.cos(aa) * w.rx * rr, v = Math.sin(aa) * w.rd * rr, x = w.x + u * c + v * sn, d = w.d - u * sn + v * c;
          if (near(x, d)) continue;
          e.set((hash(j, 3) - 0.5) * 0.35, hash(j, a) * 6, (hash(a, 7) - 0.5) * 0.35); q.setFromEuler(e);
          const hgtR = 0.7 + 0.8 * hash(j * 1.3, a); M4.compose(new THREE.Vector3(x, Math.max(H.pondLevel(w), groundY(x, d)) - 0.05, -d), q, new THREE.Vector3(1, hgtR, 1)); m.setMatrixAt(used++, M4);
          m.setColorAt(used - 1, new THREE.Color().setHSL(0.18 + 0.04 * hash(j, a), 0.45, 0.32 + 0.12 * hash(a, j)));
        }
        m.count = used; if (used) holeGroup.add(m);
      } else {
        const n = Math.min(40, spots.length * 2), m = new THREE.InstancedMesh(ROCK, toon('#9c988c', K.rock, { flat: true }), n), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(); let used = 0;
        for (const a of spots) for (let j = 0; j < 2 && used < n; j++) {
          const rr = pondR(w, a) * (0.98 + 0.05 * hash(j, a)), u = Math.cos(a) * w.rx * rr, v = Math.sin(a) * w.rd * rr, x = w.x + u * c + v * sn, d = w.d - u * sn + v * c;
          if (near(x, d)) continue;
          const sc = 0.25 + 0.45 * hash(a, j); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(j, a) * 6);
          M4.compose(new THREE.Vector3(x, Math.max(H.pondLevel(w), groundY(x, d)) - sc * 0.3, -d), q, new THREE.Vector3(sc * 1.3, sc * 0.7, sc)); m.setMatrixAt(used++, M4);
        }
        m.count = used; if (used) holeGroup.add(m);
      }
    }
    function blob(cx, cd, rx, rd, rot, lift, mat, segs = 28, wobble = 0.07, yFn = null, shp = null) {
      const P = [], idx = [];
      const rings = 3;
      P.push(cx, (yFn || hgt)(cx, cd) + lift, -cd);
      for (let r = 1; r <= rings; r++) for (let k = 0; k < segs; k++) {
        const a = k / segs * Math.PI * 2, w = (shp ? pondR(shp, a) : 1) * (1 + (r === rings ? (hash(k, cx) - 0.5) * wobble * 2 : 0));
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
    void overlayMat;
    // tee box
    // on a perched cliff-top tee it is a small, rough-edged patch of mown grass instead of a neat box
    let teeMesh;
    if (H.perch) { const tg = new THREE.CylinderGeometry(1, 1, 0.3, 40, 1); const tp = tg.attributes.position;   // (40 sides: with 9 its corners stuck out as points)
      for (let i = 0; i < tp.count; i++) { const a = Math.atan2(tp.getZ(i), tp.getX(i)), k = 0.86 + 0.1 * Math.sin(a * 3 + 1.3) + 0.04 * Math.sin(a * 5 + 0.4); tp.setX(i, tp.getX(i) * k * 3.3); tp.setZ(i, tp.getZ(i) * k * 3.8); if (tp.getY(i) > 0) tp.setY(i, tp.getY(i) + 0.05 * Math.sin(a * 5)); }
      tg.computeVertexNormals(); teeMesh = new THREE.Mesh(tg, toon(C(st.tee).multiplyScalar(0.84), K.tee)); teeMesh.position.set(0, hgt(0, 0) - 0.12, 0.2); }
    else {   // a tee box with rounded corners (a plain box's corner, close under the camera, read as a sharp point)
      const TBx = H.teeBox, sh = new THREE.Shape(), W = TBx ? TBx.hw : 3.5, D = TBx ? TBx.hd : 4, r = TBx ? Math.min(TBx.rr, Math.min(W, D) - 0.05) : 1.5; sh.moveTo(-W + r, -D); sh.lineTo(W - r, -D); sh.quadraticCurveTo(W, -D, W, -D + r); sh.lineTo(W, D - r); sh.quadraticCurveTo(W, D, W - r, D); sh.lineTo(-W + r, D); sh.quadraticCurveTo(-W, D, -W, D - r); sh.lineTo(-W, -D + r); sh.quadraticCurveTo(-W, -D, -W + r, -D);
      const tg = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false, curveSegments: 6 }); tg.rotateX(-Math.PI / 2); tg.translate(0, -0.15, 0);
      teeMesh = new THREE.Mesh(tg, toon(TBx ? C(st.tee).lerp(C(st.rough), H.frameNo ? 0.55 : 0.35).offsetHSL(0, H.frameNo ? -0.16 : -0.1, -0.03).multiplyScalar(H.frameNo ? 0.66 : 0.74) : C(st.tee).multiplyScalar(0.9), K.tee)); teeMesh.position.set(0, hgt(0, 0) - 0.12, TBx ? -TBx.cd : 1.5); if (TBx) teeMesh.rotation.y = -TBx.yaw; }
    // (a framed hole's tee is the painted ground alone: the raised slab's edge, now in front of the ball, read as a plinth)
    teeMesh.receiveShadow = true; if (!H.frameNo) holeGroup.add(teeMesh); else { teeMesh.geometry.dispose(); teeMesh.material.dispose(); }
    // a raised tee's front, along the crest just ahead of the tee (look only; nothing here touches the ball)
    if (H.teeFront) {
      // along the tee's own front edge, each hole's with its own length, gaps and lean
      const hn = H.frameNo || 1, hr = k => hash(k + hn * 17, hn * 3.1), front = H.teeBox ? H.teeBox.cd + H.teeBox.hd + 1.1 : 5.4;
      const arcC = 0.3, rad0 = front + 0.1 + hr(11) * 0.5;   // (at the crest of the raised ground, past the tee's front)
      const arc = (n, rad, spread, f) => { const sk = (hr(1) - 0.5) * 0.6, gap = hr(2) < 0.5 && H.teeFront !== 'timber' ? Math.floor(hr(3) * n) : -9;   /* (a timber edge stays one run) */ for (let k = 0; k < n; k++) { if (Math.abs(k - gap) < 1.5) continue; const u = n > 1 ? k / (n - 1) : 0.5, a = (u - 0.5) * spread + sk + (hash(k, 3.7 + hn) - 0.5) * 0.12, x = Math.sin(a) * rad, d = Math.cos(a) * rad * 0.92 + arcC; f(x, d, a, k); } };
      if (H.teeFront === 'timber') {
        const geo = new THREE.BoxGeometry(1.25, 0.32, 0.26), mat = toon('#7d5c40', K.rock), n = 5 + Math.floor(hr(4) * 4), im2 = new THREE.InstancedMesh(geo, mat, n), m4b = new THREE.Matrix4(), qb = new THREE.Quaternion(), e3 = new THREE.Euler();
        arc(n, rad0 * 0.98, n * 0.2 + hr(5) * 0.15, (x, d, a, k) => { e3.set(0, -a + (hash(k, 9) - 0.5) * 0.06, (hash(k, 5) - 0.5) * 0.08); qb.setFromEuler(e3); m4b.compose(new THREE.Vector3(x, hgt(x, d) + 0.02, -d), qb, new THREE.Vector3(1, 0.9 + 0.2 * hash(k, 2), 1)); im2.setMatrixAt(k, m4b); im2.setColorAt(k, new THREE.Color('#ffffff').multiplyScalar(0.85 + 0.25 * hash(k, 4))); });
        im2.castShadow = im2.receiveShadow = true; holeGroup.add(im2);
      } else if (H.teeFront === 'stones') {
        const n = 6 + Math.floor(hr(6) * 9), im2 = new THREE.InstancedMesh(ROCK, toon('#a29f94', K.rock, { flat: true }), n), m4b = new THREE.Matrix4(), qb = new THREE.Quaternion();
        arc(n, rad0 + 0.3, 1.2 + hr(7) * 1.1, (x, d, a, k) => { const r = 0.28 + 0.34 * hash(k, 1.3), xx = x + (hash(k, 6) - 0.5) * 0.7, dd = d + (hash(k, 8) - 0.5) * 0.8; qb.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(k, 2) * 6.28); m4b.compose(new THREE.Vector3(xx, hgt(xx, dd) - r * 0.25, -dd), qb, new THREE.Vector3(r * 1.3, r * 0.75, r)); im2.setMatrixAt(k, m4b); });
        im2.castShadow = im2.receiveShadow = true; holeGroup.add(im2);
      } else {
        const n = 45 + Math.floor(hr(8) * 45), im2 = new THREE.InstancedMesh(LONG, toon(C(st.nativeCol || st.tuft || '#b9ab62'), K.grass, { mat: { side: THREE.DoubleSide }, sway: 0.4, flat: false }), n), m4b = new THREE.Matrix4(), qb = new THREE.Quaternion();
        for (let k = 0; k < n; k++) { const a = (hash(k, 1.1 + hn) - 0.5) * (1.4 + hr(9) * 1.2) + (hr(10) - 0.5) * 0.5, rad = rad0 + hash(k, 2.2 + hn) * 2.4, x = Math.sin(a) * rad, d = Math.cos(a) * rad * 0.92 + 0.6, hh = 0.45 + 0.4 * hash(k, 3.3);
          qb.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(k, 4.4) * 6.28); m4b.compose(new THREE.Vector3(x, hgt(x, d) - 0.03, -d), qb, new THREE.Vector3(hh * 1.5, hh, hh * 1.5)); im2.setMatrixAt(k, m4b); }
        holeGroup.add(im2);
      }
    }
    // the rough behind a framed hole's tee, under the camera: tufts of long grass and a few flowers in drifts, each
    // hole its own, kept clear of the camera itself so none stands in front of the lens (look only)
    if (H.frameNo && H.teeBox) {
      const hn = H.frameNo, hr = k => hash(k + hn * 23, hn * 5.7), tc = H.teeCam || TEE_CAMS[hn % TEE_CAMS.length], camD = -(tc.back || 6), TBq = H.teeBox;
      const n = Math.round(50 + hr(1) * 90), im2 = new THREE.InstancedMesh(LONG, toon(C(st.nativeCol || st.tuft || '#b9ab62').lerp(C(st.rough), 0.25 + 0.4 * hr(2)), K.grass, { mat: { side: THREE.DoubleSide }, sway: 0.4, flat: false }), n), m4b = new THREE.Matrix4(), qb = new THREE.Quaternion();
      const side = hr(3) < 0.5 ? -1 : 1, lean = (hr(4) - 0.5) * 6; let k2 = 0;
      for (let k = 0; k < n * 4 && k2 < n; k++) {
        // drifts: mostly to one side and behind, thinning toward the middle line
        const x = (hash(k, 1.7 + hn) - 0.5) * 16 + side * 2.5 + lean * hash(k, 9.1), d = -1.6 - hash(k, 2.9 + hn) * 9;
        const inTee = H.teeSdf && H.teeSdf(x, d) < 0.8, nearCam = Math.hypot(x, d - camD) < 2.6 || (Math.abs(x) < 1.6 && d > camD - 1 && d < -1.4);
        if (inTee || nearCam || hash(k, 6.6) > 0.35 + 0.08 * Math.abs(x)) continue;
        const hh = 0.35 + 0.45 * hash(k, 3.3);
        qb.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(k, 4.4) * 6.28); m4b.compose(new THREE.Vector3(x, hgt(x, d) - 0.03, -d), qb, new THREE.Vector3(hh * 1.5, hh, hh * 1.5)); im2.setMatrixAt(k2++, m4b);
      }
      im2.count = k2; holeGroup.add(im2);
    }
    // tee markers: a pair of small painted pegs either side, a stride ahead (a big box near the camera read as a glitch,
    // and small balls read as golf balls: Dec 30)
    for (const sx of H.perch ? [-2.2, 2.2] : H.teeBox ? [-Math.min(3.2, H.teeBox.hw - 0.5), Math.min(3.2, H.teeBox.hw - 0.5)] : [-3.2, 3.2]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.2, 8), toon('#2f7be0')); const yw = H.teeBox ? H.teeBox.yaw : 0, mx = sx * Math.cos(yw) + 2.4 * Math.sin(yw) * (H.teeBox ? 1 : 0), md = H.teeBox ? H.teeBox.cd - sx * Math.sin(yw) + 2.4 * Math.cos(yw) : 1.4; m.position.set(mx, hgt(mx, md) + 0.09, -md); m.castShadow = quality >= 1; holeGroup.add(m); }

    // ---------- water ----------
    const waterMat = toon(st.water, K.water, { flat: false, mat: { transparent: true, opacity: 0.94, side: THREE.DoubleSide } });
    // shallows: a pale band of clear water along every shore, fading out toward the middle, so a lake reads as
    // water lapping the bank rather than a flat blue sheet laid on the grass
    const shallowMat = new THREE.MeshBasicMaterial({ color: C('#b9e8da'), vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const smooth01 = t => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
    // surf: bright white where the sea breaks on rock, fading out to sea
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true });
    function foamRing(outer, inner, y) {
      const P = [], Cc = [], idx = [], n = outer.length;
      for (let k = 0; k < n; k++) { const yy = typeof y === 'function' ? y(k) : y; P.push(outer[k][0], yy, -outer[k][1], inner[k][0], yy, -inner[k][1]); const w = Math.max(0, 0.35 + 0.55 * Math.sin(k * 0.9 + Math.sin(k * 0.37) * 3) * Math.sin(k * 0.23 + 1.1) + 0.25 * hash(k, 3.3)); Cc.push(1, 1, 1, Math.min(0.9, w + 0.2), 1, 1, 1, 0); }   // broken, patchy surf
      for (let k = 0; k < n - 1; k++) { const a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 4)); gg.setIndex(idx);
      const m = new THREE.Mesh(gg, foamMat); m.renderOrder = 2; holeGroup.add(m);
    }
    function shallows(outer, inner, y) {
      const P = [], Cc = [], idx = [], n = outer.length;
      for (let k = 0; k < n; k++) {
        P.push(outer[k][0], y(k), -outer[k][1], inner[k][0], y(k), -inner[k][1]);
        Cc.push(1, 1, 1, 0.5, 1, 1, 1, 0);
      }
      for (let k = 0; k < n - 1; k++) { const a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      const gg = new THREE.BufferGeometry();
      gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 4)); gg.setIndex(idx);
      const m = new THREE.Mesh(gg, shallowMat); m.renderOrder = 1; holeGroup.add(m);
    }
    for (const w of H.ponds) {
      if (w.quick) {
        // quicksand: wet, dark sand with a few bubbles; the ball that lands in it is gone
        blob(w.x, w.d, w.rx * 1.02, w.rd * 1.02, w.rot, 0.04, toon('#9a7a48', 0, { flat: false }), 30, 0.1);
        blob(w.x, w.d, w.rx * 0.7, w.rd * 0.7, w.rot, 0.06, toon('#6e5430', 0, { flat: false }), 24, 0.15);
        for (let k = 0; k < 7; k++) { const a = k * 2.3, rr = 0.25 + 0.5 * hash(k, w.x); const bx = w.x + Math.cos(a) * w.rx * rr, bd = w.d + Math.sin(a) * w.rd * rr; const b = new THREE.Mesh(new THREE.TorusGeometry(0.25 + 0.2 * hash(w.d, k), 0.05, 4, 10), toon('#5a4428')); b.rotation.x = -Math.PI / 2; b.position.set(bx, hgt(bx, bd) + 0.08, -bd); holeGroup.add(b); }
        continue;
      }
      if (w.bounce) {
        // springy ground: a bright pad with a darker ring, so it reads as something to aim at (or avoid)
        const bc = st.bounce || '#ff5fa2';
        blob(w.x, w.d, w.rx * 1.04, w.rd * 1.04, w.rot, 0.05, toon(new THREE.Color(bc).multiplyScalar(0.7).getStyle(), 0, { flat: false }), 36, 0.02);
        blob(w.x, w.d, w.rx * 0.86, w.rd * 0.86, w.rot, 0.08, toon(bc, 0, { flat: false }), 36, 0.02);
        blob(w.x, w.d, w.rx * 0.35, w.rd * 0.35, w.rot, 0.1, toon('#fff6e8', 0, { flat: false }), 24, 0.02);
        continue;
      }
      if (w.ice) {
        // a frozen pond: a sheet of pale ice that follows the ground, with a frosty rim
        blob(w.x, w.d, w.rx * 1.01, w.rd * 1.01, w.rot, 0.06, iceMat(), 72, 0.0, null, w);
        blob(w.x, w.d, w.rx * 0.78, w.rd * 0.78, w.rot, 0.075, toon('#7fbde2', 0, { flat: false }), 48, 0.06, null, w);
        continue;
      }
      const lvl = H.pondLevel(w);
      blob(w.x, w.d, w.rx * (w.sh ? 1.0 : 1.02), w.rd * (w.sh ? 1.0 : 1.02), w.rot, 0, waterMat, 96, 0.0, () => lvl, w);   // a shaped pond's water ends right at its bank line, where the bed is held under it
      // a clean bank: a smooth ring of damp sand that follows the ground round the edge, so the water meets the
      // grass on an even curve instead of the ground's triangles
      if (!w.island && w.sh) {
        // a shaped pond's bank: one smooth strip round the water that hides where the ground's triangles cross the
        // water line. It's damp sand on some stretches and grass on others (the grass fades into the ground around
        // it), so the rim comes and goes instead of reading as a drawn ring.
        const P = [], Cc = [], idx = [], N = 140, R = 6, c = Math.cos(w.rot || 0), sn = Math.sin(w.rot || 0);
        const sandC = C(st.sand).lerp(C(st.rough), 0.35), grassC = rich(st.rough).clone().multiplyScalar(0.96), tmp = new THREE.Color();
        for (let k = 0; k < N; k++) for (let r = 0; r <= R; r++) {
          const a = k / N * Math.PI * 2, wv = bankWidth(w, a), t = r / R;
          const sandOut = 1.0 + 0.02 + 0.08 * wv, outF = Math.max(sandOut, 1.12), f = (0.9 + (outF - 0.9) * t) * pondR(w, a);
          const u = Math.cos(a) * w.rx * f, v = Math.sin(a) * w.rd * f, x = w.x + u * c + v * sn, d = w.d - u * sn + v * c;
          P.push(x, Math.max(hgt(x, d), groundY(x, d)) + 0.05, -d);
          const ff = 0.9 + (outF - 0.9) * t, inSand = wv > 0.05 && ff < sandOut ? 1 - smooth01((ff - (sandOut - 0.02)) / 0.02) : 0;
          tmp.copy(grassC).lerp(sandC, inSand);
          const alpha = inSand > 0.5 ? 1 : 1 - smooth01((ff - 1.05) / 0.07);
          Cc.push(tmp.r, tmp.g, tmp.b, alpha);
        }
        for (let k = 0; k < N; k++) for (let r = 0; r < R; r++) { const a = k * (R + 1) + r, b2 = ((k + 1) % N) * (R + 1) + r; idx.push(a, b2, a + 1, a + 1, b2, b2 + 1); }
        const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 4)); gg.setIndex(idx); gg.computeVertexNormals();
        if (gg.attributes.normal.getY(0) < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } gg.setIndex(idx); gg.computeVertexNormals(); }
        const bank = new THREE.Mesh(gg, toon(0xffffff, K.sand, { flat: false, mat: { vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } })); bank.receiveShadow = true; bank.renderOrder = 1; holeGroup.add(bank);
        pondEdge(w, c, sn);
      } else if (!w.island) {
        const P = [], idx = [], N = 120, R = 5, c = Math.cos(w.rot || 0), sn = Math.sin(w.rot || 0);
        for (let k = 0; k < N; k++) for (let r = 0; r <= R; r++) {
          // the strip of damp sand comes and goes round the pond: wide on some stretches, gone on others, where the
          // grass runs right down to the water (w.sh ponds; the old plain ponds keep their even ring)
          const a = k / N * Math.PI * 2, wv = w.sh ? bankWidth(w, a) : 1, f = (0.9 + (0.1 + 0.07 * wv) * (w.sh ? wv : 1) * r / R + (w.sh ? 0.12 * r / R * (1 - wv) * 0.0 : 0)) * pondR(w, a), u = Math.cos(a) * w.rx * f, v = Math.sin(a) * w.rd * f, x = w.x + u * c + v * sn, d = w.d - u * sn + v * c;
          P.push(x, Math.max(hgt(x, d), groundY(x, d)) + 0.05, -d);   // on the ground as drawn, so no triangle pokes through
        }
        for (let k = 0; k < N; k++) for (let r = 0; r < R; r++) { const a = k * (R + 1) + r, b2 = ((k + 1) % N) * (R + 1) + r; idx.push(a, b2, a + 1, a + 1, b2, b2 + 1); }
        const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setIndex(idx); gg.computeVertexNormals();
        if (gg.attributes.normal.getY(0) < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } gg.setIndex(idx); gg.computeVertexNormals(); }
        const bank = new THREE.Mesh(gg, toon(C(st.sand).lerp(C(st.rough), 0.35).getStyle(), K.sand, { flat: false, mat: { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } })); bank.receiveShadow = true; holeGroup.add(bank);
      }
      {
        const o = [], i = [], c = Math.cos(w.rot || 0), sn = Math.sin(w.rot || 0), band = Math.min(9, Math.min(w.rx, w.rd) * 0.4);
        for (let k = 0; k <= 96; k++) {
          const a = k / 96 * Math.PI * 2, pr = pondR(w, a);
          for (const [arr, kr] of [[o, 1.0], [i, 1.0]]) {
            const rx = kr === 1.0 && arr === o ? w.rx : w.rx - band, rd = arr === o ? w.rd : w.rd - band;
            const u = Math.cos(a) * rx * pr * (w.sh ? 0.995 : 1), v = Math.sin(a) * rd * pr * (w.sh ? 0.995 : 1);
            arr.push([w.x + u * c + v * sn, w.d - u * sn + v * c]);
          }
        }
        if (!w.island) shallows(o, i, () => lvl + 0.03);   // (an island's moat has rock round it, no shallow beach; its band crossed the lake in front as stray lines)
      }
      if (w.island && H.green) {
        // the island's edge, where the ground falls to the water: a rounded shoulder of layered rock with a clean grass
        // (or sand) lip, bulging out over the ground mesh's coarse bank down to below the water, so the waterline is
        // level all round. Look only: play still goes by the course's own edge, which is where the lip is.
        const gx = H.green.x, gd = H.green.d, NA = 144, edge = [];
        for (let k = 0; k < NA; k++) {
          const a = k / NA * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); let r = 2;
          while (r < 90 && surf(gx + ca * r, gd + sa * r) !== 'water') r += 0.15;
          edge.push({ ca, sa, r, top: hgt(gx + ca * (r - 0.2), gd + sa * (r - 0.2)), lip: surf(gx + ca * (r - 0.4), gd + sa * (r - 0.4)) });
        }
        const sm = (arr, f) => arr.map((e, k) => (f(arr[(k + NA - 2) % NA]) + 2 * f(arr[(k + NA - 1) % NA]) + 3 * f(e) + 2 * f(arr[(k + 1) % NA]) + f(arr[(k + 2) % NA])) / 9);
        const er = sm(edge, e => e.r), et = sm(edge, e => e.top);
        // the profile, top to bottom: out from the lip (m) and down (share of the drop)
        const PROF = [[0, 0], [0.05, 0.004], [0.35, 0.05], [0.7, 0.16], [1.0, 0.3], [1.25, 0.46], [1.45, 0.62], [1.7, 0.78], [2.05, 0.92], [2.6, 1.0], [3.4, 1.08], [4.6, 1.25]];
        const NP = PROF.length, grass = rich(st.rough), sandC = C(st.sand), tc = new THREE.Color();
        const bands = ['#6f685f', '#615a52', '#7a7268', '#58524b', '#6a6259', '#544e48'].map(c => C(c)), wet = C('#37332f');
        const P = [], Cc = [], idx = [];
        for (let k = 0; k <= NA; k++) {
          const kk = k % NA, e = edge[kk], r0 = er[kk], top = Math.max(et[kk], lvl + 0.25), drop = top - (lvl - 0.9);
          for (let m = 0; m < NP; m++) {
            const [o, v] = PROF[m], strata = m > 1 && m < NP - 2 ? 0.22 * (hash(Math.floor(kk / 3) + m * 17, m) - 0.35) : 0;
            const r = r0 + o * (0.8 + 0.4 * hash(kk * 0.37, 2.2)) + strata, y = top + 0.04 - drop * v;
            P.push(gx + e.ca * r, y, -(gd + e.sa * r));
            if (m < 2) tc.copy(e.lip === 'sand' ? sandC : grass);
            else if (y < lvl + 0.45) tc.copy(wet);
            else tc.copy(bands[(m + Math.floor(hash(Math.floor(kk / 5), m) * 2)) % bands.length]).offsetHSL(0, 0, (hash(kk, m * 3) - 0.5) * 0.05);
            if (m === 2) tc.lerp(grass, 0.35);   // the grass thins out over the shoulder
            Cc.push(tc.r, tc.g, tc.b);
          }
        }
        for (let k = 0; k < NA; k++) for (let m = 0; m < NP - 1; m++) { const a = k * NP + m, b1 = a + 1, c3 = a + NP, d3 = c3 + 1; idx.push(a, b1, c3, b1, d3, c3); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(idx); g.computeVertexNormals();
        const m = new THREE.Mesh(g, toon(0xffffff, 0, { flat: false, mat: { vertexColors: true, side: THREE.DoubleSide } })); m.receiveShadow = true; holeGroup.add(m);
      }
    }
    for (const c of H.creeks) {
      const lvlFn = (x, d) => hgt(x, d);
      const m = ribbon(c.line, c.w * 1.3, 0, waterMat, 2);
      // the water runs along the bed, 0.6 m above the bottom of the channel at each point, so it fills the
      // creek's width and follows a sloping hole (one flat level hid it under the higher bank); the ribbon's
      // edges sit under the banks, so the shore is where the water meets the ground
      const p = m.geometry.attributes.position, rows = (p.count - 20) / 5; // 5 across per point, then two round ends of 10
      for (let i = 0; i < p.count; i++) {
        const row = Math.floor(i / 5), own = lvlFn(p.getX(i), -p.getZ(i));
        // the water lies just over its own bed and banks out to its smooth edge (one level for the whole width cut
        // into the ground's triangles, a saw-tooth edge, or stood up through a lower stretch of bank as teeth)
        if (row < rows) { const ci = row * 5 + 2, col = i % 5, lv = lvlFn(p.getX(ci), -p.getZ(ci)) + 0.6; p.setY(i, col === 0 || col === 4 ? own + 0.05 : Math.max(Math.min(lv, own + 0.3), own + 0.05)); }
        else p.setY(i, own - 0.15);
      }
      p.needsUpdate = true;
      // a small wooden footbridge where the walk from tee to green crosses, just off the fairway
      if (c.bridge && H.project) {
        let best = null;
        for (let k = 0; k < c.line.length - 1; k++) for (let u = 0; u <= 1; u += 0.1) {
          const x = c.line[k][0] + (c.line[k + 1][0] - c.line[k][0]) * u, d = c.line[k][1] + (c.line[k + 1][1] - c.line[k][1]) * u;
          const pr = H.project(x, d), want = (H.fwHalf ? H.fwHalf(pr.s) : 15) + 5;
          const e = Math.abs(pr.l - want);
          if (!best || e < best.e) best = { e, x, d, tx: c.line[k + 1][0] - c.line[k][0], td: c.line[k + 1][1] - c.line[k][1] };
        }
        if (best) {
          // local z of the deck along the creek's normal (world z is -d)
          const ang = Math.atan2(best.td, best.tx);
          const wood = toon('#9b7b58'), dark = toon('#5e4632');
          const g = new THREE.Group(), L = c.w + 4;
          if (course && course.style === 'links') {
            // on a links (the Swilcan Bridge at St Andrews): a little humped stone bridge on one low arch, with a
            // low parapet each side, weathered sandstone, darker and mossy toward the water
            const Lb = c.w + 8, N = 20, yTop = zz => 0.3 + 1.25 * Math.cos(Math.PI * zz / Lb), ar = Math.min(c.w * 0.4, 2.2);
            const band = (lo, hi, holeR) => {
              const sh = new THREE.Shape();
              for (let k = 0; k <= N; k++) { const zz = -Lb / 2 + k / N * Lb; k ? sh.lineTo(zz, hi(zz)) : sh.moveTo(zz, hi(zz)); }
              for (let k = N; k >= 0; k--) { const zz = -Lb / 2 + k / N * Lb; sh.lineTo(zz, lo(zz)); }
              if (holeR) { const hp = new THREE.Path(); hp.absarc(0, -1.3, holeR, 0, Math.PI, false); hp.closePath(); sh.holes.push(hp); }
              return sh;
            };
            const stone = (geo, base) => {
              const pa = geo.attributes.position, ca = new Float32Array(pa.count * 3), cc0 = new THREE.Color();
              for (let t = 0; t < pa.count; t++) {
                const x = pa.getX(t), y = pa.getY(t), zz = pa.getZ(t), row = Math.floor(y / 0.38);
                cc0.set(base).offsetHSL(0.01 * (hash(row, 3) - 0.5), 0, (hash(Math.floor((zz + x) / 0.7 + row * 0.5), row) - 0.5) * 0.26).lerp(C('#4f5a44'), Math.max(0, 0.2 - y) * 0.45);
                ca.set([cc0.r, cc0.g, cc0.b], t * 3);
              }
              geo.setAttribute('color', new THREE.BufferAttribute(ca, 3)); return geo;
            };
            const ext = (sh, depth, off) => { const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 18 }); geo.translate(0, 0, off); geo.rotateY(Math.PI / 2); return geo; };
            const smat = toon(0xffffff, 0, { mat: { vertexColors: true } });
            g.add(new THREE.Mesh(stone(ext(band(() => -1.3, yTop, ar), 2.6, -1.3), '#8e8676'), smat));   // the arched span
            for (const sd of [-1.3, 0.95]) g.add(new THREE.Mesh(stone(ext(band(zz => yTop(zz) - 0.02, zz => yTop(zz) + 0.6, 0), 0.35, sd), '#857c6c'), smat));   // a low parapet each side
            const nx2 = Math.sin(ang), nd2 = Math.cos(ang), bank2 = Math.max(hgt(best.x + nx2 * Lb / 2, best.d - nd2 * Lb / 2), hgt(best.x - nx2 * Lb / 2, best.d + nd2 * Lb / 2));
            g.position.set(best.x, bank2 - 0.12, -best.d); g.rotation.y = ang; g.name = "bridge";
            g.traverse(o => { if (o.isMesh) { o.castShadow = quality >= 1; o.receiveShadow = true; } });
            holeGroup.add(g);
          } else {
          const deck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, L), wood); deck.position.y = 0.32; g.add(deck);
          for (const sx of [-1.05, 1.05]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, L), dark); rail.position.set(sx, 1.0, 0); g.add(rail);
            for (const sz of [-L / 2 + 0.2, 0, L / 2 - 0.2]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 0.12), dark); post.position.set(sx, 0.62, sz); g.add(post); }
          }
          // sit on the banks, above the water: the higher of the two ends
          const nx = Math.sin(ang), nd = Math.cos(ang), bank = Math.max(hgt(best.x + nx * L / 2, best.d - nd * L / 2), hgt(best.x - nx * L / 2, best.d + nd * L / 2));
          g.position.set(best.x, bank - 0.2, -best.d);
          // the deck runs across the creek
          g.rotation.y = ang;
          g.traverse(o => { if (o.isMesh) { o.castShadow = quality >= 1; } });
          holeGroup.add(g);
          }
        }
      }
    }
    // A sandy beach's edge with the sea: the flat sea cut the ground's big triangles in a row of pale teeth. A soft
    // band laid over the ground hides that cut: clear shallow water fading out to sea, a thin wash of foam at the edge,
    // then darker wet sand fading up the beach. At low tide the wet sand is wide, rippled, with a few pools left in it.
    const washMat = toon(0xffffff, K.plain, { flat: false, mat: { vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 } });
    function beachWash(z) {
      const tOut = H.tideOut ? H.tideOut(z) : 0, low = Math.max(0, tOut), wet = 1.8 + Math.min(low, 9) * 1.2;   // (on the Fundy's wide flats the rest is painted as mud)
      const sandC = C(st.mud || st.sand || '#d8c8a0'), wetC = sandC.clone().multiplyScalar(0.72).lerp(C('#6f6650'), 0.18), seaC = C('#bfe9df').lerp(C(st.water), 0.25), foamC = C('#f4f8f4');
      // across the band (metres seaward of the water's edge, + out to sea)
      const U = [3.2, 1.8, 0.9, 0.35, 0]; for (let u = -0.35; u > -wet - 0.01; u -= 0.45) U.push(+u.toFixed(2)); U.push(-wet - 0.4);
      const P = [], Cc = [], idx = []; let rows = 0; const R = U.length;
      const pools = [];
      for (let sv = z.s0 + 2; sv <= Math.min(z.s1, H.total + 60) - 2; sv += 1.5) {
        const e = H.shore(z, sv); if (!e) continue;
        const a = alongLine(H.line, sv), nxv = a.hd * z.side, ndv = -a.hx * z.side, lvl = seaAt(H.sideLevel(z, sv));
        if (lvl == null) continue;
        // where the sea meets the ground: the first point out from the beach that is under the water
        let w0 = e.a + 2;
        // (where this stretch's beach lies out in another stretch of sea, as the coast does across a bay, it has no
        // edge of its own: that row is left clear, or its foam drew lines across the open water)
        const under = H.seaLevel != null && H.surface(a.x + nxv * (e.a - 2), a.d + ndv * (e.a - 2)) === 'water';
        for (let l = e.a - 6; l < e.a + 12; l += 0.25) { const x = a.x + nxv * l, d = a.d + ndv * l; if (Math.max(hgt(x, d), groundY(x, d)) < lvl) { w0 = l - 0.12; break; } }
        for (const u of U) {
          const l = w0 + u, x = a.x + nxv * l, d = a.d + ndv * l, gy = Math.max(hgt(x, d), groundY(x, d));
          const y = gy > lvl ? gy + 0.06 + 0.1 * Math.min(1, -u / 1.5) : lvl + 0.05;   // (lifted a little more up the beach, so it never dips under a fold in the ground)
          let c, al;
          if (u > 0.3) { c = seaC; al = 0.5 * (1 - (u - 0.3) / 2.9); }
          else if (u > -0.4) { c = foamC; al = 0.55 + 0.25 * Math.sin(sv * 0.41 + Math.sin(sv * 0.13) * 2); }
          else {
            const k = (-u - 0.4) / Math.max(0.5, wet - 0.4);   // 0 at the edge, 1 up the beach
            c = tmpW.copy(wetC);
            // ripples in the sand the tide left, and the line of the last wave a little darker
            if (low) c.multiplyScalar(1 - 0.07 * Math.max(0, Math.sin(-u * 4.2 + Math.sin(sv * 0.19) * 1.5)) * Math.min(1, k * 3));
            al = (u <= -wet - 0.3 ? 0 : 0.7 * (1 - k * k));
          }
          P.push(x, y, -d); Cc.push(c.r, c.g, c.b, under ? 0 : Math.max(0, al));
        }
        // a few pools left in the wet sand at low tide
        if (low && !under && hash(sv * 0.21, z.ph + 3.3) > 0.86) { const l = w0 - 1.2 - (wet - 2.2) * (0.25 + 0.5 * hash(sv, 7.1)); pools.push({ x: a.x + nxv * l, d: a.d + ndv * l, r: 0.8 + 1.6 * hash(sv, 2.2), ang: Math.atan2(ndv, nxv) }); }
        rows++;
      }
      for (let k = 0; k < rows - 1; k++) for (let r = 0; r < R - 1; r++) { const a2 = k * R + r, b2 = (k + 1) * R + r; idx.push(a2, b2, a2 + 1, a2 + 1, b2, b2 + 1); }
      if (rows > 1) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 4)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx);
        const mw = new THREE.Mesh(g, washMat); mw.renderOrder = 2; holeGroup.add(mw);
      }
      // each pool: a still patch of shallow water with a soft rim, stretched along the shore
      for (const pl of pools) {
        const NA = 18, Pp = [pl.x, Math.max(hgt(pl.x, pl.d), groundY(pl.x, pl.d)) + 0.07, -pl.d], Cp = [seaC.r * 0.9, seaC.g * 0.95, seaC.b, 0.7], ip = [];
        for (let k = 0; k < NA; k++) { const t = k / NA * Math.PI * 2, rr = pl.r * (1 + 0.18 * Math.sin(3 * t + pl.r)), ca = Math.cos(pl.ang), sa = Math.sin(pl.ang);
          const ux = Math.cos(t) * rr * 0.55, uy = Math.sin(t) * rr * 1.5, x = pl.x + ux * ca - uy * sa, d = pl.d + ux * sa + uy * ca;
          Pp.push(x, Math.max(hgt(x, d), groundY(x, d)) + 0.07, -d); Cp.push(seaC.r, seaC.g, seaC.b, 0); ip.push(0, 1 + k, 1 + (k + 1) % NA); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Pp, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cp, 4)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(Pp.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ip);
        const mp = new THREE.Mesh(g, washMat); mp.renderOrder = 3; holeGroup.add(mp);
      }
    }
    const tmpW = new THREE.Color();
    let oceanLvl = Infinity;
    const rugged = z => z.kind === 'ocean' && z.cliff >= 10 && !!st.cliffs;
    // the sea, on a hole whose sea has one level (course.js H.seaLevel): one sheet drawn from a grid near the shore,
    // each corner asking the same question the ball does (is it past the shore of any stretch of sea?), so the water
    // ends exactly where play's water does and can't fold over itself where the hole bends toward the sea (Andrew,
    // Dec 29: streaks across the bay on Skull Cove's Low Tide). Further out the open sea is the big sheet underneath.
    const seaGrid = H.seaLevel != null && H.sides.some(z => z.kind === 'ocean');
    if (seaGrid) {
      const lv = H.seaLevel, oz = H.sides.filter(z => z.kind === 'ocean'), cs = quality >= 2 ? 2.5 : quality >= 1 ? 3.2 : 4.2, BAND = 34;
      oceanLvl = lv;
      // how far past the shore a spot is, for the stretch of sea it is deepest in (negative on land)
      const past = (x, d) => { const pr = H.project(x, d); let w = -Infinity; for (const z of oz) { if (pr.s < z.s0 || pr.s > z.s1) continue; const e = H.shore(z, pr.s); if (e) w = Math.max(w, pr.l * z.side - e.a); } return w; };
      const X0 = b.x0 - 40, X1 = b.x1 + 40, D0 = b.d0 - 40, D1 = b.d1 + 40, nx = Math.ceil((X1 - X0) / cs), nd = Math.ceil((D1 - D0) / cs), W = nx + 1;
      const pw = new Float32Array(W * (nd + 1));
      for (let j = 0; j <= nd; j++) for (let i = 0; i <= nx; i++) pw[j * W + i] = past(X0 + i * cs, D0 + j * cs);
      let barDry = null;
      if (H.bars && H.bars.length && H.barOut && H.barOut()) { barDry = new Uint8Array(W * (nd + 1)); for (let j = 0; j <= nd; j++) for (let i = 0; i <= nx; i++) if (H.barK(X0 + i * cs, D0 + j * cs) < 0.85) barDry[j * W + i] = 1; }
      const Q = [], qi = [], vid = new Int32Array(W * (nd + 1)).fill(-1), Cs = [];
      for (let j = 0; j < nd; j++) for (let i = 0; i < nx; i++) {
        const c = [j * W + i, j * W + i + 1, (j + 1) * W + i, (j + 1) * W + i + 1];
        // cells with water in them, out to a band past the shore (beyond it the big sheet shows the same sea)
        if (!c.some(v => pw[v] > -1) || c.every(v => pw[v] > BAND)) continue;
        // (a sand bar bared by the tide has no water drawn over it, so the two can't flicker through each other)
        if (barDry && c.every(v => barDry[v])) continue;
        const ids = c.map(v => {
          if (vid[v] < 0) {
            const x = X0 + (v % W) * cs, d = D0 + Math.floor(v / W) * cs, w = pw[v];
            let y = lv; if (w <= -1) y = Math.min(lv - 0.8, groundY(x, d) - 0.4);   // past the shore it tips down under the bank, so it stops at the shore
            vid[v] = Q.length / 3; Q.push(x, y, -d);
            const inside = Math.max(0, w); Cs.push(1, 1, 1, 0.5 * Math.max(0, Math.min(1, 1 - inside / 9)) * (inside > 0.5 ? 1 : Math.max(0, inside / 0.5)));
          }
          return vid[v];
        });
        qi.push(ids[0], ids[2], ids[1], ids[1], ids[2], ids[3]);
      }
      if (qi.length) {
        const gw = new THREE.BufferGeometry(); gw.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); gw.setIndex(qi); gw.computeVertexNormals();
        { const nm = gw.attributes.normal; let sy = 0; for (let k = 0; k < nm.count; k++) sy += nm.getY(k); if (sy < 0) { for (let k = 0; k < qi.length; k += 3) { const t = qi[k + 1]; qi[k + 1] = qi[k + 2]; qi[k + 2] = t; } gw.setIndex(qi); gw.computeVertexNormals(); } }
        holeGroup.add(new THREE.Mesh(gw, waterMat));
        // the pale shallows along the shore, from the same grid
        const S2 = Q.slice(); for (let k = 1; k < S2.length; k += 3) S2[k] += 0.03;
        const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.Float32BufferAttribute(S2, 3)); gs.setAttribute('color', new THREE.Float32BufferAttribute(Cs, 4)); gs.setIndex(qi.slice());
        const ms = new THREE.Mesh(gs, shallowMat); ms.renderOrder = 1; holeGroup.add(ms);
      }
    }
    for (const z of H.sides) {
      if (z.kind !== 'water' && z.kind !== 'ocean') continue;
      if (seaGrid && z.kind === 'ocean') { if (z.beach && !rugged(z)) beachWash(z); continue; }
      // the water follows its shore: a lake with rounded ends, or the sea out to the horizon
      const P = [], idx = [];
      const steps = Math.max(2, Math.ceil((z.s1 - z.s0) / 3));
      let n = 0; const SO = [], SI = [], SY = [];
      for (let k = 0; k <= steps; k++) {
        const s = Math.min(H.total + 20, z.s0 + (z.s1 - z.s0) * k / steps);
        const e = H.shore(z, s); if (!e) continue;
        const a = alongLine(H.line, s);
        const nxv = a.hd * z.side, ndv = -a.hx * z.side;
        const na = e.a - 1.5, nb = Math.min(e.b + 1.5, z.kind === 'ocean' ? 900 : 400);
        const x0 = a.x + nxv * na, d0 = a.d + ndv * na, x1 = a.x + nxv * nb, d1 = a.d + ndv * nb;
        const lvl = z.kind === 'ocean' ? seaAt(H.sideLevel(z, s)) : H.sideLevel(z, s);   // (course.js: under a rugged cliff it reads the ground behind the broken edge)
        P.push(x0, lvl, -d0, x1, lvl, -d1); n++; if (z.kind === 'ocean') oceanLvl = Math.min(oceanLvl, lvl);   // a lake beside the hole sets no sea level
        if (z.kind === 'water') { const sa = e.a - 0.5, sb = e.a + 10; SO.push([a.x + nxv * sa, a.d + ndv * sa]); SI.push([a.x + nxv * sb, a.d + ndv * sb]); SY.push(lvl + 0.03); }
      }
      if (SO.length > 1 && z.kind !== 'water') shallows(SO, SI, k => SY[k]);
      for (let k = 0; k < n - 1; k++) { const a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      if (n < 2) continue;
      if (z.kind === 'water') {
        // a lake is drawn from a grid over its basin rather than as a strip along the hole: at a dogleg the
        // strip folded over itself on the inside of the corner (a pale seam and doubled water). Each grid
        // corner asks the same question the ball does (which side of the shore is it?), so what you see is
        // where the ball splashes; edges tuck under the banks.
        let x0 = Infinity, x1 = -Infinity, d0 = Infinity, d1 = -Infinity;
        for (let k = 0; k < P.length; k += 3) { x0 = Math.min(x0, P[k]); x1 = Math.max(x1, P[k]); d0 = Math.min(d0, -P[k + 2]); d1 = Math.max(d1, -P[k + 2]); }
        const cs = 2, nx = Math.ceil((x1 - x0) / cs) + 1, nd = Math.ceil((d1 - d0) / cs) + 1;
        const lvlAt = new Map(), Q = [], qi = [], vid = new Int32Array((nx + 1) * (nd + 1)).fill(-1), ok = new Uint8Array((nx + 1) * (nd + 1));
        const levelFor = sv => { const key = Math.round(sv); if (lvlAt.has(key)) return lvlAt.get(key); const v = H.sideLevel(z, key); lvlAt.set(key, v); return v; };
        for (let j = 0; j <= nd; j++) for (let i = 0; i <= nx; i++) {
          const x = x0 + i * cs, d = d0 + j * cs, pr = H.project(x, d), l = pr.l * z.side;
          if (pr.s < z.s0 - 4 || pr.s > z.s1 + 4) continue;
          const e = H.shore(z, Math.max(z.s0, Math.min(z.s1, pr.s)));
          ok[j * (nx + 1) + i] = e && l > e.a - 1 && l < e.b + 1 ? 1 : 0;
        }
        let lo = Infinity;
        for (let j = 0; j < nd; j++) for (let i = 0; i < nx; i++) {
          const c = [j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1];
          if (!c.some(v => ok[v])) continue;
          const ids = c.map(v => {
            if (vid[v] < 0) {
              const ii = v % (nx + 1), jj = Math.floor(v / (nx + 1)), x = x0 + ii * cs, d = d0 + jj * cs;
              const lv = levelFor(H.project(x, d).s); let y = lv == null ? (lo < Infinity ? lo : hgt(x, d) - 1) : lv; lo = Math.min(lo, y);
              if (!ok[v]) y = Math.min(y - 0.8, groundY(x, d) - 0.4);   // a corner past the shore tips the water down under the bank, so it stops at the shore
              vid[v] = Q.length / 3; Q.push(x, y, -d);
            }
            return vid[v];
          });
          qi.push(ids[0], ids[2], ids[1], ids[1], ids[2], ids[3]);
        }
        const gw = new THREE.BufferGeometry(); gw.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); gw.setIndex(qi); gw.computeVertexNormals();
        { const nm = gw.attributes.normal; let sy = 0; for (let k = 0; k < nm.count; k++) sy += nm.getY(k); if (sy < 0) { for (let k = 0; k < qi.length; k += 3) { const t = qi[k + 1]; qi[k + 1] = qi[k + 2]; qi[k + 2] = t; } gw.setIndex(qi); gw.computeVertexNormals(); } }
        holeGroup.add(new THREE.Mesh(gw, waterMat));
        // the pale shallows along its shore, from the same grid
        {
          const S2 = Q.slice(), Cs = [];
          for (let k = 0; k < S2.length; k += 3) {
            const x = S2[k], d = -S2[k + 2], pr = H.project(x, d), l = pr.l * z.side, e = H.shore(z, Math.max(z.s0, Math.min(z.s1, pr.s)));
            const inside = e ? Math.min(l - e.a, e.b - l) - Math.max(0, z.s0 - pr.s, pr.s - z.s1) : -1;
            S2[k + 1] += 0.03; Cs.push(1, 1, 1, 0.5 * Math.max(0, Math.min(1, 1 - inside / 9)) * (inside > 0.5 ? 1 : Math.max(0, inside / 0.5)));
          }
          const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.Float32BufferAttribute(S2, 3)); gs.setAttribute('color', new THREE.Float32BufferAttribute(Cs, 4)); gs.setIndex(qi.slice());
          const ms = new THREE.Mesh(gs, shallowMat); ms.renderOrder = 1; holeGroup.add(ms);
        }
        // a clean bank all the way round, along the same shore the ball splashes at, laid on the ground as drawn:
        // the water meets the grass on a smooth curve instead of along the ground's triangles
        {
          const ring = [], st2 = 1.5, L0 = z.s0 + 0.05, L1 = z.s1 - 0.05;
          const pt = (sv, l) => { const a = alongLine(H.line, sv); return [a.x + a.hd * z.side * l, a.d - a.hx * z.side * l]; };
          for (let sv = L0; sv <= L1; sv += st2) { const e = H.shore(z, sv); if (e) ring.push([...pt(sv, e.a), H.sideLevel(z, sv)]); }
          for (let sv = L1; sv >= L0; sv -= st2) { const e = H.shore(z, sv); if (e) ring.push([...pt(sv, e.b), H.sideLevel(z, sv)]); }
          if (ring.length > 8) {
            let area = 0; for (let k = 0; k < ring.length; k++) { const p1 = ring[k], p2 = ring[(k + 1) % ring.length]; area += p1[0] * p2[1] - p2[0] * p1[1]; }
            const sg = area > 0 ? 1 : -1, P2 = [], ix = [], R = 4, IN = 2.2, OUT = 1.8, n = ring.length;
            for (let k = 0; k < n; k++) {
              const pa = ring[(k + n - 1) % n], pb = ring[(k + 1) % n]; let tx = pb[0] - pa[0], td = pb[1] - pa[1]; const tl = Math.hypot(tx, td) || 1; tx /= tl; td /= tl;
              const ox = td * sg, od = -tx * sg;   // outward, onto the land
              // the water's edge is exactly the shore: under water on the inside, just above it on the outside
              const lv = ring[k][2];
              for (let r = 0; r <= R; r++) {
                const o = -IN + (IN + OUT) * r / R, x = ring[k][0] + ox * o, d = ring[k][1] + od * o; let y = Math.max(hgt(x, d), groundY(x, d)) + 0.05;
                if (lv != null) y = o < 0 ? Math.min(y, lv + 0.15 * o) : Math.max(y, lv + 0.05 + 0.05 * o);
                P2.push(x, y, -d);
              }
            }
            for (let k = 0; k < n; k++) for (let r = 0; r < R; r++) { const a = k * (R + 1) + r, b2 = ((k + 1) % n) * (R + 1) + r; ix.push(a, b2, a + 1, a + 1, b2, b2 + 1); }
            const gb = new THREE.BufferGeometry(); gb.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); gb.setIndex(ix); gb.computeVertexNormals();
            { const nm = gb.attributes.normal; let sy = 0; for (let k = 0; k < nm.count; k++) sy += nm.getY(k); if (sy < 0) { for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } gb.setIndex(ix); gb.computeVertexNormals(); } }
            const bank = new THREE.Mesh(gb, toon(C(z.kind === 'ocean' && st.mud ? st.mud : st.sand).lerp(C(st.rough), z.kind === 'ocean' && st.mud ? 0.1 : 0.35).getStyle(), K.sand, { flat: false, mat: { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } })); bank.receiveShadow = true; holeGroup.add(bank);
          }
        }
        continue;
      }
      // keep the faces pointing up on either side of the hole, so the water is lit like a pond (a strip
      // wound the other way is lit from below: flat and dull)
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setIndex(idx); gg.computeVertexNormals();
      { const nm = gg.attributes.normal; let sy = 0; for (let k = 0; k < nm.count; k++) sy += nm.getY(k); if (sy < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } gg.setIndex(idx); gg.computeVertexNormals(); } }
      const m = new THREE.Mesh(gg, waterMat); holeGroup.add(m);
      if (z.kind === 'ocean' && z.beach && !rugged(z)) beachWash(z);
    }
    // sea cliffs: a wall of layered rock in front of the ground's own drop. Its top follows the ground, which rises,
    // dips and breaks into gullies along the coast (course.js). The face has broken ledges, jutting bands with
    // overhangs beneath, vertical cracks and crisp facets; fallen blocks lie at the foot in the surf, and sea stacks,
    // each one eroded piece of the same rock (some worn through into an arch), stand off the face
    // (on a rocky coast with no sea cliffs, such as Monterey, a lower bank of the same layered rock lines the shore,
    // so a steep drop to the sea reads as broken rock meeting the water, not a saw of big triangles)
    if (isFinite(oceanLvl) && (st.cliffs || st.shoreRock)) for (const z of H.sides) {
      if (z.kind !== 'ocean' || !(z.cliff || (!st.cliffs && (z.drop || 7) >= 4))) continue;
      const CL = st.cliffs || st.shoreRock, strata = CL.strata.map(c => C(c)), ledgeC = C(CL.ledge), wetC = C(CL.wet);
      const sStep = quality >= 2 ? 2.0 : quality >= 1 ? 2.8 : 4.2, NV = quality >= 2 ? 18 : quality >= 1 ? 13 : 9;
      const s0 = Math.max(-60, z.s0 - 20), s1 = Math.min(H.total + 60, z.s1 + 20), cols = [];
      const bot = oceanLvl - 0.6, tc = new THREE.Color();
      const bump = (v, c, w) => 1 - smooth01(Math.abs(v - c) / w);
      const rockAt = (y, k) => tc.copy(strata[((Math.floor((y - bot) / CL.band + 0.25 * hash(k, 1.3)) % strata.length) + strata.length) % strata.length]);
      // the wall follows the coastline itself, round a cove's ends and a headland too: walk along the shore,
      // keep a point every sStep metres of coast, and face each one square to the coast, out over the water
      { const pts = [], m = 40, B = H.box;
        for (let s2 = Math.max(z.s0, -60); s2 <= Math.min(z.s1, H.total + 80); s2 += 0.4) {
          const e = H.shore(z, s2); if (!e) { if (pts.length) break; continue; }
          const a = alongLine(H.line, s2), hx = a.hd * z.side, hd = -a.hx * z.side, x = a.x + hx * e.a, d = a.d + hd * e.a;
          // stop at the edge of the course, and where this bit of coast runs out into another stretch of sea
          const wet = H.sides.some(o => { if (o === z || o.kind !== 'ocean') return false; const pr = H.project(x, d); if (pr.s < o.s0 || pr.s > o.s1) return false; const e2 = H.shore(o, pr.s); return e2 && pr.l * o.side > e2.a + 3; });
          if (wet || x < B.x0 - m || x > B.x1 + m || d < B.d0 - m || d > B.d1 + m) { if (pts.length) break; continue; }
          const q = pts[pts.length - 1];
          if (!q || Math.hypot(x - q.x, d - q.d) >= sStep) pts.push({ x, d, s: s2, hx, hd });
        }
        let arc = 0;
        pts.forEach((p, i) => {
          const A = pts[Math.max(0, i - 1)], Bp = pts[Math.min(pts.length - 1, i + 1)];
          let tx = Bp.x - A.x, td = Bp.d - A.d; const tl = Math.hypot(tx, td) || 1; tx /= tl; td /= tl;
          let nx = td, nd = -tx; if (nx * p.hx + nd * p.hd < 0 && H.surface(p.x + nx * 5, p.d + nd * 5) !== 'water') { nx = -nx; nd = -nd; }
          if (H.surface(p.x + nx * 5, p.d + nd * 5) !== 'water' && H.surface(p.x - nx * 5, p.d - nd * 5) === 'water') { nx = -nx; nd = -nd; }
          if (i) arc += Math.hypot(p.x - pts[i - 1].x, p.d - pts[i - 1].d);
          const ex = p.x - nx * 1.2, ed = p.d - nd * 1.2, top = hgt(p.x - nx * 2.5, p.d - nd * 2.5) + 0.15;
          const lv = Math.max(oceanLvl, H.sideLevel(z, p.s) != null ? H.sideLevel(z, p.s) : oceanLvl);   // the water's own level here
          cols.push({ s: arc, sh: p.s, ex, ed, nx, nd, top, lv, crack: hash(Math.round(arc / sStep), 4.4) < 0.16 });
        });
      }
      if (cols.length < 2) continue;
      const outAt = (c, v, j) => {
        const H0 = c.top - bot;
        const ledges = CL.ledges.reduce((t, L, k) => t + L.out * smooth01((v - (L.at + 0.06 * Math.sin(c.s * 0.07 + k * 2))) / 0.05), 0);
        // two bands of harder rock jut out in places, with an overhang under each
        const juts = 2.6 * Math.max(0, Math.sin(c.s / 17 + 1.3)) * bump(v, 0.4 + 0.05 * Math.sin(c.s * 0.05), 0.08) + 2.0 * Math.max(0, Math.sin(c.s / 13 + 4)) * bump(v, 0.68 + 0.04 * Math.sin(c.s * 0.09), 0.07);
        const crack = c.crack && v > 0.12 && v < 0.95 ? 1.8 : 0;
        const os = CL.outScale || 1;   // (a low rocky shore stands close to its waterline, so it covers no open water)
        return (4.2 * smooth01(v * 3) + 0.08 * H0 * v + juts - crack) * os + ledges + (j > 0 ? (CL.jit != null ? CL.jit : 1.9) * (hash(c.s * 0.31, j * 1.7) - 0.3) : 0) + 1.2 * os * (0.5 + 0.5 * Math.sin(c.s * 0.05 + v * 4)) * v;   // always in front of the ground's own drop
      };
      const P = [], Cc = [], idx = [];
      cols.forEach((c, i) => {
        const H0 = c.top - bot, tx = -c.nd, td = c.nx;
        for (let j = 0; j <= NV; j++) {
          const v = j / NV, inner = j > 0 && j < NV;
          const y = c.top - H0 * v + (inner ? (hash(c.s, j * 3.1) - 0.5) * 0.6 * H0 / NV : 0);
          const out = outAt(c, v, j), sl = inner ? (hash(c.s * 1.7, j) - 0.5) * 0.55 * sStep : 0;
          P.push(c.ex + c.nx * out + tx * sl, y, -(c.ed + c.nd * out + td * sl));
          rockAt(y, i * 31 + j).offsetHSL(0, 0, (hash(c.s * 0.7, y * 1.3) - 0.5) * 0.1);
          if (v < 0.04) tc.lerp(ledgeC, 0.85);
          if (y - bot < 1.6) tc.lerp(wetC, 0.75);
          if (c.crack && v > 0.12 && v < 0.95) tc.multiplyScalar(0.62);
          Cc.push(tc.r, tc.g, tc.b);
        }
      });
      for (let i = 0; i < cols.length - 1; i++) for (let j = 0; j < NV; j++) { const a0 = i * (NV + 1) + j, b0 = a0 + NV + 1; idx.push(a0, a0 + 1, b0, b0, a0 + 1, b0 + 1); }
      let wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); wg.setIndex(idx);
      wg = wg.toNonIndexed(); wg.computeVertexNormals();
      const facets = g => {
        // crisp facets: one colour per face; grass on the faces that look up, shadow under the overhangs
        const pa = g.attributes.position, na = g.attributes.normal, ca = g.attributes.color;
        for (let k = 0; k < pa.count; k += 3) {
          let r = 0, gg2 = 0, b2 = 0; for (let q2 = 0; q2 < 3; q2++) { r += ca.getX(k + q2); gg2 += ca.getY(k + q2); b2 += ca.getZ(k + q2); }
          tc.setRGB(r / 3, gg2 / 3, b2 / 3);
          const ny = (na.getY(k) + na.getY(k + 1) + na.getY(k + 2)) / 3, yy = (pa.getY(k) + pa.getY(k + 1) + pa.getY(k + 2)) / 3;
          const px = (pa.getX(k) + pa.getX(k + 1) + pa.getX(k + 2)) / 3, pz = (pa.getZ(k) + pa.getZ(k + 1) + pa.getZ(k + 2)) / 3;
          if (ny > 0.62 && yy - bot > 2.5 && (!CL.grassTop || yy > hgt(px, -pz) - 0.9)) tc.lerp(ledgeC, 0.8); else if (ny < -0.2) tc.multiplyScalar(0.62);
          if (CL.grassTop && yy < oceanLvl + 1.1) tc.lerp(wetC, 0.7 * (1 - Math.max(0, yy - oceanLvl) / 1.1));   // dark and wet at the waterline
          for (let q2 = 0; q2 < 3; q2++) ca.setXYZ(k + q2, tc.r, tc.g, tc.b);
        }
      };
      facets(wg);
      const rockMat = toon(0xffffff, 0, { flat: !CL.smooth, mat: { vertexColors: true, side: THREE.DoubleSide } });
      const wall = new THREE.Mesh(wg, rockMat); wall.receiveShadow = true; wall.castShadow = quality >= 2; holeGroup.add(wall);
      // a noisy lump of rock (a fallen block, or part of a stack): positions, coloured by height, faceted
      const parts = [];
      const lump = (g, x, y, z2, coloured) => { const g1 = g.index ? g.toNonIndexed() : g; g1.translate(x, y, z2); const pa = g1.attributes.position, cA = new Float32Array(pa.count * 3);
        for (let t = 0; t < pa.count; t++) { coloured(pa.getY(t), t); cA.set([tc.r, tc.g, tc.b], t * 3); } g1.setAttribute('color', new THREE.BufferAttribute(cA, 3)); parts.push(g1); };
      // fallen blocks at the foot, half in the surf
      cols.forEach((c, i) => {
        if (hash(c.s * 0.37, 6.1) > (quality >= 1 ? 0.4 : 0.22) * (CL.blocks != null ? CL.blocks : 1)) return;
        const o = outAt(c, 1, 0), n = 1 + Math.floor(hash(c.s, 8.8) * 2.2);
        for (let k = 0; k < n; k++) {
          const r = 1.1 + 2.2 * Math.pow(hash(c.s + k, 2.7), 1.5), w = o - 0.5 + 5 * hash(c.s * 1.3, k + 0.5), sl = (hash(k, c.s) - 0.5) * sStep * 2;
          const g = CL.smooth ? new THREE.IcosahedronGeometry(r * 0.7, 1) : new THREE.DodecahedronGeometry(r, 0); g.scale(1.1 + 0.4 * hash(k, 1), 0.7 + 0.4 * hash(c.s, k), 1); g.rotateY(hash(c.s, k * 2) * 6); g.rotateX((hash(k, c.s * 3) - 0.5) * 0.8);
          lump(g, c.ex + c.nx * w - c.nd * sl, c.lv - 0.2 + r * (hash(c.s, k + 9) - 0.6), -(c.ed + c.nd * w + c.nx * sl), y => { rockAt(y, i + k).offsetHSL(0, 0, -0.04); if (y < c.lv + 0.8) tc.lerp(wetC, 0.7); });
        }
      });
      // surf along the foot, and sea stacks a little way out
      const SO2 = [], SI2 = [], stacks = [];
      cols.forEach(c => { const o = outAt(c, 1, 0) + 1.4; SO2.push([c.ex + c.nx * (o - 1), c.ed + c.nd * (o - 1)]); SI2.push([c.ex + c.nx * (o + 4.5 + 2 * hash(c.s, 1.9)), c.ed + c.nd * (o + 4.5 + 2 * hash(c.s, 1.9))]);
        if (hash(c.s * 0.13, 7.7) < CL.stacks * sStep / 30) { const w = o + 8 + 22 * hash(c.s, 3.1); stacks.push({ x: c.ex + c.nx * w, d: c.ed + c.nd * w, tx: -c.nd, td: c.nx, h: (c.top - bot) * (0.5 + 0.55 * hash(c.s, 5.3)), r: 2.6 + 3 * hash(c.s, 9.1), arch: hash(c.s, 2.9) < 0.3, seed: c.s, lv: c.lv }); } });
      foamRing(SO2, SI2, k => cols[k].lv + 0.08);
      // a hole can ask for a sea arch at a set place (Kettle Cove: below the green)
      // and for sea stacks at set places, where they frame the view from the tee
      if (z.stacks && cols.length) z.stacks.forEach((at, i) => { const c = cols.reduce((b2, q) => Math.abs(q.sh - at) < Math.abs(b2.sh - at) ? q : b2, cols[0]); const w = outAt(c, 1, 0) + 14 + 10 * hash(i, 4.4); stacks.push({ x: c.ex + c.nx * w, d: c.ed + c.nd * w, tx: -c.nd, td: c.nx, h: (c.top - bot) * (0.75 + 0.2 * hash(i, 6.1)), r: 3.4 + 1.6 * hash(i, 8.3), arch: false, seed: c.s + i * 7.1, lv: c.lv }); });
      if (z.arch != null && cols.length) { const c = cols.reduce((b2, q) => Math.abs(q.sh - z.arch) < Math.abs(b2.sh - z.arch) ? q : b2, cols[0]); const w = outAt(c, 1, 0) + 1.4 + 12; stacks.push({ x: c.ex + c.nx * w, d: c.ed + c.nd * w, tx: -c.nd, td: c.nx, h: (c.top - bot) * 0.85, r: 4.2, arch: true, seed: c.s + 0.5, lv: c.lv }); }
      // one eroded column of rock: narrower toward the top, lumpy all round, worn in at the waterline, leaning a little
      // (wl: the water's height above the column's foot; below it the rock flares out into the sea bed)
      const column = (h, r, seed, lean, wl) => {
        const NS = Math.max(4, Math.round(h / 2.2)), RS = 9, g = new THREE.CylinderGeometry(1, 1, 1, RS, NS, false); g.translate(0, 0.5, 0);
        const pa = g.attributes.position, nv = Math.min(0.5, (wl + 0.5 + 0.8 * hash(seed, 1.1)) / h), wv = wl / h;   // the notch the waves wear, just above the water
        for (let t = 0; t < pa.count; t++) {
          const x = pa.getX(t), y = pa.getY(t), z2 = pa.getZ(t), ang = Math.atan2(z2, x), ai = ((Math.round(ang / (Math.PI * 2) * RS) % RS) + RS) % RS, vi = Math.round(y * NS);
          const rf = r * (1 - 0.32 * y) * (0.7 + 0.55 * hash(ai + seed * 0.37, vi * 1.3 + seed)) * (1 - 0.16 * Math.exp(-(((y - nv) / 0.06) ** 2))) * (1 + 0.35 * Math.max(0, (wv - y) / wv));
          pa.setXYZ(t, x * rf + lean * y * h + (hash(vi, seed) - 0.5) * r * 0.25, y * h + (vi > 0 && vi < NS ? (hash(ai, vi + seed) - 0.5) * h / NS * 0.5 : 0), z2 * rf + (hash(seed, vi) - 0.5) * r * 0.25);
        }
        return g;
      };
      const stackColour = (top, k, wl) => (y, t) => { rockAt(y, k + t * 0.01); if (y > top - 0.5) tc.lerp(ledgeC, 0.8); else if (y < wl + 1.2) tc.lerp(wetC, 0.75); };
      const legs = [];
      for (const k of stacks) {
        const lean = (hash(k.x, 2.2) - 0.5) * 0.35, foot = k.lv - 4;   // each stack stands in the water beside it, its foot well under the surface
        if (k.arch) {
          // worn through: two legs and the rock bridging them
          const gap = k.r * 1.3, h = k.h * 0.8;
          for (const sgn of [-1, 1]) { const hh = h * (0.92 + 0.12 * hash(sgn, k.seed)); lump(column(bot + hh - foot, k.r * 0.8, k.seed + sgn * 3, lean * 0.4, 4), k.x + k.tx * gap * sgn, foot, -(k.d + k.td * gap * sgn), stackColour(bot + hh, k.seed, k.lv)); legs.push([k.x + k.tx * gap * sgn, k.d + k.td * gap * sgn, k.r * 0.8]); }
          const span = new THREE.BoxGeometry(gap * 2 + k.r * 1.2, h * 0.22, k.r * 1.1, 6, 2, 2), pa = span.attributes.position;
          for (let t = 0; t < pa.count; t++) { const ux = pa.getX(t) / (gap + k.r * 0.6); pa.setXYZ(t, pa.getX(t) * (1 + (hash(t, k.seed) - 0.5) * 0.12), pa.getY(t) * (1 + 0.8 * ux * ux) + h * 0.06 * ux * ux + (hash(pa.getX(t) * 3, k.seed) - 0.5) * h * 0.08, pa.getZ(t) * (0.75 + 0.4 * hash(pa.getX(t), pa.getY(t) + k.seed))); }   // thinner over the middle of the arch
          span.rotateY(Math.atan2(k.td, k.tx));
          lump(span, k.x + lean * 0.4 * h * 0.85, bot + h * 0.82, -k.d, stackColour(bot + h * 0.97, k.seed, k.lv));
        } else { lump(column(bot + k.h - foot, k.r, k.seed, lean, 4), k.x, foot, -k.d, stackColour(bot + k.h, k.seed, k.lv)); legs.push([k.x, k.d, k.r]); }
        // surf round the foot of each leg
        for (const [lx, ld, lr] of legs.splice(0)) { const ring = [], ri = []; for (let t = 0; t <= 24; t++) { const a2 = t / 24 * Math.PI * 2; ring.push([lx + Math.cos(a2) * (lr * 1.2), ld + Math.sin(a2) * (lr * 1.2)]); ri.push([lx + Math.cos(a2) * (lr * 1.2 + 4), ld + Math.sin(a2) * (lr * 1.2 + 4)]); } foamRing(ring, ri, k.lv + 0.1); }
      }
      if (parts.length) {
        let n = 0; for (const g of parts) n += g.attributes.position.count;
        const PP = new Float32Array(n * 3), CC = new Float32Array(n * 3); let o2 = 0;
        for (const g of parts) { PP.set(g.attributes.position.array, o2 * 3); CC.set(g.attributes.color.array, o2 * 3); o2 += g.attributes.position.count; }
        const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(PP, 3)); sg.setAttribute('color', new THREE.BufferAttribute(CC, 3)); sg.computeVertexNormals(); facets(sg);
        const sm = new THREE.Mesh(sg, toon(0xffffff, 0, { flat: true, mat: { vertexColors: true } })); sm.castShadow = quality >= 2; sm.receiveShadow = true; holeGroup.add(sm);
      }
    }

    // the far-off sea on a coastal course with no sea beside this hole sits well below the lowest ground of the hole,
    // so a hole that runs downhill into a valley (Margaree Bluffs 4) is never flooded by it
    const seaY = isFinite(oceanLvl) ? oceanLvl : H.farSeaLevel();
    // land around the course: it meets the edge of the hole, rolls up into wooded hills, and drops to the sea where there is one
    {
      const ext = 900, cellS = quality >= 2 ? 14 : 24;
      const X0 = b.x0 - ext, X1 = b.x1 + ext, D0 = b.d0 - ext, D1 = b.d1 + ext;
      const cx = (b.x0 + b.x1) / 2, cd = (b.d0 + b.d1) / 2;
      const seaCourse = course && course.backdrop === 'sea';
      const oceans = H.sides.filter(z => z.kind === 'ocean');
      const n2 = (x, d) => Math.sin(x * 0.006 + 1.3) * Math.cos(d * 0.005 + 0.4) * 0.5 + Math.sin(x * 0.013 - d * 0.011 + 2.1) * 0.3 + Math.sin(x * 0.031 + d * 0.027) * 0.2;
      const hillAmp = st.gorse ? 16 : 70, rimH = st.walls ? 0 : st.gorse ? 6 : st.snow ? 12 : 15;
      const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
      const skirtH = (x, d) => {
        const qx = Math.max(b.x0, Math.min(b.x1, x)), qd = Math.max(b.d0, Math.min(b.d1, d));
        const e = Math.hypot(x - qx, d - qd);
        const hb = hgt(qx, qd);
        const k = Math.min(1, e / 320), sm = k * k * (3 - 2 * k);
        let h = hb * (1 - sm) + (6 + hillAmp * (0.55 + 0.45 * n2(x, d)) * Math.min(1, e / 600)) * sm;
        // a rim of low hills a little way out all round the hole, rising and dipping along its length, so the land past
        // the green climbs to a near skyline of its own (with woods along it) instead of running open to the horizon
        if (rimH && e > 18) h += rimH * smooth(18, 95, e) * (1 - 0.3 * smooth(170, 340, e)) * (0.5 + 0.5 * n2(x * 2.3 + 41, d * 2.3 - 73)) * (0.75 + 0.25 * Math.sin(Math.atan2(x - (b.x0 + b.x1) / 2, d - (b.d0 + b.d1) / 2) * 3 + 1.3));
        // a jungle cove: steep green walls close round the course (they drop away again on the sea side below)
        if (st.walls) { const w = st.walls, u = Math.min(1, Math.max(0, (e - w.at) / w.w)), k2 = u * u * (3 - 2 * u); h = Math.max(h, hb + w.h * k2 * (0.75 + 0.25 * n2(x * 2.3, d * 2.3))); }
        let sea = 0;
        // the sea carries on past the edge of the course where the course's own edge is sea, the coast running on
        // straight past the ends of the hole
        if (oceans.length) { const p = H.project(qx, qd); for (const z of oceans) { if (Math.sign(p.l || z.side) !== z.side) continue;
          // eased in past the ends of the coast and out from the shore, along a wandering line, so the land meets the
          // sea in a slope with headlands and coves, never a straight wall cut off at the end of the hole
          const ends = smooth(z.s0 - 140, z.s0 + 10, p.s) * (1 - smooth(z.s1 - 10, z.s1 + 140, p.s)); if (ends <= 0) continue;
          const L2 = Math.min(30, (z.s1 - z.s0) / 2) + 1, e2 = H.shore(z, Math.max(z.s0 + L2, Math.min(z.s1 - L2, p.s))); if (!e2) continue;
          const wob = 45 * n2(x * 2.7 + 300, d * 2.7 - 120) + 25 * Math.sin(x * 0.021 + d * 0.017);
          sea = Math.max(sea, ends * smooth(e2.a - 10 + wob, e2.a + 40 + wob, p.l * z.side + Math.max(0, e - 30) * 0.6)); } }
        if (seaCourse && !oceans.length && e > 450) sea = Math.min(1, (e - 450) / 200);
        if (sea) { const kk = Math.min(1, e / 60), deep = Math.min(-14, seaY - 5); h = h * (1 - kk * sea) + deep * kk * sea; }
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
        // under the course, stay below its lowest point nearby, so a steep drop (a sea cliff) never has the skirt poking through it
        let hIn = r0.h;
        if (inside) { for (const [ox, od] of [[cellS, 0], [-cellS, 0], [0, cellS], [0, -cellS], [cellS, cellS], [-cellS, -cellS], [cellS, -cellS], [-cellS, cellS]]) hIn = Math.min(hIn, hgt(x + ox, d + od)); }
        P.push(x, inside ? hIn - 3 : r0.h, -d); hs.push(r0);
      }
      const idx = [];
      for (let j = 0; j < nD; j++) for (let i = 0; i < nX; i++) { const a = j * (nX + 1) + i, b2 = a + 1, c3 = a + nX + 1, d3 = c3 + 1; if ((i + j) % 2) idx.push(a, b2, c3, b2, d3, c3); else idx.push(a, d3, c3, a, b2, d3); }
      let gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setIndex(idx);
      gg.computeVertexNormals();
      {
        // the land around the course: shaded smoothly, its colour drifting gently over the hills
        const pa = gg.attributes.position, ca = new Float32Array(pa.count * 3), base = H.teeSdf && !st.walls && !st.snow ? (st.gorse ? rich(st.rough) : rich(st.rough).lerp(rich(st.deep), 0.5)).lerp(st.marram ? C(st.marram) : rich(st.rough), st.marram ? 0.3 : 0) : rich(st.gorse ? st.rough : st.deep), tc = new THREE.Color();
        if (st.walls) base.offsetHSL(0, -0.18, 0.01);   // the cove's steep green walls: a calmer green behind the trees
        for (let t = 0; t < pa.count; t++) {
          const x2 = pa.getX(t), z2 = pa.getZ(t);
          tc.copy(base).offsetHSL(0, 0, (Math.sin(x2 * 0.013 + 1.1) * Math.cos(z2 * 0.011 - 0.4)) * 0.04);
          ca[t * 3] = tc.r; ca[t * 3 + 1] = tc.g; ca[t * 3 + 2] = tc.b;
        }
        gg.setAttribute('color', new THREE.BufferAttribute(ca, 3));
      }
      const skirt = new THREE.Mesh(gg, toon(0xffffff, K.rough, { mat: { vertexColors: true }, flat: false }));
      skirt.receiveShadow = true; skirt.frustumCulled = false; holeGroup.add(skirt); if (window.__debugScene) window.__skirt = skirt;
      // woods on the hills
      const nF = st.trees === 0 ? 0 : quality >= 2 ? 1500 : quality >= 1 ? 800 : 300;   // (a cap per kind: since the woods also stand close round the course, fewer reach the far hills, so the load stays where it was)
      const tropFar = st.farPalm != null;
      const im1 = new THREE.InstancedMesh(tropFar ? MODELS.farPalm : MODELS.farPine, toon(0xffffff, K.foliage, { mat: { vertexColors: true }, flat: false }), nF), im2 = new THREE.InstancedMesh(st.gorse ? MODELS.gorse[0] : tropFar ? MODELS.farJungle : MODELS.farLeaf, toon(0xffffff, K.foliage, { mat: { vertexColors: true }, flat: false }), nF);
      // the share of conifers in the far woods follows the course's own trees (none on a tropical island)
      const farPineShare = st.farPalm != null ? st.farPalm : st.kinds ? st.kinds.filter(k => k[0] === 'pine' || k[0] === 'spruce').reduce((t, k) => t + k[1], 0) : (st.fall ? 0.35 : 0.55);
      let n1 = 0, n2c = 0; const mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), ss = new THREE.Vector3(), pp = new THREE.Vector3(), co = new THREE.Color();
      // Where the far trees stand. First a treeline along the rim of hills round the hole (a dense row with gaps, so
      // the skyline past a green is woods, not single trees), then woods in clumps with clearings between: trees of
      // a clump stand close, a big one or two at its middle (single trees spread evenly over open hills read as
      // planted in rows). The woods grow in broad patches as before. The same number of trees in all.
      const woodsOk = (x, d) => Math.sin(x * 0.011 + 0.7) + Math.sin(d * 0.009 + 2.2) + 0.6 * Math.sin((x + d) * 0.023) >= (st.gorse ? 0.9 : st.farPalm != null ? -1.4 : -0.2);
      const hwB = (b.x1 - b.x0) / 2, hdB = (b.d1 - b.d0) / 2;
      const NT = st.gorse || st.snow ? 0 : Math.min(Math.round(nF * 0.45), 520);
      const spot = i => {
        if (i < NT) {
          // the treeline: round the box at the rim's crest, in runs with gaps
          const t = (i + hash(i, 1.9) * 0.8) / NT, per = 2 * (2 * hwB + 2 * hdB), u = t * per, off = 78 + 26 * n2(i * 0.7, 3.1) + (hash(i, 2.7) - 0.5) * 14;
          let x, d; if (u < 2 * hwB) { x = b.x0 + u; d = b.d1 + off; } else if (u < 2 * hwB + 2 * hdB) { x = b.x1 + off; d = b.d1 - (u - 2 * hwB); } else if (u < 4 * hwB + 2 * hdB) { x = b.x1 - (u - 2 * hwB - 2 * hdB); d = b.d0 - off; } else { x = b.x0 - off; d = b.d0 + (u - 4 * hwB - 2 * hdB); }
          if (n2(x * 0.9 + 7, d * 0.9 - 3) < -0.45) return null;   // a gap in the line
          return { x, d, line: true };
        }
        const j = i - NT, near = j % 2 === 0, ci = Math.floor(j / 18) * 2 + (near ? 0 : 1);
        const cx = near ? b.x0 - 340 + hash(ci, 31) * (b.x1 - b.x0 + 680) : X0 + hash(ci, 31) * (X1 - X0), cd = near ? b.d0 - 340 + hash(77, ci) * (b.d1 - b.d0 + 680) : D0 + hash(77, ci) * (D1 - D0);
        if (!woodsOk(cx, cd)) return null;
        const rad = (near ? 10 : 18) + (near ? 22 : 40) * hash(ci, 5.5), a = hash(j, 8.8) * 6.283, rr = rad * Math.sqrt(hash(j, 4.1));
        return { x: cx + Math.cos(a) * rr, d: cd + Math.sin(a) * rr, mid: rr < rad * 0.3 };
      };
      // under the woods, a low dark mass of undergrowth round each tree's foot, so a wood reads as one dark body
      // meeting the grass, not a row of crowns on bare trunks with the light showing under them
      const woodland = !st.gorse && !tropFar, nB = woodland ? (quality >= 2 ? 900 : quality >= 1 ? 500 : 200) : 0;
      const baseIm = nB ? new THREE.InstancedMesh(ROCK, toon(0xffffff, K.foliage, { flat: false }), nB) : null; let nb = 0; const cb = new THREE.Color();
      for (let i = 0; i < nF * 6 && (n1 < nF || n2c < nF); i++) {
        const sp = spot(i); if (!sp) continue;
        const x = sp.x, d = sp.d;
        const r0 = skirtH(x, d);
        if (r0.e < 25 || r0.sea > 0.5 || r0.h < (isFinite(oceanLvl) ? oceanLvl + 3 : -2)) continue;
        // no woods on the sea side of a hole that runs along the coast
        if (oceans.length && r0.h < seaY + 5) { const pp = H.project(x, d); if (oceans.some(z => Math.sign(pp.l) === z.side && Math.abs(pp.l) > z.off - 8)) continue; }
        const h = (st.gorse ? 2.2 : 9) + (st.gorse ? 1.5 : 10) * hash(i, 5) + (sp.mid ? 4 : 0) + (sp.line ? 3 : 0), pine = !st.gorse && hash(i, 9) < farPineShare;
        const hh = tropFar && pine ? h * 1.25 : h, wq = tropFar ? (pine ? 1.0 : 0.8) : 1;
        // (in the woods the trunks stand deeper in the ground and the crowns vary in width, so crowns come down near the
        // grass and run together)
        const wide = woodland ? 0.88 + 0.5 * hash(i, 12) : 1, sink = woodland ? hh * (0.13 + 0.12 * hash(i, 13)) : 0.8;
        pp.set(x, r0.h - sink, -d); ss.set(hh * wq * wide * (st.gorse ? 0.9 : pine ? 0.45 : 0.62), hh, hh * wq * wide * (st.gorse ? 0.9 : pine ? 0.45 : 0.62)); qq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(i, 2) * 6); mm.compose(pp, qq, ss);
        if (tropFar && pine) co.setRGB(1, 1, 1).multiplyScalar(0.85 + 0.3 * hash(i, 4)); else co.set(pine ? (st.pine || '#2f6a40') : st.gorse ? '#5a7032' : (st.farLeaf || (st.fall ? ['#c8642c', '#d9a23a', '#a8401f', '#6f8a35'][i % 4] : '#4f8f3a'))).offsetHSL(0, 0, (hash(i, 4) - 0.5) * 0.08);
        if (pine && n1 < nF) { im1.setMatrixAt(n1, mm); im1.setColorAt(n1++, co); } else if (!pine && n2c < nF) { im2.setMatrixAt(n2c, mm); im2.setColorAt(n2c++, co); }
        if (baseIm && nb < nB && hash(i, 14) < 0.7) {
          const bw = hh * (pine ? 0.42 : 0.55) * wide * (1 + 0.4 * hash(i, 15));
          pp.set(x + (hash(i, 16) - 0.5) * 2, r0.h - 0.3, -d - (hash(i, 17) - 0.5) * 2); ss.set(bw, hh * (0.16 + 0.1 * hash(i, 18)), bw); qq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(i, 19) * 6); mm.compose(pp, qq, ss);
          baseIm.setMatrixAt(nb, mm); baseIm.setColorAt(nb++, cb.copy(co).multiplyScalar(0.62).offsetHSL(0, -0.05, 0));
        }
      }
      if (baseIm) { baseIm.count = nb; baseIm.frustumCulled = false; baseIm.receiveShadow = quality >= 2; holeGroup.add(baseIm); }
      im1.count = n1; im2.count = n2c; im1.frustumCulled = im2.frustumCulled = false;
      im1.castShadow = im2.castShadow = quality >= 2;
      holeGroup.add(im1, im2);
      // far woods painted with strokes too where their model has them (the jungle crowns on a tropical hillside)
      for (const im of [im1, im2]) { const cg = im.geometry.userData.cards; if (cg && quality >= 1 && im.count) { const cm = new THREE.InstancedMesh(cg, leafCardMaterial(0), im.count); cm.instanceMatrix.copy(im.instanceMatrix); cm.instanceColor = im.instanceColor; cm.count = im.count; cm.frustumCulled = false; holeGroup.add(cm); } }
      // the cove's walls wear thick jungle all the way up
      if (st.walls) {
        const w = st.walls, nW = quality >= 2 ? 2200 : quality >= 1 ? 1200 : 300, out = w.at + w.w + 60;
        const jm = new THREE.InstancedMesh(MODELS.farJungle, toon(0xffffff, K.foliage, { mat: { vertexColors: true }, flat: false, under: quality >= 1 }), nW); let n = 0;
        const cols = ['#2a6a30', '#2f7a2e', '#235a28', '#3a8a34', '#4a9038', '#2c6e44'], co2 = new THREE.Color();
        for (let i = 0; i < nW * 8 && n < nW; i++) {
          const x = b.x0 - out + hash(i, 41) * (b.x1 - b.x0 + out * 2), d = b.d0 - out + hash(43, i) * (b.d1 - b.d0 + out * 2);
          const r0 = skirtH(x, d); if (r0.e < w.at * 0.6 || r0.e > out || r0.sea || r0.h < 1) continue;
          if (oceans.length && r0.h < seaY + 5) { const q2 = H.project(x, d); if (oceans.some(z => Math.sign(q2.l) === z.side && Math.abs(q2.l) > z.off - 8)) continue; }
          // each one different: taller or squatter, wider one way than the other, leaning out from the slope a little,
          // and its own green, so the wall reads as an overlapping canopy, not rows of the same tree
          const hh = 8 + 13 * hash(i, 6) * hash(i, 16), wide = 0.65 + 0.6 * hash(i, 17), sq = 0.75 + 0.5 * hash(i, 18);
          pp.set(x, r0.h - 1.2, -d); ss.set(hh * wide, hh * (0.8 + 0.4 * hash(i, 19)), hh * wide * sq);
          qq.setFromEuler(new THREE.Euler((hash(i, 21) - 0.5) * 0.35, hash(i, 7) * 6.28, (hash(i, 22) - 0.5) * 0.35)); mm.compose(pp, qq, ss);
          jm.setMatrixAt(n, mm); co.set(cols[Math.floor(hash(i, 8) * cols.length)]).lerp(co2.set(hash(i, 23) < 0.5 ? '#6aa83c' : '#1f5a3a'), 0.25 * hash(i, 24)).multiplyScalar(0.82 + 0.36 * hash(i, 9)); jm.setColorAt(n++, co);
        }
        jm.count = n; jm.frustumCulled = false; holeGroup.add(jm);
        if (MODELS.farJungle.userData.cards && quality >= 1) { const cm = new THREE.InstancedMesh(MODELS.farJungle.userData.cards, leafCardMaterial(0), n); cm.instanceMatrix.copy(jm.instanceMatrix); cm.instanceColor = jm.instanceColor; cm.count = n; cm.frustumCulled = false; holeGroup.add(cm); }
      }
      const R0 = Math.max(X1 - X0, D1 - D0) * 0.5;
      // no mountains standing in the sea: on a coast hole the ring sinks under the water on the sea side
      let skip = null;
      if (oceans.length) {
        const end = H.line[H.line.length - 1], L = Math.hypot(end[0], end[1]) || 1, hx = end[0] / L, hd = end[1] / L;
        const sx = oceans.reduce((a, z) => a + hd * z.side, 0), sd = oceans.reduce((a, z) => a - hx * z.side, 0), sl = Math.hypot(sx, sd) || 1;
        skip = a => (Math.sin(a) * sx + Math.cos(a) * sd) / sl > -0.15;
      }
      holeGroup.add(mountains(cx, cd, R0, mood.mtn, Math.round(Math.abs(H.total * 13 + (H.no || 1) * 7)) + 1, skip ? { skip, under: seaY - 40, scale: mood.mtnScale, shape: mood.mtnShape } : { scale: mood.mtnScale, shape: mood.mtnShape }));
      if (seaCourse || oceans.length) {
        const sea = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000), toon(st.water, K.water, { flat: false, uniforms: { uWhite: { value: st.whitecaps || 0 } } }));
        sea.rotation.x = -Math.PI / 2; sea.position.set(cx, isFinite(oceanLvl) ? oceanLvl - (seaGrid ? 0.6 : 0.05) : seaY, -cd); holeGroup.add(sea);
        seaLevel = isFinite(oceanLvl) ? oceanLvl - 0.05 : -6;
      }
    }

    // ---------- trees ----------
    const pines = H.trees.filter(t => t.kind === 'pine'), leafs = H.trees.filter(t => t.kind === 'leaf'), gorse = H.trees.filter(t => t.kind === 'gorse');
    const spruces = H.trees.filter(t => t.kind === 'spruce'), birches = H.trees.filter(t => t.kind === 'birch');
    const palms = H.trees.filter(t => t.kind === 'palm'), canopies = H.trees.filter(t => t.kind === 'canopy'), ferns = H.trees.filter(t => t.kind === 'fern');
    const jungles = H.trees.filter(t => t.kind === 'jungle'), maples = H.trees.filter(t => t.kind === 'maple'), oaks = H.trees.filter(t => t.kind === 'oak'), wpines = H.trees.filter(t => t.kind === 'whitepine'), cypresses = H.trees.filter(t => t.kind === 'cypress');
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), cc = new THREE.Color();
    const treeMat = toon(0xffffff, K.foliage, { mat: { vertexColors: true }, sway: 0.016, flat: false });
    const treeMatU = toon(0xffffff, K.foliage, { mat: { vertexColors: true }, sway: 0.016, flat: false, under: true });
    const cardMat = leafCardMaterial(0.016);
    const fallC = ['#c8642c', '#d9a23a', '#a8401f', '#7a8f35'];
    const leanQ = new THREE.Quaternion(), LEAN_AX = new THREE.Vector3(0, 0, 1), shearM = new THREE.Matrix4(), zero3 = new THREE.Vector3();
    const plant = (list, models, size, color) => {
      const groups = models.map(() => []);
      list.forEach((t, i) => groups[Math.floor(hash(t.x * 0.7, t.d * 0.3) * models.length) % models.length].push(t));
      groups.forEach((ts, mi) => {
        if (!ts.length) return;
        const im = new THREE.InstancedMesh(models[mi], models[mi].userData.cards && quality >= 1 ? treeMatU : treeMat, ts.length);
        ts.forEach((t, i) => {
          const [sx, sy] = size(t);
          ps.set(t.x, hgt(t.x, t.d) - 0.15, -t.d); sc.set(sx, sy, sx * (0.9 + 0.2 * hash(t.d, t.x))); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(t.x, t.d) * 6.28);
          // wind-bent trees on an exposed coast lean away from the sea
          if (st.lean && (models === MODELS.pine || models === MODELS.spruce)) q.premultiply(leanQ.setFromAxisAngle(LEAN_AX, -st.lean * (0.5 + hash(t.d, t.x + 3)) * (1 + (t.flag || 0))));
          // near a cliff edge the crown is swept downwind, flagged, with the trunk bare on the windward side
          if (t.flag) { m4.compose(zero3, q, sc).premultiply(shearM.set(1, 0.55 * t.flag, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)).setPosition(ps); } else m4.compose(ps, q, sc);
          im.setMatrixAt(i, m4); im.setColorAt(i, color(t, cc));
        });
        im.castShadow = quality >= 1; im.receiveShadow = true;
        holeGroup.add(im);
        // the painted brush strokes over its leaves (same places, same colours)
        const cg = models[mi].userData.cards;
        if (cg && quality >= 1) {
          const cm = new THREE.InstancedMesh(cg, cardMat, ts.length);
          cm.instanceMatrix.copy(im.instanceMatrix); if (im.instanceColor) cm.instanceColor = im.instanceColor;
          cm.frustumCulled = false; holeGroup.add(cm);
        }
      });
    };
    plant(pines, MODELS.pine, t => [t.r * 2.1, t.h * 1.05], (t, c) => c.set(st.pine || (st.fall ? '#2f5f3a' : '#2f6b3e')).offsetHSL((t.tint || 0) * 0.04 - 0.02, 0.02, (t.tint || 0) * 0.08 - 0.04));
    plant(leafs, MODELS.leaf, t => [t.r * 1.9, Math.min(t.h, t.r * 3.2)], (t, c) => c.set(st.leaf || (st.fall ? fallC[Math.floor((t.tint || 0) * 4) % 4] : '#5a9a3a')).offsetHSL(((t.tint || 0) - 0.5) * 0.04, 0.03, (t.tint || 0) * 0.1 - 0.05));
    plant(gorse, MODELS.gorse, t => [t.r * 1.5, t.h * 0.9], (t, c) => c.set((t.tint || 0) > 0.75 ? '#8f9a3a' : '#5a7032'));
    // sizes here match TREE_SHAPE in course.js, which is what the ball hits
    plant(spruces, MODELS.spruce, t => [t.r * 1.45, t.h * 1.08], (t, c) => c.set(st.spruce || '#2a5242').offsetHSL((t.tint || 0) * 0.03 - 0.015, 0, (t.tint || 0) * 0.08 - 0.04));
    plant(birches, MODELS.birch, t => [t.r * 1.6, Math.min(t.h, t.r * 3.8)], (t, c) => c.setRGB(1, 1, 1).multiplyScalar(0.9 + 0.18 * (t.tint || 0)));
    // tropical: palms, monkeypods and tree ferns carry their own colours
    plant(palms, MODELS.palm, t => [t.r * 2.0, Math.min(t.h, t.r * 6)], (t, c) => c.setRGB(1, 1, 1).multiplyScalar(0.92 + 0.16 * (t.tint || 0)));
    plant(canopies, MODELS.canopy, t => [t.r * 2.0, Math.min(t.h, t.r * 2.2)], (t, c) => c.setRGB(1, 1, 1).multiplyScalar(0.9 + 0.18 * (t.tint || 0)));
    plant(ferns, MODELS.fern, t => [t.r * 1.8, Math.min(t.h, t.r * 2.6)], (t, c) => c.setRGB(1, 1, 1).multiplyScalar(0.9 + 0.18 * (t.tint || 0)));
    const cc2j = new THREE.Color();
    plant(jungles, MODELS.jungle, t => [t.r * 2.0, Math.min(t.h, t.r * 3.2)], (t, c) => c.set(st.jungle || '#3f8a34').lerp(cc2j.set('#64b048'), (t.tint || 0) * 0.5).offsetHSL(((t.tint || 0) - 0.5) * 0.04, 0.02, (t.tint || 0) * 0.1 - 0.05));
    // Nova Scotia and Pacific trees: tinted by the course (summer greens, or fall colours on an autumn course)
    const mapleFall = ['#d0402a', '#e0782c', '#e8b23a', '#b8301f'], oakFall = ['#a0522d', '#8a5a2a', '#b8742e'];
    plant(maples, MODELS.maple, t => [t.r * 2.0, Math.min(t.h, t.r * 3.0)], (t, c) => c.set(st.fall ? mapleFall[Math.floor((t.tint || 0) * 4) % 4] : (st.maple || '#5a9a3a')).offsetHSL(((t.tint || 0) - 0.5) * 0.05, 0.03, (t.tint || 0) * 0.1 - 0.05));
    plant(oaks, MODELS.oak, t => [t.r * 2.3, Math.min(t.h, t.r * 2.4)], (t, c) => c.set(st.fall ? oakFall[Math.floor((t.tint || 0) * 3) % 3] : (st.oak || '#4f8a34')).offsetHSL(((t.tint || 0) - 0.5) * 0.04, 0.02, (t.tint || 0) * 0.08 - 0.04));
    plant(wpines, MODELS.whitepine, t => [t.r * 1.8, Math.min(t.h, t.r * 4.2)], (t, c) => c.set(st.whitepine || '#3a6a4e').offsetHSL(((t.tint || 0) - 0.5) * 0.03, 0, (t.tint || 0) * 0.08 - 0.04));
    plant(cypresses, MODELS.cypress, t => [t.r * 2.3, Math.min(t.h, t.r * 1.9)], (t, c) => c.set(st.cypress || '#2f5a38').offsetHSL(((t.tint || 0) - 0.5) * 0.03, 0, (t.tint || 0) * 0.08 - 0.04));

    // grass tufts and wild flowers in the rough, thickest near the fairway edges
    const nGrass = st.noGrass ? 0 : quality >= 2 ? 80000 : quality >= 1 ? 24000 : 0;
    if (nGrass) {
      const im = { material: toon(0xffffff, K.grass, { mat: { vertexColors: true, side: THREE.DoubleSide }, sway: 0.25, flat: false }) };
      const fl = { material: toon(0xffffff, 0, { mat: { vertexColors: true, side: THREE.DoubleSide }, sway: 2, flat: false }) };
      const rc = st.tuft ? C(st.tuft) : C(st.rough).lerp(C('#7fb24a'), 0.25), yc = st.tuft ? C(st.nativeCol || st.tuft) : C('#d8c97a'), nc = st.tuft ? C(st.nativeCol || st.tuft) : C('#a9a85e').lerp(C(st.rough), 0.3), fc = (st.flowers || ['#ffffff', '#ffe25a', '#c9a8f0', '#ffb0c8']).map(C);
      const windQ = new THREE.Quaternion(), WIND_AX = new THREE.Vector3(Math.cos(0.6), 0, Math.sin(0.6));
      const gTiles = new Map(), fTiles = new Map(), TILE = 70;
      // each strip keeps its tufts in packed number lists that grow as needed (no small list per tuft)
      const tileOf = (tm, sAt, nat) => { const k = Math.floor(sAt / TILE) * 2 + (nat ? 1 : 0); let t = tm.get(k); if (!t) { t = { m: new Float32Array(16 * 256), c: new Float32Array(3 * 256), n: 0, nat, push(e, col) { if (this.n * 16 >= this.m.length) { const m2 = new Float32Array(this.m.length * 2); m2.set(this.m); this.m = m2; const c2 = new Float32Array(this.c.length * 2); c2.set(this.c); this.c = c2; } this.m.set(e, this.n * 16); this.c[this.n * 3] = col.r; this.c[this.n * 3 + 1] = col.g; this.c[this.n * 3 + 2] = col.b; this.n++; } }; tm.set(k, t); } return t; };
      let n = 0, nf = 0, tries = 0;
      while (n < nGrass && tries++ < nGrass * 6) {
        const x = b.x0 + hash(tries, 1.3) * (b.x1 - b.x0), d = b.d0 + hash(1.7, tries) * (b.d1 - b.d0);
        const s1 = surf(x, d), onTee = false, s2 = s1; if (s2 !== 'rough' && s2 !== 'native') continue;
        const p = H.project(x, d); const edge = -H.fwInside(x, d) - 2.3;
        if (Math.abs(p.l) > H.corridor - 3) continue;
        const gd = H.green ? Math.hypot(x - H.green.x, d - H.green.d) - Math.max(H.green.rx, H.green.rd) - 3 : 99;
        const nat = s2 === 'native';
        // rough: short, even tufts that thin out toward the first cut; native: tall, wispy, golden
        const w = nat ? 0.95 : Math.min(1, 0.25 + 0.5 * Math.min(1, edge / 8)) * (gd < 0 ? 0.4 : 1);
        if (hash(x * 3.1, d * 2.7) > w) continue;
        const hgtT = nat ? 0.34 + 0.34 * hash(d, x) : onTee ? 0.05 + 0.03 * hash(d, x) : 0.07 + 0.08 * hash(d, x) * Math.min(1, edge / 6);
        ps.set(x, hgt(x, d) - 0.03, -d); sc.set(hgtT * (1.4 + hash(x, 9)), hgtT, hgtT * (1.4 + hash(9, d))); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(x, d) * 6.28);
        // a windswept coast: the grass lies flatter and combed one way, away from the sea
        if (st.windswept) { sc.y *= 1 - 0.35 * st.windswept; q.premultiply(windQ.setFromAxisAngle(WIND_AX, st.windswept * (0.7 + 0.5 * hash(d, x)))); }
        m4.compose(ps, q, sc);
        if (nat) cc.copy(nc).lerp(yc, 0.35 + 0.4 * hash(d * 0.05, x * 0.05)).multiplyScalar(0.9 + 0.25 * hash(x * 0.11, d * 0.13));
        else cc.copy(rc).multiplyScalar(0.92 + 0.16 * hash(x * 0.11, d * 0.13));
        tileOf(gTiles, p.s, nat).push(m4.elements, cc); n++;
        if (!st.snow && !st.life && nf < nGrass / 8 && edge > 5 && hash(x * 7.7, d * 5.3) < 0.13) {
          sc.setScalar(0.8 + 0.6 * hash(x, 2)); m4.compose(ps, q, sc); tileOf(fTiles, p.s, false).push(m4.elements, fc[Math.floor(hash(d * 0.02, x * 0.03) * 4) % 4]); nf++;
        }
      }
      // planted in strips of the hole, each its own small batch, so only the strips in view are drawn, and short
      // tufts and flowers only within the distance they can still be made out (they are under a pixel past it; the
      // tall long grass shows much further). The same grass as before, nothing thinned out.
      const mk = (geo, mat, tiles, far, far2, shadow) => { for (const t of tiles.values()) {
        const m = new THREE.InstancedMesh(geo, mat, 0);
        m.count = t.n; m.instanceMatrix = new THREE.InstancedBufferAttribute(t.m.slice(0, t.n * 16), 16); m.instanceColor = new THREE.InstancedBufferAttribute(t.c.slice(0, t.n * 3), 3);
        m.receiveShadow = shadow; m.computeBoundingSphere(); m.userData.far = t.nat ? far2 : far; grassTiles.push(m); holeGroup.add(m); } };
      mk(TUFT, im.material, gTiles, 190, 420, true); mk(FLOWER, fl.material, fTiles, 130, 130, false);
    }
    // rocks (from the course, so the ball can hit them)
    if (H.rocks && H.rocks.length) {
      const rocks = new THREE.InstancedMesh(ROCK, toon('#a29f94', K.rock, { flat: true }), H.rocks.length);
      H.rocks.forEach((k, i) => {
        ps.set(k.x, hgt(k.x, k.d) + k.r * 0.12, -k.d); sc.set(k.r * 1.15, k.r * 0.72, k.r * 1.1); q.setFromEuler(new THREE.Euler(k.tilt * 0.25, k.rot, k.tilt * 0.2));
        m4.compose(ps, q, sc); rocks.setMatrixAt(i, m4);
      });
      rocks.castShadow = quality >= 1; rocks.receiveShadow = true; holeGroup.add(rocks);
    }
    // lava fields: broken black rock, lumps of it all over (scenery: a ball in the lava is lost anyway)
    if (st.lavaOut || (H.lavas && H.lavas.length) || H.sides.some(z => z.kind === 'lava')) {
      const want = quality >= 2 ? 1400 : quality >= 1 ? 800 : 300, spots = [];
      // the fields in play come first and thickest, so a flow across the fairway reads from the tee
      for (const lv of H.lavas || []) {
        const R0 = Math.max(lv.rx, lv.rd) * 1.15, n = Math.round(want * 0.25);
        for (let i = 0, got = 0; i < n * 6 && got < n; i++) {
          const x = lv.x + (hash(i, 3.7 + lv.x) * 2 - 1) * R0, d = lv.d + (hash(9.1 + lv.d, i) * 2 - 1) * R0;
          if (surf(x, d) !== 'lava') continue;
          spots.push([x, d, 0.6 + 1.6 * Math.pow(hash(x, d), 2)]); got++;
        }
      }
      for (let i = 0; i < want * 8 && spots.length < want * (1 + 0.25 * (H.lavas || []).length); i++) {
        const x = b.x0 + hash(i, 5.1) * (b.x1 - b.x0), d = b.d0 + hash(7.3, i) * (b.d1 - b.d0);
        if (surf(x, d) !== 'lava') continue;
        if (Math.abs(H.project(x, d).l) > H.corridor + 60) continue;
        spots.push([x, d, 0.35 + 1.1 * Math.pow(hash(x, d), 2)]);
      }
      if (spots.length) {
        // fresh lava is black with a faint blue sheen; older lumps have weathered rusty red-brown (no moss on it, so not the
        // rock shader). Each lump gets its own shade, and a few stand up as low ridges so a field reads from the tee
        const lr = new THREE.InstancedMesh(ROCK, toon(0xffffff, 0, { flat: true }), spots.length), lc = new THREE.Color();
        spots.forEach(([x, d, r], i) => {
          const hv = hash(x * 0.7, d * 0.3), ridge = hv > 0.86 ? 1.7 : 1;
          ps.set(x, hgt(x, d) - r * 0.25, -d); sc.set(r * 1.3 * ridge, r * 0.7 * (ridge > 1 ? 1.35 : 1), r * 1.1); q.setFromEuler(new THREE.Euler(hash(d, 1) * 0.6, hash(x, 2) * 6.28, hash(x, d) * 0.5)); m4.compose(ps, q, sc); lr.setMatrixAt(i, m4);
          lc.set(hv < 0.16 ? '#4a3630' : hv < 0.3 ? '#3a3434' : st.lava || '#2a2829').offsetHSL(0, 0, (hash(d, x) - 0.5) * 0.06); lr.setColorAt(i, lc);
        });
        lr.receiveShadow = true; holeGroup.add(lr);
      }
    }
    fx.clear();
    // themed obstacles, and decorations on a decorated tree
    for (const pr of H.props || []) {
      const m = buildProp(pr.kind, pr); if (!m) continue;
      m.position.set(pr.x, hgt(pr.x, pr.d) - 0.05 + (pr.lift || 0), -pr.d); m.rotation.set(pr.pitch || 0, -pr.rot, pr.roll || 0, 'YXZ'); m.scale.setScalar(pr.s);
      if (quality < 1) m.traverse(o => { o.castShadow = false; });
      holeGroup.add(m); m.updateMatrixWorld(true); fx.adopt(m);
    }
    // a balloon on a pole marks a pad or a bounce pad, so it can be seen from the tee
    const balloon = (x, d, col) => {
      const g = new THREE.Group(), y0 = hgt(x, d);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 9, 6), toon('#f4f0e6', 0)); pole.position.y = 4.5; g.add(pole);
      const b = new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 10), toon(col, 0, { flat: false })); b.scale.y = 1.2; b.position.y = 10.2; g.add(b);
      const knot = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 8), toon(col, 0)); knot.position.y = 8.4; knot.rotation.x = Math.PI; g.add(knot);
      g.position.set(x, y0, -d); holeGroup.add(g);
    };
    for (const w of H.ponds) if (w.bounce) balloon(w.x, w.d, st.bounce || '#ff5fa2');
    // launch pads: a coloured target in the ground and the thing that fires the ball, facing the green
    for (const pd of H.pads || []) {
      balloon(pd.x - Math.sin(Math.atan2(pd.tx - pd.x, pd.td - pd.d)) * (pd.r + 1), pd.d - Math.cos(Math.atan2(pd.tx - pd.x, pd.td - pd.d)) * (pd.r + 1), PAD_COL[pd.kind] || '#f0b840');
      const col = PAD_COL[pd.kind] || '#f0b840', ang = Math.atan2(pd.tx - pd.x, pd.td - pd.d);
      blob(pd.x, pd.d, pd.r * 1.03, pd.r * 1.03, 0, 0.05, toon(new THREE.Color(col).multiplyScalar(0.62).getStyle(), 0, { flat: false }), 40, 0.01);
      blob(pd.x, pd.d, pd.r * 0.88, pd.r * 0.88, 0, 0.07, toon(col, 0, { flat: false }), 40, 0.01);
      blob(pd.x, pd.d, pd.r * 0.5, pd.r * 0.5, 0, 0.09, toon('#fff4dc', 0, { flat: false }), 30, 0.01);
      blob(pd.x, pd.d, pd.r * 0.3, pd.r * 0.3, 0, 0.11, toon(col, 0, { flat: false }), 24, 0.01);
      const m = buildPad(pd.kind); if (!m) continue;
      const at = pd.kind === 'geyser' ? 0 : pd.r + 1.8, mx = pd.x + Math.sin(ang) * at, md = pd.d + Math.cos(ang) * at;
      m.position.set(mx, hgt(mx, md) - 0.05, -md); m.rotation.y = -ang;
      if (quality < 1) m.traverse(o => { o.castShadow = false; });
      holeGroup.add(m); m.updateMatrixWorld(true); fx.adopt(m);
    }
    // the moose: drawn where the course says it is at the course clock (the ball hits it there too)
    mooseModels = (H.moose || []).map(() => { const m = buildMoose(); m.scale.setScalar(MOOSE_SCALE); if (quality < 1) m.traverse(o => { o.castShadow = false; }); holeGroup.add(m); return m; });
    fx.build(H, st, hgt, quality, { rain: !!(weatherNow && weatherNow.sky === 'rain') });
    for (const t of H.trees) if (t.deco === 'xmas') { const dg = decorateTree(t.h, t.r, t.x); dg.position.set(t.x, hgt(t.x, t.d) - 0.3, -t.d); holeGroup.add(dg); }
    // ---------- understory and course furniture ----------
    {
      // shrubs gather under and around the trees, so the woods don't stand on bare grass
      const bushes = [];
      H.trees.forEach((t, i) => {
        if (t.kind === 'gorse') return;
        const n = st.under ? 2 + Math.floor(hash(t.d, t.x * 2) * 3) : hash(t.x * 1.3, t.d * 0.7) < 0.65 ? 1 + Math.floor(hash(t.d, t.x * 2) * 3) : 0;
        for (let k = 0; k < n; k++) {
          const a = hash(i, k * 7) * 6.28, r0 = t.r * (0.6 + 0.9 * hash(k, i));
          const x = t.x + Math.cos(a) * r0, d = t.d + Math.sin(a) * r0;
          const s2 = surf(x, d); if (s2 !== 'rough' && s2 !== 'ob') continue;
          bushes.push({ x, d, s: (0.6 + 1.2 * hash(x, d)) * (st.under || 1), tint: hash(d, x) });
        }
      });
      // and a few along the edge of the rough
      for (let i = 0; i < 60; i++) {
        const a = alongLine(H.line, 30 + hash(i, 41) * Math.max(10, H.total - 50)), side = hash(i, 43) < 0.5 ? -1 : 1;
        const off = H.fw / 2 + 14 + hash(i, 47) * 18, x = a.x + a.hd * off * side, d = a.d - a.hx * off * side;
        if (surf(x, d) === 'rough' && hash(i, 53) < 0.5) bushes.push({ x, d, s: 0.5 + 0.9 * hash(i, 59), tint: hash(i, 61) });
      }
      // on a phone, thin a dense wood's bushes to a few hundred so the frame rate holds
      if (quality < 1 && bushes.length > 260) { const k = bushes.length / 260; for (let i = bushes.length - 1; i >= 0; i--) if (hash(i * 0.37, 91) * k > 1) bushes.splice(i, 1); }
      if (bushes.length) {
        const im = new THREE.InstancedMesh(st.shrub === 'rose' ? MODELS.rose[0] : st.shrub === 'hibiscus' ? MODELS.hibiscus[0] : st.shrub === 'jungle' ? MODELS.leafbush[0] : MODELS.gorse[0], toon(0xffffff, K.foliage, { mat: { vertexColors: true }, sway: 0.03, flat: false, under: quality >= 1 && !!(st.shrub === 'rose' ? MODELS.rose[0] : st.shrub === 'hibiscus' ? MODELS.hibiscus[0] : st.shrub === 'jungle' ? MODELS.leafbush[0] : MODELS.gorse[0]).userData.cards }), bushes.length);
        bushes.forEach((bu, i) => {
          ps.set(bu.x, hgt(bu.x, bu.d) - 0.05, -bu.d); sc.set(bu.s * 1.4, bu.s, bu.s * 1.3); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), bu.tint * 6.28);
          m4.compose(ps, q, sc); im.setMatrixAt(i, m4);
          im.setColorAt(i, cc.set((st.bush || (st.fall ? ['#7a8f35', '#a56b2c', '#5f7a35'] : ['#4f7f34', '#5d8a3a', '#46733a']))[Math.floor(bu.tint * 3)]));
        });
        im.castShadow = quality >= 1; im.receiveShadow = true; holeGroup.add(im);
        // leafy brush strokes over the bushes too, so they're mounds of leaves rather than smooth cushions
        const bg = im.geometry.userData.cards;
        if (bg && quality >= 1) { const cm = new THREE.InstancedMesh(bg, leafCardMaterial(0.03), bushes.length); cm.instanceMatrix.copy(im.instanceMatrix); cm.instanceColor = im.instanceColor; cm.frustumCulled = false; holeGroup.add(cm); }
      }
      // heather on the links: soft, irregular drifts, thick in a few patches out in the dunes and the long grass, well off
      // the line of play, with plain grass between them (a plant here and a plant there read as litter)
      if (st.heather) {
        const want = quality >= 2 ? 520 : quality >= 1 ? 380 : 140, spots = [];
        const nP = quality >= 2 ? 14 : quality >= 1 ? 10 : 4;
        let patches = 0;
        const offLine = (x, d, m) => { const s2 = surf(x, d); return (s2 === 'rough' || s2 === 'native') && -H.fwInside(x, d) > m && Math.abs(H.project(x, d).l) < H.corridor - 2; };
        for (let k = 0; k < nP * 14 && patches < nP && spots.length < want; k++) {
          const cx = b.x0 + hash(k, 41.7) * (b.x1 - b.x0), cd = b.d0 + hash(23.9, k) * (b.d1 - b.d0);
          if (!offLine(cx, cd, 14)) continue;
          patches++;
          const R = 2.2 + 3.6 * hash(cx, cd * 1.3), ar = 0.5 + 0.45 * hash(cd, cx), rot = hash(cx * 0.3, cd) * 6.28, ph = hash(cd * 0.7, cx) * 6.28;
          const n = Math.round(Math.PI * R * R * ar * (1.2 + 0.5 * hash(cx + 3, cd)));
          for (let j = 0; j < n && spots.length < want; j++) {
            const th = hash(j, cx) * 6.28, edge = R * (1 + 0.28 * Math.sin(3 * th + ph) + 0.16 * Math.sin(5 * th + ph * 1.7));
            const rr2 = Math.sqrt(hash(cd, j)) * edge, lx = Math.cos(th) * rr2, lz = Math.sin(th) * rr2 * ar;
            const x = cx + lx * Math.cos(rot) - lz * Math.sin(rot), d = cd + lx * Math.sin(rot) + lz * Math.cos(rot);
            if (!offLine(x, d, 8)) continue;
            const f = rr2 / edge; if (hash(x * 1.7, d * 1.3) < f * f * 0.6) continue;   // thinner toward the edges
            spots.push([x, d, (0.6 + 0.35 * hash(x, d)) * (1 - 0.3 * f)]);
          }
        }
        H.heatherAt = spots.length ? spots[Math.floor(spots.length / 2)] : null;   // (for test pictures)
        if (spots.length) {
          const hm = new THREE.InstancedMesh(MODELS.heather, toon(0xffffff, K.foliage, { mat: { vertexColors: true }, sway: 0.05, flat: false }), spots.length);
          spots.forEach(([x, d, r], i) => { ps.set(x, hgt(x, d) - 0.03, -d); sc.set(r * 1.3, r * 1.0, r * 1.3); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(d, x) * 6.28); m4.compose(ps, q, sc); hm.setMatrixAt(i, m4); hm.setColorAt(i, cc.setRGB(1, 1, 1).multiplyScalar(0.85 + 0.3 * hash(x, 7))); });
          hm.receiveShadow = true; holeGroup.add(hm);
        }
      }
      const wood = toon('#8a6a46'), metal = toon('#4a4f58'), white = toon('#f2f2f2');
      const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = quality >= 1; holeGroup.add(m); return m; };
      if (!extras.range) {
        // tee sign, a bench and a ball washer beside the tee
        const fx = H.teeBox ? Math.max(0, H.teeBox.hw + H.teeBox.hd * Math.abs(Math.sin(H.teeBox.yaw)) - 3) : 0, ty = hgt(-6 - fx, 0);
        const sign = document.createElement('canvas'); sign.width = 256; sign.height = 160;
        const g2 = sign.getContext('2d'); g2.fillStyle = '#1f3d2b'; g2.fillRect(0, 0, 256, 160); g2.strokeStyle = '#e8d9a8'; g2.lineWidth = 6; g2.strokeRect(6, 6, 244, 148);
        g2.fillStyle = '#e8d9a8'; g2.font = 'bold 64px serif'; g2.textAlign = 'center'; g2.fillText(String(H.no || 1), 128, 78);
        g2.font = 'bold 26px sans-serif'; g2.fillText(`PAR ${H.par}  ·  ${H.yd} YDS`, 128, 128);
        const tex = new THREE.CanvasTexture(sign); tex.colorSpace = THREE.SRGBColorSpace;
        add(new THREE.BoxGeometry(0.08, 1.1, 0.08), wood, (-6.2 - fx), ty + 0.55, 2.2);
        const board = add(new THREE.BoxGeometry(0.06, 0.62, 0.98), [wood, wood, wood, wood, new THREE.MeshLambertMaterial({ map: tex }), wood], (-6.2 - fx), ty + 1.25, 2.2);
        board.rotation.y = -Math.PI / 2 + 0.35;
        const by = hgt((-7.5 - fx), 5);
        add(new THREE.BoxGeometry(1.6, 0.06, 0.4), wood, (-7.5 - fx), by + 0.45, 5, 0.3);
        add(new THREE.BoxGeometry(1.6, 0.4, 0.05), wood, (-7.6 - fx), by + 0.72, 5.2, 0.3);
        for (const sx of [-0.7, 0.7]) add(new THREE.BoxGeometry(0.06, 0.45, 0.36), metal, -7.5 - fx + sx * Math.cos(0.3), by + 0.22, 5 - sx * Math.sin(0.3), 0.3);
        const wy = hgt(5.5 + fx, 3);
        add(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 6), metal, 5.5 + fx, wy + 0.45, 3);
        add(new THREE.BoxGeometry(0.22, 0.26, 0.14), toon('#2f6fd6'), 5.5 + fx, wy + 1.0, 3);
        // yardage posts: red 100, white 150, blue 200 from the middle of the green
        const gx = H.green.x, gd = H.green.d;
        for (const [yd, col] of [[100, '#d83a2e'], [150, '#f2f2f2'], [200, '#2f6fd6']]) {
          const dist = yd * 0.9144; if (dist > H.total - 20) continue;
          let best = null;
          for (let s2 = 0; s2 < H.total; s2 += 2) { const a = alongLine(H.line, s2); const e = Math.abs(Math.hypot(a.x - gx, a.d - gd) - dist); if (!best || e < best.e) best = { e, a }; }
          if (!best || best.e > 4) continue;
          for (const side of [-1, 1]) {
            const off = H.fw / 2 + 2.5, x = best.a.x + best.a.hd * off * side, d = best.a.d - best.a.hx * off * side;
            add(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 6), toon(col), x, hgt(x, d) + 0.3, -d);
          }
        }
        // a rake by each bunker
        for (const bk of H.bunkers.slice(0, 8)) {
          const a = hash(bk.x, bk.d) * 6.28, x = bk.x + Math.cos(a) * (bk.r + 1.2), d = bk.d + Math.sin(a) * (bk.r + 1.2);
          const r1 = add(new THREE.CylinderGeometry(0.015, 0.015, 1.5, 4), white, x, hgt(x, d) + 0.04, -d); r1.rotation.set(Math.PI / 2, 0, a);
          r1.rotation.order = 'YXZ'; r1.rotation.y = -a;
        }
      }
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
    if (H.pin && !extras.range) holeGroup.add(makeFlag(H.pin.x, H.pin.d, groundY(H.pin.x, H.pin.d), '#e8322c'));
    if (extras.range) {
      const colors = ['#e8322c', '#f2c12e', '#2f7de1', '#ffffff', '#8b3fd9'];
      extras.range.forEach((t, i) => {
        holeGroup.add(makeFlag(t.x, t.d, groundY(t.x, t.d), colors[i % 5], false));
        const sign = makeLabel(String(t.yd), colors[i % 5]);
        sign.position.set(t.x + (t.x > 0 ? 14 : -14), hgt(t.x, t.d) + 3, -t.d); sign.scale.set(5, 2.5, 1); holeGroup.add(sign);
      });
    }
    // indoors (the glass field's neon warehouse): the hole as built is put away and the room stands in its place
    room = null; indoor = !!(course && course.indoor); glowStyle = GLOW_STYLES.has(H.styleName || (course && course.style) || '');
    if (indoor) {
      for (const c of holeGroup.children) c.visible = false;
      room = buildWarehouse(H.height(0, 150), H.height(0, 0)); holeGroup.add(room.group);
      scene.background = new THREE.Color('#06070d'); scene.fog = new THREE.FogExp2('#0a0b16', 0.0019);
      sun.castShadow = false; sun.intensity = 0.06; sun.color.set('#b9b0ff'); hemi.color.set('#40457a'); hemi.groundColor.set('#141522'); hemi.intensity = 0.55; hemiBase = 0.55;
      U.uHazeDen.value = 1 / 900; U.uHazeCol.value.set('#0a0b16');
      room.setWind(windDir0, windSpd);
    }
    // golf poker's card room (Dec 30): the course is put away, the room is black, and the felt mark brings the lamps
    // and the chip stacks with it (js/cardroom.js); the lights are turned down and warmed so the lamps' pools read
    cardRoom = !!(course && course.cardRoom);
    if (cardRoom) {
      for (const c of holeGroup.children) c.visible = false;
      scene.background = new THREE.Color('#000000'); scene.fog = new THREE.Fog('#000000', 260, 620);
      sun.castShadow = false; sun.intensity = 0.5; sun.color.set('#fff0dc'); hemi.color.set('#fff6ea'); hemi.groundColor.set('#1a140f'); hemi.intensity = 0.7; hemiBase = 0.7;
      U.uHazeDen.value = 1 / 4000; U.uHazeCol.value.set('#000000');
    }
    sky.visible = !indoor && !cardRoom;
    scene.add(holeGroup);
    makeLife(st, H.styleName, course);
    life.visible = !indoor && !cardRoom; if (leaves) leaves.visible = !indoor && !cardRoom; if (motes) motes.visible = !indoor && !cardRoom;
  }
  let room = null, indoor = false, cardRoom = false, windDir0 = 0;

  // The flag and its hole. The hole is real size (4.25 in across, 4 in deep) and really open: a disc that clears the
  // depth where the hole is, drawn after the ground, so the inside of the cup and a ball dropping into it show through.
  const cups = [];
  const punchMat = new THREE.ShaderMaterial({
    vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); gl_FragDepth = 0.99999; }',
    depthFunc: THREE.AlwaysDepth, depthWrite: true, colorWrite: false
  });
  // a freshly cut cup (Andrew, Dec 25: easier to see when putting): a clean white rim and a dark inside
  const cupWall = new THREE.MeshBasicMaterial({ color: 0x2b2216, side: THREE.BackSide });
  const cupRim = new THREE.MeshBasicMaterial({ color: 0xfbfbf4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const cupLiner = new THREE.MeshBasicMaterial({ color: 0xf2f2ea, side: THREE.BackSide });
  const cupBottom = new THREE.MeshBasicMaterial({ color: 0x140f09 });
  const cupHalo = new THREE.MeshBasicMaterial({ color: 0x1f3d12, transparent: true, opacity: 0.28, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  function makeFlag(x, d, y, color, withCup = true) {
    const gp = new THREE.Group();
    const stick = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 2.2, 6), new THREE.MeshLambertMaterial({ color: 0xf5f5f5 }));
    pole.position.set(0, 1.0, 0); pole.renderOrder = 4;
    const flag = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 2.1, 0), new THREE.Vector3(0.9, 1.85, 0), new THREE.Vector3(0, 1.6, 0)]), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    flag.renderOrder = 4;
    stick.add(pole, flag);
    gp.add(stick);
    gp.userData.flag = flag; gp.userData.stick = stick;
    if (withCup) {
      const punch = new THREE.Mesh(new THREE.CircleGeometry(0.054, 32), punchMat);
      punch.rotation.x = -Math.PI / 2; punch.position.y = 0.004; punch.renderOrder = 2;
      const inside = new THREE.Group();
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.08, 32, 1, true), cupWall); wall.position.y = -0.062;
      const liner = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.022, 32, 1, true), cupLiner); liner.position.y = -0.011;
      const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.054, 24), cupBottom); bottom.rotation.x = -Math.PI / 2; bottom.position.y = -0.102;
      for (const m of [wall, liner, bottom]) { m.renderOrder = 3; inside.add(m); }
      const rim = new THREE.Mesh(new THREE.RingGeometry(0.054, 0.066, 40), cupRim); rim.rotation.x = -Math.PI / 2; rim.position.y = 0.006; rim.renderOrder = 3;
      // from the far end of a putt the open hole is only a sliver of its far wall, so a dark disc over it shows the hole
      // as a dark hole; it fades away as the camera comes within a few metres, where you see into the real cup
      const dark = new THREE.Mesh(new THREE.CircleGeometry(0.054, 32), new THREE.MeshBasicMaterial({ color: 0x15110b, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
      dark.rotation.x = -Math.PI / 2; dark.position.y = 0.007; dark.renderOrder = 4; dark.visible = false;
      // a soft darker ring of grass round the cup, as round a freshly cut hole: it reads from the far end of a long putt
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.3, 48), cupHalo); halo.rotation.x = -Math.PI / 2; halo.position.y = 0.005; halo.renderOrder = 1;
      // from far off the hole is too small to see, so a soft ring on the green marks it instead
      const far = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.32, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false }));
      far.rotation.x = -Math.PI / 2; far.position.y = 0.03;
      gp.add(punch, inside, far, rim, halo, dark);
      gp.userData.dark = dark; gp.userData.punch = punch; gp.userData.inside = inside; gp.userData.far = far; gp.userData.rim = rim; gp.userData.halo = halo;
      for (const m of [punch, inside, rim, dark]) m.scale.set(cupK, m === inside ? 1 : cupK, cupK);
      cups.push(gp);
    }
    gp.position.set(x, y, -d);
    return gp;
  }
  // the flagstick comes out once the ball is on the green
  function setFlagIn(on) { SHD.dirty = true; for (const c of cups) if (c.userData.stick) c.userData.stick.visible = on; }
  function makeLabel(text, color) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(20,30,20,0.75)'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = color; g.fillRect(0, 0, 256, 14);
    g.fillStyle = '#fff'; g.font = 'bold 72px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 74);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.set(8, 4, 1); return s;
  }

  // ---------- golf poker's cards, painted on the field: one patch of ground per card, fanned out from the tee ----------
  // (m: a0, a1 in degrees across, r0, r1 metres out, rank text, suit 0 to 3, dim = already held, hot = just taken)
  const CARD_SUIT = ['\u2660', '\u2665', '\u2666', '\u2663'], CARD_INK = ['#4b5566', '#d9696d', '#d9696d', '#4b5566'];
  // golf poker's cards (Dec 30): square cards lying face up on the felt, one painted canvas each. The rank and suit
  // are drawn tall, since from the tee a card is seen nearly edge on.
  function makeCard(m) {
    const cw = 256, ch = 256;
    const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d');
    const pad = 10, rr = 26;
    const round = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    // a soft shadow on the felt, then the card
    round(pad + 4, pad + 6, cw - 2 * pad, ch - 2 * pad, rr); g.fillStyle = 'rgba(20,45,35,0.28)'; g.fill();
    round(pad, pad, cw - 2 * pad, ch - 2 * pad, rr);
    g.fillStyle = '#f6efdc'; g.fill();
    g.lineWidth = m.hot ? 12 : 3; g.strokeStyle = m.hot ? '#f2c95b' : 'rgba(150,130,95,0.5)'; g.stroke();
    const q = pad + 14; round(q, q, cw - 2 * q, ch - 2 * q, rr * 0.7); g.lineWidth = 2; g.strokeStyle = CARD_INK[m.suit] === '#d9696d' ? 'rgba(217,105,109,0.35)' : 'rgba(75,85,102,0.3)'; g.stroke();
    const ink = CARD_INK[m.suit];
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    // rank above suit, both stretched tall (x 1.7) so they still read from a low angle
    g.save(); g.translate(cw / 2, ch * 0.34); g.scale(1, 1.7); g.font = `700 ${m.rank === '10' ? 66 : 80}px Georgia, serif`; g.fillText(m.rank, 0, 0); g.restore();
    g.save(); g.translate(cw / 2, ch * 0.72); g.scale(1, 1.5); g.font = '62px serif'; g.fillText(CARD_SUIT[m.suit], 0, 0); g.restore();
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const geo = new THREE.PlaneGeometry(m.x1 - m.x0 - m.gap, m.d1 - m.d0 - m.gap);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    mat.color.setScalar(0.95);
    const mesh = new THREE.Mesh(geo, mat); mesh.rotation.x = -Math.PI / 2;
    const cx = (m.x0 + m.x1) / 2, cd = (m.d0 + m.d1) / 2; mesh.position.set(cx, H.height(cx, cd) + 0.08, -cd);
    mesh.renderOrder = 3; return mesh;
  }
  // the felt and its rail: a giant card table. Painted felt (a soft green with brush dabs and a darker edge) from just
  // in front of the tee to the back wall, and a padded rail with a wooden cap along the sides and the back, where the
  // invisible walls stand. One texture, kept for the session.
  let feltTex = null;
  function feltTexture() {
    if (feltTex) return feltTex;
    const N = 512, c = document.createElement('canvas'); c.width = N; c.height = N; const g = c.getContext('2d');
    g.fillStyle = '#4f9a78'; g.fillRect(0, 0, N, N);
    const R = rngLocal(77);
    for (let i = 0; i < 2600; i++) {
      const x = R() * N, y = R() * N, r = 3 + R() * 14, l = R();
      g.fillStyle = l < 0.5 ? `rgba(38,110,82,${0.05 + R() * 0.07})` : `rgba(120,190,150,${0.04 + R() * 0.06})`;
      g.beginPath(); g.ellipse(x, y, r * 1.6, r, R() * 3.14, 0, 6.283); g.fill();
    }
    feltTex = new THREE.CanvasTexture(c); feltTex.colorSpace = THREE.SRGBColorSpace; feltTex.wrapS = feltTex.wrapT = THREE.RepeatWrapping; feltTex.anisotropy = 8;
    return feltTex;
  }
  function rngLocal(seed) { let a = seed >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }
  function makeFelt(m) {
    const grp = new THREE.Group();
    const x0 = -m.wallX, x1 = m.wallX, d0 = m.d0, d1 = m.wallD, w = x1 - x0, dd = d1 - d0;
    const tex = feltTexture().clone(); tex.needsUpdate = true; tex.repeat.set(w / 24, dd / 24);
    // the felt, a little darker toward its edges (a second, untextured layer under the edge)
    const felt = new THREE.Mesh(new THREE.PlaneGeometry(w, dd), new THREE.MeshLambertMaterial({ map: tex, color: '#ffffff' }));
    felt.rotation.x = -Math.PI / 2; felt.position.set(0, 0.03, -(d0 + d1) / 2); felt.receiveShadow = true; grp.add(felt);
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(w + 3, dd + 3), new THREE.MeshLambertMaterial({ color: '#2f6f55' }));
    edge.rotation.x = -Math.PI / 2; edge.position.set(0, 0.02, -(d0 + d1) / 2 - 1.5); grp.add(edge);
    // the front line of the cards (25 yards): a thin painted line across the felt
    const line = new THREE.Mesh(new THREE.PlaneGeometry(m.half * 2, 0.35), new THREE.MeshBasicMaterial({ color: '#e9dcb8', transparent: true, opacity: 0.55, depthWrite: false }));
    line.rotation.x = -Math.PI / 2; line.position.set(0, 0.05, -(m.front - 0.6)); grp.add(line);
    // the rail: a padded cushion and a wooden cap, along both sides and the back
    const pad = new THREE.MeshLambertMaterial({ color: '#7d4a3c' }), cap = new THREE.MeshLambertMaterial({ color: '#b98b62' });
    const rail = (cx, cz, lx, lz) => {
      const cu = new THREE.Mesh(new THREE.BoxGeometry(lx, 0.9, lz), pad); cu.position.set(cx, 0.45, cz); cu.castShadow = true; cu.receiveShadow = true; grp.add(cu);
      const tp = new THREE.Mesh(new THREE.BoxGeometry(lx + 0.5, 0.25, lz + 0.5), cap); tp.position.set(cx, 1.02, cz); tp.castShadow = true; grp.add(tp);
    };
    const T = 1.6, L = dd + T;
    rail(x1 + T / 2, -(d0 + d1) / 2 - T / 2 + T / 2, T, L);
    rail(x0 - T / 2, -(d0 + d1) / 2 - T / 2 + T / 2, T, L);
    rail(0, -(d1 + T / 2), w + 2 * T, T);
    // the table's near edge, in front of the tee: a low wooden lip the ball flies over
    const lip = new THREE.Mesh(new THREE.BoxGeometry(w + 2 * T, 0.22, 0.5), cap); lip.position.set(0, 0.11, -d0 + 0.25); lip.castShadow = true; grp.add(lip);
    if (m.room) grp.add(buildCardRoom({ ...m }, 0).group);
    return grp;
  }
  // a ball hitting one of poker's invisible walls: a soft ring that spreads on the wall where it hit and fades
  // (subtle, so the bounce makes sense without a flash)
  const wallRings = [];
  let wallRingTex = null;
  function wallRipple(x, y, z, nx, nz) {
    if (!wallRingTex) {
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
      const gr = g.createRadialGradient(64, 64, 30, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(235,248,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128); wallRingTex = new THREE.CanvasTexture(c);
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: wallRingTex, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    m.position.set(x, y, z); m.lookAt(x + nx, y, z + nz); m.renderOrder = 11; scene.add(m);
    wallRings.push({ m, t: 0 });
  }
  function tickWallRings(dt) {
    for (let i = wallRings.length - 1; i >= 0; i--) {
      const r = wallRings[i]; r.t += dt; const k = Math.min(1, r.t / 0.9);
      r.m.scale.setScalar(1 + 7 * k); r.m.material.opacity = 0.6 * (1 - k) * (1 - k);
      if (k >= 1) { scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); wallRings.splice(i, 1); }
    }
  }

  // ---------- game marks: scoring rings, a pin for closest to the pin, the long drive grid ----------
  let marks = null;
  function setMarks(list) {
    SHD.dirty = true;
    if (marks) { scene.remove(marks); freeObj(marks); marks = null; }
    if (!list || !list.length || !H) return;
    marks = new THREE.Group();
    for (const m of list) {
      if (m.kind === 'ring') {
        const w = Math.max(0.25, m.r * 0.06);
        const ring = new THREE.Mesh(new THREE.RingGeometry(m.r - w, m.r, 48), new THREE.MeshBasicMaterial({ color: m.color || '#ffffff', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
        ring.rotation.x = -Math.PI / 2; ring.position.set(m.x, H.height(m.x, m.d) + 0.14, -m.d); marks.add(ring);
      } else if (m.kind === 'flag') {
        const fl = makeFlag(m.x, m.d, H.height(m.x, m.d), m.color || '#e8322c', false);
        if (m.scale) { fl.scale.setScalar(m.scale); fl.position.y = H.height(m.x, m.d); fl.position.x = m.x; fl.position.z = -m.d; }
        marks.add(fl);
      } else if (m.kind === 'disc') {
        const dsc = new THREE.Mesh(new THREE.CircleGeometry(m.r, 48), new THREE.MeshBasicMaterial({ color: m.color, transparent: true, opacity: m.opacity || 0.3, depthWrite: false }));
        dsc.rotation.x = -Math.PI / 2; dsc.position.set(m.x, H.height(m.x, m.d) + 0.12, -m.d); marks.add(dsc);
      } else if (m.kind === 'line') {
        const pts = [];
        for (let i = 0; i < m.pts.length - 1; i++) {
          const [ax, ad] = m.pts[i], [bx, bd] = m.pts[i + 1], n = Math.max(2, Math.ceil(Math.hypot(bx - ax, bd - ad) / 4));
          for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, d = ad + (bd - ad) * k / n; pts.push(new THREE.Vector3(x, H.height(x, d) + 0.2, -d)); }
        }
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: m.color || '#ffffff', transparent: true, opacity: 0.9 }));
        line.frustumCulled = false; marks.add(line);
      } else if (m.kind === 'card') {
        marks.add(makeCard(m));
      } else if (m.kind === 'felt') {
        marks.add(makeFelt(m));
      } else if (m.kind === 'label') {
        const sp = makeLabel(m.text, m.color || '#ffffff'); sp.position.set(m.x, H.height(m.x, m.d) + 3, -m.d); sp.scale.set(5, 2.5, 1); marks.add(sp);
      }
    }
    scene.add(marks);
  }
  // ---------- the glass field (a practice game): one instanced mesh of pastel glass blocks, icons on the special ones,
  // and a few glows that flash where the ball touches. A spent block (paid out already this game) goes clear.
  let glassM = null, glassIcons = null, glassF = null, glassSpent = new Set(), glassHalf = new Set();
  const glassGlow = [], GLC = new THREE.Color(), GLW = new THREE.Color('#ffffff'), GLS = new THREE.Color('#e9f1f2');
  // a tile's neon: brighter than white, so the bloom gives it its halo; a spent one dims to a faint outline
  const glassCol = (i, c) => { const b = glassF.tiles[i]; c.set(b.sp ? SPECIAL[b.sp].c : TIERS[b.tier].c); c.multiplyScalar(glassSpent.has(i) && b.sp !== 'boost' ? (glassHalf.has(i) ? 1.0 : 0.42) : 2.3); return c; };   // half lit: coming back
  function glassIcon(text, ring) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,0.0)'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = ring; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 50, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffffff'; g.font = '700 54px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 68);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  // the light on a glass block: a bright bevel round its edge, a softer inner line and one faint diagonal streak, laid
  // on as glow so it stays white whatever the block's colour
  let sheenTex = null;
  function glassSheen() {
    if (sheenTex) return sheenTex;
    // the neon tube round the edge, a fainter line inside it, and the dark glass in the middle
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = 'rgb(46,46,46)'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgb(255,255,255)'; g.lineWidth = 5; g.strokeRect(4.5, 4.5, 119, 119);
    g.strokeStyle = 'rgb(90,90,90)'; g.lineWidth = 2.5; g.strokeRect(16, 16, 96, 96);
    sheenTex = new THREE.CanvasTexture(c); sheenTex.colorSpace = THREE.SRGBColorSpace; sheenTex.anisotropy = 8;
    return sheenTex;
  }
  function setGlass(F, spent) {
    SHD.dirty = true;
    if (glassM) { scene.remove(glassM); glassM.geometry.dispose(); glassM.material.dispose(); glassM = null; }
    if (glassIcons) { scene.remove(glassIcons); freeObj(glassIcons); glassIcons = null; }
    for (const q of glassGlow) { scene.remove(q.m); q.m.geometry.dispose(); q.m.material.dispose(); }
    glassGlow.length = 0;
    for (const q of glassPops) { scene.remove(q.sp); q.sp.material.dispose(); }
    glassPops.length = 0;
    glassF = F; glassSpent = new Set(spent || []);
    if (!F || !H) return;
    const s = GF.cell - 0.4, geo = new THREE.BoxGeometry(s, GF.top, s);
    geo.translate(0, GF.top / 2, 0);
    // the top face bright, the sides a shade darker: a glass block catches the light on top and its edges read
    const nrm = geo.attributes.normal, cols = new Float32Array(nrm.count * 3);
    for (let k = 0; k < nrm.count; k++) { const up = nrm.getY(k) > 0.5 ? 1 : 0.62; cols[k * 3] = cols[k * 3 + 1] = cols[k * 3 + 2] = up; }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, map: glassSheen(), transparent: true, opacity: 0.94, fog: true });
    glassM = new THREE.InstancedMesh(geo, mat, F.tiles.length);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < F.tiles.length; i++) {
      const x = tileX(i), d = tileD(i);
      m4.makeTranslation(x, H.height(x, d), -d); glassM.setMatrixAt(i, m4);
      glassM.setColorAt(i, glassCol(i, GLC));
    }
    glassM.instanceMatrix.needsUpdate = true; glassM.instanceColor.needsUpdate = true;
    glassM.frustumCulled = false; glassM.renderOrder = 1;
    scene.add(glassM);
    glassIcons = new THREE.Group();
    const tex = {}, pg = new THREE.PlaneGeometry(GF.cell * 0.78, GF.cell * 0.78);
    F.tiles.forEach((b, i) => {
      if (!b.sp) return;
      const t = tex[b.sp] || (tex[b.sp] = glassIcon(SPECIAL[b.sp].label, '#ffffff'));
      const m = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(SPECIAL[b.sp].c).lerp(new THREE.Color('#ffffff'), 0.55).multiplyScalar(2.2), transparent: true, depthWrite: false, fog: true }));
      m.rotation.x = -Math.PI / 2; const x = tileX(i), d = tileD(i); m.position.set(x, H.height(x, d) + GF.top + 0.02, -d); m.userData.i = i; m.renderOrder = 2;
      glassIcons.add(m);
    });
    scene.add(glassIcons);
    // the glows: soft light squares laid on a block for a moment when the ball touches it
    const gg = new THREE.PlaneGeometry(GF.cell * 1.15, GF.cell * 1.15);
    for (let k = 0; k < 14; k++) {
      const m = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 3; scene.add(m); glassGlow.push({ m, t: 0, life: 0 });
    }
  }
  // a block the ball just touched: it flashes white and glows, then settles into its spent look (if it paid)
  const glassPops = [], popTex = new Map();
  function popSprite(text, col) {
    const key = text + col; let t = popTex.get(key);
    if (!t) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d');
      g.font = '800 64px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 10; g.strokeStyle = 'rgba(40,52,64,0.55)'; g.strokeText(text, 128, 50); g.fillStyle = col; g.fillText(text, 128, 50);
      t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; popTex.set(key, t);
    }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, fog: false }));
    sp.renderOrder = 5; return sp;
  }
  function glassHit(i, spend, text) {
    if (!glassM || !glassF || i < 0) return;
    const x = tileX(i), d = tileD(i), y = H.height(x, d) + GF.top + 0.03;
    const q = glassGlow.reduce((a, b) => b.life <= 0 ? b : (a.life <= 0 ? a : (b.t / b.life > a.t / a.life ? b : a)), glassGlow[0]);
    if (q) { q.m.position.set(x, y, -d); q.t = 0; q.life = 0.9; q.i = i; q.spend = spend; q.m.visible = true; q.m.material.color.copy(glassCol(i, GLC)).multiplyScalar(0.6); }
    burst('glass', { x, y, z: -d }, 0, glassF.tiles[i].sp ? SPECIAL[glassF.tiles[i].sp].c : TIERS[glassF.tiles[i].tier].c);
    if (spend) glassSpent.add(i);
    if (text) {
      const b = glassF.tiles[i], sp = popSprite(text, b.sp ? '#ffffff' : '#fffaf0');
      // a steady size on screen whatever the distance: set each frame from the camera
      sp.position.set(x, y + 1.2, -d); scene.add(sp); glassPops.push({ sp, t: 0, y0: y + 1.2 });
    }
    SHD.dirty = true;
  }
  function stepGlass(dt) {
    if (!glassM) return;
    let any = false;
    for (const q of glassGlow) {
      if (q.life <= 0) continue;
      q.t += dt; const u = q.t / q.life; any = true;
      if (u >= 1) { q.life = 0; q.m.visible = false; glassM.setColorAt(q.i, glassCol(q.i, GLC)); glassM.instanceColor.needsUpdate = true; continue; }
      q.m.material.opacity = 0.85 * Math.pow(1 - u, 1.6); q.m.scale.setScalar(1 + 0.25 * u);
      // the block itself: white at the touch, easing back to its own colour (or clear, once spent)
      glassCol(q.i, GLC).lerp(GLW, 0.6 * (1 - u)); GLC.multiplyScalar(1 + 1.6 * (1 - u)); glassM.setColorAt(q.i, GLC); glassM.instanceColor.needsUpdate = true;
    }
    for (let k = glassPops.length - 1; k >= 0; k--) {
      const q = glassPops[k]; q.t += dt;
      if (q.t > 1.3) { scene.remove(q.sp); q.sp.material.dispose(); glassPops.splice(k, 1); continue; }
      const dist = camera.position.distanceTo(q.sp.position), sz = Math.max(1.2, dist * 0.055);
      q.sp.scale.set(sz * 2.67, sz, 1); q.sp.position.y = q.y0 + sz * 0.6 + q.t * sz * 0.9; q.sp.material.opacity = q.t < 0.9 ? 1 : 1 - (q.t - 0.9) / 0.4;
    }
    if (glassIcons) for (const m of glassIcons.children) { const sp = glassSpent.has(m.userData.i) && glassF.tiles[m.userData.i].sp !== 'boost'; if (m.visible === sp) m.visible = !sp; }
  }
  function setGlassSpent(spent, half) { glassSpent = new Set(spent || []); glassHalf = new Set(half || []); if (!glassM) return; for (let i = 0; i < glassF.tiles.length; i++) glassM.setColorAt(i, glassCol(i, GLC)); glassM.instanceColor.needsUpdate = true; SHD.dirty = true; }
  // ---------- ghosts: a pale ball where each of the best few players left each shot, with their name and the shot ----------
  // The label keeps one small size on screen whatever the distance, and sits low so it never covers the hole.
  let ghostG = null, ghostL = [];
  // how much the ghosts show (Andrew, Dec 28): fully while the hole is shown and when a ball comes to rest, faded away
  // once the view is at the shot, faint while the player looks round, and gone for the swing. The game sets the target;
  // each frame eases toward it.
  let ghostA = 1, ghostWant = 1;
  function setGhostFade(a, now) { ghostWant = Math.max(0, Math.min(1, a)); if (now) ghostA = ghostWant; }
  let ghostT = 0;
  function fadeGhosts() {
    // (by the clock, not the frame's step, so a slow frame doesn't hold the ghosts on screen)
    const now = performance.now() / 1000, dt = Math.min(0.5, Math.max(0, now - (ghostT || now))); ghostT = now;
    if (!ghostG) return;
    const was = ghostA; ghostA += (ghostWant - ghostA) * Math.min(1, dt * (ghostWant > ghostA ? 4 : 2.2));
    if (Math.abs(ghostA - ghostWant) < 0.004) ghostA = ghostWant;
    if (ghostA === was && ghostG.userData.a === ghostA) return;
    ghostG.userData.a = ghostA; ghostG.visible = ghostA > 0.01; SHD.dirty = true;
    for (const o of ghostG.children) if (o.material) { o.material.opacity = (o.userData.op || 1) * ghostA; for (const e of o.children) if (e.userData.edge) e.material.opacity = 0.25 * ghostA; }
  }
  // labels that would sit on top of one another show only the first (the better player's), the rest keep their ball
  const gV = new THREE.Vector3();
  function declutterGhosts() {
    if (!ghostG || !ghostL.length) return;
    const P = camera.projectionMatrix.elements, shown = [];
    for (const sp of ghostL) {
      gV.copy(sp.position).project(camera);
      const hw = sp.scale.x * sp.userData.lw * P[0] * 0.5, h = sp.scale.y * P[5], x = gV.x, y = gV.y + h * 0.5;
      let free = gV.z < 1 && Math.abs(x) < 1.2 && Math.abs(y) < 1.2;
      if (free) for (const r of shown) if (Math.abs(r.x - x) < r.hw + hw + 0.01 && Math.abs(r.y - y) < h * 0.95) { free = false; break; }
      if (free) shown.push({ x, y, hw });
      if (sp.visible !== free) { sp.visible = free; SHD.dirty = true; }
    }
  }
  function setGhosts(list) {
    SHD.dirty = true;
    if (ghostG) { scene.remove(ghostG); freeObj(ghostG); ghostG = null; }
    otherBalls = otherBalls.filter(b => b.userData.kind !== 'ghost');
    if (!list || !list.length || !H) return;
    ghostG = new THREE.Group(); ghostL = [];
    // (every ball in view is one size, the player's own: see ballSize(); the colour is a thin ring on the ground and
    // the name tag, never anything that reads as a bigger ball)
    const ballGeo = new THREE.SphereGeometry(1, 12, 8), ringGeo = new THREE.RingGeometry(0.46, 0.5, 40);
    for (const m of list.slice(0, 64)) {
      const y = H.height(m.x, m.d);
      const b = new THREE.Mesh(ballGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false, fog: false })); b.userData.kind = 'ghost';
      b.userData.op = 0.6; b.userData.at = { x: m.x, y }; addEdge(b, 0.25); b.position.set(m.x, y + ballSize(), -m.d); b.scale.setScalar(ballSize()); ghostG.add(b); otherBalls.push(b);
      const r = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: m.color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, fog: false }));
      r.userData.op = 0.7; r.rotation.x = -Math.PI / 2; r.position.set(m.x, y + 0.03, -m.d); ghostG.add(r);
      const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
      const text = `${String(m.name).slice(0, 12)} ${m.n}`; g.font = '600 34px system-ui, sans-serif';
      const w = Math.min(248, g.measureText(text).width + 34);
      g.fillStyle = 'rgba(16,28,22,0.62)'; g.beginPath(); g.roundRect((256 - w) / 2, 8, w, 48, 24); g.fill();
      g.fillStyle = m.color; g.beginPath(); g.arc((256 - w) / 2 + 17, 32, 7, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text, (256 - w) / 2 + 30, 33);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false, fog: false, opacity: 0.95 }));
      sp.userData.op = 0.95; sp.scale.set(0.17, 0.0425, 1); sp.renderOrder = 5; sp.userData.lw = w / 256; ghostL.push(sp); sp.center.set(0.5, 0); sp.position.set(m.x, y + 0.5, -m.d); ghostG.add(sp);
    }
    // (new ghosts show at full first, then ease to whatever the moment wants: ones that arrive after the view is at the
    // shot are seen for a moment before they fade, rather than never)
    ghostA = 1; scene.add(ghostG); ghostG.userData.a = -1; fadeGhosts();
  }
  // ---------- online match: where each friend's ball lies on this hole, with their name, and their shot as they hit it ----------
  // (Andrew, Dec 28: "a name marker on the course and tracer for when a shot happens"). Friends at one spot share a marker.
  let peerG = null, peerKey = '', peerL = [];
  function setPeers(list) {
    const key = JSON.stringify(list || []); if (key === peerKey) return; peerKey = key; SHD.dirty = true;
    if (peerG) { scene.remove(peerG); freeObj(peerG); peerG = null; } peerL = []; otherBalls = otherBalls.filter(b => b.userData.kind !== 'peer');
    if (!list || !list.length || !H) return;
    peerG = new THREE.Group();
    const ballGeo = new THREE.SphereGeometry(1, 16, 10), ringGeo = new THREE.RingGeometry(0.46, 0.5, 40);
    for (const m of list.slice(0, 8)) {
      const y = H.height(m.x, m.d);
      const b = new THREE.Mesh(ballGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: BALL_EMISSIVE, fog: false })); b.userData.kind = 'peer'; b.userData.at = { x: m.x, y }; addEdge(b);
      b.position.set(m.x, y + ballSize(), -m.d); b.scale.setScalar(ballSize()); peerG.add(b); otherBalls.push(b);
      const r = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: m.color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, fog: false }));
      r.rotation.x = -Math.PI / 2; r.position.set(m.x, y + 0.03, -m.d); peerG.add(r);
      const c = document.createElement('canvas'); c.width = 320; c.height = 72; const g = c.getContext('2d');
      const text = String(m.name).slice(0, 22); g.font = '700 36px system-ui, sans-serif';
      const w = Math.min(312, g.measureText(text).width + 44);
      g.fillStyle = 'rgba(13,42,54,0.78)'; g.beginPath(); g.roundRect((320 - w) / 2, 8, w, 54, 27); g.fill();
      g.fillStyle = m.color; g.beginPath(); g.arc((320 - w) / 2 + 22, 35, 9, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text, (320 - w) / 2 + 38, 36);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false, fog: false }));
      sp.scale.set(0.2, 0.045, 1); sp.renderOrder = 6; sp.center.set(0.5, 0); sp.position.set(m.x, y + 0.7, -m.d); peerG.add(sp); peerL.push(sp);
    }
    scene.add(peerG);
  }
  // a friend's shot: their tracer draws along the flight as it happens, then fades. A few at once at most; it never
  // touches the camera, the aim or the meter.
  const peerTrails = [];
  function peerShot(pts, color) {
    if (!Array.isArray(pts) || pts.length < 2) return;
    let tr = peerTrails.find(q => !q.live);
    if (!tr) { if (peerTrails.length >= 4) tr = peerTrails.reduce((a, b) => a.t0 < b.t0 ? a : b); else { const line = fatLine(64, { width: 2, color: 0xffffff, edge: 0x1d3340, opacity: 0.9, order: 5 }); scene.add(line); tr = { line }; peerTrails.push(tr); } }
    const flat = []; for (const q of pts.slice(0, 64)) flat.push(q[0], q[1], q[2]);
    tr.flat = flat; tr.n = flat.length / 3; tr.t0 = performance.now() / 1000; tr.live = true; tr.dur = Math.min(3.2, Math.max(0.8, tr.n * 0.07));
    // the same blue as every other line; the friend's own colour is its edge, beside their name marker
    tr.line.material.uniforms.uColor.value.set(LINE_BLUE); tr.line.material.uniforms.uEdge.value.set(color || LINE_EDGE); tr.line.material.uniforms.uOpacity.value = 0.9; tr.line.visible = true;
    tr.line.set(flat, 1); SHD.dirty = true;
  }
  function stepPeerTrails() {
    if (!peerTrails.length) return;
    const now = performance.now() / 1000;
    for (const tr of peerTrails) {
      if (!tr.live) continue;
      const u = (now - tr.t0) / tr.dur;
      if (u < 1) tr.line.set(tr.flat, Math.max(2, Math.ceil(tr.n * u)));
      else if (u < 1 + 3 / tr.dur) { if (!tr.full) { tr.line.set(tr.flat, tr.n); tr.full = true; } }
      else { const f = 1 - (now - tr.t0 - tr.dur - 3) / 1.5; tr.line.material.uniforms.uOpacity.value = 0.9 * Math.max(0, f); if (f <= 0) { tr.live = false; tr.full = false; tr.line.visible = false; } }
      SHD.dirty = true;
    }
  }
  function clearPeers() { setPeers(null); for (const tr of peerTrails) { tr.live = false; tr.line.visible = false; } }
  // flags fly downwind: dir is where the air goes (radians, 0 = toward -z, + to the right), speed in m/s
  let windAng = 0, windSpd = 0;
  function setWind(dir, speed) { windDir0 = dir; if (room) room.setWind(dir, speed || 0); windAng = Math.atan2(Math.cos(dir), Math.sin(dir)); windSpd = speed || 0; U.uWind.value.set(Math.sin(dir) * (speed || 0) / 5, -Math.cos(dir) * (speed || 0) / 5); }

  // ---------- ball, tracer, aim ----------
  // the ball sits on the ground as drawn (not just the maths of the hill), and lifts off it in flight
  const ballAt = { x: 0, y: 0, z: 0, above: 0, surfY: 0 };
  const ballQ = new THREE.Quaternion(), qStep = new THREE.Quaternion(), qAxis = new THREE.Vector3();
  let ballR = 0.055;
  function setBall(x, y, z, visible = true, spin = null, dt = 0) {
    const d = -z, gh = H ? H.height(x, d) : 0;
    ballMoving = Math.abs(ballAt.x - x) + Math.abs(ballAt.z - z) + Math.abs((ballAt.y || 0) - y) > 1e-4 || ballGroup.visible !== visible; ballAt.y = y;
    ballAt.x = x; ballAt.z = z; ballAt.above = y - gh < -0.004 ? y - gh : Math.max(0, y - gh); ballAt.surfY = H ? groundY(x, d) : y;
    ballGroup.visible = visible;
    // turn the ball the way it spins: a rolling velocity S turns it about (up x S) at |S| / radius
    if (spin && dt > 0) {
      const sp = Math.hypot(spin.x, spin.z);
      if (sp > 1e-3) {
        const ang = Math.min(0.55, sp * dt / ballR);   // past about 5 turns a second it would only strobe
        qAxis.set(spin.z / sp, 0, -spin.x / sp);
        qStep.setFromAxisAngle(qAxis, ang); ballQ.premultiply(qStep); ball.quaternion.copy(ballQ);
      }
    }
    shadow.position.set(x, ballAt.surfY + 0.02, z); shadow.visible = visible && ballAt.above < 60 && ballAt.above > -0.004;
    scaleBall();
  }
  // The ball and the hole, one rule (Andrew, Dec 30: "It's huge, then it's small. When putting, it started huge and
  // shrunk as it approached the cup ... it needs to be uniform, visible and done right"):
  //  - the hole is always drawn at one size, cupK times a real hole, and the game catches the ball in exactly that
  //    hole (physics: env.cupScale), with the ball in it drawn at the same scale, so the two keep their real proportion
  //  - putting, from the moment the putt is set up until the ball drops or stops, the ball keeps that one size
  //  - otherwise the ball is never smaller on screen than a set share of the picture (so a far ball stays easy to
  //    follow on a projector) and never smaller than its putting size; there is no extra size in flight, on a tee
  //    or near the hole any more. Going to and from the putting size is eased over about a second, so
  //    nothing pops, except when the camera cuts to a new view
  const BALL_REAL = 0.02135;
  // the smallest the ball is drawn: its width as a share of the picture's height (with the old flight size folded in)
  const BALL_SHARE = 0.0105;
  let cupK = 1.25, puttOn = false, ballRNow = 0, ballT = 0, ballSnap = true, ballWp = 0;
  // One size for every ball in the picture (Andrew, Dec 30, the third time: "golf balls are STILL weird and different
  // sizes ... With 2 balls on the green, one is massive, the other tiny"): the player's own ball sets it by the rule
  // below, and the others on the hole (the room's other players, online friends, ghosts) are drawn at that same size,
  // every frame, so any two balls in view are the same size in the world and nearer simply looks bigger.
  let otherBalls = [];
  function ballSize() { return ballRNow || BALL_REAL * cupK; }
  // the size a ball is drawn at this far from the camera: its one real size, never under BALL_MIN_PX across
  // The world size off the green is a fixed 2.4 times a real ball, so it reads at address on a phone (at true size it
  // was 3 or 4 pixels across); near the hole and on putts it eases to the hole's own scale, so it never looks bigger
  // than the cup. Only a far ball is held at BALL_MIN_PX across.
  const BALL_FULL = 2.4;
  // (a far ball is held at about 5.5 px across on a phone or laptop, scaled up a little on a big screen)
  const ballMinPx = hpx => 5.5 * Math.max(0.85, Math.min(1.6, hpx / 720));
  let ballWorld = BALL_REAL * BALL_FULL;
  function ballRAt(dist) {
    const tanH = Math.tan((camera.fov || 55) * Math.PI / 360), hpx = renderer.domElement.clientHeight || 600;
    return Math.max(ballWorld, ballMinPx(hpx) / 2 * dist * tanH * 2 / hpx);
  }
  const _ob = new THREE.Vector3();
  function sizeOthers() {
    for (const b of otherBalls) {
      _ob.set(b.position.x, b.userData.at.y, b.position.z);
      const r = ballRAt(camera.position.distanceTo(_ob));
      if (b.scale.x !== r) { b.scale.setScalar(r); b.position.y = b.userData.at.y + r; }
    }
  }
  function setCupScale(k) { cupK = k || 1; ballSnap = true; for (const c of cups) for (const m of [c.userData.punch, c.userData.inside, c.userData.rim, c.userData.dark]) if (m) m.scale.set(cupK, m === c.userData.inside ? 1 : cupK, cupK); }
  function scaleBall() {
    scaleAimMark();
    const p = new THREE.Vector3(ballAt.x, ballAt.surfY + ballAt.above + ballR, ballAt.z);
    const dist = camera.position.distanceTo(p);
    const tanH = Math.tan((camera.fov || 55) * Math.PI / 360), small = BALL_REAL * cupK;
    // One world size through address, flight, bounce, roll, rest, chips, putts and replays (Andrew, Dec 30: it "becomes
    // the size of a basketball" in the air). It used to be kept at least 1% of the picture's height, so it grew as
    // the camera fell back. Now only a far ball is held at a couple of pixels, and the blue tracer shows the flight.
    // how far it is drawn at its putting size: all the way while putting; on a ball rolling up to the hole after a
    // chip or an approach, more the nearer it gets, so it never looks bigger than the hole it drops into
    let wp = puttOn ? 1 : 0;
    if (!puttOn && H && H.pin && ballAt.above < 0.3) {
      const dc = Math.hypot(ballAt.x - H.pin.x, -ballAt.z - H.pin.d);
      if (dc < 3) wp = 1 - Math.max(0, Math.min(1, (dc - 0.6) / 2.4));
    }
    // that share is eased (the size itself follows the camera's distance at once, so a ball in flight never lags), and
    // settles exactly, so a putt's set-up comes to rest at one size
    const now = performance.now() / 1000, dt = Math.min(0.1, Math.max(0, now - ballT)); ballT = now;
    if (ballSnap || Math.abs(ballWp - wp) < 0.01) { ballWp = wp; ballSnap = false; }
    else ballWp += (wp - ballWp) * Math.min(1, dt / 0.45);
    ballWorld = BALL_REAL * BALL_FULL + (small - BALL_REAL * BALL_FULL) * ballWp;
    ballRNow = ballRAt(dist);
    const r = ballRNow;
    ballR = r;
    ball.scale.setScalar(r);
    ballGroup.position.set(ballAt.x, ballAt.surfY + ballAt.above + r, ballAt.z);
    shadow.scale.setScalar(r / 0.055 * Math.max(0.3, 1 - ballAt.above / 60));
    const moving = camMode === 'shot' || camMode === 'follow' || camMode === 'land';
    flyK += ((moving ? 1 : 0) - flyK) * 0.12;
    // the finder glow: only when the ball itself would be too small to see (under about 4 pixels across), and never on or
    // near a green, so it can't read as a bigger ball (it is a small soft light then, not a disc)
    const px = r / (dist * tanH) * (renderer.domElement.clientHeight || 600), nearGreen = !!(H && H.pin && Math.hypot(ballAt.x - H.pin.x, -ballAt.z - H.pin.d) < 40);
    // (the finder glow is off: it made a far ball look bigger; the blue tracer and the ball's dark edge do that job)
    const gw = 0 * px * (nearGreen ? 0 : 1);
    glow.material.opacity += ((gw * (ballGroup.visible ? 1 : 0)) - glow.material.opacity) * 0.2;
    glow.scale.setScalar(dist * tanH * 2 * 10 / (renderer.domElement.clientHeight || 600));
    sizeOthers();
    // the hole: only drawn open when you are near enough to see into it (its size never changes)
    for (const c of cups) {
      const cd = camera.position.distanceTo(c.position);
      c.userData.punch.visible = c.userData.inside.visible = c.userData.rim.visible = c.userData.halo.visible = cd < 45;
      // further than a few metres: the dark disc shows the hole, and the white rim and liner dim toward the grass, so it
      // reads as a hole and not a white dash (eased with the distance, never blinking; the hole keeps its size)
      const fk = Math.max(0, Math.min(1, (cd - 3) / 4));
      if (c.userData.dark) { c.userData.dark.visible = cd < 45 && fk > 0.01; c.userData.dark.material.opacity = 0.9 * fk; }
      if (c === cups[0]) { cupHalo.opacity = 0.28 + 0.34 * fk; cupRim.color.setRGB(0.984 - 0.8 * fk, 0.984 - 0.72 * fk, 0.957 - 0.83 * fk); cupLiner.color.setRGB(0.95 - 0.75 * fk, 0.95 - 0.78 * fk, 0.92 - 0.8 * fk); }
      if (c.userData.far) c.userData.far.material.opacity = Math.min(0.4, Math.max(0, (cd - 8) / 20));
    }
  }
  let flyK = 0;
  // (tests: the ball's drawn size and the camera, every frame)
  function ballInfo() { const ob = otherBalls.filter(b => b.parent && b.parent.visible !== false), hp = renderer.domElement.clientHeight || 600, th = Math.tan((camera.fov || 55) * Math.PI / 360); return { world: ballWorld, minPx: ballMinPx(hp), othersPx: ob.map(b => b.scale.x * hp / (camera.position.distanceTo(b.position) * th)), others: ob.map(b => b.scale.x), glow: glow.material.opacity, y: ballGroup.position.y, pinD: H && H.pin ? Math.hypot(ballGroup.position.x - H.pin.x, -ballGroup.position.z - H.pin.d) : null, r: ballR, px: ballR * (renderer.domElement.clientHeight || 600) / (camera.position.distanceTo(ballGroup.position) * Math.tan((camera.fov || 55) * Math.PI / 360)), dist: camera.position.distanceTo(ballGroup.position), tanH: Math.tan((camera.fov || 55) * Math.PI / 360), putt: puttOn, cam: { x: camera.position.x, y: camera.position.y, z: camera.position.z }, cupK, cups: cups.map(c => c.userData.rim ? c.userData.rim.scale.x : 1) }; }
  function setTrail(pts, n) {
    const a = trailGeo.attributes.position.array;
    const m = Math.min(MAXP, n != null ? n : pts.length);
    for (let i = 0; i < m; i++) { a[i * 3] = pts[i].x; a[i * 3 + 1] = pts[i].y + 0.05; a[i * 3 + 2] = pts[i].z; }
    trail.set(a, m);
  }
  // opts: { bend: the shape picked, -1 to 1 (+ starts left on screen and curls back right), hole: {x, z} to keep clear }
  // the line's first stretch, eased so it runs smoothly off the tee (Dec 31: a raised tee's edge made it lumpy), never
  // dipping under the ground
  function smoothStart(a, raw, j12, lift = 0.15) {
    const top = Math.min(AIM_N - 1, j12 + 4);
    for (let pass = 0; pass < 3; pass++) {
      const y = []; for (let i = 0; i <= top; i++) y.push(a[i * 3 + 1]);
      for (let i = 1; i < top; i++) a[i * 3 + 1] = Math.max(raw[i] + lift * 0.8, (y[i - 1] + 2 * y[i] + y[i + 1]) / 4);
    }
  }
  // a line along the ground from sa to sb metres out, lifted over the smoothed ground, bending by bulge over the shot's
  // whole length (dist)
  function fillPath(a, from, heading, dist, sa, sb, lift, bulge) {
    const rx = Math.cos(heading), rz = Math.sin(heading);
    for (let i = 0; i < AIM_N; i++) {
      const s = sa + (sb - sa) * i / (AIM_N - 1), u = Math.max(0, Math.min(1, s / Math.max(0.1, dist))), off = bulge * 4 * u * (1 - u) * (1 + 0.35 * (1 - 2 * u));
      const x = from.x + Math.sin(heading) * s + rx * off, z = from.z - Math.cos(heading) * s + rz * off;
      a[i * 3] = x; a[i * 3 + 1] = H.height(x, -z); a[i * 3 + 2] = z;
    }
    // the ground under it smoothed (a tee box's edge would kink it); it is drawn over the ground, so a dip is never seen
    const raw = []; for (let i = 0; i < AIM_N; i++) raw.push(a[i * 3 + 1]);
    for (let i = 0; i < AIM_N; i++) { let sm = 0, w = 0; for (let k = -5; k <= 5; k++) { const j = Math.max(0, Math.min(AIM_N - 1, i + k)); sm += raw[j]; w++; } a[i * 3 + 1] = Math.max(raw[i] - 0.1, sm / w) + lift; }
    // off a raised tee, the first stretch runs straight down to the ground ahead rather than over the tee's edge
    // (from the height of the ball's own ground, not the ground where the line starts: off a raised tee that was lower
    // and the line's start folded back over the ball)
    const j12 = Math.min(AIM_N - 1, Math.round(12 / Math.max(0.1, sb - sa) * (AIM_N - 1)));
    if (j12 > 1) { const y0 = Math.max(raw[0], from.y - 0.02) + lift, y1 = a[j12 * 3 + 1]; for (let i = 0; i < j12; i++) a[i * 3 + 1] = Math.max(raw[i] + lift, y0 + (y1 - y0) * i / j12); smoothStart(a, raw, j12, lift); }
  }
  // the blue line: on every shot but a putt a short line for direction only, about 14 m, drawn as on the practice
  // games (Andrew, Jan 1: "The way it's shown in poker and the glass game, apply that style for all modes and games");
  // the white arch and the landing mark still show the whole shot where the aim guide gives them. A putt's line runs
  // on to just short of the cup. opts.noRing: no landing mark (practice games, Direction Only).
  const AIM_SHORT = 14;
  function setAim(from, heading, dist, visible = true, putting = false, opts = null) {
    // a putt shows only its line: a landing ring a metre past the cup looked like a big chalk circle
    aimLine.visible = visible; target.visible = visible && !putting && !(opts && opts.noRing);
    if (!visible || !H) return;
    const L = putting ? dist : Math.min(AIM_SHORT, dist);
    aimLine.material.uniforms.uWidth.value = 9;
    // (it fades in just past the ball and keeps clear of the cup only: a 6 ft putt's whole line used to sit inside
    // the fades, so it showed nothing)
    aimLine.material.uniforms.uIn.value.set(0, putting ? 0.2 : 0.5);
    aimLine.material.uniforms.uClear.value.set(0.12, 0.3);
    const bend = opts && opts.bend ? Math.max(-1, Math.min(1, opts.bend)) : 0;
    // the shape: out the other side, then back to the line at the end (about how far out a full shot starts)
    const bulge = -Math.sign(bend) * Math.pow(Math.abs(bend), 0.8) * Math.min(dist * 0.06, 14);
    // the line starts a hand's width ahead of the ball on a putt, and half a metre out on any other shot, fading in,
    // so from behind a teed-up ball nothing of it shows under or behind the ball (Jan 2: it ran down through the ball
    // on the tee); it floats barely over the ground (Dec 30 and 31)
    fillPath(aimArr, from, heading, dist, Math.min(L * 0.3, putting ? 0.15 : 0.5), L, 0.025, bulge);
    // off a raised tee (or any ball above the ground ahead) the short line stays level with the ball, like a laser, so it
    // points out from the ball rather than down the slope and back under it on screen (Jan 2); over rising ground it
    // keeps to the ground
    if (!putting) { const yb = from.y - 0.02; for (let i = 0; i < AIM_N; i++) aimArr[i * 3 + 1] = Math.max(aimArr[i * 3 + 1], yb); }
    // the whole shot's line, for the white arch over it in camera and touch play
    fillPath(fullArr, from, heading, dist, Math.min(dist * 0.3, 0.5), dist, 0.15, bulge);
    aimLine.set(aimArr, AIM_N);
    const hole = opts && opts.hole;
    // the line only keeps clear of the cup where it ends there: a chip whose line runs past the flag stays one piece
    // (Dec 31: from the fringe it was cut in two round the hole)
    let clearHole = !!hole;
    if (hole && !putting) { const along = (hole.x - from.x) * Math.sin(heading) - (hole.z - from.z) * Math.cos(heading); if (along < L - 1.5) clearHole = false; }
    aimLine.material.uniforms.uHole.value.set(clearHole ? hole.x : 0, clearHole ? 0 : -999, clearHole ? hole.z : 1e6);
    const tx = from.x + Math.sin(heading) * dist, tz = from.z - Math.cos(heading) * dist;
    target.position.set(tx, H.height(tx, -tz) + 0.12, tz);
    aimMarkAt = { dist, hole: opts && opts.hole ? { x: opts.hole.x, z: opts.hole.z } : null }; scaleAimMark();
  }
  function scaleAimMark() {
    if (!target.visible || !aimMarkAt) return;
    const d = camera.position.distanceTo(target.position);
    // about 7% of the picture's height across, whatever the distance, drawn flat as if lying on the ground
    const tanH = Math.tan((camera.fov || 55) * Math.PI / 360), w = 0.075 * d * tanH * 2;
    target.scale.set(w, w * 108 / 256, 1);
    // over the flag it thins away, so the flag stays readable on an approach
    const hl = aimMarkAt.hole, dh = hl ? Math.hypot(target.position.x - hl.x, target.position.z - hl.z) : 1e9;
    target.material.opacity = 0.2 + 0.8 * Math.max(0, Math.min(1, (dh - 0.25 * w) / (0.6 * w)));
  }

  // ---------- keyboard shot preview: the curve along the ground, where it lands and where it should stop ----------
  const prevGroup = new THREE.Group(); prevGroup.visible = false; scene.add(prevGroup);
  const prevArr = new Float32Array(120 * 3), arcArr = new Float32Array(120 * 3);
  const prevLine = fatLine(120, { width: 3, color: 0xffe066, edge: 0x4a3606, opacity: 0.95, dash: 1.8, gap: 1.1, speed: 6, pulse: 0.35, depthTest: false, order: 6 });
  prevGroup.add(prevLine);
  // the flight in the air: a soft white ribbon with a light that runs out along it, so you see the shape of the shot
  const arcLine = fatLine(120, { width: 2.5, color: 0xffffff, edge: 0x3a4a5a, opacity: 0.5, pulse: 0.6, speed: 12, fade: 0.5, order: 5 });
  prevGroup.add(arcLine);
  const landRing = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false }));
  landRing.rotation.x = -Math.PI / 2; landRing.renderOrder = 6; prevGroup.add(landRing);
  const landDot = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.35, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthTest: false }));
  landDot.rotation.x = -Math.PI / 2; landDot.renderOrder = 6; prevGroup.add(landDot);
  const rollArr = new Float32Array(2 * 3);
  const rollLine = fatLine(2, { width: 2.5, color: 0xffffff, edge: 0x24331f, opacity: 0.8, depthTest: false, order: 6 });
  prevGroup.add(rollLine);
  // the moment of impact: a quick ring of light at the ball and a small shake of the camera
  const ringTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 30, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,240,0)'); gr.addColorStop(0.7, 'rgba(255,250,215,0.95)'); gr.addColorStop(1, 'rgba(255,250,215,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  flash.renderOrder = 12; scene.add(flash);
  let flashT = 9, shakeT = 9, shakeAmp = 0;
  function impact(at, power = 1, jolt = 0) {
    flash.position.set(at.x, at.y + 0.06, at.z); flashT = 0; shakeT = 0; shakeAmp = 0.04 + 0.08 * Math.min(1.2, power) + jolt * 0.16;
  }
  function stepImpact(dt) {
    flashT += dt; shakeT += dt; if (wallRings.length) tickWallRings(dt);
    const k = Math.min(1, flashT / 0.35);
    flash.material.opacity = flashT < 0.35 ? (1 - k) * 0.95 : 0;
    const d = camera.position.distanceTo(flash.position);
    flash.scale.setScalar(Math.max(0.2, d * 0.05) * (0.5 + 2.2 * k));
    if (shakeT < 0.22) { const a = shakeAmp * (1 - shakeT / 0.22); camera.position.x += Math.sin(shakeT * 90) * a; camera.position.y += Math.cos(shakeT * 77) * a * 0.7; }
  }
  // a marker over the landing spot that keeps the same size on screen however far away it is
  const markTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.strokeStyle = '#1a1a1a'; g.lineWidth = 14; g.beginPath(); g.arc(64, 54, 34, 0, 7); g.stroke();
    g.strokeStyle = '#ffe066'; g.lineWidth = 9; g.beginPath(); g.arc(64, 54, 34, 0, 7); g.stroke();
    g.fillStyle = '#ffe066'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 4; g.beginPath(); g.moveTo(52, 96); g.lineTo(76, 96); g.lineTo(64, 122); g.closePath(); g.fill(); g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const landMark = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex, transparent: true, depthTest: false, depthWrite: false }));
  landMark.renderOrder = 11; landMark.center.set(0.5, 0); prevGroup.add(landMark);
  function scalePreview() {
    if (!prevGroup.visible) return;
    const d = camera.position.distanceTo(landRing.position), k = Math.max(0.6, d * 0.045);
    landMark.scale.set(k, k, 1); landMark.position.set(landRing.position.x, landRing.position.y + 0.1, landRing.position.z);
  }
  // The full guide (Andrew, Dec 30): the blue ribbon on the ground and the white arch above it for the shot's height;
  // putts show the ribbon alone. The old yellow dashes, ring and white roll line are gone.
  //   pr.pts: the keyboard's clean full swing (the ribbon follows it on the ground, carry and roll, wind and all)
  //   pr.hts: [[share of the carry, height]] only, laid over the ribbon as it is (camera and touch play)
  function setPreview(pr) {
    prevGroup.visible = !!pr && !!H;
    prevLine.visible = landRing.visible = landDot.visible = rollLine.visible = landMark.visible = false;
    target.material.color.set(0xffffff);
    if (!pr || !H) return;
    if (pr.hts) {
      // the arch over the shot's whole ground line: its points, lifted by the flight's height at that share
      const m = Math.min(120, AIM_N), b3 = arcArr;
      const at = u => { let lo = 0; while (lo < pr.hts.length - 2 && pr.hts[lo + 1][0] < u) lo++; const A = pr.hts[lo], B = pr.hts[Math.min(pr.hts.length - 1, lo + 1)]; const f = B[0] > A[0] ? Math.max(0, Math.min(1, (u - A[0]) / (B[0] - A[0]))) : 0; return A[1] + (B[1] - A[1]) * f; };
      for (let i = 0; i < m; i++) { const u = i / (m - 1), j = Math.round(u * (AIM_N - 1)) * 3; b3[i * 3] = fullArr[j]; b3[i * 3 + 1] = fullArr[j + 1] - 0.15 + at(u); b3[i * 3 + 2] = fullArr[j + 2]; }
      arcLine.set(arcArr, m); arcLine.visible = true;
      return;
    }
    const pts = pr.pts, n = Math.min(120, pts.length), b2 = arcArr;
    for (let i = 0; i < n; i++) { const p = pts[Math.round(i * (pts.length - 1) / Math.max(1, n - 1))]; b2[i * 3] = p.x; b2[i * 3 + 1] = p.y; b2[i * 3 + 2] = p.z; }
    arcLine.set(arcArr, n); arcLine.visible = true;
    // (the blue line stays the short one that setAim drew: Jan 1, the same as on the practice games)
    // the landing mark where it comes down (a soft red when it would go out)
    const L = pr.land; target.position.set(L.x, groundY(L.x, -L.z) + 0.12, L.z); target.visible = true;
    if (pr.out) target.material.color.set(0xff8a7a);
    aimMarkAt = { dist: pr.carry, hole: aimMarkAt && aimMarkAt.hole }; scaleAimMark();
    if (false) {
    const a = prevArr;
    for (let i = 0; i < n; i++) {
      const p = pts[Math.round(i * (pts.length - 1) / Math.max(1, n - 1))];
      a[i * 3] = p.x; a[i * 3 + 1] = groundY(p.x, -p.z) + 0.15; a[i * 3 + 2] = p.z;
      b2[i * 3] = p.x; b2[i * 3 + 1] = p.y; b2[i * 3 + 2] = p.z;
    }
    prevLine.set(prevArr, n); arcLine.set(arcArr, n);
    const L = pr.land, E = pr.end;
    const k = Math.max(1, pr.carry / 45);
    landRing.position.set(L.x, groundY(L.x, -L.z) + 0.12, L.z); landRing.scale.setScalar(k * 1.6);
    landDot.visible = !pr.out; rollLine.visible = !pr.out;
    landDot.position.set(E.x, groundY(E.x, -E.z) + 0.12, E.z); landDot.scale.setScalar(k);
    const r = rollArr;
    r[0] = L.x; r[1] = groundY(L.x, -L.z) + 0.14; r[2] = L.z; r[3] = E.x; r[4] = groundY(E.x, -E.z) + 0.14; r[5] = E.z;
    rollLine.set(rollArr, 2);
    landRing.material.color.set(pr.out ? 0xff5a4a : 0xffe066);
    }
  }

  // ---------- the golfer ----------
  // no golfer on screen (Andrew's choice): a stand-in that does nothing keeps the swing timing code simple
  const golfer = { root: { visible: false }, phase: 'address', place() {}, backswing() {}, holdTop() {}, followMeter() {}, strike(cb) { cb && cb(); }, address() {}, update() {}, hide() {}, show() {}, debugPose() {} };

  // ---------- little bits that fly: turf, sand, water, the tee ----------
  const PN = 500;
  const partMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), toon(0xffffff, 0), PN);
  partMesh.frustumCulled = false; partMesh.count = PN;
  const parts = [];
  const pm4 = new THREE.Matrix4(), pq = new THREE.Quaternion(), pe = new THREE.Euler(), psc = new THREE.Vector3(), ppos = new THREE.Vector3(), pcol = new THREE.Color();
  for (let i = 0; i < PN; i++) { parts.push({ life: 0 }); partMesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); partMesh.setColorAt(i, pcol.set('#ffffff')); }
  scene.add(partMesh);
  let pNext = 0;
  function emit(n, at, opts) {
    for (let i = 0; i < n; i++) {
      const p = parts[pNext]; pNext = (pNext + 1) % PN;
      const a = (opts.heading || 0) + (Math.random() - 0.5) * (opts.spread || 1.2);
      const sp = opts.speed[0] + Math.random() * (opts.speed[1] - opts.speed[0]);
      const up = opts.up[0] + Math.random() * (opts.up[1] - opts.up[0]);
      const fwd = opts.back ? -1 : 1;
      p.x = at.x + (Math.random() - 0.5) * (opts.jit || 0.05); p.y = at.y + 0.02; p.z = at.z + (Math.random() - 0.5) * (opts.jit || 0.05);
      p.vx = Math.sin(a) * sp * fwd; p.vy = up; p.vz = -Math.cos(a) * sp * fwd;
      p.life = p.max = opts.life[0] + Math.random() * (opts.life[1] - opts.life[0]);
      p.size = opts.size[0] + Math.random() * (opts.size[1] - opts.size[0]);
      p.drag = opts.drag || 0.6; p.g = opts.g == null ? 9.8 : opts.g; p.rot = Math.random() * 6; p.spin = (Math.random() - 0.5) * 20;
      p.sx = opts.shape ? opts.shape[0] : 1; p.sy = opts.shape ? opts.shape[1] : 1;
      partMesh.setColorAt(pNext === 0 ? PN - 1 : pNext - 1, pcol.set(opts.colors[Math.floor(Math.random() * opts.colors.length)]));
    }
    partMesh.instanceColor.needsUpdate = true;
  }
  // a ball came down at (x, d): deer near it bolt, gulls near it lift off and fly away
  function startle(x, d) {
    for (const p of deer) {
      const dx = p.x - x, dd = p.d - d, dist = Math.hypot(dx, dd);
      if (dist < 34 && p.mode !== 'flee') { const k = 16 / Math.max(1, dist); p.mode = 'flee'; p.left = 5; p.tx = p.x + dx * k; p.td = p.d + dd * k; }
    }
    for (const q of gulls) {
      if (q.mode !== 'sit') continue;
      const dx = q.x - x, dd = q.d - d, dist = Math.hypot(dx, dd);
      if (dist < 28) { const a = Math.atan2(dx, dd) + (hash(q.x, q.d) - 0.5) * 1.2, sp = 5 + hash(q.d, q.x) * 2; q.mode = 'hop'; q.t = 0; q.vx = Math.sin(a) * sp; q.vd = Math.cos(a) * sp; q.vy = 3.0; q.wait = hash(q.x * 3, q.d) * 0.45; }
    }
  }
  // rings spreading on the water where the ball went in: thin, soft and a little uneven, a pale crest with a faint
  // shadowed trough just outside it, taking the sky's light and fading as they widen. One small quad for all three.
  const RIPPLE_R = 3.6;
  const rippleMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uT: { value: 0 }, uSky: { value: new THREE.Color(0xeaf2f6) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP; uniform float uT; uniform vec3 uSky;
void main(){
  float r = length(vP), a = atan(vP.y, vP.x), lit = 0.0, dark = 0.0;
  for (int k = 0; k < 3; k++) {
    float t = uT - float(k) * 0.42; if (t <= 0.0) continue;
    float life = 2.3 + float(k) * 0.3, u = t / life; if (u >= 1.0) continue;
    float rk = (0.15 + ${RIPPLE_R.toFixed(1)} * (1.0 - exp(-t * 0.9)) * (1.0 - float(k) * 0.18)) * (1.0 + 0.035 * sin(3.0 * a + float(k) * 2.1) + 0.02 * sin(7.0 * a + 1.3));
    float w = 0.022 + 0.022 * u, fade = pow(1.0 - u, 2.6) * smoothstep(0.0, 0.15, t);
    float x = (r - rk) / w;
    float brk = 0.35 + 0.65 * smoothstep(-0.6, 0.9, sin(4.0 * a + float(k) * 1.7) * 0.6 + sin(9.0 * a + 2.0 + float(k)) * 0.4);
    lit += exp(-x * x * 1.6) * fade * brk;
    dark += exp(-(x - 1.6) * (x - 1.6) * 1.2) * fade;
  }
  float al = clamp(lit * 0.3 + dark * 0.08, 0.0, 0.45);
  vec3 col = mix(vec3(0.15, 0.22, 0.28), uSky, lit / max(lit + dark * 0.25, 1e-4));
  gl_FragColor = vec4(col, al);
}` });
  function ripple(at) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(RIPPLE_R * 2.4, RIPPLE_R * 2.4), rippleMat());
    m.rotation.x = -Math.PI / 2; m.position.set(at.x, at.y + 0.04, at.z); m.renderOrder = 6; scene.add(m);
    if (scene.fog && scene.fog.color) m.material.uniforms.uSky.value.copy(scene.fog.color).lerp(new THREE.Color(0xffffff), 0.45);
    ripples.push({ m, t: 0, life: 3.4 });
  }
  function burst(kind, at, heading = 0, tint = null) {
    if (kind === 'splash' || kind === 'skip') ripple(at);
    const st = H ? H.style : { rough: '#5f8f3e', sand: '#e9d9a6', fairway: '#7fbf4d' };
    if (kind === 'divot') {
      emit(26, at, { heading, spread: 0.7, speed: [2, 6], up: [2, 5], life: [0.8, 1.5], size: [0.02, 0.045], colors: [st.fairway, st.rough, '#6b4a2b', '#7a5a35'], drag: 0.9 });
      emit(2, at, { heading, spread: 0.3, speed: [3, 5], up: [3, 4.5], life: [1.2, 1.6], size: [0.07, 0.1], shape: [1.6, 0.35], colors: ['#5c7a34'], drag: 0.4 });
    } else if (kind === 'rough') emit(36, at, { heading, spread: 1.0, speed: [1.5, 4.5], up: [1.5, 4], life: [0.7, 1.3], size: [0.01, 0.025], shape: [0.3, 2.4], colors: [st.rough, '#9ab65a', '#7e9c44'], drag: 1.6, g: 4 });
    else if (kind === 'sand') emit(80, at, { heading, spread: 1.4, speed: [1, 5], up: [2, 5.5], life: [0.8, 1.6], size: [0.012, 0.03], colors: [st.sand, '#d9c48c', '#f2e4b8'], drag: 1.2 });
    else if (kind === 'tee') { emit(1, at, { heading, spread: 0.4, speed: [2.5, 4], up: [3, 4], life: [1.2, 1.4], size: [0.02, 0.02], shape: [0.35, 2.6], colors: ['#ffffff'], drag: 0.3, back: false }); emit(8, at, { heading, spread: 1.2, speed: [1, 3], up: [1, 2.5], life: [0.5, 0.9], size: [0.008, 0.015], colors: [st.fairway, st.rough], drag: 1.2 }); }
    else if (kind === 'impact') emit(10, at, { heading, spread: 1.6, speed: [3, 7], up: [0.5, 2.5], life: [0.12, 0.25], size: [0.006, 0.012], colors: ['#ffffff', '#fff6c8'], drag: 2, g: 0 });
    else if (kind === 'perfect') { emit(44, at, { heading, spread: 3.1, speed: [4, 10], up: [0.5, 4], life: [0.25, 0.5], size: [0.02, 0.045], colors: ['#ffffff', '#ffe36b', '#ffd23f'] }); }
    else if (kind === 'land') emit(8, at, { heading, spread: 3.1, speed: [0.5, 1.5], up: [0.8, 1.8], life: [0.4, 0.7], size: [0.008, 0.016], colors: [st.rough, st.fairway], drag: 1.4 });
    else if (kind === 'sandland') emit(30, at, { heading, spread: 3.1, speed: [0.5, 2], up: [1, 2.5], life: [0.6, 1.1], size: [0.01, 0.025], colors: [st.sand, '#f2e4b8'], drag: 1.2 });
    else if (kind === 'splash') emit(60, at, { heading, spread: 3.1, speed: [0.3, 2.2], up: [2.5, 6], life: [0.7, 1.3], size: [0.015, 0.04], colors: ['#ffffff', '#d8ecf8', '#a9d2ee'], drag: 0.5 });
    else if (kind === 'lava') emit(30, at, { heading, spread: 3.1, speed: [0.5, 2.5], up: [1.5, 4], life: [0.5, 1.0], size: [0.02, 0.05], colors: ['#3a3a3e', '#55524f', '#2a2a2c'], drag: 0.6 });
    else if (kind === 'confetti') { emit(120, at, { heading, spread: 3.1, speed: [1, 5], up: [6, 11], life: [2.2, 3.4], size: [0.05, 0.09], shape: [1.6, 0.25], colors: ['#ff5a5a', '#ffd84a', '#5ad1ff', '#7ee07e', '#ff9ad6', '#ffffff'], drag: 1.1, g: 3.2 }); }
    else if (kind === 'boost') { emit(40, at, { heading, spread: 3.1, speed: [3, 8], up: [2, 6], life: [0.3, 0.6], size: [0.03, 0.06], colors: ['#ffffff', tint || '#2ef2e0', '#aafcff'], drag: 1.6, g: 3 }); }
    else if (kind === 'glass') { emit(26, at, { heading, spread: 3.1, speed: [1.2, 4.5], up: [1.5, 4.5], life: [0.35, 0.75], size: [0.03, 0.07], colors: ['#ffffff', tint || '#ffffff', '#fff6d8'], drag: 1.2, g: 6 }); }
    else if (kind === 'skip') emit(18, at, { heading, spread: 3.1, speed: [0.3, 1.5], up: [1.5, 3], life: [0.5, 0.8], size: [0.012, 0.025], colors: ['#ffffff', '#d8ecf8'], drag: 0.6 });
  }
  function stepParts(dt) {
    let any = false;
    for (let i = 0; i < PN; i++) {
      const p = parts[i];
      if (p.life <= 0) continue;
      any = true;
      p.life -= dt;
      p.vy -= p.g * dt; const dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vz *= dr; p.vy *= Math.exp(-p.drag * 0.4 * dt);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt;
      const gy = H ? H.height(p.x, -p.z) : 0;
      if (p.y < gy) { p.y = gy; p.vy *= -0.2; p.vx *= 0.4; p.vz *= 0.4; p.spin *= 0.5; }
      const k = p.life <= 0 ? 0 : p.size * Math.min(1, p.life / Math.min(0.25, p.max));
      ppos.set(p.x, p.y, p.z); pq.setFromEuler(pe.set(p.rot, p.rot * 0.7, 0)); psc.set(k * p.sx, k * p.sy, k);
      pm4.compose(ppos, pq, psc); partMesh.setMatrixAt(i, pm4);
    }
    if (any) partMesh.instanceMatrix.needsUpdate = true;
  }
  // divot marks left behind
  let divots = [];
  function divotMark(at, heading) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.24), toon('#6b5536', 0, { mat: { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 } }));
    m.rotation.set(-Math.PI / 2, 0, -heading); m.position.set(at.x + Math.sin(heading) * 0.12, (H ? H.height(at.x, -at.z) : at.y) + 0.06, at.z - Math.cos(heading) * 0.12);
    scene.add(m); divots.push(m);
  }
  function clearDivots() { for (const d of divots) { scene.remove(d); d.geometry.dispose(); } divots = []; }

  // ---------- birds, butterflies, leaves and motes ----------
  const life = new THREE.Group(); scene.add(life);
  let birds = [], flutter = [], leaves = null, motes = null, whales = [], dolphins = [], turtles = [], deer = [], seals = [], seaLevel = null;
  // gulls standing about by the fairway on seaside holes, and the rings on the water where a ball goes in
  let gulls = [], ripples = [];
  function wingGeo(span, chord) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -chord * 0.5, span, 0, 0, 0, 0, chord * 0.5], 3));
    g.computeVertexNormals(); return g;
  }
  function makeLife(st, styleName, course) {
    freeObj(life); life.clear(); birds = []; flutter = []; whales = []; dolphins = []; turtles = []; deer = []; seals = []; gulls = [];
    for (const r of ripples) { scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); } ripples = [];
    const fauna = st.fauna;
    const sea = styleName === 'links' || styleName === 'coastal' || st.life === 'pirate';
    // pterosaurs over dinosaur valley, bats over the haunted course, nothing flies on Mars
    const lf = st.life, ptero = lf === 'jurassic', bat = lf === 'haunted';
    const bodyCol = ptero ? '#7a5a3a' : bat ? '#16151a' : sea ? '#f4f4f0' : '#2c2a2e', wingCol = ptero ? '#9a6e44' : bat ? '#221f28' : sea ? '#e8e8e4' : '#3a373c';
    const eagle = fauna === 'capebreton', tropic = fauna === 'tropical' || fauna === 'hawaii';
    const TROPIC = [['#d8322a', '#2a7ad0'], ['#f2c21a', '#2f9a4a'], ['#2fb06a', '#e8442a'], ['#f4f4f0', '#f4f4f0'], ['#2a6fd8', '#f2c21a']];
    const nB = lf === 'mars' ? 0 : ptero ? 3 : eagle ? 2 : quality >= 1 ? 9 : 4;
    const Lh = H.total || 300;
    for (let f = 0; f < (quality >= 1 ? 2 : 1); f++) {
      const cx = (hash(f, 3) - 0.5) * 120, cd = Lh * (0.25 + 0.5 * hash(f, 9)), R0 = 50 + 60 * hash(f, 5), hgt0 = 30 + 35 * hash(f, 7);
      for (let i = 0; i < nB; i++) {
        const b = new THREE.Group();
        const bd = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.45, 5), toon(bodyCol)); bd.rotation.x = Math.PI / 2; b.add(bd);
        const wl = new THREE.Mesh(wingGeo(0.55, 0.22), toon(wingCol, 0, { mat: { side: THREE.DoubleSide } }));
        const wr = new THREE.Mesh(wingGeo(-0.55, 0.22), toon(wingCol, 0, { mat: { side: THREE.DoubleSide } }));
        b.add(wl, wr);
        // a bald eagle: dark brown with a white head and tail, broad wings, soaring more than flapping
        if (eagle) { bd.material = toon('#3a2a1e'); wl.material = wr.material = toon('#2e2219', 0, { mat: { side: THREE.DoubleSide } }); const hd = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 0), toon('#f4f2ea')); hd.position.z = -0.24; b.add(hd); const tl = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), toon('#f4f2ea')); tl.rotation.x = -Math.PI / 2; tl.position.z = 0.27; b.add(tl); }
        // parrots and tropicbirds: bright bodies and wings
        if (tropic) { const [c1, c2] = TROPIC[(i + f * 2) % TROPIC.length]; bd.material = toon(c1); wl.material = wr.material = toon(c2, 0, { mat: { side: THREE.DoubleSide } }); }
        const sc = ptero ? 4.5 : bat ? 0.8 : eagle ? 3.4 : tropic ? 1.7 : sea ? 1.4 : 1; b.scale.setScalar(sc * (0.8 + 0.4 * hash(i, f)));
        life.add(b);
        birds.push({ g: b, wl, wr, cx: cx + (hash(i, 11) - 0.5) * 18, cd: cd + (hash(i, 13) - 0.5) * 18, R: R0 + (hash(i, 17) - 0.5) * 14, h: hgt0 + (hash(i, 19) - 0.5) * 8, ph: hash(i, 23) * 6, w: (0.12 + 0.05 * hash(f, 29)) * (f % 2 ? -1 : 1), flap: bat ? 16 + 4 * hash(i, 31) : ptero ? 2.5 : 7 + 3 * hash(i, 31), glide: bat ? -99 : hash(i, 37) * 10 });
      }
    }
    // whales offshore on a coast hole: a back that rolls up out of the water now and then, with a spout
    if ((fauna === 'capebreton' || fauna === 'hawaii') && seaLevel != null && H.sides) {
      const oc = H.sides.find(z => z.kind === 'ocean');
      if (oc) {
        const n = quality >= 1 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const s0 = Math.min(H.total, Math.max(0, H.total * (0.35 + 0.4 * hash(i, 31)))), a = alongLine(H.line, s0), l = (oc.off + 160 + 140 * hash(i, 37)) * oc.side;
          const g = new THREE.Group(); g.position.set(a.x + a.hd * l, seaLevel, -(a.d - a.hx * l)); g.rotation.y = hash(i, 41) * 6.28;
          const back = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), toon('#2b3238')); back.scale.set(2.2, 1.3, 9); g.add(back);
          const fin = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.1, 4), toon('#2b3238')); fin.position.set(0, 1.0, 3.5); fin.rotation.x = -0.5; g.add(fin);
          const fluke = new THREE.Mesh(new THREE.BoxGeometry(5, 0.25, 1.8), toon('#262c31')); fluke.position.set(0, 0, 9); g.add(fluke);
          const spout = new THREE.Mesh(new THREE.ConeGeometry(1.1, 5, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); spout.rotation.x = Math.PI; spout.position.set(0, 4, -5); g.add(spout);
          life.add(g); whales.push({ g, back, fin, fluke, spout, ph: hash(i, 43) * 40, per: 26 + 14 * hash(i, 47) });
        }
      }
    }
    // tropical seas: a pod of dolphins that leap offshore now and then, and sea turtles paddling along the shore
    if (tropic && seaLevel != null && H.sides) {
      const oc = H.sides.find(z => z.kind === 'ocean');
      if (oc) {
        const grey = toon('#6f8494'), belly = toon('#c8d2d8');
        const s0 = Math.min(H.total, H.total * (0.3 + 0.4 * hash(H.total, 3))), a = alongLine(H.line, s0), l = (oc.off + 70 + 50 * hash(H.total, 5)) * oc.side;
        const cx = a.x + a.hd * l, cd = a.d - a.hx * l, head = Math.atan2(a.hx, a.hd) + (hash(H.total, 7) < 0.5 ? 0 : Math.PI);
        for (let i = 0; i < (quality >= 1 ? 3 : 2); i++) {
          const g = new THREE.Group();
          const body = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), grey); body.scale.set(0.42, 0.42, 1.25); g.add(body);
          const under = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 5), belly); under.scale.set(0.34, 0.3, 1.0); under.position.y = -0.14; g.add(under);
          const fin = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 4), grey); fin.position.set(0, 0.48, 0.15); fin.rotation.x = -0.45; g.add(fin);
          const tail = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.28), grey); tail.position.set(0, 0, 1.35); g.add(tail);
          const nose = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 6), grey); nose.rotation.x = -Math.PI / 2; nose.position.z = -1.35; g.add(nose);
          g.scale.setScalar(1.6); g.visible = false; life.add(g);
          dolphins.push({ g, x: cx + (i - 1) * 3.5, d: cd + (hash(i, 61) - 0.5) * 6, head, ph: i * 0.45, per: 11 + 3 * hash(H.total, 9) });
        }
        // turtles: a domed shell and a head just showing at the surface, a few metres off the beach
        const shell = toon('#5a6a3a'), skin = toon('#8a9a6a');
        for (let i = 0; i < (quality >= 1 ? 2 : 1); i++) {
          const s1 = Math.min(H.total, H.total * (0.2 + 0.6 * hash(i, 71))), e = H.shore ? H.shore(oc, Math.max(oc.s0, Math.min(oc.s1, s1))) : null; if (!e) continue;
          const at = alongLine(H.line, s1), off = (e.a + 6 + 6 * hash(i, 73)) * oc.side;
          const g = new THREE.Group();
          const sh = new THREE.Mesh(new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), shell); sh.scale.set(0.55, 0.22, 0.7); g.add(sh);
          const hd = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 4), skin); hd.position.set(0, 0.02, -0.8); g.add(hd);
          const fl = [-1, 1].map(sx => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 0.16), skin); m.position.set(sx * 0.55, 0, -0.3); g.add(m); return m; });
          g.scale.setScalar(1.5); life.add(g);
          turtles.push({ g, fl, x: at.x + at.hd * off, d: at.d - at.hx * off, hx: at.hx, hd: at.hd, head: Math.atan2(at.hx, at.hd), ph: hash(i, 79) * 6 });
        }
      }
    }
    // white-tailed deer grazing at the edge of the woods, well off the line of play (scenery only)
    if (fauna === 'woods' && H.trees && H.trees.length) {
      const want = quality >= 1 ? 3 : 2;
      for (let k = 0, tries = 0; deer.length < want && tries < 300; tries++) {
        const t = H.trees[Math.floor(hash(tries, 3.7) * H.trees.length) % H.trees.length];
        const p = H.project(t.x, t.d); if (p.s < 40 || p.s > H.total - 40) continue;
        const half = H.fwHalf ? H.fwHalf(p.s) : 15, side = Math.sign(p.l) || 1;
        // stand a few metres out of the trees, on the open side
        const off = Math.abs(p.l) - t.r - 3; if (off < half + 30) continue;
        const a = alongLine(H.line, p.s), x = a.x + a.hd * off * side, d = a.d - a.hx * off * side;
        const sf = H.surface(x, d); if (sf !== 'rough' && sf !== 'native') continue;
        if (H.trees.some(u => Math.hypot(u.x - x, u.d - d) < u.r + 1.2)) continue;
        if (deer.some(q => Math.hypot(q.x - x, q.d - d) < 30)) continue;
        const g = buildDeer({ buck: hash(x * 1.3, d) < 0.35 }); g.scale.setScalar(DEER_SCALE); if (quality < 1) g.traverse(o => { o.castShadow = false; }); life.add(g);
        deer.push({ g, x, d, hx: x, hd: d, yaw: hash(x, d) * 6.28, mode: 'graze', left: 3 + hash(d, x) * 10, n: tries, tx: x, td: d });
      }
    }
    if (window.__debugScene) window.__deer = deer;   // test pictures find them here
    // gulls on a seaside hole: a few standing at the edge of the fairway where drives come down, in a few poses (head
    // forward, head turned, preening, sitting down). They hop, open their wings and fly off when a ball lands near
    // them, and don't come back on that hole. Each standing bird is one mesh and a soft shadow.
    if (styleName === 'links' || styleName === 'coastal' || styleName === 'capebreton' || st.life === 'pirate') {
      const groups = H.total > 250 ? 2 : 1, per = quality >= 1 ? 4 : 2;
      const gullMat = toon(0xffffff, 0, { flat: false, mat: { vertexColors: true, side: THREE.DoubleSide } });
      const POSES = [{}, { headYaw: 0.75 }, { headYaw: -0.6, headDip: 0.1 }, { headYaw: 0.35, headDip: 0.7 }, { loaf: true, headYaw: 0.4 }, { headDip: -0.18 }];
      const geoOf = []; const FL = gullFlight();
      for (let gI = 0; gI < groups; gI++) {
        let spot = null;
        for (let tries = 0; tries < 30 && !spot; tries++) {
          const s0 = Math.min(H.total - 40, (gI ? 0.62 : 0.42) * H.total + (hash(gI, tries) - 0.5) * 50), a = alongLine(H.line, Math.max(40, s0));
          const side = hash(tries, gI + 5) < 0.5 ? -1 : 1, off = (H.fw || 30) / 2 + 3 + hash(gI, tries + 9) * 7;
          const x = a.x + a.hd * off * side, d = a.d - a.hx * off * side, sf = H.surface(x, d);
          if ((sf === 'rough' || sf === 'native' || sf === 'fairway') && !H.trees.some(u => Math.hypot(u.x - x, u.d - d) < u.r + 2)) spot = { x, d };
        }
        if (!spot) continue;
        for (let i = 0; i < per; i++) {
          const pk = Math.floor(hash(i, gI + 51) * POSES.length);
          const geo = geoOf[pk] || (geoOf[pk] = gullGeometry(POSES[pk]));
          const g = new THREE.Group();
          const sitM = new THREE.Mesh(geo, gullMat); g.add(sitM);
          const flyM = new THREE.Mesh(FL.body, gullMat); flyM.visible = false; g.add(flyM);
          // the wings: an arm from the shoulder and a hand from the wrist, so they bend as they beat
          const wing = (geos, sx) => { const arm = new THREE.Group(); arm.position.set(sx * 0.03, 0.14, 0.02); arm.add(new THREE.Mesh(geos.arm, gullMat));
            const hand = new THREE.Group(); hand.position.set(sx * 0.27, 0, 0); hand.add(new THREE.Mesh(geos.hand, gullMat)); arm.add(hand); arm.visible = false; g.add(arm); return { arm, hand, sx }; };
          const wings = [wing(FL.L, 1), wing(FL.R, -1)];
          const a = hash(i, gI + 31) * Math.PI * 2, r = 0.7 + hash(i, gI + 37) * 2.6, x = spot.x + Math.cos(a) * r, d = spot.d + Math.sin(a) * r;
          const yaw = hash(i, gI + 41) * Math.PI * 2; g.scale.setScalar(0.95 + hash(i, gI) * 0.12);
          const sh = softShadow(); life.add(sh); life.add(g);
          gulls.push({ g, sitM, flyM, wings, sh, x, d, y: groundY(x, d), yaw, mode: 'sit', t: hash(i, gI + 43) * 5, vx: 0, vd: 0, vy: 0, wait: 0 });
        }
      }
    }
    if (window.__debugScene) window.__gulls = gulls;
    // harbour seals hauled out along the shore of a Pacific coast hole
    if (fauna === 'seals' && H.sides) {
      const oc = H.sides.find(z => z.kind === 'ocean');
      if (oc) for (let i = 0; i < (quality >= 1 ? 4 : 2); i++) {
        const s1 = Math.max(oc.s0 + 10, Math.min(Math.min(oc.s1, H.total) - 10, H.total * (0.25 + 0.5 * hash(i, 91)))), e = H.shore(oc, s1); if (!e) continue;
        const a = alongLine(H.line, s1), off = (e.a + 0.5) * oc.side, x = a.x + a.hd * off + (hash(i, 93) - 0.5) * 4, d = a.d - a.hx * off + (hash(i, 95) - 0.5) * 6;
        const g = buildSeal(); g.scale.setScalar(1.3); life.add(g);
        seals.push({ g, x, d, head: hash(i, 97) * 6.28, ph: hash(i, 99) * 10 });
      }
    }
    // butterflies near the ball
    const fc = ['#ffffff', '#ffd23f', '#ff9a3c', '#a8d8ff'];
    for (let i = 0; i < (quality >= 1 && !st.snow && !['haunted', 'mars', 'storm'].includes(lf) ? 5 : 0); i++) {
      const b = new THREE.Group();
      const m = toon(fc[i % 4], 0, { mat: { side: THREE.DoubleSide } });
      const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.06), m); wl.position.x = 0.035;
      const wr = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.06), m); wr.position.x = -0.035;
      const pl = new THREE.Group(), pr = new THREE.Group(); pl.add(wl); pr.add(wr); b.add(pl, pr);
      life.add(b);
      flutter.push({ g: b, pl, pr, x: 0, y: 0.6, z: 0, tx: 0, ty: 0.6, tz: 0, ph: Math.random() * 6, t: 0 });
    }
    // autumn leaves drifting down, and motes in the sunlight
    if (leaves) { scene.remove(leaves); freeObj(leaves); leaves = null; }
    if ((st.fall || st.snow) && quality >= 1) {
      const nL = st.snow ? 260 : 70;
      leaves = new THREE.InstancedMesh(st.snow ? new THREE.IcosahedronGeometry(0.035, 0) : new THREE.PlaneGeometry(0.08, 0.06), st.snow ? new THREE.MeshBasicMaterial({ color: 0xffffff }) : toon(0xffffff, 0, { mat: { side: THREE.DoubleSide } }), nL);
      leaves.userData.p = [];
      const lc = st.snow ? ['#ffffff', '#f4f8ff', '#eef4ff', '#ffffff'] : ['#c8642c', '#d9a23a', '#a8401f', '#e0b04a'];
      for (let i = 0; i < nL; i++) { leaves.userData.p.push({ x: 0, y: -99, z: 0, s: Math.random() * 6, r: Math.random() * 6 }); leaves.setColorAt(i, pcol.set(lc[i % 4])); }
      leaves.frustumCulled = false; scene.add(leaves);
    }
    if (motes) { scene.remove(motes); freeObj(motes); motes = null; }
    if (quality >= 1) {
      const n = 160, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 40; pos[i * 3 + 1] = -99; pos[i * 3 + 2] = (Math.random() - 0.5) * 40; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      // a soft round dot (a bare point is drawn as a square, and one drifting past the lens filled a corner)
      const dc = document.createElement('canvas'); dc.width = dc.height = 32; const dg = dc.getContext('2d');
      const rg = dg.createRadialGradient(16, 16, 0, 16, 16, 16); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.45, 'rgba(255,255,255,0.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      dg.fillStyle = rg; dg.fillRect(0, 0, 32, 32);
      motes = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff6d8, size: 0.05, map: new THREE.CanvasTexture(dc), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
      motes.frustumCulled = false; scene.add(motes);
    }
  }
  // a deer's day: it grazes, lifts its head to look round, then walks a few steps to a fresh patch near where it
  // started, turning as it goes; its feet are driven by how far it really moved, so they stay planted
  function stepDeer(p, dt) {
    const r = k => hash(p.n * 7.1 + k, p.hx * 0.37 + p.hd * 0.11);
    p.left -= dt;
    if (p.left <= 0 && p.mode !== 'flee') {
      p.n++;
      if (p.mode === 'graze') { p.mode = 'look'; p.left = 2.5 + r(1) * 4; }
      else if (p.mode === 'look') {
        const a = r(2) * Math.PI * 2, rr = 2 + r(3) * 5; p.tx = p.hx + Math.cos(a) * rr; p.td = p.hd + Math.sin(a) * rr;
        const sf = H.surface(p.tx, p.td);
        if ((sf === 'rough' || sf === 'native') && !H.trees.some(u => Math.hypot(u.x - p.tx, u.d - p.td) < u.r + 1.2)) { p.mode = 'walk'; p.left = 30; }
        else { p.mode = 'graze'; p.left = 6 + r(4) * 10; }
      } else { p.mode = 'graze'; p.left = 8 + r(5) * 12; }
    }
    let moved = 0, moving = false; if (p.scared > 0) p.scared -= dt;
    if (p.mode === 'flee') {
      // bolting from a ball that came down close: a quick run away, then a long look back
      const dx = p.tx - p.x, dd = p.td - p.d, dist = Math.hypot(dx, dd);
      if (dist < 0.4 || p.left <= 0) { p.mode = 'look'; p.left = 4 + r(7) * 3; p.hx = p.x; p.hd = p.d; p.scared = 2.5; }
      else {
        const want = Math.atan2(dx, dd), dy = ((want - p.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        p.yaw += Math.sign(dy) * Math.min(Math.abs(dy), dt * 5);
        const step = Math.min(dist, dt * 7 * Math.max(0.35, Math.cos(dy)));
        p.x += Math.sin(p.yaw) * step; p.d += Math.cos(p.yaw) * step; moved = step / DEER_SCALE; moving = true;
      }
    } else if (p.mode === 'walk') {
      const dx = p.tx - p.x, dd = p.td - p.d, dist = Math.hypot(dx, dd);
      if (dist < 0.15) { p.mode = 'graze'; p.left = 8 + r(6) * 12; }
      else {
        const want = Math.atan2(dx, dd), dy = ((want - p.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        p.yaw += Math.sign(dy) * Math.min(Math.abs(dy), dt * 1.3);
        const step = Math.min(dist, dt * 0.55 * Math.max(0.25, Math.cos(dy)));
        p.x += Math.sin(p.yaw) * step; p.d += Math.cos(p.yaw) * step; moved = step / DEER_SCALE; moving = true;
      }
    }
    const g0 = groundY(p.x, p.d);
    p.g.position.set(p.x, g0 - 0.01, -p.d); p.g.rotation.y = -p.yaw;
    const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    const ground = DEER_LEGS.map(L => { const f = -L.z * DEER_SCALE, sd = L.x * DEER_SCALE; return Math.max(-0.25, Math.min(0.25, (groundY(p.x + sy * f + cy * sd, p.d + cy * f - sy * sd) - g0) / DEER_SCALE)); });
    animateDeer(p.g, dt, { moved, moving, graze: p.mode === 'graze', look: p.mode === 'look' ? Math.sin(p.n * 2.1) * 0.9 : null, run: p.mode === 'flee', alarm: p.mode === 'flee' || (p.mode === 'look' && p.scared > 0), ground });
  }
  function stepLife(dt) {
    const t = U.uTime.value;
    const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (const q of gulls) {
      const setWings = (lift, ph) => { for (const w of q.wings) { w.arm.visible = true; w.arm.rotation.z = w.sx * (lift + Math.sin(ph) * 0.5); w.hand.rotation.z = w.sx * (Math.sin(ph - 0.9) * 0.55 + 0.05); w.arm.rotation.y = w.sx * 0.12; } };
      if (q.mode === 'sit') {
        // standing about: the odd small shift of weight
        q.t += dt; q.g.position.set(q.x, q.y, -q.d); q.g.rotation.y = -q.yaw + Math.sin(q.t * 0.31) * 0.05;
        q.sh.position.set(q.x, q.y + 0.02, -q.d); q.sh.rotation.z = -q.yaw;
      } else if (q.mode === 'hop' || q.mode === 'fly') {
        if (q.wait > 0) { q.wait -= dt; continue; }
        q.t += dt;
        if (q.mode === 'hop') {
          // a quick run and hop into the wind, wings coming open
          q.x += q.vx * 0.35 * dt; q.d += q.vd * 0.35 * dt; const gy = groundY(q.x, q.d);
          q.y = gy + Math.abs(Math.sin(q.t / 0.18 * Math.PI)) * 0.05 * Math.min(1, q.t / 0.2);
          // still on its feet for the run and hop, wings opening
          setWings(0.7 - q.t * 0.6, q.t * 9);
          if (q.t > 0.42) { q.mode = 'fly'; q.t = 0; q.flyM.visible = true; q.sitM.visible = false; }
        } else {
          q.x += q.vx * dt; q.d += q.vd * dt; q.y += q.vy * dt; q.vy = Math.max(0.7, q.vy - dt * 0.8);
          setWings(0.12, q.t * 10.5);
          if (q.t > 9) { q.mode = 'gone'; q.g.visible = false; q.sh.visible = false; continue; }
        }
        const yawF = Math.atan2(q.vx, q.vd);
        q.g.position.set(q.x, q.y, -q.d); q.g.rotation.set(q.mode === 'fly' ? -0.22 : -0.08, -yawF, 0, 'YXZ');
        const gy = groundY(q.x, q.d), up = q.y - gy; q.sh.position.set(q.x, gy + 0.02, -q.d); q.sh.material.opacity = 0.6 * (1 - smooth(0, 5, up)); q.sh.scale.setScalar(1 + up * 0.15);
      }
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i]; r.t += dt; r.m.material.uniforms.uT.value = r.t;
      if (r.t >= r.life) { scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); ripples.splice(i, 1); }
    }
    for (const w of whales) {
      // surface for about 7 seconds in every half minute or so: rise, blow, roll, show the tail, dive
      const u = ((t + w.ph) % w.per) / 7, up = u < 1 ? Math.sin(u * Math.PI) : 0;
      w.g.visible = u < 1.15;
      w.back.position.y = -1.3 + up * 1.4; w.fin.position.y = -0.8 + up * 1.6;
      w.fluke.position.y = u > 0.75 && u < 1.1 ? Math.sin((u - 0.75) / 0.35 * Math.PI) * 3 : -2; w.fluke.rotation.x = -0.6 * Math.max(0, w.fluke.position.y) / 3;
      w.spout.material.opacity = u > 0.15 && u < 0.45 ? 0.55 * Math.sin((u - 0.15) / 0.3 * Math.PI) : 0;
    }
    for (const p of dolphins) {
      // each dolphin leaps in a low arc once a cycle, a moment after the one before it
      const u = ((t * 1 + p.ph * p.per * 0.08) % p.per) / 1.6, on = u < 1;
      p.g.visible = on;
      if (on) {
        const run = (u - 0.5) * 9, x = p.x + Math.sin(p.head) * run, d = p.d + Math.cos(p.head) * run;
        p.g.position.set(x, seaLevel - 0.6 + Math.sin(u * Math.PI) * 2.4, -d);
        p.g.rotation.set(Math.cos(u * Math.PI) * 0.9, -p.head, 0, 'YXZ');
      }
    }
    for (const p of deer) stepDeer(p, dt);
    for (const p of seals) {
      p.g.position.set(p.x, H.height(p.x, p.d) - 0.05, -p.d); p.g.rotation.y = p.head;
      const u = ((t + p.ph) % 14) / 14; p.g.userData.neck.rotation.x = u > 0.7 ? -0.6 * Math.sin((u - 0.7) / 0.3 * Math.PI) : 0;
    }
    for (const p of turtles) {
      // paddling slowly along the shore and back, rising and dipping a little
      const k = Math.sin(t * 0.04 + p.ph) * 14, x = p.x + p.hx * k, d = p.d + p.hd * k;
      p.g.position.set(x, seaLevel - 0.05 + 0.04 * Math.sin(t * 0.8 + p.ph), -d);
      p.g.rotation.y = Math.atan2(-p.hx, p.hd) + (Math.cos(t * 0.04 + p.ph) > 0 ? 0 : Math.PI);
      const sw = Math.sin(t * 1.6 + p.ph) * 0.5; p.fl[0].rotation.y = sw; p.fl[1].rotation.y = -sw;
    }
    for (const b of birds) {
      const a = b.ph + t * b.w;
      const x = b.cx + Math.cos(a) * b.R, d = b.cd + Math.sin(a) * b.R * 0.7, y = b.h + Math.sin(t * 0.3 + b.ph) * 4;
      b.g.position.set(x, y, -d);
      const dx = -Math.sin(a) * b.w, dd = Math.cos(a) * b.R * 0.7 * b.w / b.R;
      b.g.rotation.set(0, Math.atan2(dx, -dd) + Math.PI, Math.sign(b.w) * 0.25);
      const gliding = Math.sin(t * 0.35 + b.glide) > 0.45;
      const fl = gliding ? 0.12 : Math.sin(t * b.flap + b.ph) * 0.7;
      b.wl.rotation.z = fl; b.wr.rotation.z = -fl;
    }
    if (flutter.length && near && near.visible && nearAt) {
      const hx = nearAt.x, hd = nearAt.d;
      for (const f of flutter) {
        f.t -= dt;
        if (f.t <= 0 || Math.hypot(f.x - hx, -f.z - hd) > 40) {
          if (Math.hypot(f.x - hx, -f.z - hd) > 40) { f.x = hx + (Math.random() - 0.5) * 24; f.z = -(hd + 14 + Math.random() * 20); f.y = 0.5; }
          f.tx = hx + (Math.random() - 0.5) * 26; f.tz = -(hd + 12 + Math.random() * 22); f.ty = 0.3 + Math.random() * 1.0; f.t = 1 + Math.random() * 2;
        }
        f.x += (f.tx - f.x) * dt * 0.6 + Math.sin(t * 3 + f.ph) * dt * 0.4; f.z += (f.tz - f.z) * dt * 0.6; f.y += (f.ty - f.y) * dt * 1.2 + Math.sin(t * 9 + f.ph) * dt * 0.3;
        const gy = H ? H.height(f.x, -f.z) : 0;
        f.g.position.set(f.x, gy + f.y, f.z); f.g.rotation.y = Math.atan2(f.tx - f.x, f.tz - f.z);
        const fl = Math.sin(t * 22 + f.ph) * 1.1; f.pl.rotation.z = fl; f.pr.rotation.z = -fl;
      }
    }
    if (leaves) {
      const P = leaves.userData.p, wx = U.uWind.value.x, wz = U.uWind.value.y;
      for (let i = 0; i < P.length; i++) {
        const p = P[i];
        if (p.y < (H ? H.height(p.x, -p.z) : 0) || Math.hypot(p.x - camPos.x, p.z - camPos.z) > 40) { p.x = camLook.x + (Math.random() - 0.5) * 40; p.z = camLook.z + (Math.random() - 0.5) * 40; p.y = (H ? H.height(p.x, -p.z) : 0) + 4 + Math.random() * 8; }
        p.y -= dt * (0.5 + 0.3 * Math.sin(t * 2 + p.s)); p.x += (wx * 0.8 + Math.sin(t + p.s) * 0.4) * dt; p.z += (wz * 0.8 + Math.cos(t * 1.3 + p.s) * 0.4) * dt; p.r += dt * 2;
        ppos.set(p.x, p.y, p.z); pq.setFromEuler(pe.set(p.r, p.r * 1.3, p.r * 0.7)); psc.set(1, 1, 1); pm4.compose(ppos, pq, psc); leaves.setMatrixAt(i, pm4);
      }
      leaves.instanceMatrix.needsUpdate = true;
    }
    if (motes) {
      // motes hang in the world and drift on the breeze; ones that fall too far from the camera wrap round to the other side
      const a = motes.geometry.attributes.position.array, wx = U.uWind.value.x * 0.25 + 0.05, wz = U.uWind.value.y * 0.25;
      const B = 20;
      for (let i = 0; i < a.length; i += 3) {
        a[i] += (wx + Math.cos(t * 0.5 + i) * 0.08) * dt; a[i + 1] += Math.sin(t * 0.7 + i) * 0.05 * dt; a[i + 2] += (wz + Math.sin(t * 0.43 + i * 1.3) * 0.08) * dt;
        const wrap = (v, c) => { const r = v - c + B; return c - B + (((r % (2 * B)) + 2 * B) % (2 * B)); };
        a[i] = wrap(a[i], camPos.x); a[i + 2] = wrap(a[i + 2], camPos.z);
        const gy = H ? H.height(a[i], -a[i + 2]) : 0;
        if (a[i + 1] < gy + 0.3 || a[i + 1] > gy + 7) a[i + 1] = gy + 0.3 + (hash(a[i], a[i + 2]) * 6.5);
        // never right in front of the lens: a mote within a few metres of the camera moves off to the far side
        const cx = a[i] - camPos.x, cy = a[i + 1] - camPos.y, cz = a[i + 2] - camPos.z;
        if (cx * cx + cy * cy + cz * cz < 9) { a[i] = camPos.x - cx * 5; a[i + 2] = camPos.z - cz * 5; }
      }
      motes.geometry.attributes.position.needsUpdate = true;
    }
  }

  // ---------- thick grass around the ball, rebuilt as the ball moves ----------
  let near = null, nearAt = null, nearLong = null;
  function nearGrass(x, d, heading) {
    if (!H || quality < 1 || H.style.noGrass) { if (near) near.visible = false; if (nearLong) nearLong.visible = false; return; }
    if (nearAt && Math.hypot(nearAt.x - x, nearAt.d - d) < 4 && nearAt.H === H) return;
    nearAt = { x, d, H };
    const N = quality >= 2 ? 30000 : 10000;
    if (!near || near.count0 !== N) {
      if (near) { scene.remove(near); near.dispose(); }
      near = new THREE.InstancedMesh(TUFT, toon(0xffffff, K.grass, { mat: { vertexColors: true, side: THREE.DoubleSide }, sway: 0.25, flat: false }), N);
      near.count0 = N; near.frustumCulled = false; near.receiveShadow = true; scene.add(near);
      if (nearLong) { scene.remove(nearLong); nearLong.dispose(); }
      nearLong = new THREE.InstancedMesh(LONG, toon(0xffffff, K.grass, { mat: { vertexColors: true, side: THREE.DoubleSide }, sway: 0.4, flat: false }), Math.round(N / 5));
      nearLong.count0b = Math.round(N / 5); nearLong.frustumCulled = false; nearLong.receiveShadow = true; scene.add(nearLong);
    }
    nearLong.visible = true; let nl = 0;
    near.visible = true;
    const cxp = x + Math.sin(heading) * 22, cdp = d + Math.cos(heading) * 22, R = 48;
    const st = H.style, rc = st.tuft ? C(st.tuft) : rich(st.rough).lerp(C('#86b84e'), 0.3), yc = st.tuft ? C(st.nativeCol || st.tuft) : C('#c9c76a'), fc = rich(st.fringe);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), cc = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    let n = 0, tries = 0;
    while (n < N && tries++ < N * 3) {
      const a = Math.random() * Math.PI * 2, r = R * Math.sqrt(Math.random());
      const gx = cxp + Math.cos(a) * r, gd = cdp + Math.sin(a) * r;
      const s2 = H.surface(gx, gd);
      if (s2 !== 'rough' && s2 !== 'native' && s2 !== 'first') continue;
      if (Math.hypot(gx - x, gd - d) < 1.2) continue;
      if (s2 === 'first' && Math.random() < 0.6) continue;
      const tall = s2 === 'native' ? 0.3 + 0.3 * Math.random() : s2 === 'rough' ? 0.07 + 0.08 * Math.random() : 0.035 + 0.02 * Math.random();
      if (s2 === 'native') {   // long grass: the arching sheaf, not a stretched short tuft
        if (nl >= nearLong.count0b) continue;
        ps.set(gx, H.height(gx, gd) - 0.03, -gd); sc.set(tall * 1.15, tall * 1.1, tall * 1.15); q.setFromAxisAngle(up, Math.random() * 6.28);
        m4.compose(ps, q, sc); nearLong.setMatrixAt(nl, m4); cc.copy(yc).lerp(rc, 0.25 + 0.35 * Math.random()).multiplyScalar(0.9 + 0.2 * Math.random()); nearLong.setColorAt(nl, cc); nl++; continue;
      }
      ps.set(gx, H.height(gx, gd) - 0.02, -gd); sc.set(tall * (1.3 + Math.random() * 0.6), tall, tall * (1.3 + Math.random() * 0.6)); q.setFromAxisAngle(up, Math.random() * 6.28);
      m4.compose(ps, q, sc); near.setMatrixAt(n, m4);
      cc.copy(s2 === 'native' ? yc : s2 === 'rough' ? rc : fc).lerp(yc, s2 === 'native' ? 0 : Math.pow(Math.random(), 4) * 0.2).multiplyScalar(0.92 + 0.18 * Math.random()); near.setColorAt(n, cc); n++;
    }
    near.count = n; near.instanceMatrix.needsUpdate = true; if (near.instanceColor) near.instanceColor.needsUpdate = true;
    nearLong.count = nl; nearLong.instanceMatrix.needsUpdate = true; if (nearLong.instanceColor) nearLong.instanceColor.needsUpdate = true;
  }

  // ---------- cameras ----------
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
  let camMode = 'aim', snap = true, fly = null, zoomWant = 1, zoomNow = 1, baseFov = BASE_FOV;
  function aimCamera(ball, heading, putting, lookDist) {
    puttOn = !!putting;
    nearGrass(ball.x, -ball.z, heading);
    // on a perched cliff-top tee the camera stands a little higher and looks further down, over the drop to the sea
    const perched = !putting && H.perch && Math.hypot(ball.x, ball.z) < 6;
    // a putt: close behind the ball and fairly low, so on a long putt the ball and the hole both fit in the picture
    // (Dec 30; from far off the hole shows as a dark disc, so it reads as a hole even from a low view)
    // on the tee itself the camera stands a little higher and looks further out, so the hole ahead fills the view
    // rather than the tee and the ground just in front of it
    const onTee = !putting && !perched && Math.hypot(ball.x, ball.z) < 3;
    // (a framed hole with no camera of its own gets one of a few: a little lower or higher, nearer or further back)
    const tc = onTee && H.teeCam ? H.teeCam : onTee && H.frameNo ? TEE_CAMS[H.frameNo % TEE_CAMS.length] : null;   // a hole's own tee camera: higher over a drop, lower with the ground rising ahead
    const back = putting ? 2.7 : perched ? 5.6 : tc ? tc.back || 5.4 : onTee ? 5.4 : 4.8, up = putting ? 1.15 + Math.min(10, Math.max(0, (lookDist || 3) - 3)) * 0.03 : perched ? 3.0 : tc ? tc.up || 2.7 : onTee ? 2.7 : 1.9, side = 0;
    wantPos.set(ball.x - Math.sin(heading) * back + Math.cos(heading) * side, ball.y + up, ball.z + Math.cos(heading) * back + Math.sin(heading) * side);
    const gy = H.height(wantPos.x, -wantPos.z); if (wantPos.y < gy + 0.8) wantPos.y = gy + 0.8;
    const pd = lookDist || 6;
    // a putt: look between the ball and the hole, and on a longer putt narrow the view a little, so the hole is bigger
    // on screen with the ball still in the picture
    // (on a long putt it looks far enough down the line that the hole sits well inside the picture, Dec 30)
    const L = putting ? Math.min(pd, 14) * (pd > 3 ? 0.74 : 1) : onTee ? 95 : 70;
    zoomWant = putting && pd > 3 ? Math.max(0.7, 1 - (Math.min(pd, 12) - 3) * 0.05) : 1;
    // on an upright phone the picture is tall and narrow, so the putting view comes in closer, or the ball is only a few
    // pixels wide (Dec 30)
    if (putting && camera.aspect < 1) zoomWant *= 0.72;
    // aimed a touch down the hole, so the ball sits in clear view above the buttons (it was hidden behind
    // the aim buttons on a laptop screen) and a little more of the fairway shows
    wantLook.set(ball.x + Math.sin(heading) * L, ball.y + (putting ? -0.2 : perched ? -7 : tc && tc.look != null ? tc.look : onTee ? -3.6 : -2.5), ball.z - Math.cos(heading) * L);
    // a putt of more than a few feet: tip and zoom so the ball sits just above the meter and the hole just under the
    // top boxes, whatever the length (Dec 31: from 40 ft on a phone the hole was off the top of the picture)
    if (putting && pd > 2) {
      const hx = ball.x + Math.sin(heading) * pd, hz = ball.z - Math.cos(heading) * pd, hy = H.height(hx, -hz);
      const flat = (x, z) => Math.hypot(x - wantPos.x, z - wantPos.z);
      const tb = Math.atan2(ball.y - wantPos.y, flat(ball.x, ball.z)), thh = Math.atan2(hy - wantPos.y, flat(hx, hz));
      const yb = 1 - 2 * Math.min(0.66, ballSafe - 0.06), yh = 1 - 2 * (camera.aspect < 1 ? 0.36 : 0.3);
      let lo = tb, hi = thh, phi = (tb + thh) / 2;
      for (let k = 0; k < 40; k++) { phi = (lo + hi) / 2; const r = Math.tan(tb - phi) / Math.tan(thh - phi); if (r < yb / yh) hi = phi; else lo = phi; }
      const t = Math.tan(thh - phi) / yh;
      if (t > 0.05 && isFinite(t)) {
        zoomWant = Math.max(0.3, Math.min(1, (2 * Math.atan(t) * 180 / Math.PI) / baseFov));
        const fd = 10, c = Math.cos(phi);
        wantLook.set(wantPos.x + Math.sin(heading) * fd * c, wantPos.y + Math.sin(phi) * fd, wantPos.z - Math.cos(heading) * fd * c);
      }
    }
    lastAimBall = { x: ball.x, y: ball.y, z: ball.z }; keepBallInView(ball);
    camMode = 'aim'; look = null;
  }
  // The ball always stays in the picture, above the power meter and the boxes along the bottom: if it would sit lower
  // than ballSafe (a share of the screen height, from the top; set by the page for its layout), the camera tips down
  // just enough. A high tee looking out over a drop had the ball below the bottom of the screen.
  let ballSafe = 0.62, lastAimBall = null;
  const kbCam = new THREE.PerspectiveCamera(), kbV = new THREE.Vector3();
  function ballFrac(ball) {   // where the ball would sit from the top of the screen, as a share of its height, once the camera arrives
    kbCam.fov = baseFov * zoomWant; kbCam.aspect = camera.aspect; kbCam.near = 0.1; kbCam.far = 9000; kbCam.updateProjectionMatrix();
    kbCam.position.copy(wantPos); kbCam.lookAt(wantLook); kbCam.updateMatrixWorld();
    kbV.set(ball.x, ball.y + 0.02, ball.z).project(kbCam); return (1 - kbV.y) / 2;
  }
  function keepBallInView(ball) {
    // on a framed hole's tee, the ball sits low, just clear of the meter, so the hole has the screen: tip the camera
    // up until the ball comes down to that line
    const lowTee = H && H.frameNo && camMode === 'aim' && Math.hypot(ball.x, ball.z) < 3, want = ballSafe - 0.03;
    if (lowTee && ballFrac(ball) < want) {
      let lo = wantLook.y, hi = wantLook.y + 60;
      for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; wantLook.y = mid; if (ballFrac(ball) <= want) lo = mid; else hi = mid; }
      wantLook.y = lo; return;
    }
    if (ballFrac(ball) <= ballSafe) return;
    let lo = wantLook.y - 400, hi = wantLook.y;   // tip the camera down: find the highest look point that keeps the ball above ballSafe
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; wantLook.y = mid; if (ballFrac(ball) <= ballSafe) lo = mid; else hi = mid; }
    wantLook.y = lo;
  }
  // ---------- looking around before a shot: drag to move over the ground, pinch or scroll to zoom, twist to turn ----------
  // The camera circles a point on the ground; the shot itself is untouched, and lookEnd() goes back to the aim view.
  let look = null, lookOrbit = false; const orbOff = new THREE.Vector3(), tmpOrb = new THREE.Vector3();
  function lookStart() {
    if (!H) return;
    if (lookOrbit) {
      // a replay: the camera circles the ball itself, all the way round, and keeps with it as it flies and rolls
      const bp = ballGroup.position, dx = camPos.x - bp.x, dz = camPos.z - bp.z, hd = Math.hypot(dx, dz) || 1;
      look = { orbit: true, x: bp.x, d: -bp.z, yaw: Math.atan2(dx, dz), pitch: Math.max(0.05, Math.atan2(camPos.y - bp.y, hd)), dist: Math.max(4, Math.min(120, Math.hypot(hd, camPos.y - bp.y))) };
      camMode = 'look'; return;
    }
    const tx = camLook.x, tz = camLook.z, ty = groundY(tx, -tz);
    const dx = camPos.x - tx, dz = camPos.z - tz, hd = Math.hypot(dx, dz) || 1;
    look = { x: tx, d: -tz, yaw: Math.atan2(dx, dz), pitch: Math.max(0.25, Math.atan2(camPos.y - ty, hd)), dist: Math.max(20, Math.hypot(hd, camPos.y - ty)) };
    // open a little higher so the ground ahead reads like a map
    look.pitch = Math.max(look.pitch, 0.45); look.dist = Math.max(look.dist, 45);
    camMode = 'look';
  }
  function lookClamp() {
    if (look.orbit) { look.dist = Math.max(2.5, Math.min(320, look.dist)); look.pitch = Math.max(-0.1, Math.min(1.45, look.pitch)); return; }
    const b = H.box || { x0: -200, x1: 200, d0: -40, d1: H.total + 60 };
    look.x = Math.max(b.x0, Math.min(b.x1, look.x)); look.d = Math.max(b.d0, Math.min(b.d1, look.d));
    look.dist = Math.max(8, Math.min(320, look.dist)); look.pitch = Math.max(0.18, Math.min(1.35, look.pitch));
  }
  function lookPan(dxPx, dyPx) {
    if (!look) lookStart(); if (!look) return;
    if (look.orbit) { lookTurn(-dxPx * 0.006, dyPx * 0.004); return; }   // in a replay a drag circles the ball
    const k = look.dist * 1.6 / Math.max(300, canvas.clientHeight || 600);
    const s = Math.sin(look.yaw), c = Math.cos(look.yaw);
    // grab the ground: it follows the finger (right = (c, -s), forward = (-s, -c) in world x, z)
    look.x += -c * dxPx * k + -s * dyPx * k; const dz = s * dxPx * k + -c * dyPx * k; look.d -= dz;
    lookClamp();
  }
  function lookZoom(f) { if (!look) lookStart(); if (!look) return; look.dist *= f; lookClamp(); }
  function lookTurn(dYaw, dPitch = 0) { if (!look) lookStart(); if (!look) return; look.yaw += dYaw; look.pitch += dPitch; lookClamp(); }
  let fastBack = 0;
  function lookEnd() { if (look) fastBack = 0.9; look = null; }
  function lookWant() {
    if (look.orbit) {
      const bp = ballGroup.position, cp = Math.cos(look.pitch);
      wantLook.copy(bp);
      wantPos.set(bp.x + Math.sin(look.yaw) * cp * look.dist, bp.y + Math.sin(look.pitch) * look.dist, bp.z + Math.cos(look.yaw) * cp * look.dist);
      const gy = H.height(wantPos.x, -wantPos.z); if (wantPos.y < gy + 0.6) wantPos.y = gy + 0.6;
      return;
    }
    const ty = groundY(look.x, look.d), cp = Math.cos(look.pitch);
    wantLook.set(look.x, ty, -look.d);
    wantPos.set(look.x + Math.sin(look.yaw) * cp * look.dist, ty + Math.sin(look.pitch) * look.dist, -look.d + Math.cos(look.yaw) * cp * look.dist);
    const gy = H.height(wantPos.x, -wantPos.z); if (wantPos.y < gy + 2) wantPos.y = gy + 2;
  }
  function followCamera(ball, vel) {
    const hv = Math.hypot(vel.x, vel.z) || 1;
    const back = 13, up = 4.5;
    wantPos.set(ball.x - vel.x / hv * back, Math.max(ball.y * 0.85 + up, H.height(ball.x, -ball.z) + 3), ball.z - vel.z / hv * back);
    wantLook.set(ball.x, ball.y, ball.z);
    camMode = 'follow';
  }
  let shotCam = null;
  function shotCamera(ball, start, land, u, end, onGround) {
    const dx = land.x - start.x, dz = land.z - start.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
    if (!shotCam || shotCam.start !== start) {
      // where the camera waits near the landing: behind it, off to one side, up a little, further for long shots
      const back = Math.min(40, 10 + L * 0.14), side = Math.min(16, 4 + L * 0.05) * (hash(start.x, start.z) < 0.5 ? -1 : 1), up = Math.min(12, 3 + L * 0.04);
      const wx = land.x - ux * back - uz * side, wz = land.z - uz * back + ux * side;
      shotCam = { start, from: camPos.clone(), wait: new THREE.Vector3(wx, Math.max(H.height(wx, -wz), H.height(land.x, -land.z)) + up, wz), short: L < 30 };
    }
    camMode = 'shot';
    // a putt (Dec 30, Andrew: the ball "started huge and shrunk as it approached the cup"): the camera glides along
    // the putt's line behind the ball, keeping the distance it had at the set-up (a touch behind the ball, never
    // locked to it), so the ball stays one size on screen from the strike to the drop. It stops that far behind the
    // hole, so the drop is watched from a still camera, looking down into the cup. The putting zoom is kept too.
    if (shotCam.short && puttOn && H.pin) {
      const hx = H.pin.x, hz = -H.pin.d;
      if (!shotCam.putt) {
        const lx = hx - start.x, lz = hz - start.z, ll = Math.hypot(lx, lz) || 1, ux = lx / ll, uz = lz / ll;
        const back = Math.max(1.8, -((camPos.x - start.x) * ux + (camPos.z - start.z) * uz));
        const upG = Math.max(1.1, camPos.y - H.height(camPos.x, -camPos.z));
        shotCam.putt = { ux, uz, L: ll, back, upG };
      }
      const P = shotCam.putt, s = (ball.x - start.x) * P.ux + (ball.z - start.z) * P.uz;
      const sc = (s > P.L + 1 ? s - 1 : Math.min(s, P.L)) - P.back;
      const cx = start.x + P.ux * sc, cz = start.z + P.uz * sc;
      wantPos.set(cx, H.height(cx, -cz) + P.upG, cz);
      const rem = Math.max(0, P.L - s), ahead = Math.min(14, rem) * (rem > 3 ? 0.74 : 1);
      wantLook.set(ball.x + P.ux * ahead, ball.y - 0.2, ball.z + P.uz * ahead);
      return;
    }
    if (shotCam.short) {
      // short shots and putts: stay behind, rise a touch, and once the ball is well away walk after it,
      // so a long putt is watched into the hole and not from 20 m back
      wantPos.copy(shotCam.from).add(new THREE.Vector3(0, 0.6 * Math.min(1, u), 0));
      // (only once the ball is rolling, and never closer than a few metres to the flag, so it stays in view)
      const bx = ball.x - shotCam.from.x, bz = ball.z - shotCam.from.z, bl = Math.hypot(bx, bz);
      if (onGround && bl > 7) {
        let k2 = (bl - 7) / bl;
        if (H.pin) { const px = H.pin.x - shotCam.from.x, pz = -H.pin.d - shotCam.from.z, pl = Math.hypot(px, pz); k2 = Math.min(k2, Math.max(0, (pl - 5) / bl)); }
        shotCam.walk = Math.max(shotCam.walk || 0, k2);
        wantPos.x += bx * shotCam.walk; wantPos.z += bz * shotCam.walk;
        wantPos.y = Math.max(wantPos.y, H.height(wantPos.x, -wantPos.z) + 1.5);
      }
    } else {
      const k = Math.max(0, Math.min(1, (u - 0.18) / 0.62)), e = k * k * (3 - 2 * k);
      wantPos.lerpVectors(shotCam.from, shotCam.wait, e);
      // during the climb, rise and drift back a little so the ball stays in the frame
      if (u < 0.6) wantPos.y += Math.sin(Math.min(1, u / 0.6) * Math.PI) * Math.min(6, L * 0.03);
    }
    wantPos.y = Math.max(wantPos.y, H.height(wantPos.x, -wantPos.z) + 1.6);
    wantLook.set(ball.x, ball.y, ball.z);
    // a putt or a chip near the hole: look between the ball and the cup, so you watch it run at the hole
    // instead of staring down at the grass in front of the ball
    if (shotCam.short && H.pin) {
      const px = H.pin.x, pz = -H.pin.d, py = H.height(px, H.pin.d), dp = Math.hypot(px - ball.x, pz - ball.z);
      if (dp < 35 && (onGround || ball.y - H.height(ball.x, -ball.z) < 1.5)) { const k = Math.min(0.55, dp / Math.max(1, dp + 3)); wantLook.set(ball.x + (px - ball.x) * k, ball.y + (py - ball.y) * k, ball.z + (pz - ball.z) * k); }
    }
  }
  function landingCamera(ball, from) {
    const dx = ball.x - from.x, dz = ball.z - from.z, L = Math.hypot(dx, dz) || 1;
    wantPos.set(ball.x - dx / L * 9 + dz / L * 4, H.height(ball.x, -ball.z) + 3.5, ball.z - dz / L * 9 - dx / L * 4);
    wantLook.set(ball.x, ball.y, ball.z); camMode = 'land';
  }
  function flyover(H2, onDone) {
    const g = H2.green; const gy = H2.height(g.x, g.d);
    // the flyover's clock waits until the hole is ready to draw (behind the hole's card) and its first picture is up
    fly = { t: 0, dur: 4.2, from: new THREE.Vector3(g.x + 30, gy + 55, -g.d + 60), to: null, look0: new THREE.Vector3(g.x, gy, -g.d), onDone, hold: true, drawn: 0,
      mid: new THREE.Vector3(g.x / 2, (gy + H2.height(0, 0)) / 2, -g.d / 2), half: Math.max(160, Math.min(330, Math.hypot(g.x, g.d) / 2 + 90)) };
    camPos.copy(fly.from); camLook.copy(fly.look0); snap = false;
    const f = fly; prepare().then(() => { if (fly === f) f.hold = false; });
    setTimeout(() => { if (fly === f) f.hold = false; }, 2500);   // never wait longer than this
  }
  // get a new hole ready to draw before anything moves: build every shader it uses (and their shadow versions) and
  // send every part of it, the grass strips and textures too, to the graphics card, by drawing the whole hole once
  // into a tiny picture nobody sees. Otherwise each part is made the first time it comes into view, which is in the
  // middle of the flyover, and the flyover stutters. (Nothing is kept that the hole wouldn't use anyway.)
  let prepN = 0;
  async function prepare() {
    if (!holeGroup || drawsOff) return;   // (a phone used only as the camera draws nothing, so it sends nothing)
    const n = ++prepN, t0 = performance.now(), p0 = renderer.info.programs ? renderer.info.programs.length : 0;
    // (one ordinary picture, drawn the same way as every other, so the shaders made are the very ones the flyover
    // uses, with nothing left out for being off the edge of the view; the hole's card is over it)
    await new Promise(r => requestAnimationFrame(r));
    if (n !== prepN || !holeGroup) return;
    const kept = [];
    scene.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.frustumCulled) { kept.push(o); o.frustumCulled = false; } });
    try { renderer.shadowMap.needsUpdate = true; drawNow(); }
    finally { for (const o of kept) o.frustumCulled = true; }
    SHD.dirty = true;
    prepInfo = { ms: Math.round(performance.now() - t0), programs: (renderer.info.programs ? renderer.info.programs.length : 0) - p0 };
  }
  let prepInfo = null, drawsOff = false, calm = false;
  function snapCamera() { snap = true; ballSnap = true; }
  // a set camera spot looking at a point (the hole-out replay)
  function director(pos, look) { wantPos.set(pos.x, pos.y, pos.z); wantLook.set(look.x, look.y, look.z); camMode = 'shot'; }
  function stepMoose(dt) {
    if (!mooseModels.length || !H || !H.mooseAt) return;
    const at = H.mooseAt(courseT);
    at.forEach((p, i) => {
      const m = mooseModels[i]; if (!m) return;
      const st = m.userData.walk || (m.userData.walk = { x: p.x, d: p.d, yaw: p.head });
      // how far it really moved this frame drives its feet, so they stay planted on the ground
      const moved = Math.hypot(p.x - st.x, p.d - st.d) / MOOSE_SCALE; st.x = p.x; st.d = p.d;
      // it turns round on the spot at the end of each crossing, stepping as it goes
      let dy = ((p.head - st.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; const turning = Math.abs(dy) > 0.05;
      st.yaw += Math.sign(dy) * Math.min(Math.abs(dy), dt * 1.1);
      m.position.set(p.x, groundY(p.x, p.d) - 0.02, -p.d); m.rotation.y = -st.yaw;
      // each foot finds its own ground on a slope
      const sy = Math.sin(st.yaw), cy = Math.cos(st.yaw), g0 = groundY(p.x, p.d);
      const ground = MOOSE_LEGS.map(L => { const f = -L.z * MOOSE_SCALE, sd = L.x * MOOSE_SCALE; return Math.max(-0.4, Math.min(0.4, (groundY(p.x + sy * f + cy * sd, p.d + cy * f - sy * sd) - g0) / MOOSE_SCALE)); });
      // just hit by a ball: it turns its head to look, and huffs
      let look = null, hit = false;
      if (mooseLook && i === mooseLook.i && courseT - mooseLook.t < 5) {
        const ang = Math.atan2(mooseLook.x - p.x, mooseLook.d - p.d); look = -(((ang - st.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (!mooseLook.seen) { mooseLook.seen = true; hit = true; }
      }
      animateMoose(m, dt, { moved: turning ? 0 : moved, moving: p.moving && !turning, turning, graze: p.graze && look == null, look, hit, ground });
    });
  }
  const flagsOf = { g: null, list: null }, SHD = { look: new THREE.Vector3(1e9, 0, 0), pos: new THREE.Vector3(), at: 0, dirty: true, n: 0, wide: false, wc: null, half: 90, tmpC: new THREE.Vector3(), tmpD: new THREE.Vector3() }, MOV = { pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), tmp: new THREE.Vector3(), speed: 0 };
  let ballMoving = false, resScale = 1;
  // an animal close enough to the view that its shadow falls inside the sun's shadow area (and it's showing)
  function nearMover() {
    const R2 = 95 * 95, near = o => o && o.visible !== false && (o.position.x - camLook.x) ** 2 + (o.position.z - camLook.z) ** 2 < R2;
    for (const p of deer) if (near(p.g)) return true;
    for (const p of seals) if (near(p.g)) return true;
    for (const p of turtles) if (near(p.g)) return true;
    for (const m of mooseModels) if (near(m)) return true;
    return false;
  }
  function resBase() { return quality >= 2 ? Math.min(window.devicePixelRatio || 1, 2) : quality >= 1 ? Math.min(window.devicePixelRatio || 1, 1.5) : 0.75; }
  // grass strips past the distance their tufts can be made out are not drawn (checked a few times a second)
  const grassTiles = []; let grassT = 0;
  function cullGrass(dt) {
    if ((grassT -= dt) > 0 && !snap) return; grassT = 0.2;
    const c = camera.position;
    for (const m of grassTiles) { const sp = m.boundingSphere; m.visible = !sp || c.distanceTo(sp.center) - sp.radius < m.userData.far; }
  }
  // the area the sun's shadow picture covers: a square of 2 x half metres round c (the bias grows with it, so the
  // coarser picture doesn't speckle the ground)
  function setShadowBox(half, c) {
    sun.target.position.copy(c); sun.position.copy(c).addScaledVector(U.uSunDir.value, 300); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
    if (SHD.half === half) return;
    SHD.half = half; const cam = sun.shadow.camera; cam.left = -half; cam.right = half; cam.top = half; cam.bottom = -half; cam.far = Math.max(700, 300 + half * 1.5); cam.updateProjectionMatrix();
    sun.shadow.normalBias = 0.03 * half / 90;
  }
  function drawNow() { if ((usePost && quality >= 1) || !canvasAA) post.render(scene, camera, glowNow()); else renderer.render(scene, camera); }
  // The soft glow (five passes over the picture) runs only where something is bright enough to glow: the glass
  // field's neon, a perfect hit's flash and sparks, a sunset, and the styles in GLOW_STYLES (measured Dec 30 with pictures
  // taken with and without it). Everywhere else nothing passes its brightness bar, so leaving it out changes nothing
  // you can see. (Tests: window.__glow 'on' or 'off' forces it, to compare pictures.)
  // (measured: the lanterns of the haunted course and the storm's lightning glow; so does the sun at sunset)
  const GLOW_STYLES = new Set(['haunted', 'storm']);
  let glowStyle = false;
  function glowNow() {
    const f = window.__glow; if (f === 'on') return true; if (f === 'off') return false;
    return indoor || glowStyle || flashT < 0.9 || !!(weatherNow && weatherNow.time === 'sunset');
  }
  function update(dt, noDraw) {
    drawsOff = !!noDraw;
    if (!indoor && !cardRoom) cullGrass(dt); else { if (near) near.visible = false; if (nearLong) nearLong.visible = false; room && room.update(dt); }
    fadeGhosts(); declutterGhosts(); stepPeerTrails(); stepGlass(dt);
    stepMoose(dt);
    // the putting zoom eases in and out; any camera but the aim view (and the look-around camera) is not zoomed
    { const want = (camMode === 'aim' || (camMode === 'shot' && shotCam && shotCam.putt && puttOn)) && !look && !fly ? zoomWant : 1; if (Math.abs(want - zoomNow) > 0.002) { zoomNow += (want - zoomNow) * Math.min(1, dt * 4); camera.fov = baseFov * zoomNow; camera.updateProjectionMatrix(); } }
    if (fly) {
      // (by the real time between pictures, but never a jump of more than a twentieth of a second after a slow one)
      if (noDraw || (!fly.hold && fly.drawn > 0)) fly.t += Math.min(dt, 0.05);
      const k = Math.min(1, fly.t / fly.dur), e = k * k * (3 - 2 * k);
      camPos.lerpVectors(fly.from, wantPos, e); camLook.lerpVectors(fly.look0, wantLook, e);
      if (k >= 1) { const cb = fly.onDone; fly = null; cb && cb(); }
    } else if (snap) { camPos.copy(wantPos); camLook.copy(wantLook); snap = false; }
    else if (look && camMode === 'look') { lookWant(); const r = 1 - Math.pow(0.0004, dt);
      // circling the ball: ease the camera's place round the ball, not in the world, so it never trails a flying ball
      if (look.orbit) { orbOff.subVectors(camPos, camLook).lerp(tmpOrb.subVectors(wantPos, wantLook), r); camLook.copy(wantLook); camPos.copy(camLook).add(orbOff); const gy = H.height(camPos.x, -camPos.z); if (camPos.y < gy + 0.6) camPos.y = gy + 0.6; }
      else { camPos.lerp(wantPos, r); camLook.lerp(wantLook, r); } }
    else {
      const pf = camMode === 'shot' && shotCam && shotCam.putt && puttOn;
      let r = pf ? 1 - Math.pow(0.0025, dt) : camMode === 'follow' ? 1 - Math.pow(0.02, dt) : camMode === 'shot' ? 1 - Math.pow(0.12, dt) : 1 - Math.pow(0.08, dt);
      // coming back from looking around: quick, so the shot is in front of you again at once
      if (fastBack > 0 && camMode === 'aim') { fastBack -= dt; r = 1 - Math.pow(0.0006, dt); }
      const rl = pf ? r : camMode === 'follow' ? 1 - Math.pow(0.001, dt) : camMode === 'shot' ? 1 - Math.pow(0.004, dt) : r;
      camPos.lerp(wantPos, r); camLook.lerp(wantLook, rl);
    }
    { const gy = H ? H.height(camPos.x, -camPos.z) + 1.2 : -Infinity; if (camPos.y < gy) camPos.y = gy; }   // never under the ground, even partway between two spots
    if (indoor) { const g0 = H.height(0, 0); camPos.x = Math.max(ROOM.x0 + 3, Math.min(ROOM.x1 - 3, camPos.x)); camPos.z = Math.max(-(ROOM.d1 - 3), Math.min(-(ROOM.d0 + 3), camPos.z)); camPos.y = Math.min(g0 + ROOM.h - 4, camPos.y); }   // (and inside the room's walls and under its roof)
    camera.position.copy(camPos); camera.lookAt(camLook); stepImpact(dt);
    U.uTime.value += dt; FL.uTime.value += dt;
    golfer.update(dt); stepParts(dt); stepLife(dt); scaleBall(); scalePreview();
    { const fl = fx.step(dt, U.uTime.value, camPos, H, windSpd > 0.5); hemi.intensity = hemiBase + fl * 2.2; }
    sky.position.copy(camPos);
    U.uSunLight.value.copy(sun.color).multiplyScalar(sun.intensity); U.uSkyLight.value.copy(hemi.color).multiplyScalar(hemi.intensity); U.uGndLight.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity);
    sun.target.position.copy(camLook); sun.position.copy(camLook).addScaledVector(U.uSunDir.value, 300); sun.target.updateMatrixWorld();
    const wig = Math.sin(performance.now() / (windSpd > 5 ? 260 : 600)) * (windSpd > 0.5 ? 0.12 + Math.min(0.2, windSpd / 40) : 0.25);
    const fl = o => { if (o.userData.flag) o.userData.flag.rotation.y = (windSpd > 0.5 ? windAng : 0) + wig; };
    // the flags, found once per hole (walking the whole hole every frame cost more than drawing them)
    if (holeGroup && flagsOf.g !== holeGroup) { flagsOf.g = holeGroup; flagsOf.list = []; holeGroup.traverse(o => { if (o.userData.flag) flagsOf.list.push(o); }); }
    if (flagsOf.list) for (const o of flagsOf.list) fl(o);
    if (marks) marks.traverse(fl);
    // the sun's shadows: redrawn when the view moves, when something on the hole that casts a shadow moves, after a
    // new hole or quality, and once a second anyway
    {
      // the shadow picture covers 90 m around where you look, so it stays right while the view drifts a little; it's
      // redrawn once the view has moved well across it, at once for a new hole or a moving prop (the ball has its own soft shadow), and
      // 15 times a second while only an animal nearby moves
      // In a flyover or while the camera follows the ball the view crosses that area every fraction of a second, and
      // redrawing it then made some pictures much slower than the rest (a stutter): instead one wide shadow picture
      // is drawn as the movement starts and kept, coarser but steady, and drawn again only if the view leaves it.
      const now = performance.now(), wide = !!fly || camMode === 'shot' || camMode === 'follow' || camMode === 'land';
      if (wide !== SHD.wide) { SHD.wide = wide; SHD.dirty = true; SHD.wc = null; if (!wide) setShadowBox(90, camLook); }
      if (wide) {
        const half = fly ? fly.half : 210;
        const out = !SHD.wc || camLook.distanceTo(SHD.wc) > half - 75;
        if (!noDraw && (SHD.dirty || out)) {
          const c = fly ? fly.mid : SHD.tmpC.copy(camLook).addScaledVector(SHD.tmpD.subVectors(camLook, camPos).setY(0).normalize(), half * 0.45);
          setShadowBox(half, c); renderer.shadowMap.needsUpdate = true; SHD.wc = (SHD.wcV || (SHD.wcV = new THREE.Vector3())).copy(c); SHD.at = now; SHD.dirty = false; SHD.n++;
        }
      } else {
        const mv = camLook.distanceToSquared(SHD.look) > 15 * 15 || camPos.distanceToSquared(SHD.pos) > 15 * 15;
        const busy = mv || SHD.dirty || (!calm && (fx.movers() || (now - SHD.at > 66 && nearMover())));
        if (!noDraw && (busy || (!calm && now - SHD.at > 1000))) { setShadowBox(90, camLook); renderer.shadowMap.needsUpdate = true; SHD.at = now; SHD.look.copy(camLook); SHD.pos.copy(camPos); SHD.dirty = false; SHD.n++; }
      }
      ballMoving = false;
    }
    // how fast the view is moving, for the frame rate (main.js draws less often while nothing moves)
    // (as an angle a second: how far the view direction turns, plus how far the camera moves for the distance it looks)
    {
      const dir = MOV.tmp.subVectors(camLook, camPos), dist = Math.max(1, dir.length()); dir.divideScalar(dist);
      const turn = Math.acos(Math.min(1, Math.max(-1, dir.dot(MOV.dir)))), slide = Math.sqrt(camPos.distanceToSquared(MOV.pos)) / dist;
      MOV.speed = dt > 0 ? (turn + slide) / dt : 0; MOV.pos.copy(camPos); MOV.dir.copy(dir);
    }
    if (window.__camOverride) { const o = window.__camOverride; camera.position.set(o.x, o.y, o.z); camera.lookAt(o.tx, o.ty, o.tz); }   // test pictures only
    // the near plane follows the camera's height over the ground: high over the course the depth has the precision to
    // keep sand a hand above the sea from flickering through it (Andrew, Dec 29, on a phone); low by the ball it is close
    if (H) { const up = camera.position.y - groundY(camera.position.x, -camera.position.z), nr = Math.max(0.1, Math.min(3, up * 0.04));
      if (Math.abs(nr - camera.near) > camera.near * 0.15) { camera.near = nr; camera.updateProjectionMatrix(); } }
    if (!noDraw) { drawNow(); if (fly) fly.drawn++; }
  }
  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // line widths are in CSS pixels, a touch wider on a small phone screen so they still read at arm's length
    FL.uRes.value.set(w, h).multiplyScalar(Math.min(w, h) < 500 ? 0.8 : 1);
    // keep the same view across on a tall phone screen instead of a narrow slot
    baseFov = camera.aspect < 1 ? Math.min(85, 2 * Math.atan(Math.tan(BASE_FOV * Math.PI / 360) * 1.25 / camera.aspect) * 180 / Math.PI * 0.82) : BASE_FOV;
    camera.fov = baseFov * zoomNow;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();
  return { scene, get camera() { return camera; },
    debugBall: () => ({ x: ballGroup.position.x, y: ballGroup.position.y, z: ballGroup.position.z, r: ballR, cx: camera.position.x, cy: camera.position.y, cz: camera.position.z }),
    setWeather(c) { weatherNow = c || null; },
    get ballSafe() { return ballSafe; },
    // tests: where the ball sits on screen (shares of the width and height) once the aim camera has arrived
    aimBallScreen() { if (!lastAimBall) return null; const f = ballFrac(lastAimBall); return { x: (kbV.x + 1) / 2, y: f, z: kbV.z }; },
    setBallSafe(f) { if (!(f > 0.3 && f < 0.95) || Math.abs(f - ballSafe) < 0.005) return; ballSafe = f; if (lastAimBall && camMode === 'aim' && !look) keepBallInView(lastAimBall); },
    startle,
    look: { start: lookStart, set orbit(v) { lookOrbit = !!v; }, pan: lookPan, zoom: lookZoom, turn: lookTurn, end: lookEnd, get on() { return !!look; }, get state() { return look ? { x: look.x, d: look.d, yaw: look.yaw, dist: look.dist } : null; } },
    setCourseTime(T) { courseT = T; }, director,
    // a ball just hit the moose at (x, d): it stops and gives the ball a look
    mooseLook(x, d) { if (!H || !H.mooseAt) return; const at = H.mooseAt(courseT); let bi = 0, bd = 1e9; at.forEach((p, i) => { const q = Math.hypot(p.x - x, p.d - d); if (q < bd) { bd = q; bi = i; } }); mooseLook = { i: bi, x, d, t: courseT }; },
    aimPts: () => { const o = []; for (let i = 0; i < AIM_N; i++) o.push({ x: aimArr[i * 3], z: aimArr[i * 3 + 2] }); return o; },
    fullPts: () => { const o = []; for (let i = 0; i < AIM_N; i++) o.push({ x: fullArr[i * 3], z: fullArr[i * 3 + 2] }); return o; },
    setGlass, glassHit, setGlassSpent, glassInfo: () => glassM ? { n: glassF.tiles.length, spent: glassSpent.size, icons: glassIcons ? glassIcons.children.filter(m => m.visible).length : 0, glow: glassGlow.filter(q => q.life > 0).length } : null,
    build, unloadHole, wallRipple, setCupScale, ballInfo, setBall, setFlagIn, setTrail, setAim, setMarks, setGhosts, setGhostFade, setPeers, peerShot, clearPeers, peerCount: () => peerL.length, peerTrailsLive: () => peerTrails.filter(q => q.live).length, ghostFade: () => ghostA, ghostCount: () => ghostG ? ghostG.children.length / 3 : 0, setWind, golfer, burst, divotMark, setPreview, impact, groundY: (x, d) => groundY(x, d), aimCamera, followCamera, landingCamera, shotCamera, flyover, snapCamera, update, resize,
    get flying() { return !!fly; },
    // how fast the view is turning or moving (radians a second, roughly), the putting zoom's easing included
    get motion() { return fly || snap ? 99 : MOV.speed + Math.abs(zoomWant - zoomNow) * 2; },
    get shadowPasses() { return SHD.n; },
    get prepInfo() { return prepInfo; },
    set calm(v) { calm = !!v; },
    get flyHeld() { return !!(fly && fly.hold); },
    shadowWhy: () => ({ deer: deer.length, seals: seals.length, turtles: turtles.length, moose: mooseModels.length, fx: fx.movers(), ball: ballMoving, dirty: SHD.dirty }),
    shadowsDirty() { SHD.dirty = true; },
    skipFly() { if (fly) fly.t = fly.dur; },
    pose(p, l) { fly = null; wantPos.set(p.x, p.y, p.z); wantLook.set(l.x, l.y, l.z); snap = true; },
    // the picture's sharpness, as a share of what the graphics setting asks for (eased off when the computer strains)
    setResScale(k) { resScale = k; renderer.setPixelRatio(resBase() * resScale); resize(); },
    resBase: () => resBase(),
    setQuality(qv) {
      quality = qv; SHD.dirty = true;
      renderer.setPixelRatio(resBase() * resScale);
      renderer.toneMapping = (qv >= 1 && usePost) || !canvasAA ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
      // on Fast with the canvas smoothing its own edges, the effects' full-size targets are not used: let them go
      if (!(qv >= 1 && usePost) && canvasAA) post.dispose();
      resize();
    },
    renderer, camera
  };
}

// the surface mask: R fairway (255 light stripe, 210 dark stripe) or first cut (120), G green (fringe at half),
// B sand (255) or long native grass (100), A path. Coarse cells first; only cells on an edge are filled texel by texel.
function buildMask(H, b, extras) {
  // Two masks over the hole, each channel the share of the ground that is one kind of turf, measured from several
  // points inside each texel. Shares (not codes) blend smoothly between texels, so the edge the shader draws is a
  // clean curve that follows the same edge the ball plays off, instead of a staircase of texels.
  //   A: r fairway (and tee), g green, b fringe, a sand      B: r light mowing stripe, g first cut, b native grass, a path
  const TEX = 0.35, tw = Math.min(4096, Math.ceil((b.x1 - b.x0) / TEX)), th = Math.min(4096, Math.ceil((b.d1 - b.d0) / TEX));
  const sx = (b.x1 - b.x0) / tw, sd = (b.d1 - b.d0) / th;
  const A = new Uint8Array(tw * th * 4), B = new Uint8Array(tw * th * 4);
  const STRIPE = 11, acc = new Float32Array(8);
  const light = (x, d) => (Math.floor(H.project(x, d).s / STRIPE) % 2) ? 0 : 1;
  const addKind = (s2, x, d, w) => {
    if (s2 === 'tee' && H.frameNo) acc[5] += w * 0.5;
    else if (s2 === 'fairway' || s2 === 'tee') { acc[0] += w; if ((s2 === 'tee' && !H.teeSdf) || light(x, d)) acc[4] += w; }
    else if (s2 === 'green') acc[1] += w; else if (s2 === 'fringe') acc[2] += w; else if (s2 === 'sand') acc[3] += w;
    else if (s2 === 'first') acc[5] += w; else if (s2 === 'native') acc[6] += w; else if (s2 === 'path') acc[7] += w;
  };
  const store = k => {
    A[k] = acc[0] * 255 + 0.5; A[k + 1] = acc[1] * 255 + 0.5; A[k + 2] = acc[2] * 255 + 0.5; A[k + 3] = acc[3] * 255 + 0.5;
    B[k] = acc[4] * 255 + 0.5; B[k + 1] = acc[5] * 255 + 0.5; B[k + 2] = acc[6] * 255 + 0.5; B[k + 3] = acc[7] * 255 + 0.5;
  };
  // the tee is drawn with rounded corners (its square corner, right under the camera, read as a sharp point); play
  // still goes by the course's own tee
  const surfM = (x, d) => { const s2 = H.surface(x, d); if (s2 === 'mud') return 'path'; if (s2 === 'ob' && H.nativePaint) return H.nativePaint(x, d) ? 'native' : 'rough'; if (s2 === 'tee' && H.teeSdf && H.teeSdf(x, d) > 0) return H.frameNo ? 'rough' : 'first'; if (s2 !== 'tee' || H.teeSdf) return s2; const hx = H.perch ? 3.2 : 6, d0 = H.perch ? -4 : -8, d1 = H.perch ? 3.5 : 6, r = H.perch ? 1.6 : 3;
    const qx = Math.max(0, Math.abs(x) - (hx - r)), qd = Math.max(0, d < (d0 + d1) / 2 ? (d0 + r) - d : d - (d1 - r)); return qx * qx + qd * qd > r * r ? 'rough' : 'tee'; };
  const N = 3, SUB = [];   // 3 x 3 points in each texel along an edge
  for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) SUB.push([(u + 0.5) / N - 0.5, (v + 0.5) / N - 0.5]);
  // first the kind of turf at the middle of every texel (blocks of 4 x 4 that are all one kind, with neighbours the
  // same, are filled without asking), then a closer look only at texels whose middle differs from a neighbour's
  const C = 4, cw = Math.ceil(tw / C), ch = Math.ceil(th / C);
  const KIND = { fairway: 1, tee: 2, green: 3, fringe: 4, sand: 5, first: 6, native: 7, path: 8 }, NAME = ['rough', 'fairway', 'tee', 'green', 'fringe', 'sand', 'first', 'native', 'path'];
  const kOf = s2 => KIND[s2] || 0;
  const coarse = new Uint8Array(cw * ch), cen = new Uint8Array(tw * th), blockSame = new Uint8Array(cw * ch), nearFw = new Uint8Array(cw * ch);
  if (H.teeSdf) for (let cj = 0; cj < ch; cj++) for (let ci = 0; ci < cw; ci++) { const f = -H.fwInside(b.x0 + (ci + 0.5) * C * sx, b.d0 + (cj + 0.5) * C * sd); nearFw[cj * cw + ci] = f > -2 && f < 14 ? 1 : 0; }
  for (let cj = 0; cj < ch; cj++) for (let ci = 0; ci < cw; ci++) coarse[cj * cw + ci] = kOf(surfM(b.x0 + (ci + 0.5) * C * sx, b.d0 + (cj + 0.5) * C * sd));
  for (let cj = 0; cj < ch; cj++) for (let ci = 0; ci < cw; ci++) {
    const me = coarse[cj * cw + ci];
    let same = true;
    for (let dj = -1; dj <= 1 && same; dj++) for (let di = -1; di <= 1 && same; di++) {
      const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= cw || nj >= ch) continue;
      if (coarse[nj * cw + ni] !== me) same = false;
    }
    blockSame[cj * cw + ci] = same ? 1 : 0;
    for (let j = cj * C; j < Math.min(th, cj * C + C); j++) for (let i = ci * C; i < Math.min(tw, ci * C + C); i++)
      cen[j * tw + i] = same ? me : kOf(surfM(b.x0 + (i + 0.5) * sx, b.d0 + (j + 0.5) * sd));
  }
  for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
    const x = b.x0 + (i + 0.5) * sx, d = b.d0 + (j + 0.5) * sd, me = cen[j * tw + i];
    acc.fill(0);
    const edge = !blockSame[Math.floor(j / C) * cw + Math.floor(i / C)] && ((i > 0 && cen[j * tw + i - 1] !== me) || (i < tw - 1 && cen[j * tw + i + 1] !== me) || (j > 0 && cen[(j - 1) * tw + i] !== me) || (j < th - 1 && cen[(j + 1) * tw + i] !== me));
    if (edge) for (const [u, v] of SUB) addKind(surfM(x + u * sx, d + v * sd), x + u * sx, d + v * sd, 1 / SUB.length);
    else if (me === 2 && H.frameNo) { acc[5] = 0.5; }   // (a framed hole's small tee half way to the first cut's mown colour: a tee, not a glowing pad)
    else if (me === 1 || me === 2) {
      // inside the fairway: only the mowing stripe changes, so look closer only next to a stripe's edge
      const ps = H.project(x, d).s, m = ((ps % STRIPE) + STRIPE) % STRIPE;
      acc[0] = 1;
      if (me === 2) acc[4] = 1;
      else if (m > 0.5 && m < STRIPE - 0.5) acc[4] = (Math.floor(ps / STRIPE) % 2) ? 0 : 1;
      else { let l = 0; for (const [u, v] of SUB) l += light(x + u * sx, d + v * sd); acc[4] = l / SUB.length; }
    } else addKind(NAME[me], x, d, 1);
    // the first cut fades out into the rough over a few metres, along an uneven line, instead of stopping at a ruled
    // edge (paint only: the ball still plays off the first cut where the course says it is)
    // the long native grass fades in over a few metres instead of stopping at a line (paint only)
    if (H.nativeVal && (me === 0 || me === 7) && acc[0] + acc[1] + acc[2] + acc[3] + acc[5] + acc[7] < 0.02) { const k = Math.max(0, Math.min(1, (H.nativeVal(x, d) + 3.5) / 7)); acc[6] = k * k * (3 - 2 * k); }
    if (H.teeSdf && (me === 0 || me === 6 || me === 7) && nearFw[Math.floor(j / C) * cw + Math.floor(i / C)] && acc[0] + acc[1] + acc[2] + acc[3] + acc[7] < 0.02) {
      // (its outer edge swings gently along the hole and fades over 7 m: a quicker wobble across the ground, seen far
      // off from a low tee, showed as a row of pointed scallops)
      const f = -H.fwInside(x, d);
      if (f > 0 && f < 13) { const pr = H.project(x, d), n = 0.9 * Math.sin(pr.s / 7.5 + (pr.l < 0 ? 1.9 : 0) + 0.4) + 0.5 * Math.sin(pr.s / 15 + 1.7), k = Math.max(0, Math.min(1, (8.5 + n - f) / 7)); acc[5] = Math.max(acc[5], k * k * (3 - 2 * k) * 0.9 * (1 - acc[6])); }
    }
    store((j * tw + i) * 4);
  }
  // practice-range targets: round greens with a fringe
  if (extras.range) for (const t of extras.range) for (let j = 0; j < th; j++) {
    const d = b.d0 + (j + 0.5) * sd; if (Math.abs(d - t.d) > t.r + 3) continue;
    for (let i = 0; i < tw; i++) {
      const x = b.x0 + (i + 0.5) * sx, q = Math.hypot(x - t.x, d - t.d); if (q > t.r + 3) continue;
      const k = (j * tw + i) * 4, g = Math.max(0, Math.min(1, (t.r - q) / sx + 0.5)), f = Math.max(0, Math.min(1, (t.r + 1.6 - q) / sx + 0.5));
      A[k + 1] = Math.max(A[k + 1], g * 255); A[k + 2] = Math.max(A[k + 2], (f - g) * 255); A[k] = A[k] * (1 - f); B[k] = B[k] * (1 - f);
    }
  }
  const tex = d2 => { const t = new THREE.DataTexture(d2, tw, th, THREE.RGBAFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  return { tex: tex(A), tex2: tex(B) };
}

// height of the ground exactly as the mesh draws it (its triangles), so the ball and flags sit on it
let groundGrid = null;
function groundY(x, d) {
  const G = groundGrid;
  if (!G) return 0;
  if (x > G.tee.x0 && x < G.tee.x1 && d > G.tee.d0 && d < G.tee.d1) return G.tee.y;
  const { b, cell, nx, nd, vx, vd, vy } = G;
  const ci = Math.floor((x - b.x0) / cell), cj = Math.floor((d - b.d0) / cell);
  const tri = (p, q, r) => {
    const ax = vx[p], ad = vd[p], bx = vx[q], bd = vd[q], cx = vx[r], cd = vd[r];
    const den = (bd - cd) * (ax - cx) + (cx - bx) * (ad - cd);
    if (Math.abs(den) < 1e-9) return null;
    const w1 = ((bd - cd) * (x - cx) + (cx - bx) * (d - cd)) / den, w2 = ((cd - ad) * (x - cx) + (ax - cx) * (d - cd)) / den, w3 = 1 - w1 - w2;
    if (w1 < -1e-6 || w2 < -1e-6 || w3 < -1e-6) return null;
    return w1 * vy[p] + w2 * vy[q] + w3 * vy[r];
  };
  for (const [di, dj] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const i = ci + di, j = cj + dj;
    if (i < 0 || j < 0 || i >= nx || j >= nd) continue;
    const a = j * (nx + 1) + i, b1 = a + 1, c2 = a + nx + 1, d2 = c2 + 1;
    const h = (i + j) % 2 ? (tri(a, b1, c2) ?? tri(b1, d2, c2)) : (tri(a, d2, c2) ?? tri(a, b1, d2));
    if (h != null) return h;
  }
  return Hcur ? Hcur.height(x, d) : 0;
}
let Hcur = null;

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
