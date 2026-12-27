// Moving touches for the themed courses: whirlwinds, smoke from the volcano, cannon puffs, drifting ghosts,
// rain and lightning. Scenery only, apart from the whirlwinds, whose pull on the ball lives in course.js.
import * as THREE from '../vendor/three.module.min.js';

let puffTex = null;
function puff() {
  if (puffTex) return puffTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,0.6)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); puffTex = new THREE.CanvasTexture(c); return puffTex;
}
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

export function createThemeFx(scene) {
  const group = new THREE.Group(); scene.add(group);
  let twisters = [], steamers = [], spinners = [], smokers = [], cannons = [], ghosts = [], rain = null, flash = 0, nextBolt = 6, bolt = null, swayers = [], socks = [], flows = [], wags = [], ticks = [], life = null;
  const sprite = (color, opacity) => new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), color, transparent: true, opacity, depthWrite: false }));

  function clear() {
    while (group.children.length) group.remove(group.children[0]);
    twisters = []; steamers = []; spinners = []; smokers = []; cannons = []; ghosts = []; swayers = []; socks = []; flows = []; wags = []; ticks = []; rain = null; bolt = null; flash = 0;
  }
  // H: the hole; hgt(x, d): ground height; quality: 0 low, 1, 2
  // clear() runs before the hole's props are placed (they adopt() their smoke, steam and sway); build() then adds the rest
  function build(H, st, hgt, quality, opts = {}) {
    life = st.life || null;
    // whirlwinds: a grey funnel of puffs turning on itself, with bits of debris going round the bottom
    for (const w of H.twisters || []) {
      const g = new THREE.Group(), gy = hgt(w.x, w.d), parts = [];
      const n = quality >= 1 ? 70 : 34;
      for (let i = 0; i < n; i++) {
        const u = i / n, s = sprite(new THREE.Color().setHSL(0.6, 0.06, 0.55 + 0.25 * rnd()), 0.55);
        s.userData = { u, a: rnd() * 6.28, sp: 2.5 + 2 * rnd() };
        s.scale.setScalar(2.5 + u * w.r * 1.2); g.add(s); parts.push(s);
      }
      for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.25), new THREE.MeshBasicMaterial({ color: i % 2 ? '#6a5232' : '#4a6a2a' })); m.userData = { a: rnd() * 6.28, r: 2 + rnd() * w.r * 0.8, y: rnd() * 6, sp: 3 + rnd() * 3 }; g.add(m); parts.push(m); }
      g.position.set(w.x, gy, -w.d); group.add(g);
      twisters.push({ g, w, parts });
    }
    if (life === 'haunted') {
      // ghosts drifting along the edges of the hole, bobbing as they go
      const mat = new THREE.MeshBasicMaterial({ color: '#eef2ff', transparent: true, opacity: 0.55, depthWrite: false });
      const eye = new THREE.MeshBasicMaterial({ color: '#1a1a24' });
      for (let i = 0; i < 6; i++) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 10, 1, true), mat); body.rotation.x = Math.PI; body.position.y = 0.2; g.add(body);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 8), mat); head.position.y = 1.2; g.add(head);
        for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), eye); e.position.set(sx * 0.28, 1.3, 0.66); g.add(e); }
        const s0 = 60 + (H.total - 90) * (i / 5), side = i % 2 ? 1 : -1;
        g.userData = { s0, side, off: (H.fw || 30) / 2 + 12 + rnd() * 18, ph: rnd() * 6, sp: 0.15 + rnd() * 0.15 };
        group.add(g); ghosts.push(g);
      }
    }
    if ((life === 'storm' || opts.rain) && quality >= 1) {
      // rain: short streaks falling around the camera
      const N = 900, pos = new Float32Array(N * 6);
      for (let i = 0; i < N; i++) { const x = (rnd() - 0.5) * 60, y = rnd() * 30, z = (rnd() - 0.5) * 60; pos.set([x, y, z, x - 0.15, y + 0.9, z], i * 6); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#c8d4dc', transparent: true, opacity: 0.45, depthWrite: false }));
      rain.frustumCulled = false; group.add(rain);
    }
  }
  // things a prop asks for when it is placed: smoke from the volcano, puffs from a cannon, a swaying kraken
  function adopt(obj) {
    obj.traverse(o => {
      if (o.userData.smoke) smokers.push({ o, sm: o.userData.smoke, parts: [] });
      if (o.userData.steam) steamers.push({ o, st: o.userData.steam, parts: [] });
      if (o.userData.spin) spinners.push(o);
      if (o.userData.cannon) cannons.push({ o, at: o.userData.cannon, next: 2 + rnd() * 6, parts: [] });
      if (o.userData.sway) swayers.push({ o, base: o.rotation.y, a: o.userData.sway, ph: rnd() * 6 });
      if (o.userData.wag) wags.push({ o, base: o.rotation[o.userData.wag.ax], w: o.userData.wag, ph: rnd() * 6 });
      if (o.userData.sock) socks.push(o.userData.sock);
      if (o.userData.flow) flows.push(o.userData.flow);
      if (o.userData.tick) ticks.push(o.userData.tick);
    });
  }
  const v = new THREE.Vector3();
  function step(dt, t, camPos, H, wind) {
    for (const tw of twisters) {
      for (const p of tw.parts) {
        const d = p.userData;
        if (p.isSprite) {
          d.a += dt * d.sp; const r = 1.2 + d.u * d.u * tw.w.r * 1.4, y = d.u * tw.w.h;
          p.position.set(Math.cos(d.a) * r + Math.sin(t * 0.7 + d.u * 3) * d.u * 2, y, Math.sin(d.a) * r);
        } else { d.a += dt * d.sp; p.position.set(Math.cos(d.a) * d.r, d.y + Math.sin(t * 2 + d.a) * 0.6, Math.sin(d.a) * d.r); p.rotation.x += dt * 3; p.rotation.y += dt * 2; }
      }
    }
    // steam from a geyser, smoke from a chimney or a rocket on its pad: small puffs that rise and fade
    for (const s of steamers) {
      if (s.parts.length < 10 && rnd() < dt * 4) {
        const sp = sprite(s.st.col || '#f2f6f8', 0.55); s.o.getWorldPosition(v); sp.position.set(v.x + (rnd() - 0.5) * 0.8, v.y + s.st.y * s.o.scale.y, v.z + (rnd() - 0.5) * 0.8); sp.userData = { age: 0 }; sp.scale.setScalar(1.2 * s.st.big); group.add(sp); s.parts.push(sp);
      }
      for (let i = s.parts.length - 1; i >= 0; i--) { const p = s.parts[i]; p.userData.age += dt; p.position.y += dt * 2.2; p.scale.setScalar((1.2 + p.userData.age * 2.2) * s.st.big); p.material.opacity = Math.max(0, 0.55 - p.userData.age * 0.22); if (p.userData.age > 2.5) { group.remove(p); p.material.dispose(); s.parts.splice(i, 1); } }
    }
    for (const o of spinners) o.rotation.z += dt * o.userData.spin;
    // a slow living movement: a dinosaur's neck, a tail, a tentacle
    for (const w of wags) w.o.rotation[w.w.ax] = w.base + Math.sin(t * w.w.sp + w.ph) * w.w.a + (w.w.a2 ? Math.sin(t * w.w.sp * 2.3 + w.ph * 1.7) * w.w.a2 : 0);
    // falling water: its streaks slide down
    for (const f of flows) f.tex.offset.y += dt * f.speed;
    for (const k of ticks) k(dt, t);
    for (const s of smokers) {
      if (s.parts.length < 26 && rnd() < dt * 3) {
        const sp = sprite('#8a8488', 0.6); s.o.getWorldPosition(v); sp.position.set(v.x + (rnd() - 0.5) * 20, v.y + s.sm.y * s.o.scale.y, v.z + (rnd() - 0.5) * 20); sp.userData = { age: 0 }; sp.scale.setScalar(30); group.add(sp); s.parts.push(sp);
      }
      for (let i = s.parts.length - 1; i >= 0; i--) { const p = s.parts[i]; p.userData.age += dt; p.position.y += dt * 9; p.position.x += dt * 4; p.scale.setScalar(30 + p.userData.age * 9); p.material.opacity = Math.max(0, 0.6 - p.userData.age * 0.05); if (p.userData.age > 12) { group.remove(p); s.parts.splice(i, 1); } }
    }
    for (const c of cannons) {
      c.next -= dt;
      if (c.next <= 0) {
        c.next = 7 + rnd() * 8;
        c.o.updateMatrixWorld(); v.set(c.at.x, c.at.y, c.at.z).applyMatrix4(c.o.matrixWorld);
        for (let i = 0; i < 7; i++) { const sp = sprite(i < 2 ? '#ffcf7a' : '#d8d4d0', 0.8); sp.position.copy(v); sp.userData = { age: 0, vx: (rnd() - 0.5) * 2, vy: 1 + rnd() * 2, vz: (rnd() - 0.5) * 2 }; sp.scale.setScalar(1); group.add(sp); c.parts.push(sp); }
      }
      for (let i = c.parts.length - 1; i >= 0; i--) { const p = c.parts[i], d = p.userData; d.age += dt; p.position.x += d.vx * dt; p.position.y += d.vy * dt; p.position.z += d.vz * dt; p.scale.setScalar(1 + d.age * 4); p.material.opacity = Math.max(0, 0.8 - d.age * 0.4); if (d.age > 2) { group.remove(p); c.parts.splice(i, 1); } }
    }
    for (const s of swayers) s.o.rotation.y = s.base + Math.sin(t * 0.6 + s.ph) * s.a;
    for (const k of socks) k.rotation.z = Math.sin(t * 3) * 0.12 + (wind ? 0.2 : 0);
    if (ghosts.length && H) {
      for (const g of ghosts) {
        const d = g.userData, s = d.s0 + Math.sin(t * d.sp + d.ph) * 30, a = H.along(s);
        const x = a.x + a.hd * d.off * d.side, dd = a.d - a.hx * d.off * d.side;
        g.position.set(x, H.height(x, dd) + 2.5 + Math.sin(t * 1.3 + d.ph) * 0.6, -dd);
        g.rotation.y = Math.atan2(camPos.x - x, camPos.z + dd);
      }
    }
    if (rain) {
      rain.position.set(Math.round(camPos.x / 4) * 4, camPos.y - 12, Math.round(camPos.z / 4) * 4);
      const p = rain.geometry.attributes.position, a = p.array;
      for (let i = 0; i < a.length; i += 6) { a[i + 1] -= dt * 22; a[i + 4] -= dt * 22; if (a[i + 1] < 0) { a[i + 1] += 30; a[i + 4] += 30; } }
      p.needsUpdate = true;
    }
    // lightning on the storm course: now and then a flash lights the sky, and a bolt shows far off
    flash = Math.max(0, flash - dt * 3);
    if (life === 'storm') {
      nextBolt -= dt;
      if (nextBolt <= 0) {
        nextBolt = 7 + rnd() * 9; flash = 1;
        if (bolt) group.remove(bolt);
        const pts = [], bx = camPos.x + (rnd() - 0.5) * 600, bz = camPos.z - 300 - rnd() * 300; let x = bx, y = 160;
        while (y > 0) { pts.push(new THREE.Vector3(x, y, bz)); y -= 12 + rnd() * 10; x += (rnd() - 0.5) * 18; }
        bolt = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#f4f6ff', transparent: true, opacity: 1 }));
        group.add(bolt);
      }
      if (bolt) { bolt.material.opacity = Math.max(0, flash * 1.4 - 0.2); if (flash <= 0) { group.remove(bolt); bolt = null; } }
    }
    return flash;
  }
  // things that move and cast shadows (so the sun's shadows have to be redrawn while they're on the hole)
  const movers = () => twisters.length + spinners.length + cannons.length + ghosts.length + swayers.length + socks.length + wags.length;
  return { build, adopt, step, clear, movers };
}
