// A low-poly golfer who stands at the ball and swings. The club, stance and swing change with the club:
// a wide stance and a long flat arc with the driver, a narrower, steeper swing with the wedges,
// and a small pendulum stroke with the putter.
import * as THREE from '../vendor/three.module.min.js';
import { toon } from './look.js';

const CLUB_LEN = { D: 1.15, '3W': 1.09, '5W': 1.07, '4H': 1.03, '5i': 0.97, '6i': 0.96, '7i': 0.94, '8i': 0.93, '9i': 0.91, PW: 0.9, GW: 0.9, SW: 0.89, P: 0.86 };
const STANCE = { D: 0.52, '3W': 0.49, '5W': 0.47, '4H': 0.45, '5i': 0.43, '6i': 0.42, '7i': 0.4, '8i': 0.38, '9i': 0.37, PW: 0.34, GW: 0.32, SW: 0.32, P: 0.3 };
// the swing: how far the hips, shoulders, arms and wrists turn at the top, at impact and at the finish
const POSES = {
  address: { hip: 0, turn: 0, arm: 0, hinge: 0, tilt: 0 },
  top:     { hip: 0.5, turn: 1.6, arm: -1.95, hinge: -1.9, tilt: 0.02 },
  impact:  { hip: -0.55, turn: -0.25, arm: 0.06, hinge: 0, tilt: -0.02 },
  finish:  { hip: -1.35, turn: -1.9, arm: 2.4, hinge: 1.9, tilt: -0.42 }
};
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => k * k * (3 - 2 * k);

export function createGolfer(look = {}) {
  const shirt = look.shirt || '#2f6fd6', pants = look.pants || '#3a3f4a', skin = look.skin || '#e0b48c', cap = look.cap || '#f2f2f2';
  const root = new THREE.Group();          // at the feet, facing +x (toward the ball), target to the left (-z)
  const body = new THREE.Group(); root.add(body);
  const M = c => toon(c, 0, { flat: true });
  const cast = m => { m.castShadow = true; return m; };
  // legs and shoes
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    const thigh = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.5, 7), M(pants))); thigh.position.y = -0.25;
    const knee = new THREE.Group(); knee.position.y = -0.5;
    const shin = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.46, 7), M(pants))); shin.position.y = -0.23;
    const shoe = cast(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.11), M('#f4f4f0'))); shoe.position.set(0.06, -0.48, 0);
    knee.add(shin, shoe); leg.add(thigh, knee);
    leg.userData = { side, knee };
    body.add(leg); legs.push(leg);
  }
  const pelvis = new THREE.Group(); pelvis.position.y = 0.94; body.add(pelvis);
  const hips = cast(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.38), M(pants)));
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.035, 0.39), M('#1d1d1d')); belt.position.y = 0.09; pelvis.add(belt); pelvis.add(hips);
  const spine = new THREE.Group(); pelvis.add(spine);
  const chest = new THREE.Group(); spine.add(chest);
  const torso = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.5, 7), M(shirt))); torso.position.y = 0.3; torso.scale.set(0.9, 1, 1.35); chest.add(torso);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 6), M(skin)); neck.position.y = 0.58; chest.add(neck);
  const head = cast(new THREE.Mesh(new THREE.IcosahedronGeometry(0.105, 1), M(skin))); head.position.set(0.02, 0.7, 0); chest.add(head);
  const capTop = cast(new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M(cap))); capTop.position.set(0.02, 0.73, 0); chest.add(capTop);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 0.16), M(cap)); brim.position.set(0.12, 0.735, 0); chest.add(brim);
  // arms: a triangle from the shoulders to the hands, swinging as one
  const arms = new THREE.Group(); arms.position.y = 0.5; chest.add(arms);
  const HAND_Y = -0.6;
  for (const side of [-1, 1]) {
    const a = new THREE.Vector3(0, 0, side * 0.17), b = new THREE.Vector3(0.12, HAND_Y, side * 0.02);
    const len = a.distanceTo(b);
    const arm = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, len, 6), M(side < 0 ? shirt : shirt)));
    arm.position.copy(a).add(b).multiplyScalar(0.5);
    arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b).normalize());
    arms.add(arm);
    const fore = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.034, len * 0.45, 6), M(skin)));
    fore.position.copy(a).lerp(b, 0.78); fore.quaternion.copy(arm.quaternion); arms.add(fore);
  }
  const hands = new THREE.Group(); hands.position.set(0.12, HAND_Y, 0); arms.add(hands);
  const glove = cast(new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), M('#fafafa'))); hands.add(glove);
  const clubPivot = new THREE.Group(); hands.add(clubPivot);    // turns the shaft from hanging straight down to pointing at the ball
  const hinge = new THREE.Group(); clubPivot.add(hinge);
  let club = null, clubId = '7i';
  const headTip = new THREE.Object3D(); hinge.add(headTip);

  function buildClub(id) {
    if (club) { hinge.remove(club); club.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    clubId = id; club = new THREE.Group();
    const L = CLUB_LEN[id] || 0.94;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.0045, L, 5), M(id === 'P' ? '#d8d8d8' : '#c8c8cc')); shaft.position.y = -L / 2; club.add(shaft);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.011, 0.26, 6), M('#1b1b1b')); grip.position.y = -0.1; club.add(grip);
    let headM;
    if (id === 'D') { headM = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 7), M('#1e2430')); headM.scale.set(0.062, 0.035, 0.058); headM.position.set(0.03, -L - 0.015, 0); }
    else if (id === '3W' || id === '5W') { headM = new THREE.Mesh(new THREE.SphereGeometry(1, 9, 6), M('#2a2f3a')); headM.scale.set(0.05, 0.026, 0.045); headM.position.set(0.025, -L - 0.012, 0); }
    else if (id === '4H') { headM = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), M('#3a3f4a')); headM.scale.set(0.045, 0.024, 0.036); headM.position.set(0.02, -L - 0.01, 0); }
    else if (id === 'P') { headM = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.035), M('#9aa0aa')); headM.position.set(0.04, -L - 0.008, 0); }
    else {
      const wedge = id === 'PW' || id === 'GW' || id === 'SW';
      headM = new THREE.Mesh(new THREE.BoxGeometry(wedge ? 0.082 : 0.075, wedge ? 0.05 : 0.044, 0.012), M(wedge ? '#d6d0c4' : '#c9ccd2'));
      headM.position.set(0.032, -L - 0.012, 0);
      headM.rotation.z = 0.1;
    }
    headM.castShadow = true; club.add(headM);
    club.traverse(o => { if (o.isMesh) o.castShadow = true; });
    hinge.add(club);
    headTip.position.set(0.03, -L - 0.01, 0);
  }
  buildClub('7i');

  const state = { phase: 'address', p: 0, amount: 1, t: 0, from: 0, to: 0, dur: 0, onImpact: null, impactDone: false, holdT: 0, putt: false, waggle: 0 };
  const trail = [];
  const TRAIL_N = 26;
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2 * 3), 3));
  trailGeo.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2), 1));
  const idx = []; for (let i = 0; i < TRAIL_N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  trailGeo.setIndex(idx);
  const trailMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uCol: { value: new THREE.Color('#ffffff') } },
    vertexShader: 'attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uCol; varying float vA; void main(){ gl_FragColor = vec4(uCol, vA * 0.55); }'
  });
  const trailMesh = new THREE.Mesh(trailGeo, trailMat); trailMesh.frustumCulled = false; trailMesh.visible = false;

  // pose for p: 0 address, 1 top, 2 impact, 3 finish; amount scales how far back it goes
  function setPose(p, amount) {
    const A = POSES.address, T = POSES.top, I = POSES.impact, F = POSES.finish;
    let q;
    const sc = state.putt ? 0.0 : 1;
    const amt = Math.max(0.15, Math.min(1.1, amount));
    if (p <= 1) { const k = ease(p); q = {}; for (const key in A) q[key] = lerp(A[key], T[key] * (key === 'tilt' ? 1 : amt), k); }
    else if (p <= 2) { const k = (p - 1); const kk = k * k; q = {}; for (const key in A) q[key] = lerp(T[key] * (key === 'tilt' ? 1 : amt), I[key], key === 'arm' || key === 'hinge' ? kk * kk * 0.4 + kk * 0.6 : ease(k)); }
    else { const k = ease(Math.min(1, p - 2)); q = {}; for (const key in A) q[key] = lerp(I[key], F[key] * (0.45 + 0.55 * amt), k); }
    if (state.putt) {
      // a pendulum: shoulders rock, wrists stay quiet
      const sw = p <= 1 ? -ease(p) * amount * 0.42 : p <= 2 ? lerp(-amount * 0.42, 0.02, ease(p - 1)) : lerp(0.02, amount * 0.5, ease(Math.min(1, p - 2)));
      q = { hip: 0, turn: 0, arm: sw, hinge: 0, tilt: 0 };
    }
    void sc;
    pelvis.rotation.y = q.hip;
    chest.rotation.y = q.turn;
    arms.rotation.x = q.arm;
    hinge.rotation.x = q.hinge;
    spine.rotation.z = -(state.spineTilt + q.tilt);
    // the trail knee kicks in through the ball, the lead leg posts up at the finish
    const kIn = p > 1.6 ? Math.min(1, (p - 1.6) / 1.2) : 0;
    for (const lg of legs) { lg.userData.knee.rotation.z = -0.22 + (lg.userData.side > 0 ? -0.35 * kIn : 0.18 * kIn); lg.rotation.z = 0.12 + (lg.userData.side > 0 ? 0.25 * kIn : 0); }
    body.position.z = -0.05 * Math.max(0, Math.min(1, p - 1));      // weight moves toward the target
  }

  // stand at the ball. x,y,z is the ball, heading the aim (0 = toward -z), lefty mirrors
  let placedFor = '';
  function place(x, y, z, heading, id, lefty) {
    if (id !== clubId) buildClub(id);
    state.putt = id === 'P';
    const L = CLUB_LEN[id] || 0.94, stance = STANCE[id] || 0.4;
    // further from the ball and more upright with longer clubs
    state.spineTilt = id === 'P' ? 0.62 : 0.48 - (L - 0.9) * 0.4;
    const standOff = id === 'P' ? 0.42 : 0.5 + (L - 0.86) * 1.25;
    for (const lg of legs) { lg.position.set(0, 0.94, lg.userData.side * stance / 2); }
    root.position.set(x, y, z);
    root.rotation.set(0, -heading, 0);
    root.scale.set(1, 1, lefty ? -1 : 1);
    body.position.set(-standOff, 0, 0.03);
    // ball a little forward in the stance with the driver
    body.position.z += id === 'D' ? 0.1 : id === 'P' ? 0.03 : (L - 0.89) * 0.6;
    state.phase = 'address'; state.p = 0; state.amount = 1; trail.length = 0; trailMesh.visible = false;
    clubPivot.quaternion.identity(); hinge.rotation.set(0, 0, 0);
    setPose(0, 1);
    // aim the shaft from the hands to just behind the ball
    root.updateMatrixWorld(true);
    const handW = new THREE.Vector3(); hands.getWorldPosition(handW);
    const ballW = new THREE.Vector3(x, y + 0.02, z);
    const dirW = ballW.sub(handW);
    const inv = new THREE.Quaternion(); hands.getWorldQuaternion(inv); inv.invert();
    const dirL = dirW.clone().applyQuaternion(inv);
    const len = dirL.length();
    clubPivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dirL.normalize());
    // stretch or shrink a touch so the head sits right at the ball
    const s = len / (L + 0.01);
    clubPivot.scale.set(1, Math.max(0.8, Math.min(1.25, s)), 1);
    placedFor = [x, y, z, heading, id].join();
    root.visible = true;
  }

  function backswing(amount, dur) { state.phase = 'back'; state.from = state.p; state.to = 1; state.amount = amount; state.t = 0; state.dur = dur; }
  function holdTop(amount) { state.phase = 'held'; state.p = Math.min(1, state.p); state.amount = amount; }
  function followMeter(amount) { state.phase = 'held'; state.amount = Math.max(0.15, amount); state.p = Math.min(1, Math.max(state.p, 0.2 + 0.8 * Math.min(1, amount))); }
  // down through the ball; calls onImpact at impact
  function strike(onImpact, opts = {}) {
    state.phase = 'down'; state.from = Math.min(1, Math.max(0.6, state.p)); if (state.p < 0.6) state.from = 1;
    state.p = state.from; state.t = 0; state.dur = state.putt ? 0.42 : (opts.fast ? 0.16 : 0.24) * (0.8 + 0.2 * state.amount);
    state.onImpact = onImpact; state.impactDone = false; trail.length = 0;
  }
  function address() { state.phase = 'address'; state.p = 0; state.amount = 1; trail.length = 0; trailMesh.visible = false; setPose(0, 1); }

  const tip = new THREE.Vector3();
  function update(dt) {
    if (!root.visible) return;
    const S = state;
    if (S.phase === 'debug') { setPose(S.p, S.amount); return; }
    if (S.phase === 'address') {
      S.waggle += dt;
      arms.rotation.x = Math.sin(S.waggle * 1.3) * 0.012;
      return;
    }
    if (S.phase === 'back') { S.t += dt; const k = Math.min(1, S.t / S.dur); S.p = lerp(S.from, S.to, k); if (k >= 1) S.phase = 'held'; }
    else if (S.phase === 'down') {
      S.t += dt; const k = Math.min(1, S.t / S.dur); S.p = lerp(S.from, 2, k);
      if (k >= 1) { S.phase = 'follow'; S.t = 0; if (!S.impactDone) { S.impactDone = true; S.onImpact && S.onImpact(); } }
    } else if (S.phase === 'follow') {
      S.t += dt; const k = Math.min(1, S.t / (S.putt ? 0.6 : 0.7)); S.p = 2 + (1 - Math.pow(1 - k, 2.2));
      if (k >= 1) { S.phase = 'finish'; S.t = 0; }
    } else if (S.phase === 'finish') { S.t += dt; }
    setPose(S.p, S.amount);
    // a fading arc behind the club head through the hitting zone
    if ((S.phase === 'down' || S.phase === 'follow') && !S.putt) {
      headTip.getWorldPosition(tip);
      const base = new THREE.Vector3(); hands.getWorldPosition(base);
      trail.push({ a: tip.clone(), b: tip.clone().lerp(base, 0.35) });
      if (trail.length > TRAIL_N) trail.shift();
    } else if (trail.length && S.phase === 'finish') { trail.shift(); if (trail.length) trail.shift(); }
    const pa = trailGeo.attributes.position.array, al = trailGeo.attributes.alpha.array;
    const n = trail.length;
    for (let i = 0; i < TRAIL_N; i++) {
      const e = trail[Math.min(n - 1, Math.max(0, i - (TRAIL_N - n)))];
      const k = n ? Math.max(0, (i - (TRAIL_N - n)) / Math.max(1, n - 1)) : 0;
      if (!e) { al[i * 2] = al[i * 2 + 1] = 0; continue; }
      pa.set([e.a.x, e.a.y, e.a.z], i * 6); pa.set([e.b.x, e.b.y, e.b.z], i * 6 + 3);
      al[i * 2] = k; al[i * 2 + 1] = 0;
    }
    trailGeo.attributes.position.needsUpdate = true; trailGeo.attributes.alpha.needsUpdate = true;
    trailMesh.visible = n > 1;
  }

  return {
    root, trail: trailMesh, place, backswing, holdTop, followMeter, strike, address, update,
    get phase() { return state.phase; }, get club() { return clubId; },
    hide() { root.visible = false; trailMesh.visible = false; }, show() { root.visible = true; },
    debugPose(p, amount = 1) { state.phase = 'debug'; state.p = p; state.amount = amount; },
    setTrailColor(c) { trailMat.uniforms.uCol.value.set(c); }
  };
}
