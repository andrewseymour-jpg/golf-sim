// Home Links: screens, game flow, scoring, and the link between phone and big screen.
import { buildHole, worldEnv, aimPoint, YD, coursePar, courseYards } from './course.js';
import { COURSES, generateCourse, RANGE } from './courses.js';
import { flight, bounceRoll, putt as rollPutt } from './physics.js';
import { CLUBS, clubById, defaultPlayer, makeShot, makePutt, autoCalibrate, learnSwing, clubDistances, expectedClubSpeed } from './shot.js';
import { createView } from './render.js';
import { createTracker, listCameras } from './tracker.js';
import { openRoom, newCode, online } from './net.js';

const $ = id => document.getElementById(id);
const MPH = 2.23694;

// ---------------- settings ----------------
const SKEY = 'homelinks_v1';
const DEFAULTS = { input: 'camera', sound: true, view: 'face-on', device: null, units: 'yd', assist: 'medium', hand: 'right', gimme: 0.9, putting: 'swing', readBall: true, cameraId: '', model: 'full', quality: 1, mirror: true, showCam: true, flyover: true, players: ['Player 1'], profiles: {}, ball: null, facing: 'user', room: '' };
let S = load();
function load() { try { return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(SKEY)) || {}); } catch (e) { return Object.assign({}, DEFAULTS); } }
function save() { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) { } }
function profile(name) { if (!S.profiles[name]) S.profiles[name] = defaultPlayer(); const p = S.profiles[name]; p.assist = S.assist; p.hand = S.hand; p.gimme = S.gimme; return p; }

// units
const yds = m => S.units === 'yd' ? Math.round(m / YD) : Math.round(m);
const U = () => S.units === 'yd' ? 'yd' : 'm';
const shortDist = m => S.units === 'yd' ? (m < 9 ? Math.round(m * 3.281) + ' ft' : Math.round(m / YD) + ' yd') : (m < 9 ? m.toFixed(1) + ' m' : Math.round(m) + ' m');

// ---------------- screens ----------------
const screens = ['scr-device', 'scr-menu', 'scr-courses', 'scr-setup', 'scr-phone', 'scr-settings'];
let current = null, backTo = 'scr-menu';
function show(id) {
  current = id;
  for (const s of screens) $(s).classList.toggle('on', s === id);
  $('hud').classList.toggle('hidden', id !== null);
  if (id === null) view.resize();
}
document.querySelectorAll('.back').forEach(b => b.addEventListener('click', () => {
  if (current === 'scr-setup') leaveSetup();
  if (current === 'scr-settings') { applySettings(); }
  if (G && G.paused && (current === 'scr-setup' || current === 'scr-settings')) { resumeGame(); return; }
  show(S.device === 'camera' ? 'scr-phone' : backTo);
}));
function toast(msg, ms = 2600) { const t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), ms); }

// ---------------- sounds (made on the fly, no files) ----------------
let actx = null;
function audio() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } if (actx && actx.state === 'suspended') actx.resume(); return actx; }
document.addEventListener('pointerdown', audio, { once: false });
document.addEventListener('keydown', audio, { once: false });
function sound(kind) {
  const a = audio(); if (!a || S.sound === false) return;
  const t = a.currentTime;
  if (kind === 'hit' || kind === 'putt') {
    const len = kind === 'hit' ? 0.12 : 0.06, buf = a.createBuffer(1, Math.floor(a.sampleRate * len), a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, kind === 'hit' ? 6 : 10);
    const src = a.createBufferSource(); src.buffer = buf;
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = kind === 'hit' ? 2400 : 1400; f.Q.value = 0.9;
    const g = a.createGain(); g.gain.value = kind === 'hit' ? 0.9 : 0.5;
    src.connect(f).connect(g).connect(a.destination); src.start(t);
  } else if (kind === 'cup') {
    [0, 0.09, 0.2].forEach((dt, i) => { const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = [880, 1175, 1568][i]; g.gain.setValueAtTime(0.0001, t + dt); g.gain.exponentialRampToValueAtTime(0.25, t + dt + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.35); o.connect(g).connect(a.destination); o.start(t + dt); o.stop(t + dt + 0.4); });
  } else if (kind === 'splash') {
    const buf = a.createBuffer(1, Math.floor(a.sampleRate * 0.5), a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2) * 0.6;
    const src = a.createBufferSource(); src.buffer = buf; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
    src.connect(f).connect(a.destination); src.start(t);
  }
}

// ---------------- 3D view ----------------
const view = createView($('view'));
view.setQuality(S.quality);

// ---------------- tracker (solo and phone camera) ----------------
let tracker = null, trackerStarted = false;
function ensureTracker() {
  if (tracker) return tracker;
  tracker = createTracker({ video: $('video'), preview: null, settings: S, onSwing: () => {}, onState: () => {}, onReject: () => {}, onStatus: () => {} });
  if (S.ball) tracker.ball = S.ball;
  return tracker;
}
async function startCamera(previewCanvas, msgEl) {
  ensureTracker();
  tracker.setPreview(previewCanvas);
  if (trackerStarted) return true;
  try {
    tracker.setHandlers({ onStatus: t => { if (msgEl && t) msgEl.textContent = t; } });
    const st = await tracker.start(S.cameraId || null);
    trackerStarted = true;
    if (msgEl) msgEl.textContent = '';
    if (st && st.frameRate && st.frameRate < 24) toast('This camera runs at ' + Math.round(st.frameRate) + ' fps. Brighter light helps it go faster.');
    return true;
  } catch (err) {
    console.error(err);
    const m = err && err.name === 'NotAllowedError' ? 'Camera access was blocked. Allow the camera for this page in the browser\'s address bar, then reload.' : err && err.name === 'NotFoundError' ? 'No camera found on this device.' : 'The camera could not start: ' + (err && err.message || err);
    if (msgEl) msgEl.textContent = m; else toast(m, 6000);
    return false;
  }
}

// ---------------- link between phone and big screen ----------------
let room = null, roomCode = '', linkState = '', peerSeen = 0;
function openLink(code, role) {
  if (room) room.close();
  roomCode = code;
  room = openRoom(code, (ev, d) => onLink(ev, d, role), st => { linkState = st; renderLink(); });
  if (role === 'camera') room.send('hello', { name: 'phone' });
}
function onLink(ev, d, role) {
  peerSeen = performance.now();
  if (role === 'screen') {
    if (ev === 'hello') { room.send('welcome', {}); toast('Phone camera linked'); sendState(); renderLink(); }
    else if (ev === 'swing') onSwing(d.s, d.reading, 'phone');
    else if (ev === 'reject') onReject(d.text, d.reason);
    else if (ev === 'track') onTrackState(d.state);
    else if (ev === 'cmd') command(d.c);
    else if (ev === 'ping') room.send('pong', {});
  } else {
    if (ev === 'welcome' || ev === 'pong') renderLink();
    if (ev === 'state') phoneState(d);
  }
}
function renderLink() {
  if (S.device === 'screen') {
    const box = $('link-box');
    box.classList.remove('hidden');
    const linked = performance.now() - peerSeen < 15000 && peerSeen > 0;
    box.innerHTML = `<div class="code">${roomCode}</div><div><b>${linked ? 'Phone linked' : 'Link your phone'}</b><br><span class="small">On the phone, open this page, choose <b>Phone camera</b> and type this code.${online() ? '' : ' (Test mode: only another tab of this browser can join.)'}</span></div>`;
  }
  if (S.device === 'camera') {
    $('phone-room').textContent = roomCode ? 'Room ' + roomCode : 'Not linked';
    $('phone-link').textContent = linkState === 'open' ? (performance.now() - peerSeen < 15000 && peerSeen ? 'Linked' : 'Waiting for the big screen...') : linkState;
  }
}
setInterval(() => { if (room && S.device === 'camera') room.send('ping', {}); renderLink(); }, 5000);

// ---------------- game state ----------------
let G = null;
let course = null, holeSpecs = [], holeOffset = 0;

function playersList() { return S.players.length ? S.players : ['Player 1']; }

function startRound(c, which) {
  course = c;
  let specs = c.holes.map((h, i) => ({ ...h, _no: i + 1 }));
  if (which === 'front' && specs.length >= 18) specs = specs.slice(0, 9);
  if (which === 'back' && specs.length >= 18) specs = specs.slice(9);
  holeSpecs = specs;
  G = {
    mode: c.range ? 'range' : 'course', hole: 0, H: null, env: null,
    players: playersList().map(name => ({ name, scores: [] })), turn: 0,
    ball: { x: 0, d: 0 }, prev: null, strokes: 0, clubId: 'D', autoClub: true, aim: 0, phase: 'intro', anim: null, lastShot: null, paused: false, rangeLog: []
  };
  show(null);
  $('hud').classList.remove('hidden');
  loadHole(0);
}

function curPlayer() { return G.players[G.turn]; }

function loadHole(i) {
  G.hole = i;
  const spec = holeSpecs[i];
  const H = buildHole(spec, course.style, spec._no, (course.seed || 1) * 1000 + spec._no);
  if (course.range) {
    // range targets are extra greens
    const tg = RANGE.targets.map(t => { const p = H.line; const d = t.yd * YD; return { x: t.side, d, r: t.r, yd: S.units === 'yd' ? t.yd : Math.round(t.yd * YD) }; });
    const base = H.surface;
    H.surface = (x, d) => { for (const t of tg) if (Math.hypot(x - t.x, d - t.d) < t.r) return 'green'; return base(x, d); };
    G.targets = tg;
    view.build(H, course, { range: tg });
  } else view.build(H, course);
  G.H = H; G.env = worldEnv(H);
  G.turn = 0;
  startTurn(true);
}

function startTurn(intro) {
  G.ball = { x: 0, d: 0 }; G.prev = null; G.strokes = 0; G.aim = 0; G.lastShot = null; G.autoClub = true;
  G.done = false;
  hideResult();
  const H = G.H, spec = holeSpecs[G.hole];
  placeForShot();
  if (G.mode === 'course' && intro && S.flyover) {
    G.phase = 'intro';
    banner(`Hole ${spec._no}${spec.name ? ': ' + spec.name : ''}`, `Par ${spec.par} · ${S.units === 'yd' ? spec.yd + ' yards' : Math.round(spec.yd * YD) + ' metres'}${spec.note ? '<br>' + esc(spec.note) : ''}`);
    view.flyover(H, () => { hideBanner(); ready(); });
  } else {
    if (G.mode === 'course' && G.players.length > 1) { banner(curPlayer().name + ' to play', `Hole ${spec._no} · Par ${spec.par}`); setTimeout(hideBanner, 2200); }
    if (G.mode === 'range' && intro) { banner('Driving range', 'Hit as many as you like. Change clubs with Q and E or the phone.'); setTimeout(hideBanner, 2600); }
    view.snapCamera();
    ready();
  }
  hud();
}

function lie() { return G.H.surface(G.ball.x, G.ball.d); }
function onGreen() { const s = lie(); return s === 'green' || (s === 'fringe' && distToPin() < 6); }
function distToPin() { return G.H.pin && G.mode !== 'range' ? Math.hypot(G.H.pin.x - G.ball.x, G.H.pin.d - G.ball.d) : 0; }

function clubTable() { return clubDistances(profile(curPlayer().name)); }
function pickClub() {
  if (G.mode === 'range') { if (!G.clubId || G.clubId === 'P' || !G.rangeLog.length && G.clubId === 'D' && G.autoClub) G.clubId = '7i'; G.autoClub = false; return; }
  if (onGreen()) { G.clubId = 'P'; return; }
  const D = distToPin();
  const tab = clubTable();
  const tee = G.strokes === 0 && lie() === 'tee';
  let pick = 'SW';
  for (let i = tab.length - 1; i >= 0; i--) {
    const c = tab[i];
    if (!tee && c.id === 'D') continue;
    if (c.carry * 1.08 >= D * 0.97) { pick = c.id; break; }
    pick = tee ? 'D' : '3W';
  }
  if (lie() === 'sand' && D < 60) pick = 'SW';
  G.clubId = pick;
}
function clubCarry(id) { const t = clubTable().find(c => c.id === id); return t ? t.carry : 50; }

// heading to aim at: straight to the pin when it's in range, otherwise along the line of play
function baseHeading() {
  const H = G.H, b = G.ball;
  if (G.mode === 'range') return 0;
  if (G.clubId === 'P' || !H.pin) return Math.atan2(H.pin.x - b.x, H.pin.d - b.d);
  const reach = clubCarry(G.clubId) * 1.1;
  const D = distToPin();
  let tx, td;
  if (D <= reach * 1.02) { tx = H.pin.x; td = H.pin.d; }
  else { [tx, td] = aimPoint(H, b.x, b.d, reach * 0.95); }
  return Math.atan2(tx - b.x, td - b.d);
}
function heading() { return baseHeading() + G.aim * Math.PI / 180; }

function placeForShot() {
  if (G.autoClub) pickClub();
  const b = G.ball, y = G.H.height(b.x, b.d) + (lie() === 'tee' && G.clubId !== 'P' ? 0.02 : 0);
  view.setBall(b.x, y, -b.d);
  view.setTrail([], 0);
  const h = heading();
  const putting = G.clubId === 'P';
  const show = putting ? Math.min(distToPin() + 1, 30) : Math.min(clubCarry(G.clubId), G.mode === 'range' ? 400 : Math.max(10, distToPin()));
  view.setAim({ x: b.x, y, z: -b.d }, h, Math.max(2, show), true);
  view.aimCamera({ x: b.x, y, z: -b.d }, h, putting, distToPin());
  if (tracker) tracker.setPutt(putting);
  sendState();
}

function ready() {
  G.phase = 'ready';
  const kb = S.input === 'keyboard';
  setStatus(kb ? 'Press Space to swing' : S.device === 'screen' && !(performance.now() - peerSeen < 15000 && peerSeen) ? 'Link a phone camera, or press Space' : (G.clubId === 'P' && S.putting === 'auto') ? 'Swing any putter stroke, or press Space' : 'Address the ball', kb ? 'go' : '');
  if (tracker) tracker.setArmed(true);
  sendState();
  hud();
}

// ---------------- swing handling ----------------
function onTrackState(st) {
  if (!G || G.phase !== 'ready') return;
  const text = { nobody: 'Step into view of the camera', idle: 'Address the ball', address: 'Ready: swing when you like', backswing: 'Backswing...', downswing: '...', follow: '...', cooldown: '' }[st];
  if (text) setStatus(text, st === 'address' ? 'go' : '');
}
const EVENTS = [];
function onReject(text, reason) {
  EVENTS.push({ t: Date.now(), reject: reason });
  if (current === 'scr-setup') { $('swing-test').textContent = text; return; }
  if (G && G.phase === 'ready') { setStatus(text, 'warn'); setTimeout(() => G && G.phase === 'ready' && setStatus('Address the ball', ''), 2200); }
  if (S.device === 'camera') $('phone-msg').textContent = text;
}

function onSwing(sw, reading, src) {
  EVENTS.push({ t: Date.now(), swing: true, seen: sw.seen, tempo: sw.tempo });
  if (current === 'scr-setup') { setupSwing(sw, reading); return; }
  if (!G || G.phase !== 'ready' || G.paused) return;
  if (G.practice) {
    G.practice = false;
    const prof = profile(curPlayer().name), club = clubById(G.clubId === 'P' ? '7i' : G.clubId);
    setStatus(`Practice swing: tempo ${sw.tempo.toFixed(1)} to 1, about ${Math.round(sw.handSpeed * prof.factor * club.k * MPH)} mph`, 'go');
    setTimeout(() => G && G.phase === 'ready' && setStatus('Address the ball', ''), 3500);
    sendState();
    return;
  }
  takeShot(sw, reading);
}

function takeShot(sw, reading) {
  const P = curPlayer(), prof = profile(P.name);
  const H = G.H, env = G.env;
  const b = G.ball, start = { x: b.x, y: H.height(b.x, b.d) + (lie() === 'tee' ? 0.03 : 0), z: -b.d };
  const club = clubById(G.clubId);
  const h = heading();
  let f, r, shot;
  G.prev = { x: b.x, d: b.d };
  if (club.id === 'P') {
    const D = distToPin();
    let slopeAlong = 0;
    const sl = env.slope(start.x, start.z); slopeAlong = -(sl.gx * Math.sin(h) - sl.gz * Math.cos(h));
    if (S.putting === 'auto') {
      // auto putting: a fair number of putts for the distance
      const n = D < 0.9 ? 1 : D < 3 ? 1 + (D > 2.2 ? 1 : 0) : D < 14 ? 2 : 3;
      G.strokes += n;
      G.lastShot = { label: n === 1 ? 'One putt' : n + ' putts', putt: true, dist: D };
      animateAutoPutt(start, n);
      return;
    }
    shot = makePutt(sw, prof, D, slopeAlong);
    r = rollPutt(shot.ballSpeed, h + shot.dir * Math.PI / 180, start, env);
    f = { pts: [start], t: 0, land: start };
    shot.dist = D;
  } else {
    shot = makeShot(sw, club, prof, lie(), reading);
    S.profiles[P.name] = learnSwing(autoCalibrate(prof, sw, club), sw);
    save();
    f = flight({ speed: shot.ballSpeed, launch: shot.launch, dir: shot.dir, back: shot.back, side: shot.side }, start, h, env);
    r = f.out ? { pts: [], end: f.land, result: 'ob' } : bounceRoll(f, env);
  }
  G.strokes += 1;
  G.lastShot = shot;
  shot.carry = Math.hypot(f.land.x - start.x, f.land.z - start.z);
  shot.total = Math.hypot(r.end.x - start.x, r.end.z - start.z);
  // how far off the aim line it finished (+ = right)
  const ex = r.end.x - start.x, ez = r.end.z - start.z;
  shot.offline = ex * Math.cos(h) + ez * Math.sin(h);
  shot.apex = f.apex || 0; shot.treeHits = f.treeHits || 0;
  shot.result = r.result; shot.out = f.out;
  // gimme: a putt that stops close counts as holed
  if (club.id === 'P' && r.result === 'stop' && H.pin) {
    const left = Math.hypot(r.end.x - H.pin.x, -r.end.z - H.pin.d);
    if (left < S.gimme && left > 0.02) { shot.gimme = true; }
  }
  sound(club.id === 'P' ? 'putt' : 'hit');
  animateShot(f, r, shot, start);
  hud();
}

function animateShot(f, r, shot, start) {
  G.phase = 'flight';
  if (tracker) tracker.setArmed(false);
  setStatus('', '');
  view.setAim(null, 0, 0, false);
  const pts = f.pts.map(p => ({ x: p.x, y: p.y, z: p.z, t: p.t }));
  const tFly = f.t || 0;
  const roll = (r.pts || []).map(p => ({ x: p.x, y: p.y, z: p.z, t: tFly + p.t * 0.75 }));
  const path = pts.concat(roll);
  G.anim = { path, i: 0, t: 0, tFly, end: path.length ? path[path.length - 1].t : 0, shot, r, f, start, trail: [] };
  sendState();
}

function animateAutoPutt(start, n) {
  const H = G.H;
  const path = [], cup = { x: H.pin.x, y: H.height(H.pin.x, H.pin.d), z: -H.pin.d };
  for (let k = 0; k <= 30; k++) { const u = k / 30; path.push({ x: start.x + (cup.x - start.x) * u, y: H.height(start.x + (cup.x - start.x) * u, -(start.z + (cup.z - start.z) * u)), z: start.z + (cup.z - start.z) * u, t: u * 1.6 }); }
  G.anim = { path, i: 0, t: 0, tFly: 0, end: 1.6, shot: G.lastShot, r: { result: 'holed', end: cup }, f: { land: start }, start, trail: [], auto: true };
  G.phase = 'flight';
  view.setAim(null, 0, 0, false);
}

function stepAnim(dt) {
  const A = G.anim; if (!A) return;
  A.t += dt * (A.t > A.tFly ? 1.4 : 1);
  const path = A.path;
  while (A.i < path.length - 1 && path[A.i + 1].t <= A.t) A.i++;
  const p = path[A.i], q = path[Math.min(path.length - 1, A.i + 1)];
  const k = q.t > p.t ? Math.min(1, (A.t - p.t) / (q.t - p.t)) : 1;
  const x = p.x + (q.x - p.x) * k, y = p.y + (q.y - p.y) * k, z = p.z + (q.z - p.z) * k;
  view.setBall(x, y, z, true);
  if (A.t <= A.tFly + 0.05) { A.trail.push({ x, y, z }); view.setTrail(A.trail); }
  if (A.t < A.tFly) view.followCamera({ x, y, z }, { x: q.x - p.x, y: 0, z: q.z - p.z || -0.001 });
  else view.landingCamera({ x, y, z }, A.start);
  if (A.t >= A.end) { G.anim = null; finishShot(A); }
}

function finishShot(A) {
  const H = G.H, r = A.r, shot = A.shot;
  let msg = '';
  let holed = r.result === 'holed' || shot.gimme;
  if (A.auto) holed = true;
  if (holed) sound('cup');
  if (r.result === 'water') {
    sound('splash');
    G.strokes += 1; msg = 'In the water: one stroke penalty';
    // drop where the ball was last over dry ground
    const pts = A.path; let drop = A.start;
    for (const p of pts) { const s = H.surface(p.x, -p.z); if (s !== 'water' && s !== 'ob') drop = p; }
    let dx = drop.x, dd = -drop.z;
    // step back toward where the shot came from until it's dry and in bounds
    for (let k = 0; k < 40 && ['water', 'ob'].includes(H.surface(dx, dd)); k++) { dx += (G.prev.x - dx) * 0.08; dd += (G.prev.d - dd) * 0.08; }
    G.ball = { x: dx, d: dd };
  } else if (r.result === 'ob' || shot.out) {
    G.strokes += 1; msg = 'Out of bounds: stroke and distance';
    G.ball = { ...G.prev };
  } else if (!holed) {
    G.ball = { x: r.end.x, d: -r.end.z };
  }
  if (shot.treeHits) msg = (msg ? msg + '. ' : '') + 'Clipped a tree';
  showResult(shot, msg, holed);
  hud();
  sendState();
  if (G.mode === 'range') {
    G.rangeLog.unshift(shot); G.rangeLog = G.rangeLog.slice(0, 8);
    G.phase = 'result';
    setTimeout(() => { if (!G || G.mode !== 'range') return; G.ball = { x: 0, d: 0 }; G.aim = 0; placeForShot(); view.snapCamera(); ready(); }, 2600);
    return;
  }
  if (holed) { setTimeout(() => holeOut(), 1400); G.phase = 'holed'; return; }
  const spec = holeSpecs[G.hole];
  if (G.strokes >= Math.max(10, spec.par + 5)) { toast('Picked up'); G.phase = 'holed'; setTimeout(() => holeOut(true), 1500); return; }
  G.phase = 'result';
  setTimeout(() => {
    if (!G || G.phase !== 'result') return;
    G.aim = 0; G.autoClub = true; placeForShot(); ready();
  }, 2300);
}

function holeOut(pickedUp) {
  const spec = holeSpecs[G.hole], P = curPlayer();
  P.scores[G.hole] = G.strokes;
  const diff = G.strokes - spec.par;
  const name = pickedUp ? 'Picked up' : G.strokes === 1 ? 'Hole in one!' : ({ '-3': 'Albatross!', '-2': 'Eagle!', '-1': 'Birdie!', '0': 'Par', '1': 'Bogey', '2': 'Double bogey', '3': 'Triple bogey' })[diff] || ('+' + diff);
  banner(name, `${P.name}: ${G.strokes} on a par ${spec.par}`);
  setStatus('', '');
  G.phase = 'holed';
  setTimeout(() => {
    hideBanner();
    if (G.turn < G.players.length - 1) { G.turn++; startTurn(false); return; }
    showCard(G.hole === holeSpecs.length - 1);
  }, 2600);
}

function showCard(final) {
  G.phase = 'card';
  const nH = holeSpecs.length;
  const pars = holeSpecs.map(h => h.par);
  let html = `<h2>${esc(course.name)}${final ? ': final card' : ''}</h2><div class="sc-scroll"><table class="card"><tr><th>Hole</th>${holeSpecs.map(h => `<th>${h._no}</th>`).join('')}<th>Total</th></tr>`;
  html += `<tr><th>Par</th>${pars.map(p => `<td>${p}</td>`).join('')}<td>${pars.reduce((a, b) => a + b, 0)}</td></tr>`;
  for (const P of G.players) {
    let tot = 0, parSoFar = 0;
    const cells = holeSpecs.map((h, i) => { const s = P.scores[i]; if (s == null) return '<td></td>'; tot += s; parSoFar += h.par; return `<td class="${s < h.par ? 'under' : s > h.par ? 'over' : ''}">${s}</td>`; }).join('');
    const tp = tot - parSoFar;
    html += `<tr><td class="name">${esc(P.name)}</td>${cells}<td><b>${tot || ''}</b> ${tot ? `(${tp > 0 ? '+' + tp : tp === 0 ? 'E' : tp})` : ''}</td></tr>`;
  }
  html += '</table></div>';
  $('sc-body').innerHTML = html;
  $('sc-next').textContent = final ? 'Play again' : 'Next hole';
  $('sc-next').onclick = () => { $('scorecard').classList.add('hidden'); if (final) startRound(course, 'all'); else loadHole(G.hole + 1); };
  $('sc-menu').onclick = () => { $('scorecard').classList.add('hidden'); quit(); };
  $('scorecard').classList.remove('hidden');
  sendState();
}

// ---------------- commands (keys and phone buttons) ----------------
function command(c) {
  if (!G) return;
  if (c === 'next') {
    if (!$('scorecard').classList.contains('hidden')) { $('sc-next').click(); return; }
    if (G.phase === 'intro') { view.skipFly(); return; }
    if (G.phase === 'result') { G.aim = 0; G.autoClub = true; placeForShot(); ready(); return; }
    return;
  }
  if (G.phase !== 'ready') return;
  if (c === 'aimL' || c === 'aimR') { G.aim += (c === 'aimL' ? -1 : 1) * (G.clubId === 'P' ? 0.5 : 1.5); placeForShot(); hud(); }
  if (c === 'clubUp' || c === 'clubDown') {
    const ids = CLUBS.map(x => x.id); let i = ids.indexOf(G.clubId);
    i = Math.max(0, Math.min(ids.length - 1, i + (c === 'clubUp' ? -1 : 1)));
    G.clubId = ids[i]; G.autoClub = false; placeForShot(); hud();
  }
  if (c === 'autoClub') { G.autoClub = true; placeForShot(); hud(); }
  if (c === 'practice') { G.practice = !G.practice; setStatus(G.practice ? 'Practice swing: this one won\'t count' : 'Address the ball', G.practice ? 'go' : ''); sendState(); }
  if (c === 'mulligan' && G.prev && G.mode === 'course') {
    G.ball = { ...G.prev }; G.strokes = Math.max(0, G.strokes - 1); G.prev = null; hideResult(); G.aim = 0; G.autoClub = true; placeForShot(); toast('Mulligan: take it again'); hud();
  }
}

// ---------------- keyboard swing: a three-press meter ----------------
// Press Space (or click/tap the screen) to start the swing, again to set the power, and again as the
// marker comes back across the white line. Early pulls or hooks it, late pushes or slices it, way off tops or chunks it.
const M = { phase: 'off', t0: 0, power: 0, pos: 0, target: 0 };
const POWER_TIME = 1.0, BACK_TIME = 0.75, SWEET = 0.08, ZONE = 0.035;
function meterPress() {
  if (!G || G.phase !== 'ready' || G.paused || current !== null) return;
  const now = performance.now() / 1000;
  if (M.phase === 'off') { M.phase = 'power'; M.t0 = now; M.target = suggestedPower(); $('hud-meter').classList.remove('hidden'); $('hud-status').classList.add('hidden'); drawMeter(); return; }
  if (M.phase === 'power') { M.power = meterPowerAt(now); M.phase = 'acc'; M.t0 = now; return; }
  if (M.phase === 'acc') { finishMeter(meterAccAt(now)); }
}
function meterPowerAt(now) {
  // rises to 110% then falls back if you wait
  const u = (now - M.t0) / POWER_TIME;
  return u <= 1.1 ? u : Math.max(0.05, 1.1 - (u - 1.1));
}
function meterAccAt(now) { return M.power - (now - M.t0) / BACK_TIME * (M.power + 0.2); }
function finishMeter(pos) {
  M.phase = 'off';
  $('hud-meter').classList.add('hidden');
  // e: how far from the white line, - = early, + = late, about -1..1
  const e = (SWEET - pos) / 0.25;
  keyboardSwing(Math.min(1.1, M.power), Math.abs(SWEET - pos) <= ZONE ? 0 : e);
}
function suggestedPower() {
  if (!G) return 1;
  if (G.clubId === 'P') return 0.75;
  const carry = clubCarry(G.clubId), D = distToPin();
  return G.mode === 'range' || D >= carry ? 1 : Math.pow(Math.max(0.05, D / carry), 0.62);
}
function drawMeter() {
  if (M.phase === 'off') return;
  const now = performance.now() / 1000;
  const pos = M.phase === 'power' ? meterPowerAt(now) : meterAccAt(now);
  if (M.phase === 'acc' && pos < -0.2) { finishMeter(-0.2); return; }   // never pressed: way late
  const el = $('hud-meter'), W = 1.15;
  const x = v => (Math.max(-0.1, Math.min(1.1, v)) + 0.1) / (W + 0.1) * 100 + '%';
  el.querySelector('.fill').style.width = x(M.phase === 'power' ? pos : M.power);
  el.querySelector('.mark').style.left = x(pos);
  el.querySelector('.sweet').style.left = x(SWEET - ZONE); el.querySelector('.sweet').style.width = (ZONE * 2 / (W + 0.1) * 100) + '%';
  el.querySelector('.target').style.left = x(M.target);
  el.querySelector('.full').style.left = x(1);
  $('meter-tip').textContent = M.phase === 'power' ? 'Press Space to set the power' : 'Press Space on the white line';
  requestAnimationFrame(drawMeter);
}
window.addEventListener('keydown', e => {
  if (current !== null || !G) { if (e.key === 'Escape' && current === 'scr-settings') show(backTo); return; }
  if (e.target && e.target.tagName === 'INPUT') return;
  const k = e.key;
  if (k === ' ') { e.preventDefault(); if (!e.repeat) meterPress(); return; }
  if (M.phase !== 'off') return;
  if (k === 'ArrowLeft') command('aimL'); else if (k === 'ArrowRight') command('aimR');
  else if (k === 'q' || k === 'Q' || k === '[' || k === 'PageUp' || k === 'ArrowUp') command('clubUp');
  else if (k === 'e' || k === 'E' || k === ']' || k === 'PageDown' || k === 'ArrowDown') command('clubDown');
  else if (k === 'a' || k === 'A') command('autoClub');
  else if (k === 'm' || k === 'M') command('mulligan');
  else if (k === 'x' || k === 'X') command('practice');
  else if (k === 'n' || k === 'N' || k === 'Enter') command('next');
  else if (k === 'c' || k === 'C') { S.showCam = !S.showCam; save(); hud(); }
  else if (k === 'f' || k === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => { }); }
  else if (k === 'Escape' || k === 'p' || k === 'P') pauseGame();
});
// click or tap the course to use the meter too (keyboard mode, or a phone plugged into the projector)
$('view').addEventListener('pointerdown', () => { if (S.input === 'keyboard' || M.phase !== 'off') meterPress(); });

// p: power (0 to 1.1 of a full swing), e: timing error (- early, + late, 0 perfect)
function keyboardSwing(p, e = 0) {
  if (!G || G.phase !== 'ready') return;
  const prof = profile(curPlayer().name), club = clubById(G.clubId);
  // swinging past full power makes timing harder
  const over = Math.max(0, p - 1);
  e = e * (1 + over * 4) + (over > 0 ? (Math.random() - 0.5) * over * 0.6 : 0);
  let handSpeed;
  if (club.id === 'P') { const D = distToPin(); handSpeed = Math.sqrt(2 * 0.55 * (D + 0.35)) * (p / 0.75) / prof.puttFactor; }
  else handSpeed = expectedClubSpeed(prof, club) * Math.min(p, 1.1) / (prof.factor * club.k);
  const late = Math.max(0, e - 0.6), early = Math.max(0, -e - 0.6);
  const sw = {
    handSpeed, full: p > 0.7, tempo: 3, backswing: 0.9, downswing: 0.3, rise: p * 3,
    handDip: early * 3 - late * 2.5, lift: late * 1.0, headLift: 0, sway: 0.15, handLead: e * 0.4,
    shOpen: 0.9, hipOpen: 0.6, pathDeg: null, early: 0.2, putt: club.id === 'P', keyboard: true,
    kb: { face: e * 16, path: -e * 6 }
  };
  takeShot(sw, null);
}

// ---------------- HUD ----------------
function hud() {
  if (!G) return;
  const spec = holeSpecs[G.hole], P = curPlayer();
  if (G.mode === 'range') {
    $('hud-hole').textContent = 'Driving range';
    $('hud-sub').innerHTML = G.rangeLog.length ? G.rangeLog.slice(0, 5).map(s => `${clubById(s.club).name}: ${yds(s.carry)} carry, ${s.label}`).join('<br>') : 'Swing away';
    $('hud-player').textContent = P.name;
  } else {
    $('hud-hole').textContent = `Hole ${spec._no} · Par ${spec.par}`;
    const tot = P.scores.reduce((a, s, i) => a + (s || 0), 0), par = P.scores.reduce((a, s, i) => a + (s != null ? holeSpecs[i].par : 0), 0);
    const tp = tot - par;
    $('hud-sub').textContent = `${course.name} · ${S.units === 'yd' ? spec.yd + ' yd' : Math.round(spec.yd * YD) + ' m'} · Shot ${G.strokes + 1}`;
    $('hud-player').textContent = `${P.name} · ${par ? (tp > 0 ? '+' + tp : tp === 0 ? 'Even' : tp) : 'Even'}`;
  }
  const club = clubById(G.clubId);
  $('hud-club').textContent = club.name + (G.autoClub || G.mode === 'range' ? '' : ' (you picked)');
  const ls = lie();
  const lieName = { tee: 'Tee', fairway: 'Fairway', rough: 'Rough', sand: 'Bunker', green: 'Green', fringe: 'Fringe', path: 'Path' }[ls] || ls;
  if (G.mode === 'range') $('hud-dist').innerHTML = `Usual carry <b>${yds(clubCarry(G.clubId))} ${U()}</b>`;
  else if (club.id === 'P') $('hud-dist').innerHTML = `To the hole <b>${shortDist(distToPin())}</b> · ${lieName}`;
  else {
    const D = distToPin(), carry = clubCarry(G.clubId);
    const part = D < carry * 0.85 ? ` · <b>${Math.round(Math.min(1, D / carry) * 100)}%</b> swing` : '';
    $('hud-dist').innerHTML = `To the pin <b>${yds(D)} ${U()}</b> · ${lieName}${part}${G.aim ? ` · aim ${G.aim > 0 ? 'R' : 'L'}${Math.abs(G.aim).toFixed(1)}°` : ''}`;
  }
  $('hud-cam').parentElement.classList.toggle('hidden', !(S.showCam && tracker && trackerStarted && S.device === 'solo' && S.input !== 'keyboard'));
  $('hud-keys').textContent = S.input === 'keyboard' || S.device === 'screen' ? 'Space: start, power, line · arrows aim · up/down club · A auto club · M mulligan · N next · P pause' : 'Arrows aim · Q/E club · X practice swing · M mulligan · N next · C camera · Space keyboard swing';
  drawMinimap();
}
function setStatus(t, cls) { const s = $('hud-status'); s.textContent = t; s.className = 'hud-status' + (cls ? ' ' + cls : ''); s.classList.toggle('hidden', !t); }
function banner(t, s) { const b = $('hud-banner'); b.innerHTML = `<div class="t">${esc(t)}</div><div class="s">${s}</div>`; b.classList.remove('hidden'); }
function hideBanner() { $('hud-banner').classList.add('hidden'); }
function hideResult() { $('hud-result').classList.add('hidden'); }
function showResult(shot, msg, holed) {
  const el = $('hud-result');
  if (shot.putt) {
    el.innerHTML = `<div class="lbl">${holed ? (shot.gimme ? 'Good, that\'s a gimme' : 'In the hole!') : esc(shot.label)}</div>${shot.dist != null && !holed ? `<div class="note">${shortDist(Math.hypot(G.ball.x - G.H.pin.x, G.ball.d - G.H.pin.d))} left</div>` : ''}`;
  } else {
    const off = shot.offline || 0;
    el.innerHTML = `<div class="lbl">${esc(holed ? 'In the hole!' : shot.label)}</div>
      <div class="nums">
        <div><b>${yds(shot.carry)}</b><span>carry ${U()}</span></div>
        <div><b>${yds(shot.total)}</b><span>total ${U()}</span></div>
        <div><b>${Math.round(shot.ballSpeed * MPH)}</b><span>ball mph</span></div>
        <div><b>${Math.round(shot.launch)}°</b><span>launch${shot.launchMeasured ? ' (seen)' : ''}</span></div>
        <div><b>${Math.abs(off) < 1 ? 'Online' : yds(Math.abs(off)) + (off > 0 ? ' R' : ' L')}</b><span>offline</span></div>
        <div><b>${shot.tempo ? shot.tempo.toFixed(1) + ':1' : '-'}</b><span>tempo</span></div>
      </div>
      ${msg || shot.notes && shot.notes.length ? `<div class="note">${esc([msg].concat(shot.notes || []).filter(Boolean).join('. '))}</div>` : ''}`;
  }
  el.classList.remove('hidden');
}
function drawMinimap() {
  const c = $('minimap'); if (!G || !G.H) return;
  const H = G.H, w = c.clientWidth, h = c.clientHeight; if (!w) return;
  if (c.width !== w * 2) { c.width = w * 2; c.height = h * 2; }
  const g = c.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, w, h);
  const end = H.green || { x: 0, d: H.total };
  const ang = Math.atan2(end.x, end.d);
  const rot = (x, d) => [x * Math.cos(ang) - d * Math.sin(ang), x * Math.sin(ang) + d * Math.cos(ang)];
  let pts = H.line.map(([x, d]) => rot(x, d));
  const xs = pts.map(p => p[0]), ds = pts.map(p => p[1]);
  const pad = 30, x0 = Math.min(...xs) - pad - 20, x1 = Math.max(...xs) + pad + 20, d0 = -20, d1 = Math.max(...ds) + 25;
  const sc = Math.min((w - 16) / (x1 - x0), (h - 16) / (d1 - d0));
  const P = (x, d) => { const [rx, rd] = rot(x, d); return [w / 2 + (rx - (x0 + x1) / 2) * sc, h - 8 - (rd - d0) * sc]; };
  const st = H.style;
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = st.rough; g.lineWidth = H.corridor * 2 * sc; g.beginPath(); H.line.forEach(([x, d], i) => { const [a, b] = P(x, d); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke();
  for (const z of H.sides) if (z.kind === 'water' || z.kind === 'ocean') { /* drawn as a band */ }
  g.fillStyle = st.water;
  for (const p of H.ponds) { const [a, b] = P(p.x, p.d); g.beginPath(); g.ellipse(a, b, p.rx * sc, p.rd * sc, 0, 0, 7); g.fill(); }
  g.strokeStyle = st.water; for (const cr of H.creeks) { g.lineWidth = Math.max(2, cr.w * sc); g.beginPath(); cr.line.forEach(([x, d], i) => { const [a, b] = P(x, d); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke(); }
  g.strokeStyle = st.fairway; g.lineWidth = H.fw * sc; g.beginPath(); H.fairway.forEach(([x, d], i) => { const [a, b] = P(x, d); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke();
  if (H.green && G.mode !== 'range') { const [a, b] = P(H.green.x, H.green.d); g.fillStyle = st.green; g.beginPath(); g.ellipse(a, b, Math.max(3, H.green.rx * sc), Math.max(3, H.green.rd * sc), 0, 0, 7); g.fill(); }
  g.fillStyle = st.sand; for (const bk of H.bunkers) { const [a, b] = P(bk.x, bk.d); g.beginPath(); g.arc(a, b, Math.max(1.5, bk.r * sc), 0, 7); g.fill(); }
  if (G.mode === 'range' && G.targets) for (const t of G.targets) { const [a, b] = P(t.x, t.d); g.fillStyle = st.green; g.beginPath(); g.arc(a, b, Math.max(2, t.r * sc), 0, 7); g.fill(); }
  if (H.pin && G.mode !== 'range') { const [a, b] = P(H.pin.x, H.pin.d); g.fillStyle = '#e8322c'; g.fillRect(a - 1, b - 9, 2, 9); g.beginPath(); g.moveTo(a + 1, b - 9); g.lineTo(a + 7, b - 7); g.lineTo(a + 1, b - 5); g.fill(); }
  const [bx, by] = P(G.ball.x, G.ball.d);
  if (G.phase === 'ready') { const hh = heading(), L = Math.min(clubCarry(G.clubId), 400); const [tx, ty] = P(G.ball.x + Math.sin(hh) * L, G.ball.d + Math.cos(hh) * L); g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1.5; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(bx, by); g.lineTo(tx, ty); g.stroke(); g.setLineDash([]); }
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1; g.beginPath(); g.arc(bx, by, 4, 0, 7); g.fill(); g.stroke();
}

// ---------------- pause ----------------
function pauseGame() { if (!G) return; G.paused = true; $('pause').classList.remove('hidden'); if (tracker) tracker.setArmed(false); }
function resumeGame() { if (!G) return; G.paused = false; $('pause').classList.add('hidden'); show(null); if (S.device === 'solo' && tracker) { tracker.setPreview($('hud-cam')); bindPlayTracker(); } if (G.phase === 'ready' && tracker) tracker.setArmed(true); hud(); }
$('hud-menu').addEventListener('click', pauseGame);
$('p-resume').onclick = resumeGame;
$('p-card').onclick = () => { $('pause').classList.add('hidden'); showCardPeek(); };
function showCardPeek() { const ph = G.phase; showCard(false); $('sc-next').textContent = 'Back to the game'; $('sc-next').onclick = () => { $('scorecard').classList.add('hidden'); G.phase = ph; resumeGame(); }; }
$('p-skip').onclick = () => { $('pause').classList.add('hidden'); G.paused = false; if (G.mode === 'range') { resumeGame(); return; } G.anim = null; holeSpecs[G.hole] && (G.strokes = Math.max(G.strokes, holeSpecs[G.hole].par + 2)); holeOut(true); };
$('p-setup').onclick = () => { $('pause').classList.add('hidden'); openSetup(); };
$('p-settings').onclick = () => { $('pause').classList.add('hidden'); openSettings(); };
$('p-quit').onclick = () => { $('pause').classList.add('hidden'); quit(); };
function quit() { G = null; $('hud').classList.add('hidden'); show(S.device === 'camera' ? 'scr-phone' : 'scr-menu'); renderMenu(); }

// ---------------- state to the phone ----------------
function sendState() {
  if (!room || S.device !== 'screen') return;
  if (!G) { room.send('state', { idle: true }); return; }
  const spec = holeSpecs[G.hole];
  room.send('state', {
    armed: G.phase === 'ready' && !G.paused, putt: G.clubId === 'P', club: clubById(G.clubId).name, mode: G.mode,
    hole: spec ? spec._no : 0, par: spec ? spec.par : 0, toPin: G.mode === 'range' ? null : (G.clubId === 'P' ? shortDist(distToPin()) : yds(distToPin()) + ' ' + U()),
    player: curPlayer().name, strokes: G.strokes, practice: !!G.practice, last: G.lastShot ? { label: G.lastShot.label, carry: G.lastShot.carry != null ? yds(G.lastShot.carry) + ' ' + U() : null } : null
  });
}

// ---------------- play loop ----------------
let lastFrame = performance.now();
const NORENDER = /[?&]norender=1/.test(location.search);
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000); lastFrame = now;
  if (G && G.anim && !G.paused) stepAnim(dt);
  view.update(dt, NORENDER || S.device === 'camera');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function bindPlayTracker() {
  if (!tracker) return;
  tracker.setHandlers({
    onSwing: (s, r) => onSwing(s, r, 'local'),
    onState: st => onTrackState(st),
    onReject: (t, reason) => onReject(t, reason)
  });
}

// ---------------- menu ----------------
function renderMenu() {
  const box = $('menu-players');
  box.innerHTML = '<span class="small">Players:</span>' + playersList().map((n, i) => `<span class="chip">${esc(n)} <button data-del="${i}" title="Remove">×</button></span>`).join('') + '<button id="add-player">Add player</button>';
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (S.players.length > 1) { S.players.splice(+b.dataset.del, 1); save(); renderMenu(); } });
  $('add-player').onclick = () => {
    const chip = document.createElement('span'); chip.className = 'chip';
    chip.innerHTML = '<input type="text" maxlength="16" placeholder="Name" style="width:140px"> <button>Add</button>';
    box.insertBefore(chip, $('add-player'));
    const inp = chip.querySelector('input'); inp.focus();
    const add = () => { const v = inp.value.trim(); if (v && S.players.length < 4 && !S.players.includes(v)) { S.players.push(v); save(); } renderMenu(); };
    chip.querySelector('button').onclick = add; inp.onkeydown = e => { if (e.key === 'Enter') add(); };
  };
  $('btn-setup').classList.toggle('hidden', S.device === 'screen' || S.input === 'keyboard');
  $('btn-input').textContent = S.input === 'keyboard' ? 'Controls: keyboard' : 'Controls: camera';
  $('btn-input').classList.toggle('hidden', S.device !== 'solo');
  $('menu-note').textContent = S.input === 'keyboard' || S.device === 'screen' ? 'Keyboard: press Space to start the swing, Space to set the power, and Space on the white line. Arrows aim, up and down change club.' : 'Tip: press F for full screen on the projector.';
  renderLink();
}
$('btn-play').onclick = () => { renderCourses(); backTo = 'scr-menu'; show('scr-courses'); };
$('btn-range').onclick = async () => { if (S.device === 'solo' && S.input !== 'keyboard') { await startCamera($('hud-cam'), null); bindPlayTracker(); } startRound(RANGE, 'all'); hud(); };
$('btn-setup').onclick = () => openSetup();
$('btn-input').onclick = () => { S.input = S.input === 'keyboard' ? 'camera' : 'keyboard'; save(); renderMenu(); };
$('btn-settings').onclick = () => openSettings();

let selCourse = null, randomSeed = Math.floor(Math.random() * 900) + 100;
function renderCourses() {
  const list = [...COURSES, generateCourse(1, 9), generateCourse(2, 18), generateCourse(3, 9), generateCourse(4, 18), generateCourse(randomSeed, 9)];
  $('course-list').innerHTML = list.map((c, i) => `<button class="course" data-i="${i}"><b>${esc(c.name)}</b><span class="small">${esc(c.where)}</span><span class="meta">${c.holes.length} holes · par ${coursePar(c)} · ${S.units === 'yd' ? courseYards(c).toLocaleString() + ' yd' : Math.round(courseYards(c) * YD).toLocaleString() + ' m'}</span><span class="how">${esc(c.how)}</span></button>`).join('');
  $('course-list').querySelectorAll('.course').forEach(b => b.onclick = async () => {
    const c = list[+b.dataset.i];
    if (S.device === 'solo' && S.input !== 'keyboard') { await startCamera($('hud-cam'), null); bindPlayTracker(); }
    startRound(c, $('sel-holes').value);
  });
}
$('btn-random').onclick = () => { randomSeed = Math.floor(Math.random() * 9000) + 100; renderCourses(); toast('New course added at the end of the list'); };

// ---------------- setup screen ----------------
let checkTimer = null;
async function openSetup() {
  backTo = G ? null : 'scr-menu';
  show('scr-setup');
  const ok = await startCamera($('setup-cam'), $('setup-msg'));
  if (!ok) return;
  tracker.setPreview($('setup-cam'));
  tracker.setHandlers({
    onSwing: (s, r) => setupSwing(s, r),
    onState: st => { const t = { nobody: 'I can\'t see anyone yet', idle: 'Stand still at address to start', address: 'Ready: swing!', backswing: 'Backswing...', downswing: 'Downswing...', follow: 'Follow-through...', cooldown: '' }[st]; if (t) $('setup-msg').textContent = t; },
    onReject: (t) => { $('swing-test').textContent = t; }
  });
  const cams = await listCameras();
  $('sel-camera').innerHTML = '<option value="">Default camera</option>' + cams.map((c, i) => `<option value="${esc(c.deviceId)}" ${c.deviceId === S.cameraId ? 'selected' : ''}>${esc(c.label || 'Camera ' + (i + 1))}</option>`).join('');
  clearInterval(checkTimer);
  checkTimer = setInterval(renderChecks, 500);
}
function leaveSetup() { clearInterval(checkTimer); if (S.device === 'solo') { tracker && tracker.setPreview($('hud-cam')); bindPlayTracker(); } if (S.device === 'camera') bindPhoneTracker(); }
$('sel-camera').onchange = async () => { S.cameraId = $('sel-camera').value; save(); trackerStarted = false; await startCamera($('setup-cam'), $('setup-msg')); };
$('setup-cam').addEventListener('click', e => {
  if (!tracker) return;
  const r = e.target.getBoundingClientRect();
  let nx = (e.clientX - r.left) / r.width; const ny = (e.clientY - r.top) / r.height;
  if (S.mirror) nx = 1 - nx;
  const res = tracker.setBallAt(nx, ny);
  if (res) { S.ball = res.ball; save(); $('ball-msg').textContent = res.found ? 'Ball found. Only real hits will count now.' : 'I marked that spot, but couldn\'t pick out a white ball there. Better light helps.'; }
});
$('btn-findball').onclick = () => { const b = tracker && tracker.autoFindBall(); if (b) { S.ball = b; save(); $('ball-msg').textContent = 'Ball found. Only real hits will count now.'; } else $('ball-msg').textContent = 'No ball found. Put a white wiffle ball between your feet in good light, or tap it in the picture.'; };
$('btn-noball').onclick = () => { if (tracker) tracker.clearBall(); S.ball = null; save(); $('ball-msg').textContent = 'No ball: every full swing counts as a shot.'; };
function renderChecks() {
  if (!tracker) return;
  const f = tracker.framing();
  const items = [
    [f.seen, 'I can see you'],
    [f.seen && f.head && f.feet, 'Head to feet in the picture'],
    [f.seen && f.faceOn, 'Camera is in front of you'],
    [f.seen && f.roomAbove, 'Room above your head for the club'],
    [tracker.fps >= 24, `Camera speed: ${Math.round(tracker.fps)} frames a second${tracker.fps < 24 ? ' (more light helps)' : ''}`]
  ];
  const bs = tracker.ballStatus();
  if (S.ball) items.push([bs && bs.yes, bs && bs.yes ? 'Ball is on the mat' : 'Ball not seen at the marked spot']);
  $('checks').innerHTML = items.map(([ok, t]) => `<li class="${ok ? 'ok' : ''}">${esc(t)}</li>`).join('');
}
function setupSwing(sw, reading) {
  const prof = profile(playersList()[0]);
  const mph = sw.handSpeed * prof.factor * clubById('7i').k * MPH;
  let t = `Swing seen. Tempo ${sw.tempo.toFixed(1)} to 1 (pros are about 3 to 1). About ${Math.round(mph)} mph with a 7 iron.`;
  if (!sw.full) t = `Short swing seen (chip). Tempo ${sw.tempo.toFixed(1)} to 1.`;
  if (reading && reading.launch != null) t += ` Ball launched about ${Math.round(reading.launch)}°.`;
  if (reading && reading.hit) t += ' Ball hit.';
  $('swing-test').textContent = t;
}

// ---------------- settings screen ----------------
const FIELDS = [
  ['device', 'This device', [['solo', 'Camera and game'], ['screen', 'Big screen only'], ['camera', 'Phone camera']]],
  ['input', 'How you swing', [['camera', 'Camera reads my swing'], ['keyboard', 'Keyboard or tap (three-press meter)']]],
  ['units', 'Distances', [['yd', 'Yards'], ['m', 'Metres']]],
  ['assist', 'Shot help', [['low', 'Low: what you swing is what you get'], ['medium', 'Medium: smooths small misses'], ['high', 'High: forgiving']], 'Big mistakes, like a topped shot or a big slice, still happen on every setting.'],
  ['hand', 'Golfer', [['right', 'Right-handed'], ['left', 'Left-handed']]],
  ['putting', 'Putting', [['swing', 'Make a putting stroke'], ['auto', 'Automatic (counts putts for you)']]],
  ['gimme', 'Gimme putts', [[0, 'None'], [0.6, 'Inside 2 feet'], [0.9, 'Inside 3 feet'], [1.5, 'Inside 5 feet']]],
  ['readBall', 'Read the wiffle ball', [[true, 'On'], [false, 'Off']]],
  ['model', 'Body tracking', [['full', 'Accurate'], ['lite', 'Fast (older laptops)']]],
  ['quality', 'Graphics', [[1, 'Normal'], [0.6, 'Fast (older projectors)']]],
  ['view', 'Camera position', [['face-on', 'In front, facing me (best)'], ['down-the-line', 'Behind me, looking at the target']], 'Facing you works at any height, as long as it sees you from head to feet and the club at the top.'],
  ['mirror', 'Camera preview', [[true, 'Mirror'], [false, 'Not mirrored']]],
  ['facing', 'Phone camera', [['user', 'Front (screen side)'], ['environment', 'Back (better quality)']], 'On a phone, the back camera is sharper. Prop the phone so it faces you.'],
  ['flyover', 'Hole flyover', [[true, 'On'], [false, 'Off']]],
  ['sound', 'Sound', [[true, 'On'], [false, 'Off']]]
];
function openSettings() {
  backTo = G ? null : (S.device === 'camera' ? 'scr-phone' : 'scr-menu');
  const P = playersList()[0], prof = profile(P);
  const tab = clubDistances(prof);
  let html = FIELDS.map(([k, label, opts, help]) => `<label>${label}<select data-k="${k}">${opts.map(([v, t]) => `<option value="${v}" ${String(S[k]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${help ? `<div class="help">${help}</div>` : ''}`).join('');
  html += `<div class="full"><h3>Your distances</h3><p class="help">The game learns your normal swing from your first few full swings. To match your real distances, type how far your 7 iron usually carries.</p>
    <div class="row">${playersList().map((n, i) => `<label style="border:0">${esc(n)}: 7 iron carry <input type="number" min="60" max="230" data-cal="${i}" value="${Math.round(clubDistances(profile(n)).find(c => c.id === '7i').carry / (S.units === 'yd' ? YD : 1))}" style="width:90px"> ${U()}</label>`).join('')}</div>
    <p class="help">${esc(P)} now: ${tab.filter(c => ['D', '5i', '7i', '9i', 'SW'].includes(c.id)).map(c => c.id + ' ' + yds(c.carry)).join(' · ')} ${U()} carry</p>
    <div class="row"><button id="reset-learn">Forget my swing and learn again</button></div></div>`;
  $('settings').innerHTML = html;
  $('settings').querySelectorAll('select').forEach(s => s.onchange = () => {
    const k = s.dataset.k; let v = s.value;
    if (v === 'true') v = true; else if (v === 'false') v = false; else if (!isNaN(+v) && k !== 'device') v = +v;
    S[k] = v; save();
    if (k === 'device') { setDevice(v); }
    if (k === 'quality') view.setQuality(v);
    if (k === 'model' && tracker) tracker.loadModel(v);
    if (k === 'facing') { trackerStarted = false; }
    if (k === 'view' && tracker) tracker.setView(v);
  });
  $('settings').querySelectorAll('[data-cal]').forEach(inp => inp.onchange = () => {
    const name = playersList()[+inp.dataset.cal]; const v = +inp.value; if (!v) return;
    const yd = S.units === 'yd' ? v : v / YD;
    const p = profile(name);
    // scale the player's speed so the 7 iron carries that far
    const tab7 = clubDistances(p).find(c => c.id === '7i').carry / YD;
    let lo = 40, hi = 140;
    for (let i = 0; i < 25; i++) { const mid = (lo + hi) / 2; const t = clubDistances({ ...p, driverMph: mid }).find(c => c.id === '7i').carry / YD; if (t < yd) lo = mid; else hi = mid; }
    const newMph = (lo + hi) / 2;
    p.factor *= newMph / p.driverMph; p.driverMph = newMph;
    S.profiles[name] = p; save(); toast(`${name}: 7 iron set to ${v} ${U()}`); void tab7;
  });
  $('reset-learn').onclick = () => { for (const n of playersList()) { const p = profile(n); p.calSwings = []; p.autoCal = true; } save(); toast('I\'ll learn your swing again from the next few full swings'); };
  show('scr-settings');
}
function applySettings() { if (G) { placeForShot(); hud(); } }

// ---------------- device modes ----------------
function setDevice(d) {
  S.device = d; save();
  if (d === 'screen') { if (!S.room) { S.room = newCode(); save(); } openLink(S.room, 'screen'); }
  else if (room && d === 'solo') { room.close(); room = null; $('link-box').classList.add('hidden'); }
}
document.querySelectorAll('[data-device]').forEach(b => b.onclick = () => {
  const d = b.dataset.device;
  if (d === 'keyboard') { S.input = 'keyboard'; save(); setDevice('solo'); show('scr-menu'); renderMenu(); return; }
  if (d === 'solo') { S.input = 'camera'; save(); }
  setDevice(d);
  if (d === 'camera') openPhone(); else { show('scr-menu'); renderMenu(); }
});

// ---------------- phone camera mode ----------------
let phoneArmed = false;
async function openPhone() {
  show('scr-phone');
  if (!roomCode) {
    const code = (prompt === undefined ? '' : '') || '';
    void code;
  }
  renderPhoneJoin();
  const ok = await startCamera($('phone-cam'), $('phone-msg'));
  if (ok) bindPhoneTracker();
  try { if (navigator.wakeLock) await navigator.wakeLock.request('screen'); } catch (e) { }
}
function renderPhoneJoin() {
  if (roomCode) return;
  $('phone-info').innerHTML = `<div class="row"><label>Room code on the big screen <input id="phone-code" type="text" maxlength="4" style="width:110px;text-transform:uppercase" value="${esc(S.room || '')}"></label><button id="phone-join" class="primary">Link</button></div>`;
  $('phone-join').onclick = () => { const v = $('phone-code').value.trim().toUpperCase(); if (v.length !== 4) { toast('The code has 4 letters'); return; } S.room = v; save(); openLink(v, 'camera'); $('phone-info').textContent = 'Linking...'; };
}
function bindPhoneTracker() {
  tracker.setPreview($('phone-cam'));
  tracker.setHandlers({
    onSwing: (s, r) => { if (current === 'scr-setup') { setupSwing(s, r); return; } if (!phoneArmed) { $('phone-msg').textContent = 'Swing seen, but the big screen isn\'t ready'; return; } room && room.send('swing', { s, reading: r }); $('phone-msg').textContent = 'Swing sent'; },
    onState: st => { room && room.send('track', { state: st }); const t = { nobody: 'Step into view', idle: 'Stand still at address', address: 'Ready: swing!', backswing: 'Backswing...', downswing: '', follow: '', cooldown: '' }[st]; if (t != null && current === 'scr-phone') $('phone-msg').textContent = t; },
    onReject: (t, reason) => { room && room.send('reject', { text: t, reason }); if (current === 'scr-phone') $('phone-msg').textContent = t; }
  });
}
function phoneState(d) {
  phoneArmed = !!d.armed;
  if (tracker) { tracker.setPutt(!!d.putt); tracker.setArmed(!!d.armed); }
  if (d.idle) { $('phone-info').textContent = 'Linked. Pick a course on the big screen.'; return; }
  $('phone-info').innerHTML = `<b>${esc(d.player || '')}</b> · ${d.mode === 'range' ? 'Range' : 'Hole ' + d.hole + ' · Par ' + d.par} · ${esc(d.club)}${d.toPin ? ' · ' + esc(d.toPin) : ''}<br>${d.armed ? (d.practice ? '<b style="color:var(--accent)">Practice swing</b>' : '<b style="color:var(--accent)">Your shot</b>') : 'Wait...'}${d.last ? ' · Last: ' + esc(d.last.label) + (d.last.carry ? ', ' + esc(d.last.carry) : '') : ''}`;
}
document.querySelectorAll('[data-cmd]').forEach(b => b.onclick = () => room && room.send('cmd', { c: b.dataset.cmd }));
$('phone-ball').onclick = () => { const b = tracker && tracker.autoFindBall(); if (b) { S.ball = b; save(); toast('Ball found'); } else toast('No ball found. Use Settings, Camera setup, to tap it.'); };
$('phone-setup').onclick = () => { openSetup(); };

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }

// ---------------- start ----------------
// a starter scene behind the menus
{
  const H = buildHole(COURSES[0].holes[13], 'parkland', 14, 14);
  view.build(H, COURSES[0]);
  view.aimCamera({ x: 0, y: H.height(0, 0), z: 0 }, 0, false);
  view.snapCamera();
  view.setAim(null, 0, 0, false);
  view.setBall(0, H.height(0, 0), 0, true);
}
const qs = new URLSearchParams(location.search);
if (qs.get('device')) S.device = qs.get('device');
if (!S.device) show('scr-device');
else if (S.device === 'camera') { setDevice('camera'); openPhone(); if (S.room && qs.get('join') !== '0') { openLink(S.room, 'camera'); $('phone-info').textContent = 'Linking to room ' + S.room + '...'; } }
else { setDevice(S.device); show('scr-menu'); renderMenu(); }

// test hooks (used by the automated browser tests)
window.__golf = {
  get G() { return G; }, get S() { return S; }, COURSES, generateCourse, RANGE,
  startRound: (i, which) => startRound(i === 'range' ? RANGE : (typeof i === 'number' ? COURSES[i] : i), which || 'all'),
  swing: (s, r) => onSwing(s, r, 'test'), keyboardSwing, meterPress, M, command, skip: () => view.skipFly(),
  tracker: () => tracker, view, setDevice, EVENTS
};
