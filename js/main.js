// Cozy Links (first called Home Links; saved keys still say homelinks so nothing is lost): screens, game flow, scoring, and the link between phone and big screen.
import { buildHole, worldEnv, aimPoint, YD, coursePar, courseYards, STYLES, dropNear } from './course.js?v=6ec44e2b31';
import { COURSES, generateCourse, RANGE, SHORT, PRACTICE, FIELD, TABLE } from './courses.js?v=62d7adb5ff';
import * as POKER from './poker.js?v=282eb1d75e';
import { makeFlags, flagPts, flagHolders, ownBest } from './flags.js?v=0a08b8e290';
import * as F from './formats.js?v=fc71cbe89c';
import { createCalm } from './calm.js?v=064b0c9c2d';
import * as TRAIN from './training.js?v=8c02a2b8b3';
import { gpuTimer } from './gputime.js?v=3a39ff99a2';
import { bendDeg, bendLabel, bendName } from './shape.js?v=ac2b2d40c1';
import * as GLASS from './glass.js?v=2ce9798e4c';
import { flight, bounceRoll, padLaunch, putt as rollPutt, setConditions, puttSpeed, CUP_R } from './physics.js?v=fffd6c067b';
import { CLUBS, clubById, defaultPlayer, makeShot, makePutt, autoCalibrate, selfCorrect, learnSwing, learnRise, FULL_RISE_FLOOR, clubDistances, expectedClubSpeed, swingFactor, lever, bodyScale, calibrateFrom, IMPLEMENTS, robust, standardBag } from './shot.js?v=65f5f5a601';
import { greenSlopeAt, puttClimb } from './slope.js?v=b01965b5c4';
import { createView } from './render.js?v=99f04aa06f';
import { createTracker, listCameras, errText } from './tracker.js?v=400faf3ce7';
import { BUILD } from './build.js?v=27f3dca8b0';
import { openRoom, newCode, online } from './net.js?v=a340f4b2b0';
import * as SND from './sound.js?v=a7d2f5941f';
// (cloud saves on hold: js/cloud.js is not loaded)
// import * as CLOUD from './cloud.js?v=5fe4345a70';
import * as BOARD from './board.js?v=228a77f05e';
import * as MATCH from './match.js?v=feb8c8a43e';
import * as CH from './challenge.js?v=3573724730';
import * as LV from './levels.js?v=8187429488';
import * as MP from './meterpaint.js?v=baefc94b78';
import * as RB from './replays.js?v=347bea9b53';
import * as WX from './weather.js?v=81b9e9612c';
import { PAD_COL } from './props.js?v=d10893dc62';
import { THUMBS } from './thumbs.js?v=ffd23e9787';
import { MENU_THUMBS } from './menuthumbs.js?v=c702d25cef';
import { coverStart, coverStop } from './cover.js?v=1fb1af584b';
import { learnAccepted, learnRejected, learnMulligan, learnNotSwing, learnMissed, limitsFor, describe, resetHabits } from './habits.js?v=c65c9394d3';
import { stanceAim, aimFrom, createStanceLine } from './stance.js?v=00a7fa7346';
import { addRead, listReads, clearReads, readsFile, addTrainSwing } from './reads.js?v=d042b380fb';
import qrcode from '../vendor/qrcode.mjs';
// the calm line under the play screen (js/calm.js): get set, ready, quiet for the swing, then the result. The big
// screen's line, and the phone's own line when the phone is the camera
let calmWriting = false;
const CALM = createCalm((t, c) => { calmWriting = true; try { setStatus(t, c); } finally { calmWriting = false; } },
  { enabled: () => !!(G && G.phase === 'ready' && !G.paused && !G.handoff && S.input !== 'keyboard' && !(G.clubId === 'P' && puttMode() === 'auto')) });
const PCALM = createCalm(t => { if (current === 'scr-phone' && !phoneHandoff) $('phone-msg').textContent = t; });
// the tests' shortcuts (where the ball stops or lands, the animation speed, the lucky hole-out) work only in a test
// address (keepq=1 or norender=1), so nothing in the live game can use them to change a score
const TST = /[?&](keepq|norender)=1/.test(location.search) ? window : {};

const $ = id => document.getElementById(id);
const MPH = 2.23694;

// ---------------- settings ----------------
const SKEY = 'homelinks_v1';
const DEFAULTS = { aimGuide: 'full', stanceSens: 'normal', readySound: 'pulse', holeReplay: true, input: 'camera', sound: true, view: 'face-on', device: null, units: 'yd', assist: 'medium', hand: 'right', gimme: 0.9, putting: 'swing', readBall: true, cameraId: '', model: 'full', quality: 2, mirror: true, showCam: true, flyover: true, players: ['Player 1'], profiles: {}, ball: null, facing: 'user', room: '', wind: 'light', firm: 'normal', greens: 'medium', format: 'stroke', replay: true, ambience: true, music: true, windNoise: true, jolt: true, weather: 'changes', volSfx: 1, volAmb: 1, volMusic: 1, speed: false, ghosts: true, matchNudge: true };
let S = load();
// a first visit on a phone starts on Normal graphics, which a phone can keep smooth
try { if (!localStorage.getItem(SKEY) && Math.min(innerWidth, innerHeight) < 560) S.quality = 1; } catch (e) { }
function load() { try { return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(SKEY)) || {}); } catch (e) { return Object.assign({}, DEFAULTS); } }
// Saved at most once a second: a burst of changes (a shot's learning, a slider dragged) is written once, and at once
// when the page is hidden, left or closed, so a profile or a calibration is never lost (Safari on an iPhone fires
// pagehide or visibilitychange rather than unload).
let saveDue = 0;
function save() { if (!saveDue) saveDue = setTimeout(saveNow, 1000); }
function saveNow() { if (saveDue) { clearTimeout(saveDue); saveDue = 0; } try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) { } }
addEventListener('pagehide', saveNow); addEventListener('beforeunload', saveNow);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });
// Cloud saves are on hold (Dec 23): js/cloud.js stays in the repository, but the game doesn't load it, and nothing
// calls the server for them (it tried an anonymous sign-in, which this project has off, about once a minute).
// each player's own profile: hand, shot help, units, height, what they swing, calibration and habits are theirs;
// the gimme distance is a house rule, so it comes from the settings
// The game's small regular checks (the ready tone, the stance reading, the hand spots, the phone's link) run from
// the frame loop at their own pace, not on timers of their own, so they stop with it while the page is hidden.
const EVERY = [];
function every(ms, fn) { EVERY.push({ ms, fn, at: 0 }); }
function runEvery(now) { for (const e of EVERY) if (now - e.at >= e.ms - 4) { e.at = now; try { e.fn(); } catch (err) { console.error(err); } } }

function profile(name) {
  if (!S.profiles[name]) S.profiles[name] = Object.assign(defaultPlayer(), { assist: S.assist || 'medium', hand: S.hand || 'right', units: S.units || 'yd', own: 1 });
  const p = S.profiles[name]; p.gimme = S.gimme; if (!p.hand) p.hand = 'right'; if (!p.assist) p.assist = 'medium';
  // a player saved by an older build, imported or synced with a value missing gets the default for it (a missing
  // driver speed stopped a round from starting)
  if (!p.filled) { const d = defaultPlayer(); for (const k of Object.keys(d)) if (p[k] === undefined || (typeof d[k] === 'number' && !Number.isFinite(p[k]))) p[k] = d[k]; p.filled = 1; }
  return p;
}
// players saved before profiles had their own hand, help and units take the ones this device had
for (const p of Object.values(S.profiles || {})) if (p && !p.own) { p.assist = S.assist || p.assist || 'medium'; p.hand = S.hand || p.hand || 'right'; p.units = S.units || 'yd'; p.own = 1; }
// the hand of whoever is playing (or the first player)
const handOf = () => (G && G.players ? profile(curPlayer().name) : profile(playersList()[0])).hand;

// units
const yds = m => S.units === 'yd' ? Math.round(m / YD) : Math.round(m);
const U = () => S.units === 'yd' ? 'yd' : 'm';
// with the putter in hand every distance is in feet, to match the putter meter (Andrew, Dec 24)
const feet = m => Math.round(m * 3.281) + ' ft';

// ---------------- screens ----------------
const screens = ['scr-menu', 'scr-how', 'scr-pair', 'scr-check', 'scr-players', 'scr-courses', 'scr-practice', 'scr-games', 'scr-pgame', 'scr-range', 'scr-short', 'scr-setup', 'scr-calib', 'scr-phone', 'scr-settings', 'scr-online', 'scr-style'];
let current = null, backTo = 'scr-menu';
function show(id) {
  current = id;
  for (const s of screens) $(s).classList.toggle('on', s === id);
  $('hud').classList.toggle('hidden', id !== null);
  if (id === null) view.resize();
}
document.querySelectorAll('.back').forEach(b => b.addEventListener('click', () => {
  if (current === 'scr-how') { show(howBack); if (howBack === 'scr-menu') renderMenu(); return; }
  if (current === 'scr-style') { styleNext = null; show('scr-courses'); return; }
  if (current === 'scr-pair' || current === 'scr-check') { clearInterval(pairTimer); clearInterval(checkTimer2); if (pairNext) { pairNext = null; openPlayers(editing); return; } renderHow(); show('scr-how'); return; }
  if (current === 'scr-players') { editing = null; show(playersBack); if (playersBack === 'scr-menu') renderMenu(); if (playersBack === 'scr-how') renderHow(); if (G && G.paused && playersBack === null) resumeGame(); return; }
  // the practice screens step back to Practice, then to the menu
  if (current === 'scr-pgame') { closePgLobby(); show('scr-games'); backTo = 'scr-practice'; return; }
  if (['scr-range', 'scr-short', 'scr-games'].includes(current) && backTo === 'scr-practice') { show('scr-practice'); backTo = 'scr-menu'; return; }
  if (current === 'scr-setup') leaveSetup();
  if (current === 'scr-settings') { applySettings(); }
  if (G && G.paused && (current === 'scr-setup' || current === 'scr-settings')) { resumeGame(); return; }
  show(S.device === 'camera' ? 'scr-phone' : backTo);
}));
function toast(msg, ms = 2600) { const t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), ms); }

// ---------------- sounds (all made on the fly in sound.js) ----------------
const soundOpts = () => ({ sound: S.sound !== false, ambience: S.ambience !== false, music: ON('music'), windNoise: S.windNoise !== false, vol: { sfx: S.volSfx ?? 1, amb: S.volAmb ?? 1, music: S.volMusic ?? 1 } });
const unlockAudio = () => { SND.unlock(); SND.setOptions(soundOpts()); };
document.addEventListener('pointerdown', unlockAudio);
document.addEventListener('keydown', unlockAudio);
// older iPhones only let sound start from the end of a touch
document.addEventListener('touchend', unlockAudio, { passive: true });
function sound(kind) { if (kind === 'cup') SND.cup(); else if (kind === 'splash') SND.splash(); }

// ---------------- 3D view ----------------
const view = createView($('view'), { antialias: S.quality < 1 });   // edges smoothed once (see createView)
view.setQuality(S.quality);

// ---------------- tracker (solo and phone camera) ----------------
let tracker = null, trackerStarted = false;
function ensureTracker() {
  if (tracker) return tracker;
  tracker = createTracker({ video: $('video'), preview: null, settings: S, onSwing: () => {}, onState: () => {}, onReject: () => {}, onStatus: () => {} });
  if (S.ball) tracker.ball = S.ball;
  return tracker;
}
// playing on the keyboard: the camera and everything swing reading holds in memory are let go (not between shots or
// on a pause, only once the player has gone over to the keyboard); choosing the camera again loads it all afresh
function cameraIdle() { if (tracker && S.input === 'keyboard' && S.device === 'solo') { tracker.unload(); trackerStarted = false; } }
// start the camera again from scratch (the Restart camera button)
async function restartCamera(previewCanvas, msgEl) {
  ensureTracker(); trackerStarted = false; tracker.stop();
  if (msgEl) msgEl.textContent = 'Starting camera...';
  return startCamera(previewCanvas, msgEl);
}
// which graphics chip draws the game, to read out if it runs slowly or uses a lot of memory (a computer drawing
// without its graphics chip does all of it in ordinary memory)
function gpuName() {
  try { const gl = view.renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); let r = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    r = String(r || '').replace(/^ANGLE \((.*)\)$/, '$1').replace(/\s*\(0x[0-9a-f]+\)/ig, '').replace(/,?\s*(Direct3D|D3D)\S*.*$/i, '').replace(/^[A-Za-z. ]{2,30},\s*(?=\S)/, '').replace(/^ANGLE Metal Renderer: /, '').replace(/, Unspecified Version$/, '');
    if (/swiftshader|llvmpipe|software|basic render/i.test(r)) return 'no graphics chip in use (drawn in software)';
    return r.slice(0, 60);
  } catch (e) { return ''; }
}
{ const b = document.getElementById('build-no'), g = gpuName(); if (b) b.innerHTML = 'Build ' + BUILD + (g ? ' · ' + g.replace(/[<>&]/g, '') : '') + ' · <a href="camtest.html" style="color:inherit">camera test</a>'; }
// (each script's address carries a hash of its own contents and of what it loads, so a page can't mix old and new
// files: the old check of the page's build against the scripts' is no longer needed)
// the small line under the picture: frames a second, engine, model and the last problem, to read out if it goes wrong
function camDiag(el) {
  if (!el || !tracker) return;
  const d = tracker.diag();
  el.textContent = d.running ? `build ${d.build} · ${d.playing ? 'playing' : 'PAUSED'} ${d.vt}s · ${d.fps} fps · ${d.engine} · ${d.model} · ${d.size} · ${d.loop}${d.detMs ? ' · ' + d.detMs + ' ms' : ''}${d.stale > 1500 ? ' · no new picture for ' + (d.stale / 1000).toFixed(0) + ' s' : ''}${d.error ? ' · ' + d.error : ''}` : (d.error ? 'Camera off · ' + d.error : 'Camera off');
}
async function startCamera(previewCanvas, msgEl) {
  ensureTracker();
  tracker.setPreview(previewCanvas);
  if (trackerStarted && tracker.running) return true;
  try {
    tracker.setHandlers({ onStatus: t => { if (msgEl) msgEl.textContent = t || ''; } });
    const st = await tracker.start(S.cameraId || null);
    trackerStarted = true;
    if (msgEl) msgEl.textContent = tracker.diag().engine === 'loading' ? 'Getting body tracking ready...' : '';
    if (st && st.frameRate && st.frameRate < 24) toast('This camera runs at ' + Math.round(st.frameRate) + ' fps. Brighter light helps it go faster.');
    return true;
  } catch (err) {
    console.error(err); trackerStarted = false;
    const m = errText(err);
    if (msgEl) msgEl.textContent = m; else toast(m, 6000);
    return false;
  }
}

// ---------------- link between phone and big screen ----------------
let room = null, roomCode = '', linkState = '', peerSeen = 0, phoneWelcomed = false;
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
    else if (ev === 'reject') onReject(d.text, d.reason, d.m);
    else if (ev === 'framing') { phoneFraming = d; phoneFramingAt = performance.now(); }
    else if (ev === 'track') onTrackState(d.state, d.why);
    else if (ev === 'cmd') { if (d.c === 'zone') zoneFire(d.id, d.rep); else command(d.c); }
    else if (ev === 'zone') zoneShow(d.id, d.k);
    else if (ev === 'clip') { if (TR.on && current === 'scr-calib') trainClip(d.c); else if (G && (G.phase === 'flight' || G.phase === 'result' || G.phase === 'ready')) showReplay(d.c); }
    else if (ev === 'ping') room.send('pong', {});
    else if (ev === 'stance') { if (typeof d.a === 'number' && isFinite(d.a) && Math.abs(d.a) <= 180) phoneStance = { a: d.a, at: performance.now() }; }
    else if (ev === 'snapData') { const w = snapWait[d.id]; if (w) { delete snapWait[d.id]; w(d.data || null); } }
  } else {
    if (ev === 'welcome' && !phoneWelcomed) { phoneWelcomed = true; phoneFlash('Linked'); $('phone-info').innerHTML = '<b>Linked to the big screen.</b> Stand the phone up 2 to 3 metres in front of you, about waist high, so it sees you head to feet. Then follow the big screen.'; }
    if (ev === 'welcome' || ev === 'pong') renderLink();
    if (ev === 'state') phoneState(d);
    if (ev === 'reset' && tracker && tracker.resetReader) tracker.resetReader();
    if (ev === 'snapReq') room.send('snapData', { id: d.id, data: tracker && tracker.snapshot ? tracker.snapshot(10) : null });
  }
}
function renderLink() {
  $('link-box').classList.add('hidden');
  if (S.device === 'camera') {
    const linked = linkState === 'open' && performance.now() - peerSeen < 15000 && peerSeen > 0;
    $('phone-room').textContent = roomCode ? 'Room ' + roomCode : 'Not linked';
    $('phone-link').textContent = linked ? 'Linked to the big screen' : linkState === 'open' ? 'Waiting for the big screen...' : linkState === 'refused' ? 'The link server turned the room down' : linkState === 'error' || linkState === 'reconnecting' ? 'Can\'t reach the link server, trying again...' : 'Linking...';
    $('phone-link').className = linked ? 'ok' : '';
  }
}
setInterval(() => { if (room && S.device === 'camera') room.send('ping', {}); renderLink(); }, 5000);
setInterval(() => { if (room && S.device === 'camera' && tracker && tracker.running) { const a = tracker.stanceRaw; if (a != null) room.send('stance', { a: +a.toFixed(2) }); } }, 200);
setInterval(() => {
  if (S.device !== 'camera' || !tracker || !tracker.running) return;
  const f = tracker.framing(), ok = f.seen && f.head && f.feet && (S.zones === false || f.handRoom);
  if (room) room.send('framing', { seen: f.seen, head: f.head, feet: f.feet, faceOn: f.faceOn, roomAbove: f.roomAbove, handRoom: f.handRoom, fps: Math.round(tracker.fps) });
  const el = $('phone-place'); if (!el) return;
  el.classList.toggle('hidden', ok);
  el.innerHTML = ok ? '' : [[f.seen, 'I can see you'], [f.seen && f.head && f.feet, 'Head to feet in the picture'], [f.seen && f.roomAbove, 'Room above your head']].concat(S.zones !== false ? [[f.seen && f.handRoom, 'Room for a hand held up over your head']] : []).map(([g, t]) => `<li class="${g ? 'ok' : ''}">${t}</li>`).join('');
}, 700);

// ---------------- game state ----------------
let G = null;
let course = null, holeSpecs = [], holeOffset = 0;

function playersList() { return S.players.length ? S.players : ['Player 1']; }

const FORMATS = { stroke: 'Stroke play', stableford: 'Stableford', match: 'Match play', skins: 'Skins' };
function specsFor(c, which) {
  // a course marked frame: its holes are framed (see course.js), or only its inland ones ('inland': no sea beside them)
  const framed = h => h.frame != null ? h.frame : c.frame === 'inland' ? !(h.hz || []).some(z => z.t === 'ocean') : !!c.frame;
  let specs = c.holes.map((h, i) => ({ ...h, _no: i + 1, _teeVar: !['holly', 'margaree'].includes(c.id), frame: framed(h) }));   // (each tee its own shape; the two challenge courses keep theirs, so they play as they did)
  if (which === 'front' && specs.length >= 18) specs = specs.slice(0, 9);
  if (which === 'back' && specs.length >= 18) specs = specs.slice(9);
  // three holes of an 18-hole course (Andrew, Dec 29: "play only 3 or 9 of all courses that are 18 holes"): t1 is
  // holes 1 to 3, t2 holes 4 to 6, and so on, each keeping its real hole numbers
  { const m = /^t([1-6])$/.exec(which || ''); if (m && specs.length >= 18) specs = specs.slice((+m[1] - 1) * 3, +m[1] * 3); }
  return specs;
}
// the part of a course being played, as a name: '', ', front 9', ', back 9' or ', holes 4 to 6'
function partName(c, which) {
  if (!c || c.holes.length < 18) return '';
  if (which === 'front') return ', front 9';
  if (which === 'back') return ', back 9';
  const m = /^t([1-6])$/.exec(which || ''); return m ? `, holes ${3 * m[1] - 2} to ${3 * m[1]}` : '';
}
function startRound(c, which, game, startHole = 0, opts = null) {
  if (G && G.pg) pgClose();
  endReplays();
  course = c;
  $('hud-ask').classList.add('hidden');
  setConditions({ firm: S.firm, greens: S.greens });
  holeSpecs = specsFor(c, which);
  const boardKey = c.range || c.short ? null : BOARD.boardKey(c, which);
  G = {
    mode: c.range ? 'range' : c.short ? 'short' : 'course', hole: 0, H: null, env: null,
    players: playersList().map(name => ({ name, scores: [] })), turn: 0,
    ball: { x: 0, d: 0 }, prev: null, strokes: 0, clubId: 'D', autoClub: true, aim: 0, phase: 'intro', anim: null, lastShot: null, paused: false, rangeLog: [],
    format: 'stroke', game: null, wind: null, boardKey, startedAt: Date.now(), which: which || 'all'
  };
  if (c.short) G.short = newShortGame(game || 'free');
  else if (!c.range) {
    let f = S.format || 'stroke';
    if (f === 'match' && G.players.length !== 2) { toast('Match play needs exactly 2 players, so this is stroke play'); f = 'stroke'; }
    if (f === 'skins' && G.players.length < 2) { toast('Skins needs 2 or more players, so this is stroke play'); f = 'stroke'; }
    G.format = f;
  } else {
    G.game = newRangeGame(game || 'free', opts || {});
    if (opts && opts.online) { G.players = [{ name: opts.online.nick, scores: [] }]; G.pg = { code: opts.online.code, nick: opts.online.nick, kind: game, room: null, peers: {}, queue: [], watchedAt: -1, watching: false }; }
  }
  if (!c.range && !c.short && (matchStart || (resuming && resuming.match))) {
    // an online match: one player on this device, stroke play, the match's own conditions
    const ms = matchStart || resuming.match, set = MATCH.checkSetup(ms.setup);
    if (set) {
      G.match = { setup: set, nick: BOARD.cleanNick(ms.nick) || 'Player', peers: {} };
      G.players = [{ name: G.match.nick, scores: [] }]; G.format = 'stroke';
      setConditions({ firm: set.firm || S.firm, greens: set.greens || S.greens });
      MATCH.rememberMatch(set);
    }
    matchStart = null;
  }
  if (!c.range && !c.short && !G.match && (challengeStart || (resuming && resuming.challenge))) {
    // the challenge (weekly from 2027): its own board, stroke play, and every setting that changes a score locked (CH.LOCK)
    const ch = challengeStart || resuming.challenge;
    G.challenge = ch; G.boardKey = ch.key; G.format = 'stroke';
    setConditions({ firm: CH.LOCK.firm, greens: CH.LOCK.greens });
    challengeStart = null;
  }
  // the round's light and sky: the challenge's own, the same for everyone in a match, or picked for this round
  G.cond = G.challenge ? { ...G.challenge.cond } : c.range ? { time: 'midday', sky: 'clear' } : c.short ? { time: 'golden', sky: 'clear' }
    : G.match ? WX.pickConditions(c, (G.match.setup.seed || 1) * 13 + 7, 'changes')
    : resuming && resuming.cond ? resuming.cond : WX.pickConditions(c, Math.floor(Math.random() * 1e9), S.weather);
  view.setWeather(G.cond); applyConditions();

  if (!c.range && !c.short) {
    if (resuming) {
      // a saved round: the same players, scores and format, and the round keeps its place on the leaderboard
      const d = resuming;
      G.players = d.players.map(P => ({ ...P, name: String(P.name || 'Player'), scores: Array.isArray(P.scores) ? P.scores : [] }));
      if (FORMATS[d.format]) G.format = d.format;
      G.boardKey = d.boardKey || G.boardKey; G.startedAt = d.startedAt || G.startedAt;
      if (d.clubBall != null) G.clubBall = d.clubBall;
    } else clearSaved();     // a new round replaces any saved one
  }
  // how the players in the room take turns (Andrew, Dec 29): shot by shot ("turns": everyone tees off, then the
  // farthest from the hole plays; Skins plays this way too) or the whole hole each, as before. Not for one player, an
  // online match or the challenge, which play as they always have.
  G.style = 'hole';
  if (G.mode === 'course' && G.players.length > 1 && !G.match && !G.challenge) {
    const st = resuming ? resuming.style : styleStart;
    if (st === 'skins') { G.style = 'turns'; if (!resuming) G.format = 'skins'; }
    else if (st === 'turns') { G.style = 'turns'; if (G.format === 'skins' && !resuming) G.format = 'stroke'; }
    else if (G.format === 'skins' && !resuming && styleStart === 'hole') G.format = 'stroke';
  }
  styleStart = null;
  show(null);
  $('hud').classList.remove('hidden');
  loadHole(startHole);
  if (G && G.match) matchConnect();
  if (G && G.pg) pgConnect();
}

function curPlayer() { return G.players[G.turn]; }
// the strongest wind on the glass field, in m/s (about 11 mph): the simulation's pick, strong enough that judging it
// matters, not so strong that it decides the game
const GLASS_WIND = 5;
const isGlass = () => !!(G && G.mode === 'range' && G.game && G.game.kind === 'glass');
// the practice games, and the courses for anyone who picks it, show only a short line for direction: no flight, no
// landing spot, and nothing that allows for the wind (the challenge keeps the full guide for everyone)
const PRACTICE_GAMES = ['glass', 'flags', 'poker'];
const courseForGame = k => k === 'glass' ? PRACTICE : k === 'poker' ? TABLE : FIELD;
const isFlags = () => !!(G && G.mode === 'range' && G.game && G.game.kind === 'flags');
const isPoker = () => !!(G && G.mode === 'range' && G.game && G.game.kind === 'poker');
function hardAim() {
  if (!G) return false;
  if (G.mode === 'range') return !!(G.game && PRACTICE_GAMES.includes(G.game.kind));
  if (G.mode === 'course') return S.aimGuide === 'line' && !G.challenge;
  return false;
}
// the blocks of a player that are half lit: coming back, one shot to go
function glassHalf(st) { return Object.entries(st.back || {}).filter(([i, n]) => n >= 1).map(([i]) => +i); }
function glassLegend() {
  return '<span class="glass-key">' + GLASS.TIERS.map(t => `<i style="background:${t.c}"></i>${t.v}`).join(' ') + ` <i style="background:${GLASS.SPECIAL.x2.c}"></i>×2 <i style="background:${GLASS.SPECIAL.boost.c}"></i>boost</span>`;
}

function loadHole(i) {
  endReplays();
  G.hole = i; G.lastRec = null; G.holeRecs = []; G.cardRP = null;
  const spec = holeSpecs[i];
  const tide = G.challenge || !G.cond ? 0 : window.__tide != null ? window.__tide : G.cond.tide || 0;   // (none on a challenge; __tide: tests)
  const H = buildHole({ ...spec, ...(CH.keepsOldWater(course.id) ? { _keepWater: true } : {}), ...(tide ? { _tide: tide } : {}) }, course.style, spec._no, (course.seed || 1) * 1000 + spec._no);
  G.wind = makeWind();
  if (resuming && resuming.wind && typeof resuming.wind === 'object' && isFinite(resuming.wind.speed)) G.wind = resuming.wind;
  if (course.range) {
    // range targets are extra greens
    let tg = RANGE.targets.map(t => { const d = t.yd * YD; return { x: t.side, d, r: t.r, yd: S.units === 'yd' ? t.yd : Math.round(t.yd * YD) }; });
    if (G.game && G.game.kind === 'ctp') tg = [{ x: G.game.pin.x, d: G.game.pin.d, r: 11, yd: yds(G.game.pin.d) }];
    if (course.id === 'practice' || course.id === 'field' || course.id === 'table') tg = [];
    const base = H.surface;
    H.surface = (x, d) => { for (const t of tg) if (Math.hypot(x - t.x, d - t.d) < t.r) return 'green'; return base(x, d); };
    G.targets = tg;
    view.build(H, course, { range: tg });
  } else { view.setWeather(WX.onHole(G.cond, i)); view.build(H, course); showGhosts(i); }
  // with no flyover card, the tide is said once a round, on the first hole with a beach
  if (H.tideBeach && !S.flyover && !G.tideSaid && G.mode === 'course') { G.tideSaid = true; const t = WX.tideWords(H.tide); setTimeout(() => toast(t.charAt(0).toUpperCase() + t.slice(1)), 1200); }
  G.H = H; G.env = worldEnv(H); G.env.cupScale = cupScale(); view.setCupScale && view.setCupScale(G.env.cupScale);
  if (CH.keepsOldWater(course.id)) G.env.noKick = true;   // (December's challenge keeps the bounce it opened with)
  // a course can change the air (the Mars course: lower gravity, thinner air)
  if (course && course.air) { G.env.g = 9.81 * course.air.g; G.env.rho = 1.2 * course.air.rho; }
  // the glass field: the ball meets the blocks' tops, and the blocks are drawn
  if (isGlass()) { const base = G.env.height; G.env.height = (x, z) => base(x, z) + (GLASS.tileAt(x, -z) >= 0 ? GLASS.GF.top : 0); view.setGlass(G.game.field, G.game.state[0].spent); }
  G.turn = 0;
  if (G.style === 'turns') {
    // the honour: the lowest score on the last hole tees off first (a tie keeps the order it had)
    const prev = i - 1, was = G.order || G.players.map((_, k) => k);
    G.order = was.slice().sort((a, b) => prev < 0 ? 0 : ((G.players[a].scores[prev] ?? 99) - (G.players[b].scores[prev] ?? 99)));
    G.pb = G.players.map(() => ({ ball: { x: 0, d: 0 }, prev: null, strokes: 0, done: false }));
    G.turn = G.order[0];
  } else { G.pb = null; G.order = null; }
  applyWind();
  SND.startScene({ style: course.style || 'parkland', wind: G.wind ? G.wind.speed : 1, water: H.ponds.length + H.creeks.length + H.sides.filter(z => z.kind === 'water').length, sea: course.backdrop === 'sea' || H.sides.some(z => z.kind === 'ocean') });
  SND.setOptions(soundOpts());   // (the music follows the game: off in the glass field unless turned on there)
  if (G.game) gameMarks();
  startTurn(true);
}

// ---------------- the short game area: chips, pitches, bunker shots and putts round one big green ----------------
// The ball is put at spots round the green, picked from the ground itself: on the fringe, in the rough, in a bunker or
// out on the short fairway for a pitch. Free practice plays each spot out and moves on (N for the next one now); Up
// and down counts how often you get down in two from 6 spots; Closest to the hole is one shot from each of 5 spots.
const SHORT_GAMES = {
  free: { name: 'Short Game Practice', n: 0, intro: () => 'Chip, pitch, splash and putt from all round the green. Hole out, or press N, for the next spot.' },
  updown: { name: 'Up and Down', n: 6, intro: () => '6 spots round the green. Get down in two from each: one shot on, one putt.' },
  closest: { name: 'Closest to the Hole', n: 5, intro: () => 'One shot from each of 5 spots round the green. The closest finishes win; a holed one counts as nothing.' }
};
const SPOT_SAY = { fringe: 'from the fringe', rough: 'from the rough', sand: 'from the bunker', pitch: 'a pitch from the fairway' };
const SPOT_ORDER = { free: ['fringe', 'rough', 'sand', 'pitch'], updown: ['fringe', 'rough', 'sand', 'pitch', 'rough', 'sand'], closest: ['fringe', 'rough', 'sand', 'pitch', 'rough'] };
function newShortGame(kind) {
  const k = SHORT_GAMES[kind] ? kind : 'free';
  return { kind: k, n: SHORT_GAMES[k].n, i: 0, seed: Math.floor(Math.random() * 1e9), used: [], spot: null, state: playersList().map(() => ({ res: [] })) };
}
// a spot of one kind: flat enough to stand on, clear of trees and water, at the right distance from the pin
function pickSpot(kind, R) {
  const H = G.H, pin = H.pin, want = { fringe: ['fringe'], rough: ['rough', 'first'], sand: ['sand'], pitch: ['fairway'] }[kind];
  const [r0, r1] = { fringe: [5, 14], rough: [9, 24], sand: [5, 26], pitch: [27, 55] }[kind], cands = [];
  for (let k = 0; k < 900 && cands.length < 40; k++) {
    const a = R() * Math.PI * 2, r = r0 + R() * (r1 - r0), x = pin.x + Math.sin(a) * r, d = pin.d + Math.cos(a) * r;
    if (!want.includes(H.surface(x, d)) || x < H.box.x0 + 4 || x > H.box.x1 - 4 || d < H.box.d0 + 4 || d > H.box.d1 - 4) continue;
    const h = H.height(x, d);
    if (Math.abs(H.height(x + 0.8, d) - H.height(x - 0.8, d)) > 0.22 || Math.abs(H.height(x, d + 0.8) - H.height(x, d - 0.8)) > 0.22) continue;
    if (H.treeAt && (H.treeAt(x, d, h + 0.5) || H.treeAt(x, d, h + 1.5))) continue;
    if (H.rockAt && H.rockAt(x, d, h + 0.12, null)) continue;
    // keep away from the spots already played, so each one is new
    if (G.short.used.some(u => Math.hypot(u.x - x, u.d - d) < 5)) continue;
    // and a line to the pin that a chip can take (no tree trunk right in the way)
    cands.push({ x, d, kind });
  }
  return cands.length ? cands[Math.floor(R() * cands.length)] : null;
}
function shortSpotNow() {
  const g = G.short, order = SPOT_ORDER[g.kind], R = MATCH.rng(g.seed + g.i * 7919);
  for (let t = 0; t < order.length; t++) { const sp = pickSpot(order[(g.i + t) % order.length], R); if (sp) return sp; }
  const H = G.H; return { x: H.pin.x, d: H.pin.d - 20, kind: 'rough' };
}
// a player starts at the current spot
function shortBegin(intro) {
  const g = G.short;
  if (!g.spot) { g.spot = shortSpotNow(); g.used.push(g.spot); }
  G.ball = { x: g.spot.x, d: g.spot.d }; G.prev = { ...G.ball }; G.strokes = 0; G.aim = 0; G.bend = 0; G.spin = 0; G.lastShot = null; G.autoClub = true; G.lastRec = null;
  hideResult();
  placeForShot(); view.snapCamera();
  const say = SPOT_SAY[g.spot.kind], head = intro ? SHORT_GAMES[g.kind].name : (G.players.length > 1 && g.kind !== 'free' ? curPlayer().name + ' to play' : say.charAt(0).toUpperCase() + say.slice(1));
  banner(head, intro ? esc(SHORT_GAMES[g.kind].intro()) : (G.players.length > 1 && g.kind !== 'free' ? esc(say.charAt(0).toUpperCase() + say.slice(1)) : `${yds(distToPin())} ${U()} to the hole`));
  setTimeout(hideBanner, intro ? 3600 : 1800);
  ready();
  hud();
}
// on to the next spot (or, in a game, the next player at this spot)
function shortNext(skip) {
  const g = G.short; if (!g) return;
  if (g.kind === 'free') { g.i++; g.spot = null; shortBegin(false); return; }
  const n = G.players.length;
  for (let k = 1; k <= n; k++) { const t = (G.turn + k) % n; if (g.state[t].res.length <= g.i) { if (t > G.turn || k === n) { G.turn = t; shortBegin(false); return; } } }
  // everyone has played this spot
  g.i++; g.spot = null;
  if (g.i >= g.n) { showShortResults(); return; }
  G.turn = 0; shortBegin(false);
  void skip;
}
function shortAfterShot(shot, r, holed, A) {
  const g = G.short, st = g.state[G.turn], H = G.H;
  const left = holed ? 0 : Math.hypot(G.ball.x - H.pin.x, G.ball.d - H.pin.d);
  const go = (ms, fn) => setTimeout(() => whenFree(() => { if (G && G.mode === 'short' && G.short === g) fn(); }), ms);
  // a chip-in: watch it again from by the hole first
  const replayFirst = then => {
    if (holed && !A.auto && !A.replayed && H.surface(A.start.x, -A.start.z) !== 'green' && S.holeReplay !== false) {
      { const g0 = G; G.phase = 'replay'; setTimeout(() => { if (!G || G !== g0 || G.phase !== 'replay') return; playHoleReplay(A, () => { if (G === g0 && G.phase === 'replay') { G.phase = 'result'; then(); } }); }, 1500); }
    } else then();
  };
  G.phase = 'result'; hud();
  if (g.kind === 'closest') {
    st.res.push(left);
    toast(holed ? 'In the hole!' : `${fmtNear(left)} from the hole`, 2400);
    replayFirst(() => go(2600, () => shortNext()));
    return;
  }
  if (holed) {
    if (g.kind === 'updown') { st.res[g.i] = G.strokes; callout(G.strokes <= 2 ? (G.strokes === 1 ? 'Holed it!' : 'Up and down!') : `Down in ${G.strokes}`, G.strokes <= 2 ? 'gold' : 'good', 1600); }
    replayFirst(() => go(2400, () => shortNext()));
    return;
  }
  if (g.kind === 'updown' && G.strokes >= 5) { st.res[g.i] = null; toast('Picked up', 2000); go(2000, () => shortNext()); return; }
  go(2300, () => { if (G.phase !== 'result') return; G.aim = 0; G.bend = 0; G.spin = 0; G.autoClub = true; placeForShot(); ready(); });
}
function showShortResults() {
  const g = G.short, name = SHORT_GAMES[g.kind].name;
  G.phase = 'card';
  const n = g.n, score = st => g.kind === 'updown' ? st.res.filter(v => v != null && v <= 2).length : st.res.reduce((a, v) => a + (v || 0), 0);
  const order = G.players.map((p, i) => i).sort((a, b) => g.kind === 'updown' ? score(g.state[b]) - score(g.state[a]) : score(g.state[a]) - score(g.state[b]));
  let html = `<h2>${esc(name)}: Results</h2><div class="sc-scroll"><table class="card"><tr><th>Player</th>${Array.from({ length: n }, (_, i) => `<th>${i + 1}</th>`).join('')}<th>${g.kind === 'updown' ? 'Up and downs' : 'Total'}</th></tr>`;
  for (const i of order) {
    const st = g.state[i];
    html += `<tr><td class="name">${esc(G.players[i].name)}</td>${Array.from({ length: n }, (_, k) => { const v = st.res[k]; return `<td>${g.kind === 'updown' ? (v == null ? 'x' : v) : v == null ? '-' : v === 0 ? 'In' : fmtNear(v)}</td>`; }).join('')}<td><b>${g.kind === 'updown' ? score(st) + ' of ' + n : fmtNear(score(st))}</b></td></tr>`;
  }
  html += '</table></div>';
  html += `<p class="small">${g.kind === 'updown' ? 'Each number is the strokes to hole out from that spot; 2 or fewer is an up and down. x: picked up at 5.' : 'How far each shot finished from the hole. The total is all five added up; lowest wins.'}</p>`;
  if (G.players.length > 1) { const a = score(g.state[order[0]]), b = score(g.state[order[1]]); html += `<p class="lead">${Math.abs(a - b) < 1e-6 ? 'A tie at the top' : esc(G.players[order[0]].name) + ' wins'}</p>`; }
  $('sc-body').innerHTML = html;
  $('sc-next').textContent = 'Play Again';
  $('sc-next').onclick = () => { $('scorecard').classList.add('hidden'); startRound(SHORT, 'all', g.kind); };
  $('sc-menu').onclick = () => { $('scorecard').classList.add('hidden'); quit(); };
  $('scorecard').classList.remove('hidden');
  sendState();
}
// ---------------- the replay bank: replays saved by everyone who plays, to watch from the main menu ----------------
// A replay keeps only the ball's recorded path and bounces, with the hole's light, weather, wind and tide (js/replays.js);
// the swing clip and the camera picture never leave the device. Saved from the replay button's bar or during a
// hole-out replay; watched with the same free camera as the replay button.
// Every replay ends here, whatever it was doing, so nothing of it is left behind when the game moves on (to the menu,
// a new round, a resumed one, the next hole, a match, the short game or a saved replay): the replay button's bar and
// its free camera, the hole-out replay and its tag, the save box, the tracer, and the meter they hid. A round left
// while one played started the next course with the replay bar up and the meter hidden (Andrew, Dec 28).
function endReplays() {
  if (G && G.replay) { const R = G.replay; G.replay = null; try { R.unhook && R.unhook(); } catch (e) { } }
  if (G && G.shotRP) G.shotRP = null;
  if (view.look && view.look.on) { try { view.look.end(); } catch (e) { } }
  if (view.look) view.look.orbit = false;
  document.body.classList.remove('replaying');
  for (const id of ['hud-rpbar', 'hud-replay-tag', 'hr-save', 'rpsave']) { const el = $(id); if (el) el.classList.add('hidden'); }
  rsFrom = null;
  try { view.setTrail([]); } catch (e) { }
}
function canSaveReplay() {
  const rec = G && ((G.shotRP && G.shotRP.rec) || G.lastRec);
  return !!(G && G.mode === 'course' && online() && rec && rec.hole === G.hole && rec.path && rec.path.length > 2 && !rec.auto && (G.shotRP || G.replay));
}
// the card's replay buttons: the last real shot of each player on this hole
function cardReplays() {
  if (!G || G.mode !== 'course' || !(G.holeRecs || []).length) return [];
  const last = {}; for (const x of G.holeRecs) last[x.who] = x;
  const list = G.players.map(P => last[P.name]).filter(Boolean);
  return list.map(x => ({ rec: x.rec, label: G.players.length > 1 ? `Replay ${x.who}'s last shot` : 'Replay last shot' }));
}
function cardReplay(rec) {
  if (!G || G.phase !== 'card' || !rec) return;
  stopAuto();   // (the card's countdown to the next hole stops)
  $('scorecard').classList.add('hidden');
  G.cardRP = { rec };
  startShotRP(rec);
}
function shotInput(shot) { return !shot || !shot.camera ? 'keys' : G.clubBall === true ? 'club' : 'stick'; }
function replayContext() {
  const spec = holeSpecs[G.hole], cond = { ...(WX.onHole(G.cond, G.hole) || {}) };
  delete cond.fog;
  Object.assign(cond, { tide: (G.H && G.H.tide) || 0, wind: G.wind ? { speed: G.wind.speed, dir: G.wind.dir } : null, cid: course.id, which: G.which || 'all', idx: G.hole });
  if (course.generated) cond.gen = { seed: course.seed, n: course.holes.length };
  if (G.challenge) cond.ym = G.challenge.ym;
  const part = partName(course, G.which);
  return { course: G.boardKey, courseName: G.challenge ? chBoardName(G.challenge) : course.name + part, hole: G.hole + 1, holeNo: spec._no, par: spec.par, sig: RB.holePrint(spec), build: BUILD, cond };
}
// a title to start from, like "Hole 7: holed from 142 yards" or "Hole 3: driver, 251 yards"
function replayTitle(rec, shot) {
  const spec = holeSpecs[G.hole], yd = m => S.units === 'yd' ? Math.round(m / YD) + ' yards' : Math.round(m) + ' m';
  const from = rec.start && G.H.pin ? Math.hypot(rec.start.x - G.H.pin.x, -rec.start.z - G.H.pin.d) : 0;
  const holed = G.phase === 'replay' || (shot && shot.result === 'holed');
  const what = holed ? (shot && shot.putt ? `holed a ${feet(from)} putt` : `holed from ${yd(from)}`) : shot && !shot.putt ? `${(clubById(shot.club) || {}).name || 'shot'}, ${yd(shot.carry || 0)}` : 'putt';
  return RB.cleanTitle(`Hole ${spec._no}: ${what}`);
}
let rsFrom = null;
function openRpSave(from) {
  if (!canSaveReplay()) return;
  rsFrom = from;
  const rec = (G.shotRP && G.shotRP.rec) || G.lastRec, shot = G.lastShot, meta = rec && rec.meta, P = (meta && G.players.find(x => x.name === meta.who)) || curPlayer();
  if (G.replay) G.replay.hold = true;
  if (G.shotRP && !G.shotRP.paused && !G.shotRP.ended) { G.shotRP.paused = true; rpBarUi(); }
  const ttl = $('rs-title'), nm = $('rs-name'), go = $('rs-go'), msg = $('rs-msg');
  ttl.value = meta ? meta.title : replayTitle(rec, shot); nm.value = postName(P.name); nm.placeholder = 'Your name';
  msg.className = 'msg'; msg.textContent = isDefaultName(P.name) ? `Saving as ${P.name}? Put your own name, as it shows to everyone.` : '';
  go.disabled = false; go.textContent = 'Save'; $('rs-cancel').textContent = 'Cancel';
  $('rpsave').classList.remove('hidden');
  setTimeout(() => (nm.value ? ttl : nm).focus(), 50);
  const ctx = meta ? meta.ctx : replayContext(), input = meta ? meta.input : shotInput(shot), recNow = meta ? (({ meta: _m, ...r }) => r)(rec) : rec;
  go.onclick = async () => {
    const title = RB.cleanTitle(ttl.value), nick = BOARD.cleanNick(nm.value);
    if (title.length < 2) { msg.textContent = 'Give it a title of 2 to 40 letters or numbers.'; ttl.focus(); return; }
    if (nick.length < 2) { msg.textContent = 'Names are 2 to 16 letters or numbers.'; nm.focus(); return; }
    if (isDefaultName(nick)) { msg.textContent = 'Use your own name, not a stand-in like Player 1.'; nm.focus(); return; }
    ttl.value = title; nm.value = nick; go.disabled = true; msg.className = 'msg'; msg.textContent = 'Saving...';
    try {
      await RB.save({ ...ctx, title, nickname: nick, input, rec: recNow });
      rememberPostName(P.name, nick);
      msg.className = 'msg good'; msg.textContent = 'Saved. Everyone can watch it in Replays on the main menu.';
      go.textContent = 'Saved'; $('rs-cancel').textContent = 'Close';
      if (rsFrom === 'holeout') $('hr-save').classList.add('hidden');
      setTimeout(() => { if (!$('rpsave').classList.contains('hidden') && go.textContent === 'Saved') closeRpSave(); }, 2200);
    } catch (err) {
      go.disabled = false;
      msg.textContent = RB.boardState === 'missing' || /not set up/i.test(err.message) ? 'The replay bank isn\u2019t set up on the server yet, so this can\u2019t be saved. The game works the same without it.' : err.message.replace(/leaderboard/i, 'replay bank').replace(/\.?$/, '.');
    }
  };
  for (const el of [ttl, nm]) { el.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && !go.disabled) go.click(); if (e.key === 'Escape') closeRpSave(); }; el.onkeyup = e => e.stopPropagation(); }
  $('rs-cancel').onclick = () => closeRpSave();
}
function closeRpSave() {
  $('rpsave').classList.add('hidden');
  if (G && G.replay) G.replay.hold = false;
  rsFrom = null;
}

let bankSort = 'date', bankCourse = '', bankRows = [], bankBusy = false;
function bankChoices() {
  const out = boardChoices().map(x => ({ key: x.key, name: x.name }));
  return out;
}
function openBank() {
  const ch = bankChoices();
  $('rb-course').innerHTML = `<option value="">All courses</option>` + ch.map(x => `<option value="${esc(x.key)}"${x.key === bankCourse ? ' selected' : ''}>${esc(x.name)}</option>`).join('');
  $('rb-course').onchange = () => { bankCourse = $('rb-course').value; drawBank(); };
  document.querySelectorAll('#rb-tabs button').forEach(b => { b.classList.toggle('on', b.dataset.sort === bankSort); b.onclick = () => { bankSort = b.dataset.sort; document.querySelectorAll('#rb-tabs button').forEach(x => x.classList.toggle('on', x === b)); drawBank(); }; });
  $('rb-close').onclick = () => $('bank').classList.add('hidden');
  $('bank').classList.remove('hidden');
  drawBank();
}
const bankDate = d => { try { return new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: new Date(d).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); } catch (e) { return ''; } };
async function drawBank(more = false) {
  const body = $('rb-body'), sort = bankSort, crs = bankCourse || null;
  if (!online()) { body.innerHTML = '<p class="empty">Replays need the game\u2019s online connection, which isn\u2019t set up here.</p>'; return; }
  if (!more) { bankRows = []; body.innerHTML = '<p class="empty">Loading...</p>'; }
  if (bankBusy) return; bankBusy = true;
  try {
    const rows = await RB.list({ sort, course: crs, limit: 40, offset: bankRows.length });
    if (sort !== bankSort || (bankCourse || null) !== crs) return;
    bankRows = bankRows.concat(rows);
    const mine = RB.myReplays();
    if (!bankRows.length) { body.innerHTML = `<p class="empty">No replays saved${crs ? ' on this course' : ''} yet. Press Save on any replay to add one.</p>`; return; }
    let html = '', group = null;
    for (const r of bankRows) {
      const g = sort === 'player' ? r.nickname : sort === 'course' ? r.course_name : null;
      if (g != null && (group == null || g.toLowerCase() !== group.toLowerCase())) { group = g; html += `<h3 class="rb-g">${esc(g)}</h3>`; }
      const inp = BOARD.BADGE[r.input] ? r.input : 'keys';
      html += `<div class="rb-row"><div class="rb-t"><b>${esc(r.title)}</b><span>${esc(r.nickname)} · ${esc(r.course_name)}, hole ${+r.hole_no} · ${esc(bankDate(r.created_at))}</span></div><span class="badge ${inp}">${BOARD.BADGE[inp]}</span><button data-rbwatch="${+r.id}" class="primary">Watch</button>${mine.has(+r.id) ? `<button data-rbdel="${+r.id}">Delete</button>` : ''}</div>`;
    }
    if (rows.length === 40) html += '<button class="rb-more" id="rb-more">Show More</button>';
    body.innerHTML = html;
    body.querySelectorAll('[data-rbwatch]').forEach(b => b.onclick = () => watchSaved(+b.dataset.rbwatch, b));
    body.querySelectorAll('[data-rbdel]').forEach(b => b.onclick = async () => {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Delete it?'; return; }
      b.disabled = true;
      try { await RB.remove(+b.dataset.rbdel); bankRows = bankRows.filter(r => +r.id !== +b.dataset.rbdel); b.closest('.rb-row').remove(); } catch (e) { b.disabled = false; b.textContent = 'Delete'; toast(e.message); }
    });
    const mb = $('rb-more'); if (mb) mb.onclick = () => { mb.disabled = true; drawBank(true); };
  } catch (e) {
    body.innerHTML = `<p class="empty">${RB.boardState === 'missing' || /not set up/i.test(e.message) ? 'The replay bank isn\u2019t set up on the server yet.' : esc(e.message.replace(/leaderboard/i, 'replay bank')) + '.'} The game works the same without it.</p>`;
  } finally { bankBusy = false; }
}
// the course a replay was played on, as the game has it now
function bankCourseFor(c) {
  if (!c) return null;
  if (c.gen) return Number.isInteger(c.gen.seed) && Number.isInteger(c.gen.n) ? generateCourse(c.gen.seed, c.gen.n) : null;
  return COURSES.find(x => x.id === c.cid) || null;
}
async function watchSaved(id, btn) {
  if (btn) { btn.disabled = true; btn.textContent = 'Loading...'; }
  let r;
  try { r = await RB.get(id); }
  catch (e) { if (btn) { btn.disabled = false; btn.textContent = 'Watch'; } toast(e.message); return; }
  const cond = r.cond || {}, c = bankCourseFor(cond);
  const specs = c ? specsFor(c, cond.which || 'all') : null, i = Number.isInteger(cond.idx) ? cond.idx : r.hole - 1, spec = specs && specs[i];
  if (!spec) { if (btn) { btn.disabled = false; btn.textContent = 'Watch'; } toast('That course is no longer in the game'); return; }
  $('bank').classList.add('hidden');
  endReplays();
  const changed = !!r.sig && RB.holePrint(spec) !== r.sig;
  course = c; holeSpecs = specs;
  setConditions({ firm: S.firm, greens: S.greens });
  G = {
    mode: 'bank', hole: 0, H: null, env: null, players: [{ name: r.nickname, scores: [] }], turn: 0,
    ball: { x: 0, d: 0 }, prev: null, strokes: 0, clubId: 'D', autoClub: false, aim: 0, phase: 'intro', anim: null, lastShot: null, paused: false, rangeLog: [],
    format: 'stroke', game: null, wind: null, boardKey: null, startedAt: Date.now(), which: cond.which || 'all', bank: { id, changed }
  };
  G.cond = { time: cond.time || 'midday', sky: cond.sky || 'clear', tide: cond.tide || 0 };
  view.setWeather(G.cond); applyConditions();
  show(null); $('hud').classList.remove('hidden');
  loadHole(i);
  if (!G || G.mode !== 'bank') return;
  G.wind = cond.wind ? { speed: cond.wind.speed, dir: cond.wind.dir, base: cond.wind.speed, baseDir: cond.wind.dir } : { speed: 0, dir: 0, base: 0, baseDir: 0 }; applyWind();
  const rec = r.rec;
  G.ball = { x: rec.start.x, d: -rec.start.z };
  G.lastRec = { ...rec, hole: G.hole };
  G.phase = 'ready';
  startShotRP();
  banner(r.title, `${esc(r.nickname)} · ${esc(r.course_name)}, hole ${+r.hole_no} · ${esc(bankDate(r.created_at))}${changed ? '<br>This hole has been changed since; the ball flies as it did then' : ''}`);
  setTimeout(() => { if (G && G.mode === 'bank') hideBanner(); }, changed ? 5000 : 3500);
}
function leaveBankReplay() {
  if (G && G.shotRP) { G.shotRP = null; if (view.look.on) view.look.end(); view.setTrail([]); document.body.classList.remove('replaying'); $('hud-rpbar').classList.add('hidden'); }
  hideBanner();
  quit();
  openBank();
}
// ---------- ghosts: the five best plays of this hole (Andrew, Dec 31: "The best 5 performing times a hole was
// played, under the same skill level and conditions should show as ghost balls"; "their entire set of shots for that
// hole would be shown"; with multiple birdies, "the ranking should be determined by who had the best overall score in
// that round"). A play counts when it was at the level this round counts as, the same way of playing (keyboard,
// stick, club and ball), the same wind, greens and fairways settings (not the exact wind on the hole), on a hole of
// the same shape (its print), from any board: the course, a nine, three holes or a weekly challenge. Fewest strokes on
// the hole first, then the better round to par, then the newer round. Rounds from before Dec 31 have no level, so
// they're not among them. Until the server has the new functions (supabase/all-time.sql), the old ghosts show. ----
const GHOST_COLORS = ['#ffd75e', '#8fe3ff', '#ff9fc4', '#b8f28a', '#ffb37a'], ghostCache = new Map(), GHOST_KEEP = 3 * 60 * 1000, ghostShow = { pending: false, until: 0 };
let holeGhostsMissing = false;
// a hole's print: its course (and layout) and the shape of the hole; December's Holly Hills kept its old ponds
function holePrintOf(spec) {
  const id = BOARD.boardKey(course, 'all').split(':')[0];
  return `${id}.${RB.holePrint(spec)}${CH.keepsOldWater(course.id) ? '.w0' : ''}`.toLowerCase().replace(/[^a-z0-9._:-]/g, '').slice(0, 48);
}
// the conditions that change how a hole plays: the wind, greens and fairways settings (a challenge's are locked), wet
function condKey() {
  const ch = G && G.challenge, w = ch ? CH.LOCK.wind : S.wind || 'off', g = ch ? CH.LOCK.greens : S.greens || 'medium', f = ch ? CH.LOCK.firm : S.firm || 'normal';
  return `w:${w},g:${g},f:${f}` + (G && WX.isWet(G.cond) ? ',wet' : '');
}
// the way this player is playing, as the boards count it
const ghostInput = P => roundInput(P) || (S.input === 'keyboard' ? 'keys' : G.clubBall === true ? 'club' : 'stick');
// a posted round changes the best few: its ghosts are read again
function forgetGhosts(boardKey) { ghostCache.clear(); }
function showGhosts(i) {
  view.setGhosts(null);
  if (!G || G.mode !== 'course' || !G.boardKey || S.ghosts === false || !online() || G.match) return;
  const P = curPlayer(), spec = holeSpecs[i], print = holePrintOf(spec), input = ghostInput(P), level = LV.easiest(LV.ORDER.includes(P.lvl) ? P.lvl : null, levelOfPlayer(P)), cond = condKey();
  const key = holeGhostsMissing ? `${G.boardKey}|${holeSpecs.length}|${i}` : `${print}|${input}|${level}|${cond}`, draw = rows => {
    if (!G || G.hole !== i || G.mode !== 'course' || S.ghosts === false) return;
    const list = [];
    rows.forEach((r, k) => (r.shots || []).forEach((pt, n) => { if (Array.isArray(pt) && isFinite(pt[0]) && isFinite(pt[1])) list.push({ x: +pt[0], d: +pt[1], name: r.nickname, n: n + 1, color: GHOST_COLORS[k % GHOST_COLORS.length] }); }));
    view.setGhosts(list);
  };
  // (kept a few minutes, so a friend's new round comes in during a session; a round posted from here clears it at once)
  const hit = ghostCache.get(key);
  if (hit && Date.now() - hit.at < GHOST_KEEP) { draw(hit.rows); return; }
  const old = () => BOARD.ghosts(G.boardKey, holeSpecs.length, i + 1, 4);
  const get = holeGhostsMissing ? old() : BOARD.holeGhosts(print, input, level, cond, 5).catch(e => { if (BOARD.boardState !== 'missing') throw e; holeGhostsMissing = true; return old(); });
  get.then(rows => { ghostCache.set(key, { rows, at: Date.now() }); draw(rows); }).catch(() => { if (hit) draw(hit.rows); });
}
function startTurn(intro) {
  G.ball = { x: 0, d: 0 }; G.prev = null; G.strokes = 0; G.aim = 0; G.bend = 0; G.spin = 0; G.lastShot = null; G.autoClub = true;
  G.done = false;
  hideResult();
  const H = G.H, spec = holeSpecs[G.hole];
  if (resuming) { applyResume(); return; }
  if (G.mode === 'short') { shortBegin(true); return; }
  placeForShot();
  if (G.mode === 'course' && intro && S.flyover) {
    G.phase = 'intro';
    // the round's light and sky go on the hole's card, and on a challenge's first hole, what is locked
    const wx = [WX.describe(WX.onHole(G.cond, G.hole)), H.tideBeach ? WX.tideWords(H.tide) : ''].filter(Boolean).join(', '), lockNote = G.challenge && G.hole === 0 ? '<br><span class="lock">' + esc(CH.LOCK_LINE) + '</span>' : '';
    banner(`Hole ${spec._no}${spec.name ? ': ' + spec.name : ''}`, `Par ${spec.par} · ${S.units === 'yd' ? spec.yd + ' yards' : Math.round(spec.yd * YD) + ' metres'}${wx ? ' · ' + esc(wx) : ''}${spec.note ? '<br>' + esc(spec.note) : ''}${lockNote}`);
    view.flyover(H, () => { hideBanner(); ready(); });
  } else {
    if (G.mode === 'course' && G.players.length > 1) { banner(curPlayer().name + ' to play', `Hole ${spec._no} · Par ${spec.par}`); setTimeout(hideBanner, 2200); }
    if (G.mode === 'range' && intro) { const gm = RANGE_GAMES[G.game.kind]; banner(gm.name, gm.intro()); setTimeout(hideBanner, 3600); }
    view.snapCamera();
    ready();
  }
  hud();
}

function lie() { return G.H.surface(G.ball.x, G.ball.d); }
function onGreen() { const s = lie(); return s === 'green' || (s === 'fringe' && distToPin() < 6); }
// what the shot is aimed at: the pin on a course, or a range game's flag
function goal() {
  if (!G) return null;
  if (G.mode !== 'range') return G.H.pin || null;
  const gm = G.game;
  if (gm && gm.kind === 'ctp') return gm.pin;
  if (gm && gm.kind === 'target') return targetFor(gm);
  return null;
}
function distToPin() { const g = goal(); return g ? Math.hypot(g.x - G.ball.x, g.d - G.ball.d) : 0; }

// carries for each club: the player's own measured numbers where they have them, adjusted for the wind
let tabCache = { key: '', tab: null };
// The same clubs for everyone (Andrew, Dec 25 for the keyboard, Dec 29 for the camera): a full driver carries 250
// yards on a calm day, the other clubs in proportion, and then wind, spin, lie and roll do the rest. A camera swing's
// power is measured against the player's own full swing. December's challenge plays exactly as it opened: a 225 yard
// keyboard driver, and camera swings going each player's own distances.
const BAG_YDS = 250, OLD_KB_YDS = 225;
const MPH_FOR = {};
function mphFor(yds) {
  if (MPH_FOR[yds]) return MPH_FOR[yds];
  let lo = 60, hi = 140;
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; const d = clubDistances({ ...defaultPlayer(), driverMph: mid, gamma: 1 }).find(c => c.id === 'D').carry / YD; if (d < yds) lo = mid; else hi = mid; }
  return (MPH_FOR[yds] = (lo + hi) / 2);
}
const oldBag = () => !!(G && G.challenge && CH.keepsOldWater(course && course.id));
const kbMph = () => mphFor(oldBag() ? OLD_KB_YDS : BAG_YDS);
// the profile a camera swing plays with: the standard bag, or in December's challenge the player's own
const camProf = p => oldBag() ? p : standardBag(p, mphFor(BAG_YDS));
// Keyboard play is the same for everyone: a clean default player, with only the player's own choices (left or right
// handed, how much help, gimme length) kept. Nothing learned from camera swings (their usual swing, calibration,
// height, what they swing) may reach a keyboard shot: a learned usual swing once read every keyboard swing as thin.
function kbProf(prof) {
  const d = defaultPlayer();
  return { ...d, name: prof.name, hand: prof.hand || d.hand, assist: prof.assist || d.assist, gimme: prof.gimme != null ? prof.gimme : d.gimme, driverMph: kbMph(), gamma: 1, bag: {} };
}
function clubTable() {
  const name = curPlayer().name, prof = S.input === 'keyboard' ? kbProf(profile(name)) : camProf(profile(name));
  const g = goal(), hd = g ? Math.atan2(g.x - G.ball.x, g.d - G.ball.d) : 0;
  const w = G.wind && G.wind.speed > 0.3 ? windRel(hd) : null;
  const key = [course && course.id, name, S.input, prof.driverMph.toFixed(2), prof.gamma || 1, w ? w.tail.toFixed(1) + ',' + w.cross.toFixed(1) : '-', JSON.stringify(prof.bag || {})].join('|');
  if (tabCache.key === key) return tabCache.tab;
  const air = course && course.air ? { g: 9.81 * course.air.g, rho: 1.2 * course.air.rho } : null;
  const base = clubDistances(prof), ww = w || air ? clubDistances(prof, w, air) : base;
  const tab = base.map((c, i) => { const own = prof.bag && prof.bag[c.id] ? prof.bag[c.id].carry : null; const still = own || c.carry; return { id: c.id, carry: still * (ww[i].carry / c.carry), still, own: !!own }; });
  tabCache = { key, tab };
  return tab;
}
function pickClub() {
  if (G.mode === 'range') {
    const gm = G.game;
    if (gm.kind === 'long') { G.clubId = 'D'; return; }
    if (gm.kind === 'bag') { G.clubId = BAG_ORDER[gm.state[G.turn].ci] || 'SW'; return; }
    if (gm.kind === 'glass' || gm.kind === 'flags') { if (!G.clubId || G.clubId === 'P') G.clubId = '7i'; G.autoClub = false; return; }
    if (gm.kind === 'poker') { G.clubId = POKER.CLUB; G.autoClub = false; return; }   // (the 9 iron only)
    if (gm.kind === 'free') { if (!G.clubId || G.clubId === 'P' || !G.rangeLog.length && G.clubId === 'D') G.clubId = '7i'; G.autoClub = false; return; }
  }
  if (onGreen() && G.mode !== 'range') { G.clubId = 'P'; return; }
  const D = distToPin();
  const tab = clubTable();
  const tee = G.strokes === 0 && lie() === 'tee';
  let pick = 'SW';
  // the shortest club whose full swing, from this lie and in this wind, carries far enough: what the swing
  // really does here (the bag chart is for a clean fairway lie, so out of the rough it picked a club short)
  const fullCarry = id => { const keep = G.clubId; G.clubId = id; const c = simKb(1).carry; G.clubId = keep; return c; };
  for (let i = tab.length - 1; i >= 0; i--) {
    const c = tab[i];
    if (!tee && c.id === 'D') continue;
    if (c.carry * 1.2 < D) { pick = tee ? 'D' : '3W'; continue; }     // nowhere near: skip the simulation
    if (fullCarry(c.id) * 1.04 >= D) { pick = c.id; break; }
    pick = tee ? 'D' : '3W';
  }
  if ((lie() === 'sand' || lie() === 'mud') && D < 60) pick = 'SW';
  if (G.mode === 'range' && pick === 'D' && D < 200) pick = '3W';
  G.clubId = pick;
  // Auto picks by distance alone: the shortest club whose full swing gets there, or the longest one. It no longer
  // swaps to a shorter club to stay short of water (Andrew, Dec 27: the clubs always show their full length, even
  // into the water); laying up is the player's call.
}
function clubCarry(id) { const t = clubTable().find(c => c.id === id); return t ? t.carry : 50; }
function clubStill(id) { const t = clubTable().find(c => c.id === id); return t ? t.still : 50; }

// heading to aim at: straight to the pin when it's in range, otherwise along the line of play
function baseHeading() {
  const H = G.H, b = G.ball, g = goal();
  if (G.mode === 'range') return g ? Math.atan2(g.x - b.x, g.d - b.d) : 0;
  if (G.mode === 'short' && H.pin && !(G.clubId === 'P' && handsFree())) return Math.atan2(H.pin.x - b.x, H.pin.d - b.d);
  if (G.clubId === 'P' && H.pin && handsFree()) return puttLine();
  if (G.clubId === 'P' || !H.pin) return Math.atan2(H.pin.x - b.x, H.pin.d - b.d);
  const reach = clubCarry(G.clubId) * 1.1;
  const D = distToPin();
  let tx, td;
  if (D <= reach * 1.02) { tx = H.pin.x; td = H.pin.d; }
  else { [tx, td] = aimPoint(H, b.x, b.d, reach * 0.95); }
  return Math.atan2(tx - b.x, td - b.d);
}
function heading() { return baseHeading() + ((G.aim || 0) + (G.clubId === 'P' ? 0 : G.stance || 0)) * Math.PI / 180; }
// with the camera judging putts, the line starts out reading the break: the start line that, hit to finish a
// little past the hole, curls in (or passes closest). Worked out once for each spot on the green.
const puttCache = { key: '', h: 0 };
function puttLine() {
  const H = G.H, b = G.ball, pin = H.pin, direct = Math.atan2(pin.x - b.x, pin.d - b.d);
  const key = [G.hole, b.x.toFixed(2), b.d.toFixed(2), S.greens].join(',');
  if (puttCache.key === key) return puttCache.h;
  const D = Math.hypot(pin.x - b.x, pin.d - b.d);
  if (D < 1.2) { puttCache.key = key; puttCache.h = direct; return direct; }
  const env = Object.assign({}, G.env, { flagIn: false }), start = { x: b.x, y: H.height(b.x, b.d), z: -b.d };
  const speed = puttSpeed(D + Math.min(0.45, 0.3 + D * 0.02));
  const miss = h => {
    let r; try { r = rollPutt(speed, h, start, env); } catch (e) { return 99; }
    if (r.result === 'holed') return 0;
    let best = 99; for (const q of r.pts) best = Math.min(best, Math.hypot(q.x - pin.x, -q.z - pin.d));
    return best;
  };
  let bestH = direct, bestM = miss(direct);
  if (bestM > 0) {
    for (let deg = -12; deg <= 12; deg += 1.5) { const h = direct + deg * Math.PI / 180, m = miss(h); if (m < bestM) { bestM = m; bestH = h; } }
    for (let deg = -1; deg <= 1; deg += 0.25) { const h = bestH + deg * Math.PI / 180, m = miss(h); if (m < bestM) { bestM = m; bestH = h; } }
  }
  puttCache.key = key; puttCache.h = bestH;
  return bestH;
}
// how far one press turns the aim: small enough that it moves the landing point about a metre at this club's
// distance (half a ball's width on a putt), so you can pick either side of a tree; holding the key or button
// down speeds it up, so a big turn is still quick
let aimRun = { c: null, t0: 0, last: 0 };
function aimStep(c) {
  const now = performance.now();
  if (aimRun.c !== c || now - aimRun.last > 260) aimRun = { c, t0: now, last: now };
  aimRun.last = now;
  const putting = G.clubId === 'P';
  const dist = putting ? Math.max(1, Math.min(distToPin(), 25)) : Math.max(20, Math.min(clubCarry(G.clubId), goal() ? distToPin() : 400));
  const base = Math.atan((putting ? 0.04 : 0.9) / dist) * 180 / Math.PI;
  const step = Math.min(putting ? 0.5 : 0.6, Math.max(putting ? 0.08 : 0.12, base));
  const held = (now - aimRun.t0) / 1000;
  return step * Math.min(8, 1 + Math.max(0, held - 0.25) * 6);
}

function placeForShot() {
  if (G && S.input === 'keyboard') G.bend = 0;   // (on the keyboard the meter's last press shapes the shot; no shape is carried over)
  if (G.autoClub) pickClub();
  const b = G.ball, y = G.H.height(b.x, b.d) + (lie() === 'tee' && G.clubId !== 'P' ? 0.02 : 0);
  view.setBall(b.x, y, -b.d);
  view.setTrail([], 0);
  const h = heading();
  const putting = G.clubId === 'P';
  // a putt's line stops just short of the hole, so the line never covers the cup
  // any other club's blue line is a short one for direction (Jan 1), and its landing mark sits at the full carry, past the
  // flag or water and all (the player judges power)
  const show = putting ? Math.max(0.5, Math.min(distToPin() - Math.max(0.3, Math.min(0.9, distToPin() * 0.08)), 30)) : Math.min(clubCarry(G.clubId), 400);
  // (the harder aim: a short line for direction only, no landing ring)
  // the ribbon bends with the shape picked (camera and touch play) and stays off the hole
  const aimOpts = { bend: putting || S.input === 'keyboard' ? 0 : G.bend || 0, hole: G.H.pin && G.mode !== 'range' ? { x: G.H.pin.x, z: -G.H.pin.d } : null };
  if (hardAim() && !putting) view.setAim({ x: b.x, y, z: -b.d }, h, 14, true, false, { hole: aimOpts.hole, noRing: true });
  else view.setAim({ x: b.x, y, z: -b.d }, h, putting ? show : Math.max(2, show), true, putting, aimOpts);
  // while looking around, aim, club and shape changes update the lines in place and the camera stays put
  if (!view.look.on) view.aimCamera({ x: b.x, y, z: -b.d }, h, putting, distToPin());
  showPreview();
  if (S.device !== 'camera') view.golfer.place(b.x, y, -b.d, h, G.clubId, S.hand === 'left');
  if (tracker) tracker.setPutt(putting);
  sendState();
}

function ready() {
  setTimeout(rpButton, 0);
  G.phase = 'ready';
  if (G.match) setTimeout(() => { if (G && G.phase === 'ready') matchNudge(); }, 900);
  applyLimits();
  if (view.setFlagIn) view.setFlagIn((G.mode !== 'course' && G.mode !== 'short') || lie() !== 'green');
  $('hud-result').classList.add('mini');
  if (G.mode === 'range' && G.game && PRACTICE_GAMES.includes(G.game.kind)) { G.wind = GLASS.windFor(G.game.seed + (G.game.kind === 'flags' ? 31 : G.game.kind === 'poker' ? 57 : 0), G.game.state[G.turn].shots.length, GLASS_WIND); applyWind(); }
  else if (G.keepWind) G.keepWind = false; else gust();   // a resumed shot keeps the wind it was saved with
  saveRound();
  const kb = S.input === 'keyboard';
  if (!kb && S.device === 'screen' && !(performance.now() - peerSeen < 15000 && peerSeen)) setStatus('Link a phone camera, or press Space', '');
  else if (kb || (G.clubId === 'P' && puttMode() === 'auto')) setStatus(kb ? '' : 'Putting for you', kb ? 'go' : '');
  else CALM.fresh();
  if (tracker) tracker.setArmed(true);
  // a different player's turn in the same room, with the camera: a 10 second handoff first (Andrew, Dec 29)
  G.stance = 0; G.stanceDrawn = 0; G.stanceTurn = null; G.stanceLine = null;   // (a new shot starts straight)
  const turnPassed = G.readyTurn != null && G.readyTurn !== G.turn;
  G.readyPrev = G.readyTurn; G.readyTurn = G.turn;
  // (Andrew, Dec 30: "When auto putt is on, there is no need for the 10 second countdown"): the game putts for them,
  // so there's nothing to hand over; it plays after its usual short look, with their name shown
  if (turnPassed && handoffWanted() && autoPuttNext()) setStatus(`${curPlayer().name}: putting for you`, '');
  else if (turnPassed && handoffWanted()) { startHandoff(G.readyPrev); return; }
  sendState();
  showPreview();
  hud();
  autoPuttSoon();
}
// ---------------- the handoff between players in the same room ----------------
// (Andrew, Dec 29: "When playing locally with more than one person, have a 10 second transition between shots to
// allow for handoff without tracking shots".) When the turn passes to someone else, no camera swing counts for 10
// seconds, from this computer's camera or a linked phone; the screen says who is next and counts down, then the
// ready chime plays and the swing reader starts fresh for them, with their own limits, so a move begun during the
// wait can't finish as a shot. Space, a tap or a click starts it at once. Not for keyboard play or online play,
// and not when the same player hits again. "Not a swing" still works during it and hands the turn back.
const HANDOFF = 10;
// the next shot is one the game takes for them: a putt on the green with automatic putting
function autoPuttNext() { return !!G && (G.mode === 'course' || G.mode === 'short') && !!G.H.pin && G.clubId === 'P' && lie() === 'green' && puttMode() === 'auto'; }
function handoffWanted() { return !!G && S.input !== 'keyboard' && G.players.length > 1 && !G.pg && !G.match; }
// in the glass field and flag stealing, what the player who just hit got with that ball shows large for the whole
// countdown, above who's next (Andrew, Dec 29): "Ann: +340" over "Total 1,120"; "Ann: stole the 120 yd flag" over
// "Flags 3"
function handoffScore(prev) {
  const gm = G.game, P = G.players[prev]; if (G.mode !== 'range' || !gm || !P || !gm.state[prev]) return null;
  const st = gm.state[prev];
  if (gm.kind === 'glass' && st.shots.length) return { top: `${P.name}: +${(+st.shots[st.shots.length - 1] || 0).toLocaleString()}`, sub: `Total ${(bestOf(gm, st) || 0).toLocaleString()}` };
  if (gm.kind === 'poker' && st.cards.length) { const h = POKER.bestHand(st.cards); return { top: `${P.name}: ${POKER.cardName(st.cards[st.cards.length - 1])}`, sub: `${POKER.handName(h)} · ${h.score}` }; }
  if (gm.kind === 'flags' && st.shots.length) {
    const row = flagStandings(gm).find(r => r.who === P.name), line = G.lastShot && G.lastShot.gameLine || '';
    return { top: `${P.name}: ${line ? line.charAt(0).toLowerCase() + line.slice(1) : 'no flag this time'}`, sub: `Flags ${row ? row.flags : 0}` };
  }
  return null;
}
function renderHandoffScore() {
  const el = $('hud-handoff'); if (!el) return;
  const sc = G && G.handoff && G.handoff.score;
  el.classList.toggle('hidden', !sc);
  if (sc) el.innerHTML = `<b>${esc(sc.top)}</b><span>${esc(sc.sub)}</span>`;
}
function startHandoff(prev) {
  G.handoff = { score: handoffScore(prev), until: performance.now() + HANDOFF * 1000, name: curPlayer().name, armTop: zoneNow.id !== 'top' };
  if (tracker) tracker.setArmed(false);
  if (G.preview == null) showPreview();
  hud(); sendState(); handoffTick(); renderHandoffScore();
}
function handoffTick() {
  if (!G || !G.handoff) return;
  const left = Math.ceil((G.handoff.until - performance.now()) / 1000);
  if (left <= 0) { endHandoff(); return; }
  setStatus(`${G.handoff.name} is up next: ${left}`, 'go handoff');
  if (S.device === 'screen' && left !== handoffTick.sent) { handoffTick.sent = left; sendState(); }
  clearTimeout(handoffTick.t); handoffTick.t = setTimeout(handoffTick, 250);
}
function endHandoff() {
  if (!G || !G.handoff) return;
  G.handoff = null; clearTimeout(handoffTick.t); renderHandoffScore();
  if (tracker) { if (tracker.resetReader) tracker.resetReader(); tracker.setArmed(true); }
  if (S.device === 'screen' && room) room.send('reset', {});
  applyLimits();
  if (G.phase === 'ready') { if (G.clubId === 'P' && puttMode() === 'auto') setStatus('Putting for you...', ''); else CALM.fresh(); SND.readyChime && SND.readyChime(); }
  renderZones();
  sendState(); hud(); autoPuttSoon();
}
// ---------------- stance aiming ----------------
// (see stance.js) The turn of the body at address, against what square looks like from this camera, moves the aim
// line, added to the hand aiming. Square is learned once per camera view: the first time, the game asks the player to
// stand square to the target, and takes that still moment. Off for putts, the keyboard, and the December challenge.
function stanceOn() { return !!G && S.stanceAim !== false && S.input !== 'keyboard' && G.clubId !== 'P' && !(G.challenge && G.challenge.ym === '2026-12') && current === null; }
function stanceRaw() { return S.device === 'screen' ? (performance.now() - phoneStance.at < 600 ? phoneStance.a : null) : tracker && tracker.running !== false ? tracker.stanceRaw : null; }
let phoneStance = { a: null, at: 0 }, stanceLearn = null;
// square is learned per camera and per player (each player stands a little differently)
const sqCam = () => (S.view || 'face-on') + ':' + (S.device === 'screen' ? 'phone' : 'here');
const sqKey = () => sqCam() + (G && curPlayer() ? ':' + curPlayer().name : '');
function stanceTick() {
  if (!G || G.phase !== 'ready' || G.paused || G.handoff || !stanceOn()) return;
  // (Dec 30, Andrew: "always seems to start far right of the target despite being square"): no square is kept from
  // day to day any more. Each shot starts with the line straight at the target; the first still address of the shot
  // is square, and only turning from there moves it (stance.js, createStanceLine)
  if (!G.stanceLine) G.stanceLine = createStanceLine((turn, base) => stanceAim(turn, base, S.stanceSens));
  const raw = stanceRaw(), was0 = G.stanceSay || '';
  const want = G.stanceLine.step(performance.now() / 1000, raw, trackSt);
  G.stanceSay = G.stanceLine.base == null ? 'settle' : '';
  const was = G.stance || 0;
  const next = Math.abs(want - was) < 0.05 ? want : was + (want - was) * 0.3;   // eased to its place
  if (Math.abs(next - was) > 0.01) { G.stance = Math.round(next * 100) / 100; if (Math.abs((G.stanceDrawn || 0) - G.stance) > 0.25) { G.stanceDrawn = G.stance; placeForShot(); hud(); } }
  else if (G.stanceSay !== was0) hud();
}
every(100, stanceTick);
document.addEventListener('pointerdown', e => { if (G && G.handoff && current === null && !e.target.closest('button, input, .pop, #scorecard')) endHandoff(); });
// on the green, with the putter, in course play and with automatic putting: putt by itself after a short look
function autoPuttSoon() {
  if (!G || (G.mode !== 'course' && G.mode !== 'short') || !G.H.pin || G.clubId !== 'P' || lie() !== 'green' || puttMode() !== 'auto') return;
  const at = { x: G.ball.x, d: G.ball.d, hole: G.hole, turn: G.turn };
  setTimeout(() => {
    if (!G || G.phase !== 'ready' || G.paused || G.handoff || G.replay || G.shotRP || current !== null || G.hole !== at.hole || G.turn !== at.turn || G.ball.x !== at.x || G.ball.d !== at.d) return;
    if (G.clubId !== 'P' || lie() !== 'green' || puttMode() !== 'auto') return;
    if (tracker) tracker.setArmed(false);
    takeShot({ autoPutt: true, keyboard: false, handSpeed: 0 }, null);
  }, 900);
}

// ---------------- swing handling ----------------
function onTrackState(st, why) {
  if (TR.on && current === 'scr-calib') { trackSt = st; TCALM.state(st, why); return; }
  trackSt = st; readyTick(); $('hud-zones').classList.toggle('dim', st !== 'idle');
  if (!G || G.phase !== 'ready') return;
  if (st === 'backswing') view.golfer.backswing(G.clubId === 'P' ? 0.6 : 1, G.clubId === 'P' ? 0.6 : 0.85);
  else if (st === 'address' || st === 'idle' || st === 'nobody') { if (view.golfer.phase === 'held' || view.golfer.phase === 'back') view.golfer.address(); }
  CALM.state(st, why);
}
// ---- the ready sound: a chime when the camera is ready for a swing, then a calm pulse for as long as it stays ready.
// It follows what the camera reads (address = ready), so silence means not ready. A waggle (back to address within a
// moment) or a short wobble in the tracking doesn't stop it; a swing fades it out at once and ends it.
const RS = { on: false, offAt: 0, backAt: 0 };
function readyWanted() {
  return !!(G && G.phase === 'ready' && !G.paused && !G.handoff && !G.replay && current === null && S.input !== 'keyboard' && S.readySound !== 'off' &&
    ((S.device === 'solo' && tracker && tracker.running) || (S.device === 'screen' && phoneLinked())) && !G.askingBall);
}
function readyStop() { if (RS.on) { RS.on = false; SND.readyPulse(false); } }
function readyTick() {
  const now = performance.now();
  if (!readyWanted()) { readyStop(); return; }
  const st = trackSt;
  if (st === 'address' && (RS.on || CALM.ready())) {
    RS.offAt = 0; RS.backAt = 0;
    if (!RS.on) { RS.on = true; SND.readyChime(); if (S.readySound === 'pulse') setTimeout(() => { if (RS.on && trackSt === 'address' && readyWanted()) SND.readyPulse(true); }, 900); }
    else SND.readyLevel(1);
    return;
  }
  if (!RS.on || st === 'address') return;
  if (st === 'backswing') { SND.readyLevel(0); if (!RS.backAt) RS.backAt = now; if (now - RS.backAt > 3000) readyStop(); return; }
  if (st === 'downswing' || st === 'follow') { readyStop(); return; }
  // idle, nobody or the pause after a swing: a moment's grace for a shuffle or a wobble, then it stops
  if (!RS.offAt) RS.offAt = now;
  if (now - RS.offAt > 700) readyStop();
}
every(100, readyTick);
const EVENTS = [];
function onReject(text, reason, e) {
  EVENTS.push({ t: Date.now(), reject: reason });
  lastReject = { at: Date.now(), text, reason };
  if (TR.on && current === 'scr-calib') { trainReject(text, reason, e); return; }
  learnFromReject(reason, e);
  if (current === 'scr-setup') { $('swing-test').textContent = text; return; }
  if (reason === 'practice' && G && tracker && S.device === 'solo') tracker.takeClip(c => showReplay(c));
  if (G && G.phase === 'ready') { if (reason === 'practice') CALM.say(text, 'go', 2500); else CALM.miss(reason); }
  if (G && G.phase === 'ready' && ['slow', 'tempo', 'no-follow', 'not-a-swing'].includes(reason) && e && e.backswing > 0) noteUnsure('reject', reason, e);
  if (S.device === 'camera' && !phoneHandoff) { if (reason === 'practice') PCALM.say(text, 'go', 2500); else PCALM.miss(reason); }
}

// learn a player's swing afresh: habits, the auto scale (from the next 8 full swings, not a quarter of 1% a swing)
// and how far back their full swing goes. A calibration stays; only an uncalibrated player goes back to auto
function relearn(p) { resetHabits(p); p.calSwings = []; p.autoN = 0; p.riseHist = []; delete p.fullRise; p.hot = 0; if (!calibrated(p)) p.autoCal = true; return p; }
function onSwing(sw, reading, src) {
  if (!sw.keyboard && !sw.scaled) { sw = Object.assign({}, sw, { handSpeed: sw.handSpeed * bodyScale(profile(current === 'scr-calib' && (TR.on ? TR.player : CB.player) ? (TR.on ? TR.player : CB.player) : G ? curPlayer().name : playersList()[0])), scaled: true }); }
  if (current === 'scr-calib') { if (TR.on) trainSwing(sw); else calibSwing(sw); return; }
  if (G && G.shotRP) return;   // swings don't count while a replay plays; the camera is ready again the moment it ends
  EVENTS.push({ t: Date.now(), swing: true, seen: sw.seen, tempo: sw.tempo });
  if (current === 'scr-setup') { setupSwing(sw, reading); return; }
  if (G && G.replay) { G.replay.skip = true; return; }   // a swing during the hole-out replay just skips it
  if (!G || G.phase !== 'ready' || G.paused) return;
  if (G.handoff && !sw.keyboard) return;   // the handoff between players: no camera swing counts yet
  CALM.hit(); PCALM.hit();
  // a swing that counted but was odd for a swing (a downswing as long as the backswing, or a very rushed one, or the
  // hands half seen): one to ask about after the round
  if (!sw.keyboard && !sw.putt && ((sw.tempo != null && (sw.tempo < 1.2 || sw.tempo > 6.5)) || (sw.seen != null && sw.seen < 0.6))) noteUnsure('swing', null, sw);
  learnFromSwing(sw);
  if (view.look.on) lookBack();
  if (src === 'phone' && reading && reading.hit && G.clubBall == null) setTimeout(askClubBall, 2500);
  if (G.practice) {
    G.practice = false;
    if (src === 'local' && tracker) tracker.takeClip(c => showReplay(c, sw));
    if (view.golfer.root.visible) { view.golfer.strike(() => SND.whoosh(1, G.clubId), { fast: true }); setTimeout(() => G && G.phase === 'ready' && view.golfer.address(), 1600); }
    const prof = profile(curPlayer().name), club = clubById(G.clubId === 'P' ? '7i' : G.clubId);
    CALM.say(`Practice swing: about ${Math.round(sw.handSpeed * swingFactor(prof) * lever(prof, club) * MPH)} mph`, 'go', 3500);
    sendState();
    return;
  }
  swingThenShoot(() => takeShot(sw, reading), true);
  if (src === 'local' && tracker && !sw.keyboard) tracker.takeClip(c => showReplay(c, sw));   // the slow-motion replay, once the follow-through is in
}
// the on-screen golfer swings down, and the ball leaves at impact
function swingThenShoot(go, fast) {
  if (!view.golfer.root.visible || S.device === 'camera') { go(); return; }
  G.phase = 'swing';
  if (tracker) tracker.setArmed(false);
  view.golfer.strike(() => { if (!G || G.phase !== 'swing') return; G.phase = 'ready'; go(); }, { fast });
}

// small changes of speed and line, nearest first, until the ball rolls into the cup: the flight, bounces and roll
// are the real ones, so a holed perfect shot looks like any other good shot that happened to drop
function findHoleOut(shot, start, h, env, base) {
  // aim the first guess at the cup from where the shot would have finished, then search close around it
  const cup = env.cup; if (!cup || !base) return null;
  const ex = base.end.x - start.x, ez = base.end.z - start.z, cx = cup.x - start.x, cz = cup.z - start.z;
  const turn = (Math.atan2(cx, -cz) - Math.atan2(ex, -ez)) * 180 / Math.PI;
  const k = Math.pow(Math.hypot(cx, cz) / Math.max(1, Math.hypot(ex, ez)), 0.85);
  const tries = [];
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) tries.push([i * 0.006, j * 0.08]);
  tries.sort((a, b) => Math.hypot(a[0] / 0.006, a[1] / 0.08) - Math.hypot(b[0] / 0.006, b[1] / 0.08));
  const t0 = performance.now();
  for (const [ds, dd] of tries) {
    if (performance.now() - t0 > 250) break;
    const speed = shot.ballSpeed * k * (1 + ds), dir = shot.dir + turn + dd;
    const f = flight({ speed, launch: shot.launch, dir, back: shot.back, side: shot.side }, start, h, env);
    if (f.out) continue;
    if (Math.hypot(f.land.x - cup.x, f.land.z - cup.z) > 25) continue;
    const r = bounceRoll(f, env);
    if (r.result === 'holed') return { f, r, speed, dir };
  }
  return null;
}
// How each shot was played, easiest first: keyboard or touch, any stick, a real club with a ball the camera saw.
// A round is labelled by the easiest way used in it, so no score can claim a harder badge than it earned.
const INPUTS = ['keys', 'stick', 'club'];
// the level each player's round counts as (Andrew, Dec 31): the easiest level found among the settings that change how
// hard it is (js/levels.js), at any point in the round. A challenge counts its own locked settings.
function levelVals(P) {
  const a = (P && (P.assist || (S.profiles[P.name] && S.profiles[P.name].assist))) || 'medium';
  if (G && G.challenge) return { aimGuide: 'full', wind: CH.LOCK.wind, gimme: CH.LOCK.gimme, assist: CH.LOCK.assist, greens: CH.LOCK.greens, firm: CH.LOCK.firm, putting: CH.LOCK.putting, nearGreen: G.challenge.ym !== '2026-12' };
  return { aimGuide: S.aimGuide || 'full', wind: S.wind || 'off', gimme: S.gimme, assist: a, greens: S.greens || 'medium', firm: S.firm || 'normal', putting: levelValue('putting'), nearGreen: levelValue('nearGreen') };
}
const levelMode = () => G && G.mode === 'range' && G.game && PRACTICE_GAMES.includes(G.game.kind) ? 'game' : 'course';
function levelOfPlayer(P, mode = levelMode()) { return LV.levelOf(levelVals(P), LV.keysFor(mode, S.input !== 'keyboard')) || 'intermediate'; }
function noteLevel(P) { if (!P || !G) return; P.lvl = LV.easiest(LV.ORDER.includes(P.lvl) ? P.lvl : null, levelOfPlayer(P)); }
// the level a score would count as with today's settings, for the line under the levels: the easiest of the players
const levelCounts = () => LV.easiest(...playersList().map(n => levelOfPlayer({ name: n }, 'course')));
let keysOpen = false;   // the in-play key list, opened with H after the first 20 shots
function noteInput(sw, reading, club) {
  if ((+S.keysShots || 0) < 20) S.keysShots = (+S.keysShots || 0) + 1;
  noteLevel(curPlayer());
  if (sw.autoPutt) { const P0 = curPlayer(); P0.used = P0.used || {}; P0.used.autoPutt = true; return; }   // putting for you: noted with the round (see postRound)
  const kind = sw.keyboard ? 'keys' : G.clubBall === true && (club.id === 'P' || (reading && reading.hit && reading.conf >= 0.5)) ? 'club' : 'stick';
  const P = curPlayer(); P.used = P.used || {}; P.used[kind] = (+P.used[kind] || 0) + 1;   // (a count; rounds saved before Dec 28 hold true, read as 1)
  G.lastKind = kind;
}
// How a round counts (Andrew, Dec 28): a camera round where Space was pressed for a shot stays a stick or club round,
// with the keyboard shots noted by an asterisk on its score; only a round with more than half its shots from the
// keyboard is a keyboard round. Putts by keyboard count as keyboard shots; putts the game made for you (automatic
// putting) aren't shots by any input and count for neither; a gimme's tap-in isn't a shot either. The counts live
// with the player in the saved round, so a round picked up later keeps them.
function inputCounts(P) { const u = (P && P.used) || {}; return { keys: +u.keys || 0, stick: +u.stick || 0, club: +u.club || 0 }; }
function roundInput(P) {
  const c = inputCounts(P), cam = c.stick + c.club;
  if (!c.keys && !cam) return null;
  if (!cam || c.keys > cam) return 'keys';
  return c.stick ? 'stick' : 'club';
}
function kbShots(P) { return roundInput(P) === 'keys' ? 0 : inputCounts(P).keys; }
// the note: keyboard shots, and shots taken back with "Not a swing" (both counts, either may be 0)
const kbNote = (n, b = 0) => '*' + [n > 0 ? `keyboard used for ${n} shot${n === 1 ? '' : 's'}` : '', b > 0 ? `${b} shot${b === 1 ? '' : 's'} taken back` : ''].filter(Boolean).join(', ');
// the asterisk itself: the note shows on hover, and on a tap for touch screens
const kbStar = (n, b = 0) => n > 0 || b > 0 ? `<span class="kbstar" tabindex="0" title="${kbNote(n, b)}" data-note="${kbNote(n, b)}">*</span>` : '';
document.addEventListener('click', e => { const k = e.target && e.target.closest && e.target.closest('.kbstar'); if (k) { e.stopPropagation(); toast(k.dataset.note, 2600); } }, true);
// A ball in front of the camera: ask once a round whether it's a real club and ball (never blocks a swing)
function askClubBall() {
  if (!G || G.clubBall != null || G.askingBall) return;
  G.askingBall = true; $('hud-ask').classList.remove('hidden');
}
function answerClubBall(yes) {
  if (!G) return;
  G.clubBall = !!yes; G.askingBall = false; $('hud-ask').classList.add('hidden');
  const P = curPlayer(), prof = profile(P.name);
  if (yes && prof.implement !== 'club') { S.profiles[P.name] = Object.assign({}, prof, { implement: 'club' }); save(); }
  if (!yes && prof.implement === 'club') { S.profiles[P.name] = Object.assign({}, prof, { implement: 'stick' }); save(); }
  setStatus(yes ? 'Real club and ball: the ball\'s start line will steer your shots' : 'Any stick: speed and swing path set your shots', 'go');
}
function watchBall(now) {
  if (!G || G.phase !== 'ready' || G.paused || G.clubBall != null || G.askingBall || S.device !== 'solo' || !tracker || S.input === 'keyboard') return;
  if (now - (watchBall.t || 0) < 1000) return; watchBall.t = now;
  const bs = tracker.ballStatus && tracker.ballStatus();
  if (bs && bs.yes) askClubBall();
}
let courseT = 0, movingT = 0; window.__setCourseT = v => { courseT = v; };
function takeShot(sw, reading) {
  view.setPreview(null); G.preview = null;
  const P = curPlayer(), prof = lockProf(sw.keyboard ? kbProf(profile(P.name)) : camProf(profile(P.name)));
  const H = G.H, env = G.env;
  env.t0 = courseT;
  const b = G.ball, start = { x: b.x, y: H.height(b.x, b.d) + (lie() === 'tee' ? 0.03 : 0), z: -b.d };
  const club = clubById(G.clubId);
  const h = heading();
  let f, r, shot;
  G.prev = { x: b.x, d: b.d };
  const undo = { learnT: lastLearnT != null && performance.now() / 1000 - lastLearnT < 5 ? lastLearnT : null, strokes: G.strokes, ball: { x: b.x, d: b.d }, hole: G.hole, sw: sw.keyboard || sw.autoPutt ? null : swingSummary(sw), club: G.clubId };
  noteInput(sw, reading, club);
  undo.kind = G.lastKind; undo.turn = G.turn; undo.sid = Date.now();
  // the range's and short game's games as they were before this shot, to put back (the glass field's tiles never change)
  if (G.mode === 'range' && G.game) undo.game = JSON.stringify(G.game, (k, v) => k === 'field' ? undefined : v);
  if (G.mode === 'short' && G.short) undo.short = JSON.stringify(G.short);
  if (G.rangeLog) undo.rangeLog = G.rangeLog.slice();
  G.undo = sw.keyboard || sw.autoPutt ? null : undo;
  if (club.id === 'P') {
    const D = distToPin();
    // the climb along the putt's line (+ uphill), averaged from the ball to the hole's distance, so the pace help asks
    // for more on an uphill putt and less on a downhill one (it read the slope backwards, and only at the ball)
    const slopeAlong = puttClimb(env, start, h, D);
    if (sw.autoPutt) {
      // automatic putting: as many putts as this putt deserves for its length and slope, shown one by one
      const n = autoPuttCount(H, b, h);
      G.strokes += n;
      G.lastShot = { label: ['', 'One putt', 'Two putts', 'Three putts'][n], putt: true, dist: D, auto: true };
      animateAutoPutt(start, n, h);
      return;
    }
    shot = makePutt(sw, prof, D, slopeAlong);
    env.flagIn = false;                    // the flag comes out for putts
    r = rollPutt(shot.ballSpeed, h + shot.dir * Math.PI / 180, start, env);
    f = { pts: [start], t: 0, land: start };
    shot.dist = D;
  } else {
    // the ball reading counts only once the player has said it is a real club and ball; otherwise any stick
    if (!sw.keyboard && G.clubBall !== true) reading = null;
    // the shape and spin picked for a camera swing (with the hand spots, keys or buttons) go into the shot; they were
    // shown and never applied before (Andrew, Dec 29). December's challenge plays as it always has, without them.
    if (!sw.keyboard && !sw.kb && !shapeLocked() && (G.bend || G.spin)) sw.pick = { bend: bendDeg(G.bend || 0) * BEND_CAM, spin: G.spin || 0, nearK: nearFactor() };
    shot = makeShot(sw, club, prof, lie(), reading);
    // near the green a camera swing is part of a short shot: a comfortable three-quarter swing reaches the hole
    if (!sw.keyboard) { const k = nearFactor(); if (k < 1) { shot.ballSpeed *= k; shot.nearK = k; } }
    env.flagIn = lie() !== 'green';        // and stays in for chips and approaches
    if (!sw.keyboard) S.profiles[P.name] = learnRise(learnSwing(selfCorrect(autoCalibrate(prof, sw, club), sw, club), sw), sw);   // keyboard swings teach nothing about the player
    save();
    // a perfect keyboard strike: extra distance when the pin is out of reach; in reach, a 1 in 10 chance it drops
    const inReach = sw.keyboard && (G.mode === 'course' || G.mode === 'short') && H.pin && distToPin() < clubCarry(club.id) * 0.97;
    if (sw.kbPerfect && !inReach) shot.ballSpeed *= 1.05;
    // a shape from the keyboard meter: the ball starts out to one side and curls back in at a steady rate, sized from
    // this shot's own flight so it lands back on the line (Pf: how far out it swings at most, as a share of the
    // carry, + = to the right), or for a slice keeps going (Ef: how far off it finishes, as a share of the carry)
    const curl = sw.keyboard && sw.kb && sw.kb.curl;
    if (curl) shapeCurl(shot, curl, start, h, env);
    f = flight({ speed: shot.ballSpeed, launch: shot.launch, dir: shot.dir, back: shot.back, side: shot.side, curlA: shot.curlA || 0 }, start, h, env);
    r = f.out ? { pts: [], end: f.land, result: 'ob' } : bounceRoll(f, env);
    // the glass field: a ball that comes down on the blocks skips on across them
    if (isGlass() && !f.out && GLASS.tileAt(f.land.x, -f.land.z) >= 0) r = glassShot(f);
    // a ball that comes to rest in a creek's water as it is drawn (its edge, where the bank is under water) is in it
    if (r.result === 'stop' && !CH.keepsOldWater(course && course.id) && (G.H.creeks || []).some(c => creekDist(c, r.end.x, -r.end.z) < c.w * 0.62)) {
      r.result = 'water'; const tEnd = r.pts.length ? r.pts[r.pts.length - 1].t : 0; (r.events = r.events || []).push({ t: tEnd, kind: 'splash', surf: 'water', speed: 1 });
    }
    // a launch pad (a cannon, a geyser, a rocket...) fires a ball that stops in it on toward the green
    { const pl = padLaunch(r, env); if (pl) { r = pl; shot.launched = pl.launched; } }
    if (sw.kbPerfect && inReach && r.result !== 'holed' && Math.random() < (TST.__golfLucky != null ? TST.__golfLucky : 0.1)) {
      const found = findHoleOut(shot, start, h, env, r);
      if (found) { f = found.f; r = found.r; shot.ballSpeed = found.speed; shot.dir = found.dir; shot.luckyHole = true; }
    }
  }
  G.strokes += 1;
  shot.camera = !sw.keyboard;
  G.lastShot = shot;
  // a perfect strike: a deep thwack, a hit-pause, a jolt, sparks at the ball, and a buzz where the device can
  const perfect = !shot.putt && (sw.kbPerfect || sw.kbJolt || (!sw.keyboard && shot.strike === 'pure' && shot.label === 'Pure'));
  const jolt = perfect && S.jolt !== false;
  if (!shot.putt) { view.impact(start, (shot.ballSpeed || 40) / 70, jolt ? 1 : 0); impactCallout(shot, sw); }
  if (perfect) {
    SND.thwack(club.id);
    if (jolt) {
      view.burst('perfect', start, h);
      try { if (navigator.vibrate) navigator.vibrate([35, 25, 45]); } catch (e) { }
      try { for (const pad of (navigator.getGamepads ? navigator.getGamepads() : [])) if (pad && pad.vibrationActuator) pad.vibrationActuator.playEffect('dual-rumble', { startDelay: 0, duration: 140, weakMagnitude: 0.7, strongMagnitude: 1 }); } catch (e) { }
    }
  }
  shot.carry = Math.hypot(f.land.x - start.x, f.land.z - start.z);
  shot.total = Math.hypot(r.end.x - start.x, r.end.z - start.z);
  // how far off the aim line it finished (+ = right)
  const ex = r.end.x - start.x, ez = r.end.z - start.z;
  shot.offline = ex * Math.cos(h) + ez * Math.sin(h);
  shot.apex = f.apex || 0; shot.treeHits = f.treeHits || 0; G.lastLand = f.land; G.lastFlight = f.pts;
  shot.result = r.result; shot.out = f.out;
  shot.land = { x: f.land.x, d: -f.land.z }; shot.walled = !!(f.wallT && f.wallT.length); shot.end = { x: r.end.x, d: -r.end.z }; shot.club = shot.club || club.id;
  if (G.wind && G.wind.speed > 0.5 && club.id !== 'P') { const wr = windRel(h); shot.windNote = Math.abs(wr.tail) > 1.5 ? (wr.tail > 0 ? 'Wind helping' : 'Into the wind') : ''; }
  // any shot that stops by the hole (putts and chips alike): within 6 inches of the cup's edge it waits a moment
  // on the lip and then drops, from whichever side it stopped (a real hole-out, no tap-in); further out but within
  // the gimme distance it is a gimme, and the tap-in counts as a stroke
  // (tests only: make the ball stop at a set spot, rolling there in a straight line)
  if (TST.__golfStopAt) { const q = TST.__golfStopAt, ex = q.x, ez = -q.d, n = 20, pts = [], T = q.real ? 2 * Math.hypot(ex - start.x, ez - start.z) / Math.max(0.3, puttSpeed(Math.hypot(ex - start.x, ez - start.z))) : 1.6; for (let k = 0; k <= n; k++) { const u = 1 - (1 - k / n) ** 2, x = start.x + (ex - start.x) * u, z = start.z + (ez - start.z) * u; pts.push({ x, y: H.height(x, -z), z, t: k * T / n, sx: 0, sz: 0 }); } f = { pts: [start], t: 0, land: start, treeHits: 0 }; r = { pts, end: { x: ex, y: H.height(ex, -ez), z: ez }, result: 'stop', events: [] }; }
  if (r.result === 'stop' && H.pin && (G.mode === 'course' || G.mode === 'short')) {
    const left = Math.hypot(r.end.x - H.pin.x, -r.end.z - H.pin.d);
    if (left <= rollInAt()) { r = rollIn(r, H); shot.rolledIn = true; }
    else if (left < setting('gimme')) { shot.gimme = true; shot.gimmeFt = left; }
  }
  SND.strike(club.id, shot.strike || 'pure', lie(), club.id === 'P' ? Math.min(1, (shot.ballSpeed || 2) / 4) : Math.min(1.1, (shot.ballSpeed || 40) / (expectedClubSpeed(prof, club) * club.smash || 1)));
  if (club.id !== 'P') {
    const L = lie(), at = { x: start.x, y: start.y, z: start.z };
    view.burst('impact', at, h);
    if (L === 'sand') view.burst('sand', at, h);
    else if (L === 'rough') view.burst('rough', at, h);
    else if (L === 'tee') view.burst('tee', at, h);
    else if (shot.strike !== 'topped') { view.burst('divot', at, h); if (!['D', '3W', '5W'].includes(club.id)) view.divotMark(at, h); }
  }
  if (jolt) { G.phase = 'flight'; setTimeout(() => { if (G) { animateShot(f, r, shot, start); hud(); } }, 85); return; }   // the hit-pause
  animateShot(f, r, shot, start);
  hud();
}

// a ball on the glass: its skips, and the points each touch pays (worked out now, shown as the ball gets there)
function glassShot(f) {
  const gm = G.game, st = gm.state[G.turn], H = G.H;
  const r = GLASS.skip(f.land, f.vel, (x, d) => H.height(x, d), gm.field);
  const sc = GLASS.scoreShot(gm.field, r.hits, new Set(st.spent));
  const by = new Map(sc.list.map(h => [h.i, h]));
  for (const e of r.events) if (e.kind === 'glass') { const h = by.get(e.i); if (h) { e.v = h.v; e.m = h.m; e.ball = h.ball; e.spent = h.spent; e.keep = h.keep; } }
  r.glassScore = sc;
  return r;
}
// 6 inches from the cup's edge to the ball's nearest side (the hole and the ball at the round's scale)
const rollInAt = () => (CUP_R + 0.02135) * cupScale() + 0.1524;
// The hole's size (Dec 30): drawn and caught at 1.25 times a real hole, with the ball in it to scale, so it is easy to
// see and the drawn hole is the one that catches the ball. December's challenge keeps a real hole, so its putts play
// exactly as they did. (Measured on a flat green with a keyboard-like miss: holed from 2 m 74% to 88%, 3 m 57% to 64%,
// 5 m 29% to 35%.)
const CUP_K = 1.25;
const cupScale = () => (G && G.challenge ? 1 : CUP_K);
// the ball's path after it has stopped by the hole: a pause on the lip (about a second, never quite the same), then a
// slow roll that picks up speed into the cup and drops; part of the shot's path, so the replay and saved round agree
function rollIn(r, H) {
  const pts = (r.pts || []).slice(), last = pts.length ? pts[pts.length - 1] : { x: r.end.x, y: r.end.y, z: r.end.z, t: 0 };
  const t0 = last.t || 0, wait = 0.85 + Math.random() * 0.45;
  const cx = H.pin.x, cz = -H.pin.d, gy = H.height(H.pin.x, H.pin.d), lift = last.y - H.height(last.x, -last.z);
  const dx = cx - last.x, dz = cz - last.z, L = Math.hypot(dx, dz) || 1e-3, dur = 0.55 + L * 2.4, n = 16;
  pts.push({ x: last.x, y: last.y, z: last.z, t: t0 + wait, sx: 0, sz: 0 });
  for (let k = 1; k <= n; k++) {
    const u = k / n, e = u * u, x = last.x + dx * e, z = last.z + dz * e, near = Math.hypot(cx - x, cz - z);
    const cr = CUP_R * cupScale(); let y = H.height(x, -z) + lift; if (near < cr) y -= (cr - near) * 1.6;
    const v = 2 * u * L / dur; pts.push({ x, y, z, t: t0 + wait + dur * u, sx: dx / L * v, sz: dz / L * v });
  }
  pts.push({ x: cx, y: gy - 0.09, z: cz, t: t0 + wait + dur + 0.14, sx: 0, sz: 0 });
  const events = (r.events || []).concat([{ t: t0 + wait + dur, kind: 'drop', surf: 'green', speed: 0.3 }]);
  return { ...r, pts, end: { x: cx, y: gy - 0.09, z: cz }, result: 'holed', events, rolledIn: true, waitAt: t0 };
}
function animateShot(f, r, shot, start) {
  G.phase = 'flight';
  if (tracker) tracker.setArmed(false);
  setStatus('', '');
  view.setAim(null, 0, 0, false);
  const pts = f.pts.map(p => ({ x: p.x, y: p.y, z: p.z, t: p.t }));
  const tFly = f.t || 0;
  // the ground part plays in real time, like the flight: speeding it up made every landing look like a pinball
  const roll = (r.pts || []).map(p => ({ x: p.x, y: p.y, z: p.z, t: tFly + p.t, sx: p.sx, sz: p.sz }));
  const path = pts.concat(roll);
  const evs = (r.events || []).map(e => ({ ...e, at: tFly + e.t })).concat((f.treeT || []).filter(t => !(f.rockT || []).includes(t)).map(t => ({ kind: 'tree', at: t })), (f.rockT || []).map(t => ({ kind: (f.mooseT || []).includes(t) ? 'moose' : (f.wallT || []).includes(t) ? 'wall' : 'rock', at: t, speed: 14 })));
  G.anim = { path, i: 0, t: 0, tFly, end: path.length ? path[path.length - 1].t : 0, shot, r, f, start, trail: [], evs };
  sendState();
}

// a fair count for a putt: the chance of holing it falls off with length (about 9 in 10 from 3 feet, 4 in 10 from
// 10, 1 in 10 from 20) and a three-putt creeps in past 20 feet, both made harder by the slope. The draw comes from
// the hole and the ball's spot, so the same putt always gives the same count and can't be replayed for a better one
function autoPuttCount(H, ball, h) {
  const ft = Math.hypot(ball.x - H.pin.x, ball.d - H.pin.d) / 0.3048;
  const gs = greenSlopeAt(G.env, ball, H.pin, h), sl = gs ? gs.pct : 0;
  const eff = ft * (1 + Math.min(3, sl) / 5);
  const p1 = Math.min(0.97, Math.exp(-Math.max(0, eff - 2) / 8));
  const p3 = Math.min(0.3, Math.max(0, (eff - 22) / 95) * (1 + sl / 4));
  const key = `${course && course.id}|${G.hole}|${Math.round(ball.x / 0.3)}|${Math.round(ball.d / 0.3)}`;
  let hsh = 2166136261; for (let i = 0; i < key.length; i++) { hsh ^= key.charCodeAt(i); hsh = Math.imul(hsh, 16777619); }
  const u = ((hsh >>> 0) % 100000) / 100000;
  return u < p1 ? 1 : u > 1 - p3 ? 3 : 2;
}
// each putt rolls along a line that breaks with the slope to where it stops, then the next, then in, at a brisk
// pace; a key or a tap skips to the end
function animateAutoPutt(start, n, h) {
  const H = G.H, cup = { x: H.pin.x, y: H.height(H.pin.x, H.pin.d), z: -H.pin.d };
  const gs = greenSlopeAt(G.env, { x: start.x, d: -start.z }, H.pin, h), brk = gs ? Math.sin(gs.ang) * Math.min(1, gs.pct / 2.5) : 0;
  const dx = cup.x - start.x, dz = cup.z - start.z, L = Math.hypot(dx, dz) || 1, fx = dx / L, fz = dz / L, rx = -fz, rz = fx;
  // where each putt before the last one stops: short of or past the hole, a little to the low side
  const seed = Math.abs(Math.sin(start.x * 12.9898 + start.z * 78.233) * 43758.5) % 1;
  const stops = [];
  if (n === 3) stops.push({ along: L - (1.8 + 1.2 * seed) * (seed > 0.5 ? -1 : 1) * 0.6 - 2.2, side: brk * 1.4 });
  if (n >= 2) stops.push({ along: L + (seed > 0.4 ? 0.5 + 0.5 * seed : -0.4 - 0.4 * seed), side: brk * 0.5 });
  const pts = [{ x: start.x, z: start.z }].concat(stops.map(q => ({ x: start.x + fx * q.along + rx * q.side, z: start.z + fz * q.along + rz * q.side })), [{ x: cup.x, z: cup.z }]);
  const path = []; let t = 0;
  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k], c = pts[k + 1], segL = Math.hypot(c.x - a.x, c.z - a.z), dur = 0.45 + 0.2 * Math.pow(segL, 0.7);
    // the line starts out on the high side and falls back with the slope
    const bend = -brk * Math.min(1.5, segL * 0.12);
    for (let i = 0; i <= 24; i++) {
      const u = i / 24, e = 1 - (1 - u) * (1 - u), off = bend * 4 * e * (1 - e);
      const x = a.x + (c.x - a.x) * e + rx * off, z = a.z + (c.z - a.z) * e + rz * off;
      path.push({ x, y: H.height(x, -z), z, t: t + u * dur });
    }
    t += dur;
    if (k < pts.length - 2) { path.push({ ...path[path.length - 1], t: t + 0.45 }); t += 0.45; }
  }
  // the last few inches: it tips over the rim and drops to the bottom of the cup (Andrew, Dec 30: "The ball isn't
  // animating into the hole fully, it sits at the top of the cup"), as a holed putt and the roll-in do
  { const cr = CUP_R * cupScale(); for (const q of path) { const near = Math.hypot(q.x - cup.x, q.z - cup.z); if (near < cr) q.y -= (cr - near) * 1.6; } }
  path.push({ x: cup.x, y: cup.y - 0.045, z: cup.z, t: t + 0.07 }, { x: cup.x, y: cup.y - 0.09, z: cup.z, t: t + 0.2 }); t += 0.2;
  G.anim = { path, i: 0, t: 0, tFly: 0, end: t, shot: G.lastShot, r: { result: 'holed', end: { x: cup.x, y: cup.y - 0.09, z: cup.z } }, f: { land: start }, start, trail: [], auto: true };
  G.phase = 'flight';
  view.setAim(null, 0, 0, false);
  setStatus(G.lastShot.label, 'go');
  const A = G.anim, skip = e => { if (G && G.anim === A) { A.t = A.end; if (e) { e.preventDefault(); e.stopPropagation(); } } off(); };
  const off = () => { window.removeEventListener('keydown', skip, true); window.removeEventListener('pointerdown', skip, true); };
  setTimeout(() => { if (G && G.anim === A) { window.addEventListener('keydown', skip, true); window.addEventListener('pointerdown', skip, true); } }, 250);
  setTimeout(off, (t + 1) * 1000);
}

// ---- the replay of a hole-out from off the green: the ball's own recorded path, watched from low by the hole, the
// last few feet in slow motion, with its tracer; any key, tap or swing skips it
function playHoleReplay(A, done) {
  const H = G.H; if (!H.pin) { done(); return; }
  hideResult();
  const cup = { x: H.pin.x, y: H.height(H.pin.x, H.pin.d), z: -H.pin.d };
  const s0 = A.path[0], bx = s0.x - cup.x, bz = s0.z - cup.z, bl = Math.hypot(bx, bz) || 1;
  // low, just behind the hole and a little to one side, looking back down the line the ball comes in on: the cup
  // and flag in the foreground, the ball rolling toward you
  const ang = Math.atan2(bz, bx) + Math.PI + 0.32, dist = 4.2;
  const cam = { x: cup.x + Math.cos(ang) * dist, z: cup.z + Math.sin(ang) * dist };
  cam.y = Math.max(H.height(cam.x, -cam.z), cup.y) + 1.0;
  const evs = (A.evs || []).map(e => ({ ...e, done: false }));
  G.replay = { A, path: A.path, i: 0, t: 0, end: A.end, tFly: A.tFly, cup, cam, evs, trail: [], done, skip: false };
  const tag = $('hud-replay-tag'); if (tag) tag.classList.remove('hidden');
  // a key or a tap skips it; a drag, a pinch or the wheel moves the camera instead (as when looking round the hole)
  let down = null;
  const skip = e => { if (G && G.replay && !G.replay.hold) { if (e && e.type === 'keydown' && e.key === 'r') return; G.replay.skip = true; } };
  const onSave = e => e && e.target && e.target.closest && e.target.closest('#hr-save, #rpsave');
  const pd = e => { down = onSave(e) ? null : { x: e.clientX, y: e.clientY }; }, pu = e => { if (down && !onSave(e) && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8 && !view.look.on) skip(e); down = null; };
  G.replay.unhook = () => { window.removeEventListener('keydown', skip, true); window.removeEventListener('pointerdown', pd, true); window.removeEventListener('pointerup', pu, true); if (view.look.on) view.look.end(); };
  setTimeout(() => { if (G && G.replay) { window.addEventListener('keydown', skip, true); window.addEventListener('pointerdown', pd, true); window.addEventListener('pointerup', pu, true); } }, 250);
  view.snapCamera(); view.setTrail([]);
  $('hr-save').classList.toggle('hidden', !canSaveReplay());
}
function stepReplay(dt) {
  const R = G.replay, path = R.path;
  if (R.hold) return;   // (held while its replay is being saved)
  // real time until the ball is a few feet from the hole, then slow motion
  const near = Math.hypot(path[R.i].x - R.cup.x, path[R.i].z - R.cup.z) < 1.2;
  R.t += dt * (near ? 0.35 : 1);
  while (R.i < path.length - 1 && path[R.i + 1].t <= R.t) R.i++;
  const p = path[R.i], q = path[Math.min(path.length - 1, R.i + 1)], k = q.t > p.t ? Math.min(1, (R.t - p.t) / (q.t - p.t)) : 1;
  const x = p.x + (q.x - p.x) * k, y = p.y + (q.y - p.y) * k, z = p.z + (q.z - p.z) * k;
  view.setBall(x, y, z, true, null, dt);
  if (R.t <= R.tFly + 0.05) { R.trail.push({ x, y, z }); view.setTrail(R.trail); }
  for (const e of R.evs) if (!e.done && R.t >= e.at) { e.done = true; if (e.kind === 'drop') SND.cup(); else if (e.kind === 'bounce' && e.speed > 0.8) SND.land(e.surf, e.speed, 0); else if (e.kind === 'tree') SND.tree(0); }
  // look at the ball, but never so far round that the hole leaves the picture
  if (!view.look.on) view.director(R.cam, { x: x + (R.cup.x - x) * 0.25, y: y + (R.cup.y - y) * 0.25 + 0.1, z: z + (R.cup.z - z) * 0.25 });
  if (R.skip || R.t >= R.end + 0.6) {
    G.replay = null; R.unhook(); R.A.replayed = true;
    const tag = $('hud-replay-tag'); if (tag) tag.classList.add('hidden');
    $('hr-save').classList.add('hidden');
    view.setTrail([]); R.done();
  }
}
// ---- the replay button: the last shot again, from its own record (bounces, roll, water and all), with the camera free:
// drag to circle the ball all the way round, pinch or the wheel to zoom; the camera keeps with the ball. Pause, slow motion and
// watch again; Back (or Esc) returns to the shot exactly as it was. Nothing in the game changes while it plays.
function canReplayShot() { return !!(G && G.lastRec && G.lastRec.hole === G.hole && (G.phase === 'ready' || (G.phase === 'card' && G.cardRP)) && !G.shotRP && !G.paused && !G.anim && !G.replay && current === null && M.phase === 'off'); }
let rpShown = null;
function rpButton() {
  const b = $('hud-rp'); if (!b) return;
  const on = canReplayShot() || !!(G && G.shotRP && !G.shotRP.watch);
  if (on !== rpShown) { rpShown = on; b.classList.toggle('hidden', !on); }
}
function startShotRP(pick) {
  if (!canReplayShot()) return;
  const rec = pick || G.lastRec;
  G.shotRP = { rec, t: 0, i: 0, speed: 1, paused: false, trail: [], evs: rec.evs.map(e => ({ ...e, done: false })), start: { ...rec.start }, ended: false };
  if (rec.glass && isGlass()) view.setGlassSpent(rec.glass.before);
  if (tracker) tracker.setArmed(false);
  if (view.look.on) view.look.end();
  view.setAim(null, 0, 0, false); view.setPreview(null); view.setTrail([]);
  document.body.classList.add('replaying'); $('hud-rpbar').classList.remove('hidden'); rpBarUi();
  setStatus('', ''); hideResult();
}
function rpAgain() { const R = G && G.shotRP; if (!R || R.watch) return; if (R.rec.glass && isGlass()) view.setGlassSpent(R.rec.glass.before); Object.assign(R, { t: 0, i: 0, trail: [], paused: false, ended: false, start: { ...R.rec.start } }); R.evs.forEach(e => e.done = false); if (view.look.on) view.look.end(); view.setTrail([]); rpBarUi(); }
function rpPause() { const R = G && G.shotRP; if (!R || R.watch) return; if (R.ended) { rpAgain(); return; } R.paused = !R.paused; rpBarUi(); }
function rpSlow() { const R = G && G.shotRP; if (!R) return; R.speed = R.speed === 1 ? 0.5 : R.speed === 0.5 ? 0.25 : 1; rpBarUi(); }
function rpBack() {
  const R = G && G.shotRP; if (!R || R.watch) return;
  if (G.mode === 'bank') { leaveBankReplay(); return; }
  G.shotRP = null;
  if (view.look.on) view.look.end();
  if (G.cardRP) {
    // a replay watched from the score card goes back to the card, which waits there now
    G.cardRP = null; view.setTrail([]); document.body.classList.remove('replaying'); $('hud-rpbar').classList.add('hidden');
    $('scorecard').classList.remove('hidden'); return;
  }
  if (isGlass()) view.setGlassSpent(G.game.state[G.turn].spent, glassHalf(G.game.state[G.turn]));
  view.setTrail([]); document.body.classList.remove('replaying'); $('hud-rpbar').classList.add('hidden');
  // back exactly as it was: the ball, the aim and the panel; the wind, the score and whose turn it is never changed
  placeForShot();
  if (G.lastShot) showResult(G.lastShot, '', false);
  const kb = S.input === 'keyboard';
  if (kb || (G.clubId === 'P' && puttMode() === 'auto')) setStatus(kb ? '' : 'Putting for you', kb ? 'go' : ''); else CALM.fresh();
  if (tracker) tracker.setArmed(true);
  showPreview(); hud(); autoPuttSoon();
}
function rpBarUi() {
  const R = G && G.shotRP; if (!R) return;
  $('rp-pause').textContent = R.ended ? 'Again' : R.paused ? 'Play' : 'Pause';
  $('rp-slow').textContent = R.speed === 1 ? 'Slow' : R.speed === 0.5 ? '½ speed' : '¼ speed';
  $('rp-back').textContent = G.mode === 'bank' ? 'Back to replays' : G.cardRP ? 'Back to the card' : 'Back to shot';
  $('rp-save').classList.toggle('hidden', !canSaveReplay());
}
function stepShotRP(dt) {
  const R = G.shotRP, path = R.rec.path; if (!path || !path.length) { rpBack(); return; }
  if (!R.paused && !R.ended) R.t += dt * R.speed;
  while (R.i < path.length - 1 && path[R.i + 1].t <= R.t) R.i++;
  const p = path[R.i], q = path[Math.min(path.length - 1, R.i + 1)], k = q.t > p.t ? Math.min(1, (R.t - p.t) / (q.t - p.t)) : 1;
  const x = p.x + (q.x - p.x) * k, y = p.y + (q.y - p.y) * k, z = p.z + (q.z - p.z) * k;
  view.setBall(x, y, z, true, null, R.paused ? 0 : dt * R.speed);
  if (R.t <= R.rec.tFly + 0.05) { R.trail.push({ x, y, z }); view.setTrail(R.trail); }
  if (!R.paused) for (const e of R.evs) if (!e.done && R.t >= e.at) { e.done = true; if (e.kind === 'glass') glassTouch(e, 0, R.rec.glass); else if (e.kind === 'boost') { SND.boost(0); view.burst('boost', { x, y, z }, 0, GLASS.SPECIAL.boost.c); } else if (e.kind === 'drop') SND.cup(); else if (e.kind === 'splash') SND.splash(1, 0); else if (e.kind === 'tree') SND.tree(0); else if (e.kind === 'bounce' && e.speed > 0.8) SND.land(e.surf, e.speed, 0); }
  if (!view.look.on) view.shotCamera({ x, y, z }, R.start, R.rec.land, R.rec.tFly > 0 ? Math.min(1.2, R.t / R.rec.tFly) : 1, R.rec.end, R.t > R.rec.tFly);
  if (!R.ended && R.t >= R.rec.end) { R.ended = true; if (R.watch) setTimeout(endWatch, 900); else rpBarUi(); }
}
function stepAnim(dt) {
  const A = G.anim; if (!A) return;
  A.t += dt * (A.fast || 1);
  const path = A.path;
  while (A.i < path.length - 1 && path[A.i + 1].t <= A.t) A.i++;
  const p = path[A.i], q = path[Math.min(path.length - 1, A.i + 1)];
  const k = q.t > p.t ? Math.min(1, (A.t - p.t) / (q.t - p.t)) : 1;
  const x = p.x + (q.x - p.x) * k, y = p.y + (q.y - p.y) * k, z = p.z + (q.z - p.z) * k;
  // the spin the physics gives (a rolling velocity), so the drawn ball turns the way it really spins
  const spin = A.t > A.tFly && p.sx != null ? { x: p.sx + ((q.sx ?? p.sx) - p.sx) * k, z: p.sz + ((q.sz ?? p.sz) - p.sz) * k } : null;
  view.setBall(x, y, z, true, spin, dt * (A.fast || 1));
  if (isPoker() && A.pkHot === undefined && A.t >= (A.tFly || 0) && A.shot) { A.pkHot = pokerSpotOf(A.shot); if (A.pkHot != null) gameMarks(A.pkHot); }
  if (A.evs) for (const e of A.evs) if (!e.done && A.t >= e.at) {
    e.done = true;
    const pan = Math.max(-1, Math.min(1, (x - A.start.x) / 40));
    // wildlife near where the ball comes down takes notice
    if ((e.kind === 'bounce' && e.speed > 3) || e.kind === 'splash' || e.kind === 'tree' || e.kind === 'rock') view.startle && view.startle(x, -z);
    if (e.kind === 'tree') SND.tree(pan);
    else if (e.kind === 'rock') SND.land('path', Math.max(6, e.speed || 8), pan);
    else if (e.kind === 'wall') { SND.land('path', 5, pan); if (isPoker()) { const t = pokerTable(G.game.state[G.turn]), sd = Math.abs(x) > t.wallX - 3 ? Math.sign(x) : 0; if (sd) view.wallRipple && view.wallRipple(sd * t.wallX, y, z, -sd, 0); else view.wallRipple && view.wallRipple(x, y, -t.wallD, 0, 1); } }
    else if (e.kind === 'splash') { SND.splash(1, pan); view.burst && view.burst('splash', { x, y, z }); }
    else if (e.kind === 'skip') { SND.splash(0.35, pan); view.burst && view.burst('skip', { x, y, z }); }
    else if (e.kind === 'lava') { SND.land('path', Math.max(8, e.speed || 10), pan); view.burst && view.burst('lava', { x, y, z }); }
    else if (e.kind === 'moose') { SND.land('rough', 8, pan); view.mooseLook(x, -z); callout('Off the moose!', 'good', 1400); }
    else if (e.kind === 'pad') { SND.launch(e.pad); view.burst && view.burst(e.pad === 'geyser' || e.pad === 'chimney' ? 'splash' : 'perfect', { x, y, z }, 0); callout(PAD_SAY[e.pad] || 'Launched!', 'good', 1500); }
    else if (e.kind === 'glass') { glassTouch(e, pan); }
    else if (e.kind === 'boost') { SND.boost(pan); view.burst && view.burst('boost', { x, y, z }, 0, GLASS.SPECIAL.boost.c); }
    else if (e.kind === 'wall') SND.land('path', Math.max(4, e.speed || 6), pan);
    else if (e.kind === 'drop') SND.cup();
    else if (e.kind === 'rim') SND.land('path', Math.min(3, 0.6 + e.speed * 1.5), pan);
    else if (e.kind === 'pin') SND.land('path', Math.max(4, e.speed * 4), pan);
    else if (e.kind === 'bounce' && e.speed > 0.8) { SND.land(e.surf, e.speed, pan); if (e.speed > 6 && view.burst) view.burst(e.surf === 'sand' ? 'sandland' : 'land', { x, y, z }); }
  }
  if (A.t <= A.tFly + 0.05) { A.trail.push({ x, y, z }); view.setTrail(A.trail); }
  // a director, not a chase cam: hold behind the ball at first, then glide to a spot beside the landing area,
  // always looking at the ball with a little lag; putts and chips just watch from behind
  view.shotCamera({ x, y, z }, A.start, A.f.land, A.tFly > 0 ? Math.min(1.2, A.t / A.tFly) : 1, A.end, A.t > A.tFly);
  if (A.t >= A.end) { G.anim = null; finishShot(A); }
}

function glassTouch(e, pan, rec) {
  if (!isGlass() || (rec && rec.seed !== G.game.seed)) return;
  const b = G.game.field.tiles[e.i], fresh = !e.spent && !e.keep;
  const text = !fresh ? '' : e.m ? '×' + e.m : e.ball ? '+1 ball' : e.v ? '+' + e.v : '';
  view.glassHit(e.i, fresh, text);
  if (b.sp !== 'boost') SND.glass(fresh ? (b.sp ? 6 : b.tier) : -1, pan);
}
function finishShot(A) {
  // kept for the replay button: the shot's own recorded path and its sounds, so a replay is exactly what happened
  const rec = { glass: isGlass() ? { seed: G.game.seed, turn: G.turn, before: G.game.state[G.turn].spent.slice() } : null, hole: G.hole, path: A.path, tFly: A.tFly || 0, end: A.end, evs: (A.evs || []).map(e => ({ ...e, done: false })), start: A.start, land: A.f && A.f.land || A.start, auto: !!A.auto };
  // the putts the game takes for you never replace the last real shot (Andrew, Dec 29: with auto putt "it's impossible
  // to save the replay of an approach shot"): its replay stays until the next real shot, through the score card
  if (!(A.auto && G.lastRec && G.lastRec.hole === G.hole && !G.lastRec.auto)) G.lastRec = rec;
  const H = G.H, r = A.r, shot = A.shot;
  let msg = '';
  let holed = r.result === 'holed' || shot.gimme;
  if (A.auto) holed = true;
  // a gimme: the tap-in counts, as in golf; it sounds like a pick-up, not the cup, and the ball is lifted
  if (shot.gimme && !A.auto) { G.strokes += 1; SND.land('path', 2.2, 0); setTimeout(() => { if (G && G.H && G.H.pin && G.phase !== 'ready') view.setBall(G.H.pin.x, G.H.height(G.H.pin.x, G.H.pin.d) - 0.3, -G.H.pin.d, false); }, 900); }
  else if (holed && !(r.events || []).some(e => e.kind === 'drop')) sound('cup');
  if (r.plugged && shot.notes) shot.notes.push('Plugged in the bunker');
  if (r.result === 'water' || r.result === 'lava') {
    G.strokes += 1; msg = r.result === 'lava' ? 'Lava rock: +1, dropped clear' : 'Water: +1, dropped on dry ground';
    G.ball = dropSpot(A); showDrop(G.ball);
  } else if (r.result === 'ob' || shot.out) {
    G.strokes += 1; msg = 'Out of bounds: +1, from the last spot';
    G.ball = { ...G.prev };
  } else if (!holed) {
    G.ball = { x: r.end.x, d: -r.end.z };
  }
  if (shot.treeHits) msg = (msg ? msg + '. ' : '') + 'Clipped a tree';
  // where each shot came to rest, kept with the card, so a posted round can leave ghosts for the next players
  // every real shot of the hole is kept with what a saved replay needs as it was then (the hole, the wind, the
  // club, who hit it), so the card can show it and it saves the same after the next hole has loaded
  if (G.mode === 'course' && !A.auto && rec.path && rec.path.length > 2) {
    const who = curPlayer().name;
    rec.meta = { ctx: replayContext(), title: replayTitle(rec, { ...shot, result: holed ? 'holed' : shot.result }), input: shotInput(shot), who };
    (G.holeRecs = G.holeRecs || []).push({ rec, who, sid: G.undo ? G.undo.sid : null });
  }
  if (G.undo) G.undo.pushed = G.mode === 'course' && !holed && !!G.ball;
  if (holed) G.undo = null;
  if (G.mode === 'course' && !holed && G.ball) { const P = curPlayer(); P.shots = P.shots || []; (P.shots[G.hole] = P.shots[G.hole] || []).push([Math.round(G.ball.x * 10) / 10, Math.round(G.ball.d * 10) / 10]); }
  if (G.mode === 'course') { if (holed) G.phase = 'holed'; saveRound(); }
  landingCallout(shot, r, holed, A);
  showResult(shot, msg, holed);
  hud();
  sendState();
  if (G.mode === 'short') { shortAfterShot(shot, r, holed, A); return; }
  if (G.mode === 'range') {
    G.rangeLog.unshift(shot); G.rangeLog = G.rangeLog.slice(0, 8);
    G.phase = 'result';
    const over = scoreRangeShot(shot, r);
    if (G.pg && G.lastRec && !(isPoker() && G.game.redo)) pgSend('pg-shot', { shot: pgPack(G.lastRec, G.game.state[0].shots[G.game.state[0].shots.length - 1] || 0) });
    hud();
    const gm0 = G.game;
    setTimeout(() => whenFree(() => {
      if (!G || G.mode !== 'range' || G.game !== gm0) return;   // (taken back with "Not a swing" meanwhile)
      if (over) { showRangeResults(); return; }
      const redo = isPoker() && G.game.redo; G.game.redo = false;
      if (G.game.kind !== 'free' && G.players.length > 1 && !redo) G.turn = nextRangeTurn();
      G.ball = { x: 0, d: 0 }; G.aim = 0; G.bend = 0; G.spin = 0; G.autoClub = !(G.game && PRACTICE_GAMES.includes(G.game.kind));
      if (isGlass()) view.setGlassSpent(G.game.state[G.turn].spent, glassHalf(G.game.state[G.turn]));
      if (G.game.kind === 'target' || G.game.kind === 'flags' || G.game.kind === 'poker') gameMarks();
      placeForShot(); view.snapCamera(); ready();
      if (G.game.kind !== 'free' && G.players.length > 1 && !redo) { banner(curPlayer().name + ' to hit', ''); setTimeout(hideBanner, 1600); }
    }), 2800);
    return;
  }
  // the others see the shot fly and where it came to rest (holed shots too: their tracer ends in the cup)
  if (G.match) matchSend('shot', { fl: flightFor(r, holed) });
  // holed from off the green (or finished there as a gimme): watch it again from by the hole first
  if (holed && !A.auto && !A.replayed && G.H.surface(A.start.x, -A.start.z) !== 'green' && S.holeReplay !== false) {
    // in an online match the others get the score now, not after the replay
    if (G.match) { curPlayer().scores[G.hole] = G.strokes; matchSend('hole', {}); G.match.sentEarly = G.hole; }
    { const g0 = G; G.phase = 'replay'; setTimeout(() => { if (!G || G !== g0 || G.phase !== 'replay') return; playHoleReplay(A, () => { if (G === g0 && G.phase === 'replay') { G.phase = 'holed'; holeOut(); } }); }, 1500); } return;
  }
  // (each delayed step checks it's still this round: quitting or starting another round meanwhile cancels it)
  const g0 = G;
  if (holed) { setTimeout(() => { if (G === g0 && G.phase === 'holed') holeOut(); }, 1400); G.phase = 'holed'; return; }
  const spec = holeSpecs[G.hole];
  const limit = G.format === 'stableford' ? spec.par + 2 : Math.max(10, spec.par + 5);
  if (G.strokes >= limit) { toast(G.format === 'stableford' ? 'No points left on this hole: picked up' : 'Picked up'); G.phase = 'holed'; setTimeout(() => { if (G === g0 && G.phase === 'holed') holeOut(true); }, 1500); return; }
  G.phase = 'result';
  setTimeout(() => {
    if (!G || G !== g0 || G.phase !== 'result') return;
    courseNext();
  }, 2300);
}
// on to the next shot on a course: the same player, or, taking turns, whoever is farthest from the hole now
function courseNext() {
  G.aim = 0; G.bend = 0; G.spin = 0; G.autoClub = true;
  if (G.style === 'turns' && G.pb && turnsMove()) return;
  placeForShot(); ready();
}
// ---- taking turns shot by shot ----
// each player's ball on this hole: where it lies, the shot before (for out of bounds), strokes, and whether they're done
function turnStash() { const q = G.pb && G.pb[G.turn]; if (!q) return; q.ball = { ...G.ball }; q.prev = G.prev ? { ...G.prev } : null; q.strokes = G.strokes; }
// who plays next: anyone still to tee off (in the honour's order), then the ball farthest from the hole; -1 when all are done
function turnsNext() {
  const pin = G.H.pin || { x: 0, d: 0 }, live = (G.order || G.players.map((_, i) => i)).filter(i => !G.pb[i].done);
  if (!live.length) return -1;
  const tee = live.filter(i => !(G.pb[i].strokes > 0));
  if (tee.length) return tee[0];
  let best = live[0], bd = -1;
  for (const i of live) { const b = G.pb[i].ball, d = Math.hypot(b.x - pin.x, b.d - pin.d); if (d > bd + 0.01) { bd = d; best = i; } }
  return best;
}
// in skins, a player who can no longer win or tie the hole stops there (counted as picked up, one more than they have)
function skinsOut() {
  if (G.format !== 'skins' || !G.pb) return;
  const fin = G.pb.map((q, i) => q.done && !q.out && !(G.players[i].picked && G.players[i].picked[G.hole]) ? G.players[i].scores[G.hole] : null).filter(v => v != null);
  if (!fin.length) return;
  const m = Math.min(...fin), out = [];
  G.pb.forEach((q, i) => {
    if (q.done || q.strokes < m) return;
    const P = G.players[i]; P.scores[G.hole] = q.strokes + 1; P.picked = P.picked || []; P.picked[G.hole] = true; q.done = true; q.out = true; out.push(P.name);
  });
  if (out.length) toast(`${out.join(' and ')} can't win or tie this hole now, so ${out.length > 1 ? 'they pick' : 'picks'} up`, 3200);
}
// the turn moves on, if it should: true when it did (to another player, or the hole is over for everyone)
function turnsMove() {
  turnStash(); skinsOut();
  const n = turnsNext();
  if (n < 0) { holeOverAll(); return true; }
  if (n === G.turn && !G.pb[n].done) return false;
  turnTo(n); return true;
}
function turnTo(n) {
  G.turn = n; const q = G.pb[n];
  G.ball = { ...q.ball }; G.prev = q.prev ? { ...q.prev } : null; G.strokes = q.strokes;
  G.aim = 0; G.bend = 0; G.spin = 0; G.autoClub = true; G.lastShot = null; G.done = false;
  hideResult();
  placeForShot(); view.snapCamera();
  const spec = holeSpecs[G.hole], dp = distToPin();
  banner(curPlayer().name + ' to play', q.strokes > 0 ? `${G.H.surface(G.ball.x, G.ball.d) === 'green' ? feet(dp) : yds(dp) + ' ' + U()} to the hole · ${q.strokes} so far` : `Hole ${spec._no} · Par ${spec.par}`);
  setTimeout(hideBanner, 2000);
  ready(); hud(); saveRound();
}
// everyone has finished the hole: the card (and the next hole)
function holeOverAll() {
  let final = G.hole === holeSpecs.length - 1;
  const msg = holeSummary();
  if (G.format === 'match') { const m = matchState(); if (m.decided) final = true; }
  if (msg) toast(msg, 4000);
  showCard(final);
}

function landingCallout(shot, r, holed, A) {
  if (G.mode === 'range') return;
  const H = G.H;
  if (r.result === 'lava') { callout('Into the lava rock', 'bad', 1200); return; }
  if (r.result === 'water') { const e = r.end || A.end || null, qs = e && H.ponds.some(w => w.quick && Math.hypot(e.x - w.x, -e.z - w.d) < w.rx + 1); callout(qs ? 'Swallowed by quicksand!' : 'Splash!', 'bad', 1200); return; }
  if (r.result === 'ob' || shot.out) { callout('Out of bounds', 'bad', 1200); return; }
  if (holed) {
    const tapIn = shot.gimme && !A.auto, pin = H.pin && { x: H.pin.x, y: H.height(H.pin.x, H.pin.d) + 0.2, z: -H.pin.d };
    if (tapIn) callout(`Good, ${feet(shot.gimmeFt || 0)} gimme`, 'good', 1500);
    else if (shot.putt || A.auto) { const d = shot.dist || 0; callout(shot.rolledIn ? 'It drops!' : d > 6 ? 'What a putt!' : 'In!', d > 6 || shot.rolledIn ? 'gold' : 'good', 1400); if (shot.rolledIn) SND.applause(false); }
    else { callout(G.strokes === 1 ? 'Hole in one!' : shot.rolledIn ? 'It drops!' : 'Holed it!', 'gold', 2000); SND.applause(true); if (pin) { view.burst('confetti', pin); setTimeout(() => view.burst('confetti', pin), 450); } }
    return;
  }
  if (shot.putt || !H.pin) return;
  const left = Math.hypot(G.ball.x - H.pin.x, G.ball.d - H.pin.d), on = H.surface(G.ball.x, G.ball.d) === 'green';
  const startOn = H.surface(A.start.x, -A.start.z) === 'green';
  if (startOn) return;
  if (left < 1.8) setTimeout(() => callout('Stiff!', 'gold', 1300), 150);
  else if (on && left < 5) setTimeout(() => callout('Close!', 'good', 1100), 150);
  else if (on) setTimeout(() => callout('On the green', 'good', 1000), 150);
  else if (shot.treeHits) setTimeout(() => callout('Timber!', 'bad', 1000), 150);
}
// only one thing on top at a time: anything that pops up by itself waits until the pause menu and screens are closed
// (a step put off until the screen is free belongs to the round that asked for it: after a quit, or a new round
// started meanwhile, it does nothing)
function whenFree(fn) { const g0 = G; const go = () => { if (!G || G !== g0) return; if (G.paused || current !== null) { setTimeout(go, 300); return; } fn(); }; go(); }
function holeOut(pickedUp) {
  const spec = holeSpecs[G.hole], P = curPlayer();
  P.scores[G.hole] = G.strokes;
  const diff = G.strokes - spec.par;
  P.picked = P.picked || []; P.picked[G.hole] = !!pickedUp;
  if (G.pb && G.pb[G.turn]) { G.pb[G.turn].done = true; G.pb[G.turn].strokes = G.strokes; }
  G.phase = 'holed'; saveRound();
  if (G.match) { if (G.match.sentEarly !== G.hole) matchSend('hole', {}); if (G.hole < holeSpecs.length - 1) matchStore(false); }
  hud();
  const name = pickedUp ? 'Picked up' : G.strokes === 1 ? 'Hole in one!' : ({ '-3': 'Albatross!', '-2': 'Eagle!', '-1': 'Birdie!', '0': 'Par', '1': 'Bogey', '2': 'Double bogey', '3': 'Triple bogey' })[diff] || ('+' + diff);
  let extra = '';
  if (G.format === 'stableford') { const pts = stbl(G.strokes, spec.par, pickedUp); extra = ` · ${pts} point${pts === 1 ? '' : 's'}`; }
  if (!pickedUp && diff <= -1) { SND.applause(diff <= -2 || G.strokes === 1); if (G.H.pin) view.burst('confetti', { x: G.H.pin.x, y: G.H.height(G.H.pin.x, G.H.pin.d) + 0.2, z: -G.H.pin.d }); }
  else if (!pickedUp && diff === 0 && G.strokes >= 3) SND.applause(false);
  banner(name, `${P.name}: ${pickedUp ? 'no score' : G.strokes + ' on a par ' + spec.par}${extra}`);
  setStatus('', '');
  G.phase = 'holed';
  setTimeout(() => whenFree(() => {
    hideBanner();
    if (G.style === 'turns' && G.pb) { if (!turnsMove()) holeOverAll(); return; }
    if (G.turn < G.players.length - 1) { G.turn++; startTurn(false); return; }
    holeOverAll();
  }), 2600);
}

function showCard(final) {
  G.phase = 'card';
  if (final) setTimeout(askUnsure, 1800);
  if (final) { G.finished = true; clearSaved(); } else saveRound();
  if (final && !G.cloudSaved) { G.cloudSaved = true; cloudRound(); }
  if (final && G.match && !G.match.sentDone) { G.match.sentDone = true; matchSend('done', {}); matchStore(true).then(() => matchCardHtml()).then(h => { const el = document.querySelector('#sc-body .match-box'); if (el && h) el.outerHTML = h; }); }
  const nH = holeSpecs.length;
  const pars = holeSpecs.map(h => h.par);
  let html = `<h2>${esc(course.name)}${final ? ': final card' : ''}</h2><div class="sc-scroll"><table class="card"><tr><th>Hole</th>${holeSpecs.map(h => `<th>${h._no}</th>`).join('')}<th>Total</th></tr>`;
  html += `<tr><th>Par</th>${pars.map(p => `<td>${p}</td>`).join('')}<td>${pars.reduce((a, b) => a + b, 0)}</td></tr>`;
  for (const P of G.players) {
    let tot = 0, parSoFar = 0;
    const cells = holeSpecs.map((h, i) => { const s = P.scores[i]; if (s == null) return '<td></td>'; tot += s; parSoFar += h.par; return `<td class="${s < h.par ? 'under' : s > h.par ? 'over' : ''}">${s}</td>`; }).join('');
    const tp = tot - parSoFar;
    html += `<tr><td class="name">${esc(P.name)}</td>${cells}<td><b>${tot || ''}</b>${tot ? kbStar(kbShots(P), P.takenBack || 0) : ''} ${tot ? `(${tp > 0 ? '+' + tp : tp === 0 ? 'E' : tp})` : ''}</td></tr>`;
    if (G.format === 'stableford') {
      let pt = 0;
      const pc = holeSpecs.map((h, i) => { const s = P.scores[i]; if (s == null) return '<td></td>'; const v = stbl(s, h.par, P.picked && P.picked[i]); pt += v; return `<td class="${v >= 3 ? 'under' : v === 0 ? 'over' : ''}">${v}</td>`; }).join('');
      html += `<tr class="sub"><td class="name">points</td>${pc}<td><b>${pt}</b> pts</td></tr>`;
    }
  }
  if (G.format === 'match') {
    const m = matchState();
    const nm = G.players.map(p => p.name);
    const cells = holeSpecs.map((h, i) => { const st = m.after[i]; if (st == null) return '<td></td>'; return `<td>${st === 0 ? 'AS' : esc(nm[st > 0 ? 0 : 1].slice(0, 1)) + Math.abs(st)}</td>`; }).join('');
    html += `<tr class="sub"><td class="name">match</td>${cells}<td><b>${esc(m.text)}</b></td></tr>`;
  }
  if (G.format === 'skins') {
    const k = skinsState();
    const cells = holeSpecs.map((h, i) => { const w = k.perHole[i]; if (w === undefined) return '<td></td>'; return `<td>${w >= 0 ? esc(G.players[w].name.slice(0, 1)) + (k.value[i] > 1 ? '×' + k.value[i] : '') : '·'}</td>`; }).join('');
    html += `<tr class="sub"><td class="name">skin</td>${cells}<td>${G.players.map((p, i) => esc(p.name.split(' ')[0]) + ' ' + k.won[i]).join(', ')}</td></tr>`;
  }
  html += '</table></div>';
  const cardRps = cardReplays();
  if (cardRps.length) html += `<div class="sc-rp">${cardRps.map((x, i) => `<button data-rp="${i}">${esc(x.label)}${i === cardRps.length - 1 ? ' (V)' : ''}</button>`).join('')}</div>`;
  if (final && G.match) html += `<div class="post-box match-box"><h3>Match ${G.match.setup.code}</h3><p class="small">Getting the others' scores...</p></div>`;
  if (final) html += boardPostHtml();
  if (G.format !== 'stroke') html = html.replace('</h2>', ` · ${FORMATS[G.format]}</h2>`);
  if (G.format === 'match' && matchState().decided) html += `<p class="lead">${esc(matchState().text)}</p>`;
  $('sc-body').innerHTML = html;
  document.querySelectorAll('#sc-body [data-rp]').forEach(b => b.onclick = () => cardReplay(cardRps[+b.dataset.rp].rec));
  // on a narrow screen the card scrolls sideways: bring the hole just played into view
  { const sc = document.querySelector('#sc-body .sc-scroll'), th = sc && sc.querySelectorAll('tr:first-child th')[Math.min(G.hole, nH - 1) + 1];
    if (sc && th && sc.scrollWidth > sc.clientWidth) sc.scrollLeft = Math.max(0, th.offsetLeft - sc.clientWidth * 0.6); }
  const nextLabel = final ? (G.match ? 'Back to the match' : 'Play again') : 'Next hole';
  $('sc-next').textContent = nextLabel; $('sc-next').dataset.base = nextLabel;
  // with the camera judging swings, the card moves on to the next hole by itself (a hand out to the side holds it)
  if (!final && handsFree()) startAuto(10, () => { if (!$('scorecard').classList.contains('hidden')) $('sc-next').click(); }, left => { $('sc-next').textContent = left ? `${nextLabel} in ${left}` : nextLabel; });
  $('sc-next').onclick = () => { stopAuto(); $('scorecard').classList.add('hidden'); if (final && G.match) { const m = G.match.setup; quit(); openLobby(m); } else if (final && G.challenge) { const ch = CH.challenge(0); quit(); if (ch) startChallenge(ch); else { show('scr-menu'); renderMenu(); } } else if (final) startRound(course, 'all'); else loadHole(G.hole + 1); };
  $('sc-menu').onclick = () => { stopAuto(); $('scorecard').classList.add('hidden'); quit(); };
  if (final) bindBoardPost();
  $('scorecard').classList.remove('hidden');
  sendState();
}

// ---------------- commands (keys and phone buttons) ----------------
function command(c) {
  if (!G) return;
  if (G.shotRP) { if (c === 'replay' || c === 'next') rpBack(); return; }   // during a shot replay, the phone's buttons only end it
  if (c === 'next') {
    if (!$('scorecard').classList.contains('hidden')) { $('sc-next').click(); return; }
    if (G.phase === 'intro') { view.skipFly(); return; }
    if (G.mode === 'short' && (G.phase === 'ready' || G.phase === 'result') && G.short.kind === 'free') { shortNext(); return; }
    if (G.phase === 'result' && G.mode !== 'range' && G.mode !== 'short') { courseNext(); return; }
    if (G.phase === 'ready' && G.game && G.game.kind === 'bag') { bagNextClub(true); return; }
    return;
  }
  if (c === 'replay') { replayAgain(); return; }
  if (G.phase !== 'ready') return;
  if (c === 'aimL' || c === 'aimR') { G.aim += (c === 'aimL' ? -1 : 1) * aimStep(c); placeForShot(); hud(); }
  if ((c === 'clubUp' || c === 'clubDown') && G.game && G.game.kind === 'bag') { toast('Club Distances goes through the bag in order. Press N to skip a club.'); return; }
  if ((c === 'clubUp' || c === 'clubDown') && isPoker()) { toast('Golf Poker is played with the 9 iron'); return; }
  if (c === 'clubUp' || c === 'clubDown') {
    const ids = CLUBS.map(x => x.id); let i = ids.indexOf(G.clubId);
    i = Math.max(0, Math.min(ids.length - 1, i + (c === 'clubUp' ? -1 : 1)));
    G.clubId = ids[i]; G.autoClub = false; placeForShot(); hud();
  }
  if (c === 'autoClub') { G.autoClub = true; placeForShot(); hud(); }
  if (c === 'spinCycle' && G.clubId !== 'P') { G.spin = G.spin === 1 ? -1 : (G.spin || 0) + 1; placeForShot(); hud(); }
  if ((c === 'spinUp' || c === 'spinDown') && G.clubId !== 'P') { G.spin = Math.max(-1, Math.min(1, (G.spin || 0) + (c === 'spinDown' ? 1 : -1))); placeForShot(); hud(); }
  if ((c === 'bendL' || c === 'bendR' || c === 'spinCycle') && shapeLocked() && S.input !== 'keyboard') { toast('The challenge is played without picked shapes or spin'); return; }
  if ((c === 'bendL' || c === 'bendR') && G.clubId !== 'P' && S.input !== 'keyboard') { bendStep(c === 'bendL' ? BEND_TAP : -BEND_TAP); }
  if (c === 'practice') { G.practice = !G.practice; if (G.practice) CALM.say('Practice swing: this one won\'t count', 'go'); else CALM.fresh(); sendState(); }
  if (c === 'mulligan' && G.challenge) { toast('No mulligans in the challenge'); return; }
  if (c === 'mulligan' && G.prev && G.mode === 'course') {
    { const n = curPlayer().name, p = profile(n); learnMulligan(p, performance.now() / 1000); S.profiles[n] = p; applyLimits(); }
    curPlayer().mull = true; { const sh = curPlayer().shots && curPlayer().shots[G.hole]; if (sh && sh.length) sh.pop(); } G.ball = { ...G.prev }; G.strokes = Math.max(0, G.strokes - 1); G.prev = null; hideResult(); G.aim = 0; G.bend = 0; G.spin = 0; G.autoClub = true; placeForShot(); toast('Mulligan: take it again'); hud();
  }
}

// ---------------- keyboard swing: power, then contact (two presses for a putt) ----------------
// Andrew's design (Dec 28): press Space (or tap Swing) to start and again to set the power as the bar fills. Then the
// power bar gives way to a contact bar that stays still, with a thin line sweeping back and forth across it, and the
// third press locks the contact on the same curl continuum as before:
//   the butter middle (|u| <= STRAIGHT): straight; only its pale centre (|u| <= PERFECT) is the perfect strike, with a
//            little extra distance when the pin is out of reach and, in reach, a 1 in 10 chance the ball finds the hole.
//   the blue sides: curl, small next to the middle and growing toward the ends. Left of the middle starts the ball left
//            and curls it back right, right of the middle the reverse (Andrew swapped them, Dec 28). Full power.
//   the light coral ends: a mishit, a slice on one end and a shank on the other, with less power. They sit right next
//            to the biggest curl, so a greedy press can run into them.
//   the jolt and thwack on any press that isn't a mishit.
// It's easy to hit it straight and harder to curl it.
// Both bars wait for the press as long as it takes (Andrew, Dec 28): the power keeps rising and falling and the line
// keeps sweeping until the press, both a little slower than at first, and the set power holds on screen for a moment
// (HOLD) before the contact bar takes its place; a press during that moment counts for nothing. Escape, or the Menu
// button, backs out of a swing with no stroke.
const M = { phase: 'off', t0: 0, power: 0, tc: 0 };
const POWER_TIME = 1.21, SWEEP = 1.09, HOLD = 0.5;
const CZ = { perfect: 0.075, straight: 0.27, curl: 0.80 };
// t: when the key or tap actually happened (the event's own time stamp), so a slow frame on a phone or a
// busy projector laptop can't turn a press in the middle into a late one
function meterPress(t) {
  if (!G || G.phase !== 'ready' || G.paused || current !== null) return;
  // looking around first: the press brings the camera back to the shot and does not start a swing
  if (view.look.on && M.phase === 'off') { lookBack(); return; }
  const now = (t != null && t > 0 && Math.abs(performance.now() - t) < 1000 ? t : performance.now()) / 1000;
  // (two presses closer than 70 ms are one press reported twice, as a touch screen can: no hand is that quick)
  if (M.lastPress && Math.abs(now - M.lastPress) < 0.07) return; M.lastPress = now;
  if (M.phase === 'off') { M.phase = 'power'; M.t0 = now; $('hud-meter').classList.remove('hidden', 'res-perfect', 'res-good', 'res-miss', 'idle', 'phase-contact'); $('hud-status').classList.add('hidden'); $('hud-touch').classList.add('meter-on'); drawMeter(); return; }
  // a putt is two presses (Andrew, Dec 25): start, then the power, and the ball rolls on that press
  if (M.phase === 'power' && G.clubId === 'P') { M.power = meterPowerAt(now); finishPutt(); return; }
  if (M.phase === 'power') { M.power = meterPowerAt(now); M.phase = 'hold'; M.tc = now + HOLD; $('hud-meter').classList.remove('over'); return; }
  if (M.phase === 'hold') { if (now < M.tc) return; startContact(); }   // (a press while the set power shows counts for nothing)
  if (M.phase === 'contact') finishMeter(contactAt(now));
}
// the set power has shown for its moment: the contact bar takes its place, the line starting at the right end
function startContact() { M.phase = 'contact'; layoutMeter(); $('hud-meter').classList.add('phase-contact'); $('hud-meter').classList.remove('over', 'phase-power'); }
// where the line is on the contact bar at a time: -1 the left end, +1 the right; it starts at the right end moving left
function contactAt(now) {
  const s = Math.max(0, now - M.tc) / SWEEP, n = Math.floor(s), f = s - n;
  return n % 2 === 0 ? 1 - 2 * f : -1 + 2 * f;
}
// the time at which the line is at u on pass n (0: the first, right to left; 1: back left to right), for tests
function contactTime(u, n = 0) { return M.tc + n * SWEEP + (n % 2 === 0 ? (1 - u) / 2 : (u + 1) / 2) * SWEEP; }
// The putter's fill is slower, and slowest at the bottom where the short putts sit: position = (u + u²) / 2 over
// PUTT_TIME, so it starts at a third of the speed it ends with (Andrew, Dec 24). The feet marks stay true because
// the marks are placed by position, not by time.
const PUTT_TIME = 2.3, PUTT_TOP = -0.5 + Math.sqrt(0.25 + 2.2);
function meterPowerAt(now) {
  // rises to 110%, falls back to empty and rises again, for as long as it waits for the press
  if (G && G.clubId === 'P') {
    const u = ((now - M.t0) / PUTT_TIME) % (2 * PUTT_TOP), f = v => 0.5 * v + 0.5 * v * v;
    return f(u <= PUTT_TOP ? u : 2 * PUTT_TOP - u);
  }
  const u = ((now - M.t0) / POWER_TIME) % 2.2;
  return u <= 1.1 ? u : 2.2 - u;
}
// a swing left unfinished (the power never set, or the contact never locked) is called off, not hit:
// the meter goes back to rest, the ball stays where it is, no stroke counts, and the club and aim stay (Andrew, Dec 24)
function cancelMeter(quiet) {
  if (M.phase === 'off') return;
  M.phase = 'off';
  $('hud-touch').classList.remove('meter-on');
  $('hud-meter').classList.remove('over', 'phase-power', 'phase-contact');
  if (!quiet) toast('No swing: take it again when you\'re ready');
  idleMeter();
}
function finishPutt() {
  M.phase = 'off'; M.perfect = false; M.grade = 'good';
  $('hud-touch').classList.remove('meter-on');
  const pw = Math.min(1.1, M.power), el = $('hud-meter');
  el.classList.remove('over', 'phase-power'); el.classList.add('res-good');
  $('meter-tip').textContent = `${Math.max(1, Math.round(pw * puttScale()))} ft`;
  setTimeout(() => { el.classList.remove('res-perfect', 'res-good', 'res-miss'); el.classList.add('hidden'); idleMeter(); }, 900);
  SND.whoosh(Math.min(0.4, pw * 0.4), 'P');
  swingThenShoot(() => keyboardSwing(pw, 0, 'good'), false);
}
// u: where the contact was locked, -1 (left end) .. +1 (right end)
function finishMeter(u) {
  M.phase = 'off'; M.u = u;
  $('hud-touch').classList.remove('meter-on');
  const a = Math.abs(u), side = u > 0 ? -1 : 1;   // +1 curves right on screen, -1 left: the right of the bar curves left
  let pw = Math.min(1.1, M.power), grade = 'perfect', shank = 0, curl = null; M.miss = null;
  if (a <= CZ.perfect) grade = 'perfect';
  else if (a <= CZ.straight) grade = 'straight';
  // on the blue the curl starts small by the middle and grows faster toward the end (Andrew, Dec 28): at most it swings
  // out about a ninth of the carry (15 m on a 150-yard shot) and lands back on the line
  else if (a <= CZ.curl) { grade = 'shape'; const t = (a - CZ.straight) / (CZ.curl - CZ.straight); curl = { Pf: -side * (0.004 + 0.104 * t * t) }; }
  else {
    // the coral ends: past the curl that goes the golfer's open way (the left end for a right-hander) a slice that heads
    // off that way and keeps going; past the other a shank off the hosel
    grade = 'miss'; const k = Math.min(1, (a - CZ.curl) / (1 - CZ.curl)), hand = handOf() === 'left' ? -1 : 1;
    const slice = (side > 0) === (hand > 0);
    if (slice) { M.miss = 'Slice'; curl = { Ef: hand * (0.24 + 0.12 * k) }; pw *= 0.86 - 0.2 * k; }
    else { M.miss = 'Shank'; shank = 24 + 12 * k; pw *= 0.7 - 0.15 * k; }
  }
  M.perfect = grade === 'perfect'; M.grade = grade;
  const el = $('hud-meter');
  layoutMeter(u);
  el.classList.add('res-' + (grade === 'miss' ? 'miss' : grade === 'perfect' ? 'perfect' : 'good'));
  $('meter-tip').textContent = grade === 'perfect' ? 'Perfect!' : grade === 'straight' ? 'Straight' : grade === 'shape' ? 'Curl' : M.miss;
  setTimeout(() => { el.classList.remove('res-perfect', 'res-good', 'res-miss', 'phase-contact'); el.classList.add('hidden'); idleMeter(); }, 900);
  if (grade !== 'miss' && SND.chime) SND.chime();
  SND.whoosh(pw, G ? G.clubId : '7i');
  swingThenShoot(() => keyboardSwing(pw, 0, grade, 0, 1, shank, curl), false);
}
// what a golfer reads on the green: uphill or down, and which way it breaks, from the slope at the ball
// the putter meter's full scale in feet: a round number comfortably past the putt, so short putts get fine control
function puttScale() {
  const ft = distToPin() / 0.3048;
  return [6, 10, 15, 20, 30, 40, 60, 80, 100, 150].find(v => v >= ft * 1.45) || 200;
}
// the meter's painted bars (js/meterpaint.js): painted once for each size and kind, then only the power fill and the
// line move, by transform. Positions on the bars: power 0 .. POWER_MAX across the inner part, contact -1 .. 1.
const POWER_MAX = 1.12;
function meterParts() {
  const el = $('hud-meter'), tr = el.querySelector('.track');
  if (!tr.querySelector('.pb-paper')) {
    tr.innerHTML = '<canvas class="pb-paper"></canvas><div class="pb-clip"><canvas class="pb-gold"></canvas></div><canvas class="pb-contact"></canvas><div class="ticks"></div><canvas class="mark"></canvas>';
  }
  return { el, tr, paper: tr.querySelector('.pb-paper'), clip: tr.querySelector('.pb-clip'), gold: tr.querySelector('.pb-gold'), contact: tr.querySelector('.pb-contact'), mark: tr.querySelector('.mark'), ticks: tr.querySelector('.ticks') };
}
// (re)paint the bars when the meter's size or the club kind changes; returns the inner part in CSS pixels
function paintMeter(P) {
  const w = P.tr.clientWidth, h = P.tr.clientHeight, putter = !!(G && G.clubId === 'P');
  if (!w || !h) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1), key = `${w}x${h}@${dpr}:${putter}`;
  const inr = MP.inner(Math.round(w * dpr), Math.round(h * dpr)), geo = { l: inr.l / dpr, r: inr.r / dpr, w, h };
  if (P.el.dataset.pk === key) return geo;
  P.el.dataset.pk = key;
  for (const c of [P.paper, P.gold, P.contact]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const full = 1 / POWER_MAX, marks = putter ? [{ at: full, strong: true }] : [0.25, 0.5, 0.75].map(v => ({ at: v / POWER_MAX })).concat([{ at: full, strong: true }]);
  MP.paintBar(P.paper, 'paper', { marks });
  MP.paintBar(P.gold, 'power', { full, marks });
  MP.paintBar(P.contact, 'contact', { zones: CZ, seed: 5 });
  const mh = Math.round(h * 1.5), mw = Math.max(8, Math.round(h * 0.42));
  P.mark.style.width = mw + 'px'; P.mark.style.height = mh + 'px'; P.mark.style.top = Math.round((h - mh) / 2) + 'px'; P.mark.style.marginLeft = -mw / 2 + 'px';
  P.mark.width = Math.round(mw * dpr); P.mark.height = Math.round(mh * dpr); MP.paintMark(P.mark);
  P.el.dataset.tk = '';
  return geo;
}
// pos: the line's place (power, or contact -1..1 in the contact phase; null hides it); fillTo: the power fill
function layoutMeter(pos, fillTo) {
  const P = meterParts(), geo = paintMeter(P);
  if (!geo) return;
  const contact = M.phase === 'contact' || P.el.classList.contains('phase-contact');
  const xPow = v => geo.l + (geo.r - geo.l) * Math.max(0, Math.min(POWER_MAX, v)) / POWER_MAX;
  const xCon = u => geo.l + (geo.r - geo.l) * (Math.max(-1, Math.min(1, u)) + 1) / 2;
  if (fillTo != null) {
    // the fill shows through a clip over the painted butter bar, scaled from the left with the bar scaled back the
    // other way inside it: two transforms, no new paint each frame, and the clip never leaves the bar
    const f = Math.max(0.002, xPow(fillTo) / geo.w);
    P.clip.style.transform = `scaleX(${f.toFixed(4)})`; P.gold.style.transform = `scaleX(${(1 / f).toFixed(4)})`;
  }
  if (pos != null) P.mark.style.transform = `translateX(${(contact ? xCon(pos) : xPow(pos)).toFixed(1)}px)`;
  const vis = pos == null ? 'hidden' : 'visible'; if (P.mark.style.visibility !== vis) P.mark.style.visibility = vis;
  // feet along the putter's bar
  const key = G && G.clubId === 'P' ? 'P' + puttScale() + ':' + geo.w : 'club';
  if (P.el.dataset.tk !== key) {
    P.el.dataset.tk = key;
    let html = '';
    if (G && G.clubId === 'P') {
      const sc = puttScale(), step = sc <= 10 ? 2 : sc <= 20 ? 5 : sc <= 40 ? 10 : sc <= 100 ? 20 : 50;
      for (let v = step; v <= sc * 1.1 + 0.01; v += step) html += `<i style="left:${xPow(v / sc).toFixed(1)}px"><b>${v}${v === step ? ' ft' : ''}</b></i>`;
    }
    P.ticks.innerHTML = html;
  }
}
// before the swing: the empty power bar waits on screen
function idleMeter() {
  const el = $('hud-meter');
  const show = G && G.phase === 'ready' && !G.paused && S.input === 'keyboard' && current === null && M.phase === 'off';
  if (!show) { if (M.phase === 'off' && !el.classList.contains('res-perfect') && !el.classList.contains('res-good') && !el.classList.contains('res-miss')) el.classList.add('hidden'); return; }
  el.classList.remove('hidden', 'res-perfect', 'res-good', 'res-miss', 'over', 'phase-power', 'phase-contact'); el.classList.add('idle');
  layoutMeter(null, 0);
  $('meter-tip').textContent = `${TOUCH ? 'Tap Swing' : 'Press Space'} to start`;
}
function drawMeter() {
  if (M.phase === 'off') return;
  // (window.__meterFreeze holds the meter that many seconds into its phase, for pictures and tests)
  const fz = window.__meterFreeze, now = fz != null && M.phase !== 'hold' ? (M.phase === 'contact' ? M.tc : M.t0) + fz : performance.now() / 1000;
  if (!G || G.phase !== 'ready') { cancelMeter(true); return; }
  if (M.phase === 'hold' && performance.now() / 1000 >= M.tc) startContact();
  const el = $('hud-meter'), how = TOUCH ? 'Tap Swing' : 'Press Space';
  el.classList.remove('idle');
  if (M.phase === 'hold') {
    // the set power stays on screen for a moment
    layoutMeter(M.power, M.power); el.classList.add('phase-power');
  } else if (M.phase === 'power') {
    const pos = meterPowerAt(now);
    layoutMeter(pos, pos);
    el.classList.toggle('over', pos > 1); el.classList.add('phase-power');
    $('meter-tip').textContent = `${how} to set the power${G && G.clubId === 'P' ? ' and putt' : ''}`;
  } else {
    layoutMeter(contactAt(now));
    el.classList.remove('phase-power');
    $('meter-tip').textContent = `${how}: butter is straight, blue curls, the ends mishit`;
  }
  requestAnimationFrame(drawMeter);
}
window.addEventListener('keydown', e => {
  if (!$('rpsave').classList.contains('hidden')) { if (e.key === 'Escape') closeRpSave(); return; }
  if (!$('bank').classList.contains('hidden')) { if (e.key === 'Escape') $('bank').classList.add('hidden'); return; }
  if (G && G.shotRP && current === null) {
    const k = e.key.toLowerCase(); e.preventDefault(); e.stopPropagation();
    if (k === ' ' || k === 'k') rpPause(); else if (k === 's') rpSlow(); else if (k === 'r' || k === 'a') rpAgain(); else if (k === 'escape' || k === 'v' || k === 'backspace' || k === 'enter') rpBack();
    return;
  }
  if (G && (e.key === 'v' || e.key === 'V') && G.phase === 'card' && !$('scorecard').classList.contains('hidden') && current === null) {
    const l = cardReplays(), pick = l.find(x => x.rec === G.lastRec) || l[l.length - 1]; if (pick) { e.preventDefault(); cardReplay(pick.rec); } return;
  }
  if (G && (e.key === 'v' || e.key === 'V') && canReplayShot() && current === null) { e.preventDefault(); startShotRP(); return; }
  if (!$('board').classList.contains('hidden')) { if (e.key === 'Escape') $('board').classList.add('hidden'); return; }
  if (current === 'scr-style') {
    const k = e.key, list = ['turns', 'skins', 'hole'];
    if (k === '1' || k === '2' || k === '3') { e.preventDefault(); pickStyle(list[+k - 1]); return; }
    if (k === 'Escape') { $('scr-style').querySelector('.back').click(); return; }
    return;
  }
  if (current !== null || !G) { if (e.key === 'Escape' && current === 'scr-settings') $('scr-settings').querySelector('.back').click(); return; }
  if (e.target && e.target.tagName === 'INPUT') return;
  // paused: P or Esc again carries on, as they paused it; the other game keys wait until then
  if (G.paused && !$('pause').classList.contains('hidden')) { if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { e.preventDefault(); resumeGame(); } return; }
  // U (or Backspace): "Not a swing", the last shot taken back
  if ((e.key === 'u' || e.key === 'U' || e.key === 'Backspace') && canTakeBack() && M.phase === 'off') { e.preventDefault(); notASwing(); return; }
  // I: "Missed my swing", whatever the camera thought was going on (not during the handoff)
  if ((e.key === 'i' || e.key === 'I') && S.input !== 'keyboard' && !G.handoff) { e.preventDefault(); missedSwing(); return; }
  const k = e.key;
  if (G.askingBall && (k === 'y' || k === 'Y' || k === 'n' || k === 'N')) { answerClubBall(k === 'y' || k === 'Y'); return; }
  if (k === ' ' && G.handoff) { e.preventDefault(); endHandoff(); return; }
  if (k === ' ') { e.preventDefault(); if (!e.repeat) meterPress(e.timeStamp); return; }
  if (M.phase !== 'off') { if (k === 'Escape') cancelMeter(); return; }
  // arrows aim; with Shift they bend the shot (left and right) or change the spin (up for topspin, down for backspin)
  if (e.shiftKey && k === 'ArrowLeft') command('bendL'); else if (e.shiftKey && k === 'ArrowRight') command('bendR');
  else if (e.shiftKey && k === 'ArrowUp') command('spinUp'); else if (e.shiftKey && k === 'ArrowDown') command('spinDown');
  else if (k === 'ArrowLeft') command('aimL'); else if (k === 'ArrowRight') command('aimR');
  else if (k === ',' || k === '<' || k === 'z' || k === 'Z') command('bendL'); else if (k === '.' || k === '>' || k === 'v' || k === 'V') command('bendR');
  else if (k === 'w' || k === 'W') command('spinUp'); else if (k === 's' || k === 'S') command('spinDown');
  else if (k === 'q' || k === 'Q' || k === '[' || k === 'PageUp' || k === 'ArrowUp') command('clubUp');
  else if (k === 'e' || k === 'E' || k === ']' || k === 'PageDown' || k === 'ArrowDown') command('clubDown');
  else if (k === 'a' || k === 'A') command('autoClub');
  else if (k === 'm' || k === 'M') command('mulligan');
  else if (k === 'o' || k === 'O') togglePop('pop-sound');
  else if (k === 'h' || k === 'H') { keysOpen = !keysOpen; hud(); }
  else if (k === 'Escape' && document.querySelector('.pop:not(.hidden)')) closePops();
  else if (k === 'x' || k === 'X') command('practice');
  else if (k === 'r' || k === 'R') command('replay');
  else if (k === 'n' || k === 'N' || k === 'Enter') command('next');
  else if (k === 'c' || k === 'C') { S.showCam = !S.showCam; save(); hud(); }
  else if (k === 'f' || k === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => { }); }
  else if (k === 'Escape' && view.look.on) lookBack();
  else if (k === 'Escape' || k === 'p' || k === 'P') pauseGame();
});
// ---------- looking around before a shot ----------
// Drag the view to move over the hole, pinch or scroll to zoom, twist two fingers (or right-drag) to turn.
// Nothing here aims, changes club or swings; "Back to shot", Space, Swing or Esc return to the shot.
function canLook() { return G && (G.phase === 'ready' || (G.phase === 'replay' && G.replay)) && !G.paused && current === null && M.phase === 'off'; }
function lookBack() { if (!view.look.on) return; view.look.end(); if (G && G.phase === 'ready') placeForShot(); lookUi(); }
function lookUi() {
  const on = view.look.on && G && G.phase === 'ready' && !G.shotRP;
  // with the Swing button on screen, it becomes the way back (it already brings the camera back when looking),
  // so no second button sits in the middle of a phone screen (Andrew, Dec 28)
  const sw = $('t-swing'), tr = $('hud-touch');
  const swingShown = !!(sw && sw.getClientRects().length && sw.getBoundingClientRect().width > 0 && getComputedStyle(sw).visibility !== 'hidden');
  sw.textContent = on && swingShown ? 'Return to shot' : 'Swing'; sw.classList.toggle('back', !!(on && swingShown));
  $('hud-lookback').classList.toggle('hidden', !on || swingShown); document.body.classList.toggle('looking', !!on);
}
{
  const cv = $('view'), pts = new Map(); let last = null, moved = 0;
  // a two-finger twist turns the view the same way as the fingers (TWIST sets the sense); da() is the change of angle
  // between two moves, kept within half a turn so a twist past straight left never jumps the other way
  const TWIST = window.__twist != null ? window.__twist : 1, da = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  const two = () => { const [a, b] = [...pts.values()]; return { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x) }; };
  cv.style.touchAction = 'none';
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => {
    if (!canLook()) return;
    view.look.orbit = !!(G.shotRP || G.replay);   // a replay's camera circles the ball; the aiming look moves over the ground
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY, btn: e.button, shift: e.shiftKey });
    try { cv.setPointerCapture(e.pointerId); } catch (_) { }
    last = pts.size === 2 ? two() : null; moved = 0;
  });
  cv.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p || !canLook()) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved < 6 && !view.look.on) return;      // a tap is not a look
    if (pts.size === 1) {
      if (p.btn === 2 || p.shift) view.look.turn(-dx * 0.006, dy * 0.004); else view.look.pan(dx, dy);
    } else if (pts.size === 2) {
      const n = two();
      if (last) { if (n.d > 10 && last.d > 10) view.look.zoom(last.d / n.d); view.look.turn(TWIST * da(n.ang, last.ang)); view.look.pan(n.mx - last.mx, n.my - last.my); }
      last = n;
    }
    lookUi();
  });
  const up = e => { pts.delete(e.pointerId); last = pts.size === 2 ? two() : null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => {
    if (!canLook()) return; e.preventDefault();
    if (!view.look.on) view.look.orbit = !!(G.shotRP || G.replay);
    // trackpad pinch arrives as a wheel with ctrl held; a mouse wheel or two-finger scroll zooms too
    view.look.zoom(Math.exp(e.deltaY * (e.ctrlKey ? 0.012 : 0.0015))); lookUi();
  }, { passive: false });
  $('hud-lookback').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); lookBack(); });
  $('ask-yes').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); answerClubBall(true); });
  $('ask-no').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); answerClubBall(false); });
}
// touch controls: only the Swing button swings; the club button opens the club list
const TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
$('t-swing').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); closeClubPick(); if (G && (G.phase === 'result' || G.phase === 'intro')) { command('next'); return; } meterPress(e.timeStamp); });
document.querySelectorAll('[data-t]').forEach(b => b.addEventListener('pointerdown', e => {
  e.preventDefault(); e.stopPropagation(); if (M.phase !== 'off') return;
  command(b.dataset.t);
  // the aim buttons repeat while held, faster the longer they're held
  if (b.dataset.t === 'aimL' || b.dataset.t === 'aimR') {
    const c = b.dataset.t; let timer = setTimeout(function rep() { if (M.phase === 'off' && G && G.phase === 'ready') command(c); timer = setTimeout(rep, 45); }, 320);
    const stop = () => { clearTimeout(timer); ['pointerup', 'pointerleave', 'pointercancel'].forEach(k => b.removeEventListener(k, stop)); };
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(k => b.addEventListener(k, stop));
  }
}));
$('t-club').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); toggleClubPick(); });
// spin on a touch screen: none, then backspin, then topspin
$('t-spin').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!G || G.phase !== 'ready' || G.clubId === 'P') return; G.spin = G.spin === 1 ? -1 : (G.spin || 0) + 1; placeForShot(); hud(); });
$('hud-club').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); toggleClubPick(); });
// on a phone the hole map is small; a tap makes it bigger, another tap small again
$('minimap').addEventListener('pointerdown', e => { if (!document.body.classList.contains('phone')) return; e.preventDefault(); e.stopPropagation(); $('minimap').classList.toggle('big'); miniCache = { key: '', can: null, view: null }; setTimeout(() => { drawMinimap(); layoutHud(); }, 30); });
function closeClubPick() { $('club-pick').classList.add('hidden'); }
const H_PIN = () => { try { return G && G.H && G.H.pin && (G.mode === 'course' || G.mode === 'short') ? 'to the pin ' + $('hud-dist').textContent.match(/\d[\d,.]* ?(yd|m|ft)/)[0] : ''; } catch (e) { return ''; } };
// tapping the dimmed screen closes a small panel (the real club question waits for its answer)
$('hud-scrim').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); closeClubPick(); closePops(); });
function toggleClubPick() {
  const el = $('club-pick');
  if (!el.classList.contains('hidden')) { closeClubPick(); return; }
  if (!G || G.phase !== 'ready' || M.phase !== 'off') return;
  if (G.game && (G.game.kind === 'bag' || G.game.kind === 'long' || G.game.kind === 'poker')) { toast(G.game.kind === 'bag' ? 'Club Distances goes through the bag in order' : G.game.kind === 'poker' ? 'Golf poker is played with the 9 iron' : 'Long drive is driver only'); return; }
  const tab = clubTable();
  el.innerHTML = `<div class="cp-h"><span>Pick a club${H_PIN() ? ' · ' + H_PIN() : ''}</span><button class="x" data-close aria-label="Close">&times;</button></div><button data-c="auto" class="${G.autoClub ? 'on' : ''}"><b>Auto</b><span>picks for the distance</span></button>` + CLUBS.map(c => { const t = tab.find(x => x.id === c.id); return `<button data-c="${c.id}" class="${!G.autoClub && G.clubId === c.id ? 'on' : ''}"><b>${c.name}</b><span>${c.id === 'P' ? 'on the green' : (t ? yds(t.carry) + ' ' + U() + ' carry' : '')}</span></button>`; }).join('');
  el.querySelector('[data-close]').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); closeClubPick(); });
  el.querySelectorAll('[data-c]').forEach(b => b.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    if (b.dataset.c === 'auto') G.autoClub = true; else { G.clubId = b.dataset.c; G.autoClub = false; }
    closeClubPick(); placeForShot(); hud();
  }));
  el.classList.remove('hidden');
}
document.addEventListener('pointerdown', e => { if (!e.target.closest('#club-pick') && !e.target.closest('#t-club') && !e.target.closest('#hud-club')) closeClubPick(); });

// the shot's shape for camera and touch play (G.bend): one scale from -1 to 1, a share of the biggest curl, + starts
// the ball left and curves it back right on screen (a fade for a right-hander). A tap on a button moves it a quarter;
// a hand held on the draw or fade spot moves it 5% at a time (Andrew, Dec 29: "holding a hand on fade should keep
// bumping the % by 5. Then holding 'draw' reduces fade by 5% until it's at 0, then begins adding draw").
const BEND_TAP = 0.25, BEND_HAND = 0.05;
// a camera swing's shape bends more than the keyboard's (about 16 yards of curl on a full 7 iron at 100%), as it is
// all the swing has; small shares curl a little
const BEND_CAM = 1.75;
// December's challenge plays exactly as it opened, when picked shapes and spin did nothing on camera swings
const shapeLocked = () => !!(G && G.challenge && CH.keepsOldWater(course && course.id));
// one step along the scale; true when it has just come to straight (the hand controls rest there a moment)
function bendStep(d) {
  const was = G.bend || 0; let v = Math.round((was + d) * 100) / 100;
  if (was && Math.sign(v) !== Math.sign(was)) v = 0;   // crossing straight stops at straight first
  v = Math.max(-1, Math.min(1, v)); G.bend = Math.abs(v) < 0.001 ? 0 : v;
  placeForShot(); hud();
  return !!was && !G.bend;
}
// a shape from the keyboard meter, sized from this shot's own flight. Pf: the ball starts out to one side and curls
// back at a steady rate, landing back on the line, with its widest swing Pf of the carry (+ = out to the right);
// Ef: a slice that keeps curling and lands Ef of the carry off the line. Three quick trial flights (straight, turned
// a little, pushed a little) say how this ball answers, and the start and the curl are solved from them; the ball is
// then given back what the curved path costs it in distance along the line.
function shapeCurl(shot, curl, start, h, env) {
  const E = { ...env, tree: null, gust: null }, ch = Math.cos(h), sh = Math.sin(h);
  const fl = (dir, a, sp) => flight({ speed: sp || shot.ballSpeed, launch: shot.launch, dir, back: shot.back, side: shot.side, curlA: a }, start, h, E);
  const N = 24, samp = f => { const P = f.pts, T = P[P.length - 1].t || 1, out = []; let j = 0;
    for (let i = 1; i <= N; i++) { const t = T * i / N; while (j < P.length - 2 && P[j + 1].t < t) j++; const q0 = P[j], q1 = P[j + 1] || q0, u = q1.t > q0.t ? Math.min(1, (t - q0.t) / (q1.t - q0.t)) : 0;
      out.push(((q0.x + (q1.x - q0.x) * u) - start.x) * ch + ((q0.z + (q1.z - q0.z) * u) - start.z) * sh); }
    return out; };
  const along = f => (f.land.x - start.x) * sh - (f.land.z - start.z) * ch;
  const f0 = fl(shot.dir, 0), y0 = samp(f0), carry0 = Math.max(10, along(f0));
  const D1 = 3, A1 = 2, y1 = samp(fl(shot.dir + D1, 0)), y2 = samp(fl(shot.dir, A1));
  const d1 = y1.map((v, i) => v - y0[i]), d2 = y2.map((v, i) => v - y0[i]);
  let dDir = 0, a = 0;
  // y = k*d1 + m*d2, landing L off the line: m = (L - k*d1(T))/d2(T); k (found by halving) sets the widest swing
  const solve = L => {
    const T1 = d1[N - 1], T2 = d2[N - 1] || 1, peak = k => { let pk = 0; for (let i = 0; i < N; i++) { const v = k * d1[i] + (L - k * T1) / T2 * d2[i]; if (Math.abs(v) > Math.abs(pk)) pk = v; } return pk; };
    const want = curl.Pf * carry0; let lo = 0, hi = Math.sign(want) * 40 * Math.sign(T1 - T2 * d1[N >> 1] / (d2[N >> 1] || 1) || 1);
    // the swing grows with k one way only: find the sign that heads toward the wanted side, then halve
    if (Math.sign(peak(hi)) !== Math.sign(want)) hi = -hi;
    for (let it = 0; it < 30; it++) { const mid = (lo + hi) / 2; if (Math.abs(peak(mid)) < Math.abs(want)) lo = mid; else hi = mid; }
    const k = (lo + hi) / 2; dDir = k * D1; a = (L - k * T1) / T2 * A1;
  };
  if (curl.Pf) {
    solve(0);
    // the ball runs on across the line on the ground, so land it short of the line by about that run: it comes
    // back to the line, and the kick off the first bounce takes it on a little past, the way it was curling
    const fr = fl(shot.dir + dDir, a); fr.kick = 0;
    const rr = fr.out ? null : bounceRoll(fr, E);
    if (rr && rr.result === 'stop') { const latE = (rr.end.x - start.x) * ch + (rr.end.z - start.z) * sh, latL = (fr.land.x - start.x) * ch + (fr.land.z - start.z) * sh;
      const run = latE - latL; if (Math.abs(run) > 0.5) solve(-run * 0.9); }
  } else if (curl.Ef) a = curl.Ef * carry0 / (d2[N - 1] || 1) * A1;
  shot.dir += dDir; shot.curlA = a;
  // the curved path is longer than the line: a little more ball speed keeps the carry along the line (at most 12%)
  if (curl.Pf) { const c1 = along(fl(shot.dir, a)); if (c1 > 1 && c1 < carry0) shot.ballSpeed *= Math.min(1.12, Math.pow(carry0 / c1, 0.85)); }
  const lefty = handOf() === 'left';
  if (curl.Ef) shot.label = 'Slice';
  else if (Math.abs(curl.Pf) >= 0.012) shot.label = bendName(-Math.sign(curl.Pf) * (Math.abs(curl.Pf) > 0.05 ? 2 : 1), lefty);
}

// where a clean keyboard swing would land with this club, power, aim and shape (wind included, trees not)
function simKb(p, real = false) {
  const prof = kbProf(profile(curPlayer().name)), club = clubById(G.clubId);
  const sw = { handSpeed: expectedClubSpeed(prof, club) * Math.min(p, 1.1) / (swingFactor(prof) * lever(prof, club)), full: p > 0.7, tempo: 3, backswing: 0.9, downswing: 0.3, rise: p * 3, handDip: 0, lift: 0, headLift: 0, sway: 0.15, handLead: 0, shOpen: 0.9, hipOpen: 0.6, pathDeg: null, early: 0.2, putt: false, keyboard: true, kb: { face: 0, path: 0, bend: bendDeg(G.bend), spin: G.spin || 0 } };
  const shot = makeShot(sw, club, prof, lie(), null);
  const b = G.ball, start = { x: b.x, y: G.H.height(b.x, b.d) + (lie() === 'tee' ? 0.03 : 0), z: -b.d };
  // the club chooser looks past trees (it judges distance); the preview flies the real ball: trees, props and the moose where it will be
  const f = flight({ speed: shot.ballSpeed, launch: shot.launch, dir: shot.dir, back: shot.back, side: shot.side }, start, heading(), real ? { ...G.env, t0: courseT } : { ...G.env, tree: null });
  return { f, start, carry: Math.hypot(f.land.x - start.x, f.land.z - start.z), shot };
}
// the preview is a full, clean swing with this club, aim and shape: choosing how much of it to use is yours
function predictShot() {
  if (!G) return null;
  if (G.clubId === 'P' || G.phase !== 'ready' || hardAim()) return null;
  if (S.input !== 'keyboard') return null;
  const sim = simKb(1, true), f = sim.f, env = { ...G.env, t0: courseT }, r = f.out ? null : bounceRoll(f, env);
  return { pts: f.pts, land: f.land, end: r ? r.end : f.land, carry: sim.carry, out: f.out, result: r && r.result, power: 1, treeHits: f.treeHits || 0 };
}
function showPreview() {
  const pr = predictShot();
  G.preview = pr;
  view.setPreview(pr || camArch());
}
// camera and touch play: the white arch for the shot's height over the blue ribbon (Andrew, Dec 30), from a clean
// full swing with this club; it shows how high, not where it lands, so it adds no help the aim guide doesn't give
function camArch() {
  if (!G || S.input === 'keyboard' || G.clubId === 'P' || G.phase !== 'ready' || hardAim() || !G.H) return null;
  const sim = simKb(1, false), pts = sim.f.pts, s0 = sim.start, carry = sim.carry || 1, hts = [];
  for (const p of pts) { const u = Math.hypot(p.x - s0.x, p.z - s0.z) / carry; if (u > 1.001) break; hts.push([u, Math.max(0, p.y - G.H.height(p.x, -p.z))]); }
  if (hts.length < 3) return null;
  hts.push([1, 0]);
  return { hts };
}

// p: power (0 to 1.1 of a full swing), e: timing error (- early, + late, 0 perfect)
function keyboardSwing(p, e = 0, grade = null, bendIn = null, startK = 1, shank = 0, curl = null) {
  if (!G || G.phase !== 'ready') return;
  const prof = kbProf(profile(curPlayer().name)), club = clubById(G.clubId);
  // swinging past full power makes timing harder
  const over = Math.max(0, p - 1);
  e = e * (1 + over * 4) + (over > 0 ? (Math.random() - 0.5) * over * 0.6 : 0);
  let handSpeed;
  // putts: the meter is marked in feet, the distance that power rolls on a flat green at today's green speed
  if (club.id === 'P') handSpeed = puttSpeed(Math.max(0.05, p) * puttScale() * 0.3048) / prof.puttFactor;
  else handSpeed = expectedClubSpeed(prof, club) * Math.min(p, 1.1) / (swingFactor(prof) * lever(prof, club));
  const late = Math.max(0, e - 0.6), early = Math.max(0, -e - 0.6);
  const sw = {
    handSpeed, full: p > 0.7, tempo: 3, backswing: 0.9, downswing: 0.3, rise: p * 3,
    handDip: early * 3 - late * 2.5, lift: late * 1.0, headLift: 0, sway: 0.15, handLead: e * 0.4,
    shOpen: 0.9, hipOpen: 0.6, pathDeg: null, early: 0.2, putt: club.id === 'P', kbPutt: club.id === 'P', keyboard: true, kbPerfect: grade ? grade === 'perfect' : e === 0, kbJolt: grade === 'perfect' || grade === 'shape' || grade === 'straight', kbGrade: grade || (e === 0 ? 'good' : 'miss'),
    // (the meter's last press sets the shape; the old draw and fade buttons are only for the camera now)
    kb: { face: e * 16, path: -e * 6, bend: bendIn != null ? bendIn : S.input === 'keyboard' ? 0 : bendDeg(G.bend), startK, shank, curl, spin: G.spin || 0 }
  };
  takeShot(sw, null);
}

// ---------------- wind ----------------
const WIND_LEVELS = { off: null, light: [0.6, 3.1], breezy: [3.1, 6.3], windy: [6.3, 9.8] };
// the ground and green speed for this round: the player's settings (or the locked ones), one step softer and
// slower in light rain
function applyConditions() {
  const ms = lockedSetup(), base = ms && ms.firm ? { firm: ms.firm, greens: ms.greens } : { firm: S.firm, greens: S.greens };
  setConditions(G && WX.isWet(G.cond) ? WX.wetConditions(base.firm, base.greens) : base);
}
// the conditions everyone shares: an online match's, or the challenge's
function lockedSetup() { return G ? (G.match ? G.match.setup : G.challenge ? G.challenge.setup : null) : null; }
// a setting as it counts for this round: the challenge locks the ones that change a score
const setting = k => G && G.challenge && k in CH.LOCK ? CH.LOCK[k] : S[k];
// how putts are played. Camera play putts by itself once the ball is on the green, unless the player has picked
// "I make the stroke" in Settings since this came in; keyboard play always putts by hand; the challenge is
// locked to making every putt
function puttMode() {
  if (G && G.challenge) return CH.LOCK.putting;
  if (S.input === 'keyboard') return 'swing';
  return S.puttingSet ? S.putting : 'auto';
}
const lockProf = p => G && G.challenge ? { ...p, assist: CH.LOCK.assist, gimme: CH.LOCK.gimme } : p;
function makeWind() {
  const ms = lockedSetup();
  if (ms) {
    // everyone in a match, or in the challenge, gets the same wind on each hole
    const lvl = WIND_LEVELS[ms.wind]; if (!lvl) return { speed: 0, dir: 0, base: 0, baseDir: 0 };
    const R = MATCH.rng(ms.seed * 7919 + (holeSpecs[G.hole] ? holeSpecs[G.hole]._no : 0)), k = course && (course.style === 'links' || course.style === 'coastal') ? 1.2 : 1;
    const sp = (lvl[0] + R() * (lvl[1] - lvl[0])) * k, dir = R() * Math.PI * 2;
    return { speed: sp, dir, base: sp, baseDir: dir };
  }
  const lvl = WIND_LEVELS[S.wind];
  const rangeCalm = G && G.mode === 'range' && (!G.game || G.game.kind === 'free' || G.game.kind === 'bag');
  if (!lvl || rangeCalm) return { speed: 0, dir: 0, base: 0, baseDir: 0 };
  const k = course && (course.style === 'links' || course.style === 'coastal') ? 1.2 : 1;
  const sp = (lvl[0] + Math.random() * (lvl[1] - lvl[0])) * k, dir = Math.random() * Math.PI * 2;
  return { speed: sp, dir, base: sp, baseDir: dir };
}
// a little gust from shot to shot
function gust() { const w = G && G.wind; if (!w || !w.base) return; const ms = lockedSetup(), R = ms ? MATCH.rng(ms.seed * 31 + G.hole * 1009 + G.strokes * 7 + 3) : Math.random; w.speed = w.base * (0.85 + R() * 0.3); w.dir = w.baseDir + (R() - 0.5) * 0.25; applyWind(); }
function applyWind() {
  const w = G.wind || { speed: 0, dir: 0 };
  G.env.wind = w.speed > 0.05 ? { x: w.speed * Math.sin(w.dir), z: -w.speed * Math.cos(w.dir) } : null;
  view.setWind(w.dir, w.speed);
}
// wind relative to a shot heading: tail + = helping, cross + = blowing left to right
function windRel(h) { const w = G.wind || { speed: 0, dir: 0 }; return { tail: w.speed * Math.cos(w.dir - h), cross: w.speed * Math.sin(w.dir - h) }; }
function windText(w) {
  const sp = S.units === 'yd' ? Math.round(w.speed * 2.237) + ' mph' : Math.round(w.speed * 3.6) + ' km/h';
  return sp;
}
function renderWind() {
  const el = $('hud-wind'); if (!el || !G) return;
  const w = G.wind;
  el.classList.remove('hidden');
  if (!w || w.speed < 0.3) { el.innerHTML = `<div class="cond"><span class="k">Wind</span><b>Off</b></div>`; return; }
  const a = w.dir - heading();
  el.innerHTML = `<div class="cond"><span class="k">Wind</span><b>${windText(w)}</b>${groundArrow(a, { cls: 'wind', len: Math.min(1, 0.55 + w.speed / 18) })}</div>`;
}
// an arrow lying on the ground, seen from behind the ball: 0 points straight away down the line (where you aim),
// +90 degrees to the right. tilt raises its tail, so a slope shows which way the ground falls and how steeply.
// A direction drawn as an arrow lying on a small round plate, seen from above and behind as you'd see the ground:
// the far edge of the plate (marked with a notch) is the way you're aiming. The arrow has a little thickness, a soft
// shadow and a light-to-bright face. For the green the arrow runs downhill with its tail lifted off the plate, more
// for a steeper slope (tilt 0 to 1), and its shadow shows the gap. ang: 0 = straight ahead, + = to the right.
let ARROW_N = 0;
function groundArrow(ang, { tilt = 0, cls = '', len = 1 } = {}) {
  const id = 'ga' + (++ARROW_N), sx = Math.sin(ang), cz = Math.cos(ang);
  const sE = 0.47, cE = 0.88, CX = 24, CY = 16, R = 15;
  const up = Math.min(1, Math.max(0, tilt)) * 5;                          // how high the tail stands
  const pr = (x, z, y) => [CX + x, CY - z * sE - y * cE];
  const plateY = () => 0;
  const f = v => v.toFixed(2);
  // the plate's rim and the aim notch at its far edge
  const rim = []; for (let k = 0; k < 48; k++) { const t = k / 48 * Math.PI * 2, x = Math.sin(t) * R, z = Math.cos(t) * R; const [u, v] = pr(x, z, plateY(x, z)); rim.push(f(u) + ',' + f(v)); }
  const [nx, ny] = pr(0, R - 0.5, plateY(0, R - 0.5)), [nx2, ny2] = pr(0, R - 3.2, plateY(0, R - 3.2));
  // the arrow: a slim shaft, a broad head and a swallow tail, in its own along/side units
  const L = 12 * len, T = -L * 0.92;
  const shape = [[T, -2.4], [L - 7.4, -2.4], [L - 8, -6.6], [L, 0], [L - 8, 6.6], [L - 7.4, 2.4], [T, 2.4], [T + 2.2, 0]];
  const hgt = a2 => up * (L - a2) / (L - T);                               // 0 at the tip, full at the tail
  // lift: height above the plate; sh: the shadow, lying flat and pushed away from the light by the arrow's height
  const pts = (lift, sh = false) => shape.map(([a2, s2]) => { const h = hgt(a2), x0 = a2 * sx + s2 * cz, z0 = a2 * cz - s2 * sx; const x = x0 + (sh ? 0.9 + h * 0.5 : 0), z = z0 - (sh ? 0.7 + h * 0.6 : 0); const [u, v] = pr(x, z, sh ? 0 : h + lift); return f(u) + ',' + f(v); }).join(' ');
  const [ta, tb] = pr(T * sx, T * cz, 0), [ha, hb] = pr(L * sx, L * cz, 0);
  return `<svg class="garrow ${cls}" viewBox="0 0 48 32" aria-hidden="true">
<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(ta)}" y1="${f(tb)}" x2="${f(ha)}" y2="${f(hb)}"><stop offset="0" class="g0"/><stop offset="1" class="g1"/></linearGradient>
<radialGradient id="${id}p" cx="0.5" cy="0.42" r="0.6"><stop offset="0" class="p0"/><stop offset="1" class="p1"/></radialGradient>
<filter id="${id}b" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="0.9"/></filter></defs>
<polygon class="pad" fill="url(#${id}p)" points="${rim.join(' ')}"/>
<line class="notch" x1="${f(nx)}" y1="${f(ny)}" x2="${f(nx2)}" y2="${f(ny2)}"/>
<polygon class="sh" filter="url(#${id}b)" points="${pts(0, true)}"/>
<polygon class="side" points="${pts(0.5)}"/>
<polygon class="ar" fill="url(#${id})" points="${pts(2.1)}"/></svg>`;
}
const FLAG_ICON = '<svg class="flagi" viewBox="0 0 16 22" aria-hidden="true"><path d="M3 21V2" /><path d="M3 2l10 4-10 4z" class="f"/></svg>';
// the green between the ball and the hole: which way it falls (relative to the line) and how steep, on average
function greenSlope() {
  if (!G || !G.H.pin) return null;
  return greenSlopeAt(G.env, G.ball, G.H.pin, heading());
}

// ---------------- range games ----------------
const LONG_HALF = 22;   // half the long drive grid width, in metres
const BAG_ORDER = ['D', '3W', '5W', '4H', '5i', '6i', '7i', '8i', '9i', 'PW', 'GW', 'SW'];
const BAG_SHOTS = 3;
const RANGE_GAMES = {
  free: { name: 'Driving Range', balls: 0, intro: () => 'Hit as many as you like. Change clubs with Q and E or the phone.' },
  ctp: { name: 'Closest to the Pin', balls: 5, intro: () => `5 balls each at a pin ${yds(G.game.pin.d)} ${U()} away. Closest finish wins.` },
  long: { name: 'Long Drive', balls: 6, intro: () => `6 drives each. The ball has to stop inside the white lines. Longest wins.` },
  target: { name: 'Target Points', balls: 10, intro: () => '10 balls each, moving through the targets. Land in the rings: 100, 50 or 20 points.' },
  flags: { name: 'Flag Stealing', balls: 6, intro: () => '6 balls each. Finish inside a flag\'s ring to claim it, and finish closer to steal it. Most flags wins.' },
  poker: { name: 'Golf Poker', balls: POKER.BALLS, intro: () => `${POKER.BALLS} balls each with the 9 iron. The table is dealt face up: aim at the card you want. The ball takes the card it comes down on, short of the cards is a do-over, and your best five cards make your hand.` },
  glass: { name: 'Glass Field', balls: GLASS.BALLS, intro: () => `${GLASS.BALLS} balls each. Land on the glass and skip across it: every block the ball touches scores, then goes dark and comes back over your next two shots (half lit after one). Pink blocks multiply what comes after them; aqua ones boost the ball on.` },
  bag: { name: 'Club Distances', balls: 0, intro: () => `${BAG_SHOTS} good shots with each club, driver to sand wedge. Press N to skip a club. Your numbers set the club picks after.` }
};
function newRangeGame(kind, opts = {}) {
  const gm = { kind, state: (opts.online ? [opts.online.nick] : playersList()).map(() => ({ shots: [], ci: 0, tries: 0, carries: [], spent: [], cards: [], balls: kind === 'glass' ? GLASS.BALLS : 0 })) };
  if (kind === 'glass' || kind === 'flags' || kind === 'poker') { gm.seed = opts.seed != null ? opts.seed : Math.floor(Math.random() * 1e6) + 5000; gm.week = !!opts.week; }
  if (kind === 'glass') gm.field = GLASS.makeField(gm.seed);
  if (kind === 'flags') { gm.flags = makeFlags(gm.seed); gm.claims = []; }
  if (kind === 'ctp') { const yd = 70 + Math.round(Math.random() * 22) * 5; gm.pin = { x: Math.round((Math.random() - 0.5) * 20), d: yd * YD }; }
  return gm;
}
function targetFor(gm) {
  const n = gm.state[G.turn].shots.length, t = RANGE.targets[n % RANGE.targets.length];
  return { x: t.side, d: t.yd * YD };
}
function ringsFor(d) { return [Math.max(2.2, 0.035 * d), Math.max(4.5, 0.075 * d), Math.max(7.5, 0.12 * d)]; }
function gameMarks(hot) {
  if (hot != null && TST.__pkLog) TST.__pkLog.push({ hot, phase: G.phase, card: POKER.cardName(POKER.cardOf(G.game.state[G.turn].table[hot])) });   // (tests)
  const gm = G.game, m = [];
  if (gm.kind === 'ctp') { const p = gm.pin; m.push({ kind: 'ring', x: p.x, d: p.d, r: 3, color: '#ffffff' }, { kind: 'ring', x: p.x, d: p.d, r: 6, color: '#ffe36b' }); }
  if (gm.kind === 'target') { const t = targetFor(gm), rr = ringsFor(t.d); m.push({ kind: 'ring', x: t.x, d: t.d, r: rr[0], color: '#e8322c' }, { kind: 'ring', x: t.x, d: t.d, r: rr[1], color: '#ffe36b' }, { kind: 'ring', x: t.x, d: t.d, r: rr[2], color: '#ffffff' }); }
  if (gm.kind === 'flags') {
    const H = flagHolders(gm);
    gm.flags.forEach((f, i) => { const c = H[i] ? whoColor(H[i].who) : '#ffffff'; m.push({ kind: 'ring', x: f.x, d: f.d, r: f.r, color: c }, { kind: 'flag', x: f.x, d: f.d, color: H[i] ? c : '#f4f1e8', scale: 2.2 }, { kind: 'label', x: f.x + (f.x > 0 ? f.r + 4 : -f.r - 4), d: f.d, text: String(yds(f.d)), color: c }); if (H[i]) m.push({ kind: 'disc', x: f.x, d: f.d, r: f.r, color: c, opacity: 0.32 }); });
  }
  if (gm.kind === 'poker') m.push(...pokerMarks(hot));
  if (gm.kind === 'long') {
    const d0 = 120 * YD, d1 = 360 * YD;
    m.push({ kind: 'line', pts: [[-LONG_HALF, d0], [-LONG_HALF, d1]] }, { kind: 'line', pts: [[LONG_HALF, d0], [LONG_HALF, d1]] });
    for (let yd = 150; yd <= 350; yd += 50) { const d = (S.units === 'yd' ? yd * YD : yd); m.push({ kind: 'line', pts: [[-LONG_HALF, d], [LONG_HALF, d]], color: '#ffe36b' }, { kind: 'label', x: LONG_HALF + 6, d, text: String(yd), color: '#ffe36b' }); }
  }
  view.setMarks(m);
}
const fmtNear = m => S.units === 'yd' ? (m < 9.1 ? (i => i < 12 ? `${i} in` : `${Math.floor(i / 12)} ft ${i % 12} in`)(Math.round(m * 39.37)) : `${Math.round(m / YD)} yd`) : (m < 9 ? m.toFixed(1) + ' m' : Math.round(m) + ' m');
// records the shot for the game; returns true when the game is over
// golf poker: the spot whose card a shot takes, where the ball first came down (after a wall, if it hit one), not
// where it rolled to (Andrew, Dec 30: "the card that switches should be the one the player got"); null if short
function pokerSpotOf(shot) {
  if (!isPoker() || !shot || !shot.land) return null;
  const st = G.game.state[G.turn], T = pokerTable(st), L = TST.__golfLandAt || { x: shot.land.x, d: shot.land.d };
  const at = POKER.spotAt(L.x, L.d, T); return at.short && !(shot.walled || TST.__golfWalled) ? null : at.slot;
}
function scoreRangeShot(shot, r) {
  const gm = G.game, st = gm.state[G.turn];
  if (gm.kind === 'free') return false;
  if (gm.kind === 'ctp') {
    const ok = r.result === 'stop' || r.result === 'holed';
    const d = r.result === 'holed' ? 0 : Math.hypot(shot.end.x - gm.pin.x, shot.end.d - gm.pin.d);
    st.shots.push(ok ? d : null);
    shot.gameLine = !ok ? 'No score' : d === 0 ? 'In the hole!' : fmtNear(d) + ' from the pin';
  } else if (gm.kind === 'long') {
    const ok = r.result === 'stop' && Math.abs(shot.end.x) <= LONG_HALF;
    st.shots.push(ok ? shot.end.d : null);
    shot.gameLine = ok ? `${yds(shot.end.d)} ${U()} in the grid` : 'Out of the grid';
  } else if (gm.kind === 'target') {
    const t = targetFor(gm), rr = ringsFor(t.d);
    const dl = Math.hypot(shot.land.x - t.x, shot.land.d - t.d);
    const pts = dl <= rr[0] ? 100 : dl <= rr[1] ? 50 : dl <= rr[2] ? 20 : 0;
    st.shots.push(pts);
    shot.gameLine = pts === 100 ? 'Bullseye: 100 points' : pts ? pts + ' points' : `Landed ${fmtNear(dl)} from the flag`;
  } else if (gm.kind === 'flags') {
    const who = curPlayer().name, out = flagShot(gm, who, { x: r.end.x, d: -r.end.z }, Date.now(), r.result === 'stop');
    st.shots.push(out.gain);
    shot.gameLine = out.line;
    if (out.stole) callout('Stolen!', 'good', 1500);
  } else if (gm.kind === 'poker') {
    // the card where the ball first came down (after a wall, if it hit one), not where it rolled; a ball short of the
    // cards that hit no wall is a do-over and doesn't use up a ball (tests may set the landing)
    const T = pokerTable(st), L = TST.__golfLandAt || { x: shot.land.x, d: shot.land.d }, walled = !!(shot.walled || TST.__golfWalled);
    const res = POKER.playBall(st, L, T, walled);
    gm.redo = false;
    if (res && res.redo) { gm.redo = true; shot.gameLine = 'Short of the cards: hit that one again'; callout('Do-over', '', 1500); }
    else if (res) {
      st.hot = res.card; st.shots.push(res.pts); st.hotSlot = res.slot;
      const nm = POKER.cardName(res.card);
      shot.gameLine = nm + ' · ' + POKER.handName(res.hand);
      callout(nm, res.pts >= 100 ? 'good' : '', 1700);
    } else { st.shots.push(0); shot.gameLine = 'No card there'; }
    // the ball has stopped: the card it came down on flips to the new one dealt there, lit for a moment
    gameMarks(res && !res.redo ? res.slot : null);
  } else if (gm.kind === 'glass') {
    const sc = r.glassScore || { pts: 0, balls: 0, list: [] };
    st.shots.push(sc.pts); st.balls += sc.balls;
    // a block comes back over this player's own next two shots (Andrew, Dec 29: "the tiles slowly come back after a
    // shot or two"): dark after the hit, half lit (still paying nothing) after the next, lit and paying again after
    // the second. A +1 ball block stays spent, so a game still ends.
    st.back = st.back || {};
    for (const k of Object.keys(st.back)) { const n = st.back[k] + 1; if (n >= GLASS.COME_BACK) { delete st.back[k]; st.spent = st.spent.filter(i => i !== +k); } else st.back[k] = n; }
    for (const h of sc.list) if (!h.spent && !h.keep && !st.spent.includes(h.i)) { st.spent.push(h.i); if (gm.field.tiles[h.i].sp !== 'ball') st.back[h.i] = 0; }
    shot.gameLine = !r.glass ? 'Missed the glass' : `${sc.pts} points${sc.mult > 1 ? ' (×' + sc.mult + ')' : ''}${sc.balls ? ' · +' + sc.balls + ' ball' : ''}`;
  } else if (gm.kind === 'bag') {
    const id = BAG_ORDER[st.ci];
    st.tries++;
    if (shot.strike === 'pure' && shot.carry > 5) st.carries.push(shot.carry);
    shot.gameLine = `${clubById(id).name}: ${st.carries.length} of ${BAG_SHOTS} good shots`;
    if (st.carries.length >= BAG_SHOTS || st.tries >= BAG_SHOTS + 3) bagNextClub(false);
  }
  return rangeOver();
}
const ballsFor = (gm, st) => gm.kind === 'glass' ? st.balls : RANGE_GAMES[gm.kind].balls;
function rangeOver() {
  const gm = G.game, n = RANGE_GAMES[gm.kind].balls;
  if (gm.kind === 'glass') return gm.state.every(st => st.shots.length >= st.balls);
  if (gm.kind === 'bag') return gm.state.every(st => st.ci >= BAG_ORDER.length);
  return gm.state.every(st => st.shots.length >= n);
}
// stores the club's median carry and moves on to the next club
function bagNextClub(skip) {
  const gm = G.game, st = gm.state[G.turn], id = BAG_ORDER[st.ci];
  if (st.carries.length) {
    const c = st.carries.slice().sort((a, b) => a - b), med = c[Math.floor(c.length / 2)];
    const p = profile(curPlayer().name); p.bag = p.bag || {}; p.bag[id] = { carry: med, n: c.length, at: Date.now() };
    S.profiles[curPlayer().name] = p; save();
    st.done = st.done || []; st.done.push({ id, carry: med, n: c.length });
  } else if (skip) { st.done = st.done || []; st.done.push({ id, carry: null, n: 0 }); }
  st.ci++; st.tries = 0; st.carries = [];
  if (skip) {
    if (rangeOver()) { showRangeResults(); return; }
    if (G.players.length > 1) G.turn = nextRangeTurn();
    placeForShot(); hud(); toast(st.ci < BAG_ORDER.length ? 'Next: ' + clubById(BAG_ORDER[st.ci]).name : 'Done');
  }
}
// the best hand in the room (-1 when nobody has a card, or the best is shared)
function pokerLeader(hs) {
  let best = -1, tie = false;
  hs.forEach((h, i) => { if (!h.cards.length) return; if (best < 0 || h.score > hs[best].score) { best = i; tie = false; } else if (h.score === hs[best].score) tie = true; });
  return tie ? -1 : best;
}
// on a player's last ball, with others in the room: one calm line on what they are chasing
function pokerChase(gm, hs, lead) {
  if (G.players.length < 2) return '';
  const st = gm.state[G.turn], n = ballsFor(gm, st);
  if (st.shots.length !== n - 1) return '';
  const best = hs.reduce((b, h, i) => i !== G.turn && h.cards.length && (b < 0 || h.score > hs[b].score) ? i : b, -1);
  if (best < 0 || hs[best].score < hs[G.turn].score) return '';
  const nm = POKER.handName(hs[best]).replace(/^[A-Z]/, c => c.toLowerCase());
  return hs[best].score === hs[G.turn].score ? `Beat ${nm} to win outright` : `Beat ${nm} to take the lead`;
}
function nextRangeTurn() {
  const gm = G.game, n = G.players.length;
  // golf poker in one room (Andrew, Dec 30: "turn based so there is pressure on final shots"): a ball each in turn,
  // and on the last ball the weakest hand goes first and the leader last; equal hands keep their usual order
  if (gm.kind === 'poker' && n > 1) {
    const N = ballsFor(gm, gm.state[0]);
    if (gm.state.every(st => st.shots.length >= N - 1)) {
      const left = gm.state.map((st, i) => ({ i, sc: POKER.bestHand(st.cards).score, done: st.shots.length >= N })).filter(x => !x.done);
      if (left.length) { left.sort((a, b) => a.sc - b.sc || a.i - b.i); return left[0].i; }
    }
  }
  for (let k = 1; k <= n; k++) {
    const i = (G.turn + k) % n, st = gm.state[i];
    if (gm.kind === 'bag' ? st.ci < BAG_ORDER.length : st.shots.length < ballsFor(gm, st)) return i;
  }
  return G.turn;
}
function bestOf(gm, st) {
  const v = st.shots.filter(x => x != null);
  if (!v.length) return null;
  if (gm.kind === 'ctp') return Math.min(...v);
  if (gm.kind === 'long') return Math.max(...v);
  if (gm.kind === 'target' || gm.kind === 'glass') return v.reduce((a, b) => a + b, 0);
  if (gm.kind === 'flags' || gm.kind === 'poker') return v.reduce((a, b) => a + b, 0);
  return null;
}
function bestText(gm, b) { if (b == null) return '-'; if (gm.kind === 'ctp') return fmtNear(b); if (gm.kind === 'long') return yds(b) + ' ' + U(); return b + ' pts'; }
function rangeHudLines() {
  const gm = G.game, st = gm.state[G.turn];
  if (gm.kind === 'bag') {
    const id = BAG_ORDER[st.ci];
    const done = (st.done || []).filter(x => x.carry).slice(-4).map(x => `${x.id} ${yds(x.carry)}`).join(' · ');
    return `${id ? clubById(id).name + ': ' + st.carries.length + ' of ' + BAG_SHOTS + ' good shots' : 'Done'}${done ? '<br>' + done + ' ' + U() : ''}`;
  }
  const n = ballsFor(gm, st);
  const lines = [`Ball ${Math.min(n, st.shots.length + 1)} of ${n}`];
  G.players.forEach((p, i) => lines.push(`${esc(p.name)}: ${gm.kind === 'target' || gm.kind === 'glass' ? 'total' : 'best'} ${bestText(gm, bestOf(gm, gm.state[i]))}`));
  if (gm.kind === 'poker') {
    lines.length = 1;
    const hs = G.players.map((p, i) => POKER.bestHand(gm.state[i].cards));
    const lead = G.players.length > 1 ? pokerLeader(hs) : -1;
    G.players.forEach((p, i) => { const h = hs[i]; lines.push(`<span class="${i === G.turn ? 'pk-up' : 'pk-other'}">${esc(p.name)}: ${POKER.handName(h)}${i === lead && i !== G.turn ? ' <span class="pk-beat">to beat</span>' : ''}</span>`); });
    const chase = pokerChase(gm, hs, lead); if (chase) lines.push(`<span class="pk-chase">${esc(chase)}</span>`);
    lines.push(...pgHudLines());
  } else if (gm.kind === 'flags') { lines.length = 1; flagStandings(gm).forEach(r => lines.push(`<span style="color:${whoColor(r.who)}">⚑</span> ${esc(r.who)}: ${r.flags} flag${r.flags === 1 ? '' : 's'}`)); }
  else lines.push(...pgHudLines());
  if (gm.kind === 'glass') lines.push(glassLegend());
  return lines.join('<br>');
}
function showRangeResults() {
  setTimeout(askUnsure, 1800);
  const gm = G.game, name = RANGE_GAMES[gm.kind].name;
  G.phase = 'card';
  let html = `<h2>${esc(name)}: Results</h2><div class="sc-scroll"><table class="card">`;
  if (gm.kind === 'bag') {
    html += `<tr><th>Club</th>${G.players.map(p => `<th>${esc(p.name)}</th>`).join('')}</tr>`;
    for (const id of BAG_ORDER) html += `<tr><td class="name">${clubById(id).name}</td>${G.players.map((p, i) => { const d = (gm.state[i].done || []).find(x => x.id === id); return `<td>${d && d.carry ? yds(d.carry) + ' ' + U() : '-'}</td>`; }).join('')}</tr>`;
    html += '</table></div><p class="small">These carries now set the club picks and the meter. You can clear them in Settings.</p>';
  } else if (gm.kind === 'poker') {
    const rows = G.players.map((p, i) => ({ who: p.name, cards: gm.state[i].cards, h: POKER.bestHand(gm.state[i].cards) })).sort((a, b) => b.h.score - a.h.score);
    html += `<tr><th>Player</th><th>Hand</th><th>Points</th></tr>` + rows.map(r => `<tr><td class="name">${esc(r.who)}</td><td class="pk-cards"><div class="pk-res-name">${POKER.handName(r.h)}</div>${pokerCardsHtml(r.cards, r.h.cards.length ? r.h.cards : null)}</td><td><b>${r.h.score.toLocaleString()}</b></td></tr>`).join('') + '</table></div>';
    if (rows.length > 1) html += `<p class="lead">${rows[0].h.score === rows[1].h.score ? 'A tie at the top' : esc(rows[0].who) + ' wins with ' + POKER.handName(rows[0].h).replace(/^[A-Z]/, c => c.toLowerCase())}</p>`;
    else html += `<p class="lead">${rows[0] ? POKER.handName(rows[0].h) + ': ' + rows[0].h.score + ' points' : ''}</p>`;
    if (G.pg) { const ps = Object.entries(G.pg.peers); if (ps.length) html += '<h3>Online</h3>' + ps.sort((a, b) => b[1].total - a[1].total).map(([n, p]) => `<div class="lp"><span><b>${esc(n)}</b></span><span>${p.total.toLocaleString()}${p.done ? '' : ' (still playing)'}</span></div>`).join(''); }
    if (gm.week) html += weekPostHtml(gm);
  } else if (gm.kind === 'flags') {
    const rows = flagStandings(gm);
    html += `<tr><th>Player</th><th>Flags</th><th>Points</th></tr>` + rows.map(r => `<tr><td class="name"><span style="color:${whoColor(r.who)}">⚑</span> ${esc(r.who)}</td><td><b>${r.flags}</b></td><td>${r.pts}</td></tr>`).join('') + '</table></div>';
    if (rows.length > 1) html += `<p class="lead">${rows[0].flags === rows[1].flags && rows[0].pts === rows[1].pts ? 'A tie at the top' : esc(rows[0].who) + ' wins'}</p>`;
    else html += `<p class="lead">${rows[0] ? rows[0].pts : 0} points from ${rows[0] ? rows[0].flags : 0} flags</p>`;
    if (gm.week) html += weekPostHtml(gm);
  } else {
    const n = gm.kind === 'glass' ? Math.max(...gm.state.map(st => st.shots.length)) : RANGE_GAMES[gm.kind].balls;
    html += `<tr><th>Player</th>${Array.from({ length: n }, (_, i) => `<th>${i + 1}</th>`).join('')}<th>${gm.kind === 'target' || gm.kind === 'glass' ? 'Total' : 'Best'}</th></tr>`;
    const order = G.players.map((p, i) => i).sort((a, b) => { const A = bestOf(gm, gm.state[a]), B = bestOf(gm, gm.state[b]); if (A == null) return 1; if (B == null) return -1; return gm.kind === 'ctp' ? A - B : B - A; });
    for (const i of order) {
      const st = gm.state[i];
      html += `<tr><td class="name">${esc(G.players[i].name)}</td>${st.shots.concat(Array(Math.max(0, n - st.shots.length)).fill('')).map(v => v === '' ? '<td></td>' : `<td>${v == null ? 'x' : gm.kind === 'ctp' ? fmtNear(v) : gm.kind === 'long' ? yds(v) : v}</td>`).join('')}<td><b>${bestText(gm, bestOf(gm, st))}</b></td></tr>`;
    }
    html += '</table></div>';
    if (G.players.length > 1) { const w = order[0], b = bestOf(gm, gm.state[w]), b2 = bestOf(gm, gm.state[order[1]]); if (b != null) html += `<p class="lead">${b2 != null && Math.abs(b - b2) < 1e-6 ? 'A tie at the top' : esc(G.players[w].name) + ' wins'}</p>`; }
    if (G.pg) { const ps = Object.entries(G.pg.peers); if (ps.length) html += '<h3>Online</h3>' + ps.sort((a, b) => b[1].total - a[1].total).map(([n, p]) => `<div class="lp"><span><b>${esc(n)}</b></span><span>${p.total.toLocaleString()}${p.done ? '' : ' (still playing)'}</span></div>`).join(''); }
    if (gm.week) html += weekPostHtml(gm);
  }
  // the last ball read wrongly ended the game: it can still be taken back from here (not once a score is posted)
  if (canTakeBack()) html += `<div class="sc-undo"><button id="sc-notswing">Not a Swing: Take Back the Last Ball (U)</button></div>`;
  $('sc-body').innerHTML = html;
  if ($('sc-notswing')) $('sc-notswing').onclick = () => notASwing();
  if (gm.week) weekPostHook(gm);
  if (G.pg) pgSend('pg-hi', {});
  $('sc-next').textContent = 'Play Again';
  $('sc-next').onclick = () => { $('scorecard').classList.add('hidden'); startRound(PRACTICE_GAMES.includes(gm.kind) ? courseForGame(gm.kind) : RANGE, 'all', gm.kind, 0, gm.week ? { week: true, seed: gm.seed } : null); };
  $('sc-menu').onclick = () => { $('scorecard').classList.add('hidden'); quit(); };
  $('scorecard').classList.remove('hidden');
  sendState();
}




// ---------------- short shots near the green, with the camera (Andrew, Dec 29) ----------------
// A small chip is hard to read from a camera, and a more sensitive camera would read shots by accident. So, within
// about 60 yards of the hole and off the green, a camera swing's power is taken as a share of the short shot that's
// left: a comfortable three-quarter swing carries to where the ball runs out to the hole, a full one goes somewhat
// past it, a soft one bumps it along. It eases in between 65 and 50 yards, so two spots side by side play alike.
// The power on screen is still the swing's own share (a three-quarter swing reads about 75%). Keyboard swings are
// unchanged; it has a setting; the December challenge keeps playing as it opened, the January one has it for all.
const NEAR_IN = 50 * YD, NEAR_OUT = 65 * YD;
function nearWeight() {
  if (!G || S.input === 'keyboard' || (G.mode !== 'course' && G.mode !== 'short') || !G.H || !G.H.pin || G.clubId === 'P') return 0;
  if (G.challenge ? G.challenge.ym === '2026-12' : S.nearGreen === false) return 0;
  if (lie() === 'green') return 0;
  const D = distToPin(); if (D >= NEAR_OUT) return 0;
  const u = Math.max(0, Math.min(1, (D - NEAR_IN) / (NEAR_OUT - NEAR_IN)));
  return 1 - u * u * (3 - 2 * u);
}
// a swing at share p of the player's own full swing with this club, from this lie: the shot, and how far it carries
function simReal(p, speedK = 1) {
  const prof = profile(curPlayer().name), club = clubById(G.clubId);
  const sw = { handSpeed: expectedClubSpeed(prof, club) * p / (swingFactor(prof) * lever(prof, club)), full: p > 0.7, tempo: 3, backswing: 0.9, downswing: 0.3, rise: p * 3, handDip: 0, lift: 0, headLift: 0, sway: 0.15, handLead: 0, shOpen: 0.9, hipOpen: 0.6, pathDeg: null, early: 0.2, putt: false, keyboard: true, kb: { face: 0, path: 0, bend: 0, spin: G.spin || 0 } };
  const shot = makeShot(sw, club, prof, lie(), null);
  const b = G.ball, start = { x: b.x, y: G.H.height(b.x, b.d) + 0.03, z: -b.d };
  const f = flight({ speed: shot.ballSpeed * speedK, launch: shot.launch, dir: 0, back: shot.back, side: 0 }, start, heading(), { ...G.env, tree: null, gust: null });
  return { carry: Math.hypot(f.land.x - start.x, f.land.z - start.z), shot };
}
// the ball speed factor for this spot (1: none): solved so that a three-quarter swing lands where it runs out to the
// hole (a chip from the fringe or the fairway runs out more than one from a bunker or long grass, which stops)
let nearCache = { key: '', k: 1 };
function nearFactor() {
  const w = nearWeight(); if (w <= 0) return 1;
  const key = `${G.hole}|${G.ball.x.toFixed(1)}|${G.ball.d.toFixed(1)}|${G.clubId}|${curPlayer().name}|${G.spin || 0}`;
  if (nearCache.key === key) return 1 - w * (1 - nearCache.k);
  const L = lie(), D = distToPin(), want = D * (L === 'sand' ? 0.93 : L === 'rough' || L === 'deep' || L === 'first' ? 0.88 : 0.8);
  let k = 1;
  const c75 = simReal(0.75).carry;
  if (c75 > want && c75 > 1) {
    // carry rises steadily with ball speed: halve the gap a few times
    let lo = 0.08, hi = 1;
    for (let it = 0; it < 9; it++) { const mid = (lo + hi) / 2; if (simReal(0.75, mid).carry > want) hi = mid; else lo = mid; }
    k = (lo + hi) / 2;
  }
  nearCache = { key, k };
  return 1 - w * (1 - k);
}
// how far a full swing carries from here, when it is cut down (shown beside the club's full length)
function nearFull() { const k = nearFactor(); if (k >= 0.995) return null; const key = nearCache.key + '|' + k.toFixed(3); if (nearCache.fkey !== key) { nearCache.fkey = key; nearCache.full = simReal(1, k).carry; } return nearCache.full; }

// ---------------- golf poker ----------------
// (Andrew, Dec 30: the second version.) A short game with the 9 iron on a giant felt card table, 35 square cards
// dealt face up from a deck shuffled by the game's seed, 25 yards out to a full 9 iron, and invisible walls at the sides
// and the back that bounce a ball back in. The rules are in poker.js. The table is sized from each player's own full
// 9 iron, taken once when they first play, so it stays put all game.
// the tee view stands higher, like looking down a table, so the far cards can be read
const POKER_CAM = { up: 8.5, back: 16, look: 0 };
function pokerTable(st) {
  if (!st.table) { const D = POKER.deal(G.game.seed); st.table = D.table; st.deck = D.deck; }
  if (!st.carry9) st.carry9 = Math.round(clubStill(POKER.CLUB) * 10) / 10;
  return POKER.tableOf(st.carry9);
}
// the walls, for the flight and the roll: added to the world's rocks while poker is on (whoever's turn it is)
function pokerWalls() {
  if (!G.env || G.env.pokerWalls) return;
  const rock0 = G.env.rock, in0 = G.env.inBounds;
  const T = () => pokerTable(G.game.state[G.turn]);
  G.env.rock = (x, y, z, t) => (isPoker() && POKER.wallAt(x, y, z, T())) || (rock0 ? rock0(x, y, z, t) : null);
  G.env.inBounds = (x, z) => { if (isPoker()) { const t = T(); if (Math.abs(x) < t.wallX + 2 && -z < t.wallD + 2) return true; } return in0 ? in0(x, z) : true; };
  G.env.pokerWalls = true;
}
// hot: a spot whose card is drawn lit (the card the ball came down on, then the new card dealt there)
function pokerMarks(hot) {
  if (G.H && G.H.teeCam !== POKER_CAM) G.H.teeCam = POKER_CAM;
  pokerWalls();
  const st = G.game.state[G.turn], T = pokerTable(st), m = [{ kind: 'felt', ...T, d0: -6, room: !!(course && course.cardRoom) }];   // (the felt runs under the tee)
  for (let i = 0; i < POKER.ON_TABLE; i++) {
    const id = st.table[i]; if (id == null) continue;
    const c = POKER.cardOf(id), cell = POKER.cellOf(i % POKER.COLS, Math.floor(i / POKER.COLS), T);
    m.push({ kind: 'card', ...cell, rank: POKER.RANKS[c.row], suit: c.lane, hot: i === hot });
  }
  return m;
}
// cards as text, each in its suit's ink; the ones in the best hand bold
function pokerCardsHtml(cards, best, slots = 0) {
  const same = (a, b) => a.lane === b.lane && a.row === b.row, inBest = c => best && best.some(b => same(b, c));
  // the hand's five in the order that reads it (Andrew, Dec 30: "sort after each shot to show the best hand, from left
  // to right"), then the spares, high to low
  const list = best ? best.concat(cards.filter(c => !inBest(c)).sort((a, b) => b.row - a.row || a.lane - b.lane)) : cards;
  const one = c => `<span class="pk ${POKER.RED[c.lane] ? 'red' : ''}${best ? (inBest(c) ? ' best' : ' spare') : ''}">${POKER.cardName(c)}</span>`;
  return '<span class="pk-row">' + list.map(one).join(' ') + Array.from({ length: Math.max(0, slots - list.length) }, () => ' <span class="pk empty"></span>').join('') + '</span>';
}
// golf poker in the bottom-left panel (Andrew, Dec 30): the hand of whoever is up, best hand from left to right, the
// spares dimmer and empty spots for the balls to come, with the hand's name over it. (The 9 iron is the only club.)
function pokerPanelHtml() {
  const gm = G.game, st = gm.state[G.turn], h = POKER.bestHand(st.cards), n = ballsFor(gm, st);
  return `<div class="pk-hand-name">${st.cards.length ? esc(POKER.handName(h)) : 'Seven balls, seven cards'}</div><div class="pk-hand">${pokerCardsHtml(st.cards, st.cards.length ? h.cards : null, n)}</div>`;
}
// a weekly board line for golf poker: the place, the name, the five cards of the hand and its name, and the points
function pokerBoardRow(r) {
  const h = r.hand;
  const cards = h && !h.old && h.cards ? pokerCardsHtml(h.cards, h.cards) : '';
  return `<div class="lp pk-lp"><span>${r.place}. <b>${esc(r.nickname)}</b> <span class="badge ${esc(r.input)}">${BOARD.BADGE[r.input] || ''}</span></span><span class="pk-lp-hand">${cards}<span>${esc(h ? (h.old ? h.name : POKER.handName(h)) : '')}</span><b>${(+r.points || +r.score).toLocaleString()}</b></span></div>`;
}

// ---------------- flag stealing ----------------
// Eight flags down the range, each with a ring. Finish inside a ring to claim that flag; finish closer than whoever
// holds it to steal it. Most flags at the end wins, closeness breaking ties. The closest ball always holds a flag, so
// the order shots arrive in never changes who holds it (online too: an exact tie goes to the earlier shot). Played
// alone, each flag you hold scores up to 100 by how close you are, and that is your score for the week's board.
function flagStandings(gm) {
  const H = flagHolders(gm), names = new Set([...G.players.map(p => p.name), ...gm.claims.map(c => c.who)]), rows = [];
  for (const who of names) { let flags = 0, pts = 0; H.forEach((h, i) => { if (h && h.who === who) { flags++; pts += flagPts(h.d, gm.flags[i].r); } }); rows.push({ who, flags, pts }); }
  return rows.sort((a, b) => b.flags - a.flags || b.pts - a.pts);
}
function flagShot(gm, who, end, t, stopped) {
  const before = ownBest(gm, who), H = flagHolders(gm);
  let line = 'No flag this time', stole = false, cl = [];
  if (stopped) gm.flags.forEach((f, i) => {
    const d = Math.hypot(end.x - f.x, end.d - f.d); if (d > f.r) return;
    cl.push([i, Math.round(d * 100) / 100]);
    const h = H[i], yd = yds(f.d) + ' ' + U();
    if (!h) line = `Claimed the ${yd} flag`;
    else if (h.who === who) line = d < h.d ? `Closer at the ${yd} flag` : `Not closer at the ${yd} flag`;
    else if (d < h.d) { line = `Stole the ${yd} flag from ${h.who}`; stole = true; }
    else line = `${h.who} is closer at the ${yd} flag`;
  });
  for (const [f, d] of cl) gm.claims.push({ f, d, who, t });
  gm.lastClaims = { who, t, cl };
  return { gain: ownBest(gm, who) - before, line, stole, cl };
}
function whoColor(who) {
  if (G && G.pg) return peerColor(who);
  const i = G ? G.players.findIndex(p => p.name === who) : -1;
  return i >= 0 ? ['#ff6b5a', '#4fb6ff', '#ffd23f', '#9b7bff', '#5ad17e', '#ff8fd0'][i % 6] : peerColor(who);
}

// ---------------- the practice games: their page, this week's field, and online with friends ----------------
// Online (Andrew, Dec 29): no turns. Everyone plays their own copy of the same field (the field and the winds come
// from the game code), at their own pace. Each shot is sent to the others; when a friend has hit, you watch their
// shot before your next one, but never more than one between your own: any others waiting fly at the same moment,
// as tracers. A waiting shot never cuts into a replay or a look round; it plays when you come back to your shot.
// the pictures on the practice cards (tests/menuthumbs.cjs); loading=lazy keeps them until their screen shows
for (const im of document.querySelectorAll('[data-thumb]')) if (MENU_THUMBS[im.dataset.thumb]) im.src = MENU_THUMBS[im.dataset.thumb];
const PG_INFO = { poker: { name: 'Golf Poker' }, flags: { name: 'Flag Stealing' }, glass: { name: 'Glass Field', what: 'Land on the glass and skip across it. Every block you touch scores, then comes back over your next two shots; pink blocks multiply what comes after them.' } };
let pgKind = 'glass', pgLobby = null;
const pgSeed = code => { let h = 2166136261; for (const ch of String(code)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return 20000 + ((h >>> 0) % 900000); };
function openPGame(kind) {
  pgKind = PG_INFO[kind] ? kind : 'glass';
  closePgLobby();
  $('pg-title').textContent = PG_INFO[pgKind].name;
  for (const im of document.querySelectorAll('[data-thumb-pg]')) { const src = (im.dataset.thumbPg === 'week' && MENU_THUMBS[pgKind + '-week']) || MENU_THUMBS[pgKind]; if (src) im.src = src; }
  $('pg-nick').value = meNick(); $('pg-msg').textContent = ''; $('pg-lobby').classList.add('hidden');
  show('scr-pgame');
  pgBoard();
}
async function pgBoard() {
  const el = $('pg-board'); el.innerHTML = '';
  try {
    const rows = await BOARD.practiceTop(pgKind, GLASS.weekSeed(), 5);
    el.innerHTML = rows.length ? `<h3>Weekly Challenge Leaders</h3>` + rows.map(r => pgKind === 'poker' ? pokerBoardRow(r) : `<div class="lp"><span>${r.place}. <b>${esc(r.nickname)}</b> <span class="badge ${esc(r.input)}">${BOARD.BADGE[r.input] || ''}</span></span><span>${(+r.score).toLocaleString()}</span></div>`).join('') : '<p class="small">No Weekly Challenge scores yet this week. Set the first one.</p>';
  } catch (e) { el.innerHTML = BOARD.boardState === 'missing' ? '<p class="small">The weekly leaderboard needs one script run on the server first.</p>' : ''; }
}
function pgNick() {
  const n = BOARD.cleanNick($('pg-nick').value);
  if (n.length < 2 || isDefaultName(n)) { $('pg-msg').textContent = 'Pick your own nickname first, 2 to 16 letters or numbers, so your friends know who you are.'; $('pg-nick').focus(); return null; }
  $('pg-nick').value = n; S.nick = n; save(); return n;
}
function pgStart(opts) { const k = pgKind; closePgLobby(); playVia(async () => { await camForPlay(); startRound(courseForGame(k), 'all', k, 0, opts); hud(); }, 'Practice · ' + PG_INFO[k].name); }
$('pg-play').onclick = () => pgStart(null);
$('pg-week').onclick = () => pgStart({ week: true, seed: GLASS.weekSeed() });
$('pg-new').onclick = () => { if (pgNick()) openPgLobby(MATCH.newMatchCode()); };
$('pg-join').onclick = () => { if (!pgNick()) return; const c = MATCH.cleanCode($('pg-code').value); if (c.length !== 5) { $('pg-msg').textContent = 'Game codes are 5 letters.'; return; } openPgLobby(c); };
for (const id of ['pg-nick', 'pg-code']) { $(id).addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') $(id === 'pg-code' ? 'pg-join' : 'pg-new').click(); }); $(id).addEventListener('keyup', e => e.stopPropagation()); }
function pgLink(code) { return location.origin + location.pathname + '?pg=' + pgKind + '&code=' + code; }
function openPgLobby(code) {
  closePgLobby();
  const nick = BOARD.cleanNick($('pg-nick').value) || meNick();
  pgLobby = { code, nick, peers: {}, room: null };
  const el = $('pg-lobby'), link = pgLink(code);
  el.innerHTML = `<div class="lobby-top"><div><b>${esc(PG_INFO[pgKind].name)}</b><span class="small">Send the code or the link. Everyone gets the same field and winds.</span></div><div class="code">${code}</div></div>
    <div class="row"><input id="pg-link" type="text" readonly value="${esc(link)}"><button id="pg-copy">Copy Link</button>${navigator.share ? '<button id="pg-share">Share</button>' : ''}</div>
    <div id="pg-players" class="lobby-players"></div>
    <div class="row"><button id="pg-go" class="primary big">Start</button></div>`;
  el.classList.remove('hidden');
  $('pg-copy').onclick = async () => { try { await navigator.clipboard.writeText(link); toast('Link copied'); } catch (e) { $('pg-link').select(); toast('Link copied'); } };
  if ($('pg-share')) $('pg-share').onclick = () => navigator.share({ title: 'Cozy Links ' + PG_INFO[pgKind].name, text: `Play the ${PG_INFO[pgKind].name.toLowerCase()} with me in Cozy Links. Game code ${code}`, url: link }).catch(() => { });
  $('pg-go').onclick = () => pgStart({ online: { code, nick }, seed: pgSeed(code) });
  pgLobby.room = openRoom(code, (ev, d) => {
    if (!pgLobby || !d || typeof d.nick !== 'string' || d.nick.length > 16 || d.nick.toLowerCase() === nick.toLowerCase()) return;
    if (ev === 'pg-hi' || ev === 'pg-shot') { pgLobby.peers[d.nick] = { n: +d.n || 0, total: +d.total || 0, at: Date.now(), done: !!d.done }; pgLobbyRender(); }
    if (ev === 'pg-hi' && d.ask) pgLobby.room.send('pg-hi', { nick, game: pgKind, lobby: true });
  }, st => { if (st === 'open' && pgLobby) pgLobby.room.send('pg-hi', { nick, game: pgKind, lobby: true, ask: true }); }, 'hlp-');
  pgLobbyRender();
}
function pgLobbyRender() {
  if (!pgLobby || !$('pg-players')) return;
  const ps = Object.entries(pgLobby.peers).filter(([n, p]) => Date.now() - p.at < 60000);
  $('pg-players').innerHTML = `<h3>Here Now</h3><div class="lp"><span><b>${esc(pgLobby.nick)}</b> (you)</span></div>` + ps.map(([n, p]) => `<div class="lp"><span><b>${esc(n)}</b> <span class="live">online</span></span><span>${p.n ? (p.done ? 'Finished · ' : 'Ball ' + (p.n + 1) + ' · ') + p.total.toLocaleString() : 'Ready'}</span></div>`).join('');
}
function closePgLobby() { if (pgLobby && pgLobby.room) { try { pgLobby.room.close(); } catch (e) { } } pgLobby = null; }
document.querySelectorAll('[data-pg]').forEach(b => b.onclick = () => openPGame(b.dataset.pg));

// in a game: the room, sending my shots, and watching theirs
function pgConnect() {
  const pg = G && G.pg; if (!pg) return;
  pg.room = openRoom(pg.code, (ev, d) => onPgMsg(ev, d), st => { pg.status = st; if (st === 'open') pgSend('pg-hi', { ask: true }); hud(); }, 'hlp-');
  clearInterval(pg.timer); pg.timer = setInterval(() => pgSend('pg-hi', {}), 20000);
}
function pgClose() { const pg = G && G.pg; if (!pg) return; clearInterval(pg.timer); try { pg.room && pg.room.close(); } catch (e) { } pg.room = null; }
function pgSend(ev, extra) {
  const pg = G && G.pg; if (!pg || !pg.room) return;
  const st = G.game.state[0];
  pg.room.send(ev, { nick: pg.nick, game: G.game.kind, n: st.shots.length, total: bestOf(G.game, st) || 0, balls: ballsFor(G.game, st), done: rangeOver(), ...extra });
}
const r2 = v => Math.round(v * 100) / 100;
// my shot, small enough to send: its path, its touches and where it started
function pgPack(rec, pts) {
  const P = rec.path, n = Math.min(140, P.length), path = [];
  for (let k = 0; k < n; k++) { const q = P[Math.round(k * (P.length - 1) / Math.max(1, n - 1))]; path.push([r2(q.x), r2(q.y), r2(q.z), r2(q.t || 0)]); }
  const evs = (rec.evs || []).filter(e => e.kind === 'glass' || e.kind === 'boost').slice(0, 48).map(e => [r2(e.at), e.i, e.v || 0, e.m || 0, e.ball ? 1 : 0, e.spent ? 1 : 0, e.kind === 'boost' ? 1 : e.keep ? 2 : 0]);
  const fc = isFlags() && G.game.lastClaims ? { t: G.game.lastClaims.t, cl: G.game.lastClaims.cl } : null;
  return { sid: G.undo && G.undo.sid || 0, fc, path, evs, tFly: r2(rec.tFly), end: r2(rec.end), start: [r2(rec.start.x), r2(rec.start.y), r2(rec.start.z)], land: [r2(rec.land.x), r2(rec.land.y), r2(rec.land.z)], sp: (rec.glass && rec.glass.before || []).slice(0, 700), pts };
}
const fin = (v, lo, hi) => typeof v === 'number' && isFinite(v) && v >= lo && v <= hi;
// a shot from someone else: checked through before it is shown
function pgUnpack(s) {
  if (!s || !Array.isArray(s.path) || s.path.length < 2 || s.path.length > 160) return null;
  const path = [];
  for (const q of s.path) { if (!Array.isArray(q) || !fin(q[0], -300, 300) || !fin(q[1], -20, 300) || !fin(q[2], -600, 50) || !fin(q[3], 0, 90)) return null; path.push({ x: q[0], y: q[1], z: q[2], t: q[3] }); }
  const N = G.game.field ? G.game.field.tiles.length : 0, evs = [];
  for (const e of (Array.isArray(s.evs) ? s.evs : []).slice(0, 48)) { if (!Array.isArray(e) || !fin(e[0], 0, 90) || !Number.isInteger(e[1]) || e[1] < 0 || e[1] >= N) return null; evs.push({ kind: e[6] === 1 ? 'boost' : 'glass', at: e[0], i: e[1], v: fin(e[2], 0, 50000) ? e[2] : 0, m: fin(e[3], 0, 12) ? e[3] : 0, ball: !!e[4], spent: !!e[5], keep: e[6] === 2 }); }
  const sp = (Array.isArray(s.sp) ? s.sp : []).filter(i => Number.isInteger(i) && i >= 0 && i < N).slice(0, 700);
  const v3 = a => Array.isArray(a) && fin(a[0], -300, 300) && fin(a[1], -20, 300) && fin(a[2], -600, 50) ? { x: a[0], y: a[1], z: a[2] } : null;
  const start = v3(s.start), land = v3(s.land); if (!start || !land || !fin(s.tFly, 0, 30) || !fin(s.end, 0, 90)) return null;
  let fc = null;
  if (isFlags() && s.fc && fin(s.fc.t, 1e12, 4e12) && Array.isArray(s.fc.cl)) {
    fc = { t: s.fc.t, cl: [] };
    for (const c of s.fc.cl.slice(0, 8)) { if (!Array.isArray(c) || !Number.isInteger(c[0]) || c[0] < 0 || c[0] >= G.game.flags.length || !fin(c[1], 0, G.game.flags[c[0]].r + 0.01)) return null; fc.cl.push([c[0], c[1]]); }
  }
  return { sid: fin(s.sid, 0, 4e12) ? s.sid : 0, fc, path, evs, sp, start, land, tFly: s.tFly, end: s.end, pts: fin(s.pts, 0, 50000) ? s.pts : 0 };
}
function onPgMsg(ev, d) {
  const pg = G && G.pg; if (!pg || !d || typeof d.nick !== 'string' || d.nick.length < 1 || d.nick.length > 16 || d.game !== G.game.kind) return;
  const nick = BOARD.cleanNick(d.nick); if (!nick || nick.toLowerCase() === pg.nick.toLowerCase()) return;
  pg.peers[nick] = { n: fin(d.n, 0, 20) ? d.n : 0, total: fin(d.total, 0, 500000) ? d.total : 0, balls: fin(d.balls, 0, 20) ? d.balls : 0, done: !!d.done, at: Date.now() };
  if (ev === 'pg-hi' && d.ask) pgSend('pg-hi', {});
  // a friend took a shot back ("Not a swing"): it leaves the shots waiting to be watched, and its flags go back
  if (ev === 'pg-undo' && fin(d.sid, 1, 4e12)) {
    pg.queue = pg.queue.filter(q => !(q.nick === nick && q.sid === d.sid));
    if (isFlags()) { const gm = G.game, n0 = gm.claims.length; gm.claims = gm.claims.filter(c => !(c.who === nick && c.sid === d.sid)); if (gm.claims.length !== n0) { gameMarks(); if (G.phase === 'card') showRangeResults(); } }
  }
  if (ev === 'pg-shot') {
    const s = pgUnpack(d.shot);
    if (s) {
      s.nick = nick; s.total = pg.peers[nick].total;
      // once my own balls are done there's nothing to wait for: their claims count at once
      if (rangeOver() || G.phase === 'card') { pgApply([s]); }
      else { pg.queue.push(s); if (pg.queue.length > 6) pgApply([pg.queue.shift()]); }
    }
  }
  hud();
}
// each frame: a friend's shot waiting, and me back at my own shot with nothing else going on: watch it
function pgTick() {
  const pg = G && G.pg; if (!pg || !pg.queue.length || pg.watching) return;
  const mine = G.game.state[0].shots.length;
  if (pg.watchedAt === mine || rangeOver()) return;
  if (G.phase !== 'ready' || G.paused || G.anim || G.shotRP || G.replay || view.look.on || current !== null || M.phase !== 'off') return;
  startWatch(pg.queue.splice(0));
}
// a friend's shot, once it has been seen: their flag claims go in (a steal of mine says so)
function pgApply(list) {
  if (!isFlags()) return;
  const gm = G.game, me = G.pg.nick, before = flagHolders(gm);
  for (const s of list) if (s.fc) for (const [f, d] of s.fc.cl) gm.claims.push({ f, d, who: s.nick, t: s.fc.t, sid: s.sid || 0 });
  const after = flagHolders(gm);
  const lost = before.map((h, i) => h && h.who === me && after[i] && after[i].who !== me ? i : -1).filter(i => i >= 0);
  if (lost.length) callout(`${after[lost[0]].who} stole your ${yds(gm.flags[lost[0]].d)} ${U()} flag`, 'bad', 2200);
  gameMarks(); hud();
  if (G.phase === 'card') showRangeResults();
}
function startWatch(list) {
  const pg = G.pg, P = list[0];
  pg.watchedAt = G.game.state[0].shots.length; pg.watching = true;
  G.phase = 'watch';
  if (tracker) tracker.setArmed(false);
  view.setAim(null, 0, 0, false); view.setPreview(null); view.setTrail([]);
  const evs = P.evs.map(e => ({ ...e, done: false }));
  const rec = { path: P.path, tFly: P.tFly, end: P.end, start: P.start, land: P.land, evs, fc: P.fc, glass: isGlass() ? { seed: G.game.seed, before: P.sp } : null };
  G.shotRP = { rec, t: 0, i: 0, speed: 1, paused: false, trail: [], evs, start: { ...P.start }, ended: false, watch: { nick: P.nick, sid: P.sid, pts: P.pts, total: P.total, others: list.slice(1) } };
  if (isGlass()) view.setGlassSpent(P.sp);
  for (const o of list.slice(1)) view.peerShot && view.peerShot(o.path.map(q => [q.x, q.y, q.z]), peerColor(o.nick));
  const more = list.slice(1).map(o => o.nick);
  banner(`${P.nick}'s shot`, more.length ? 'and ' + more.join(', ') : ''); setTimeout(hideBanner, 1600);
  rpButton(); hud();
}
function endWatch() {
  const R = G && G.shotRP; if (!R || !R.watch) return;
  const w = R.watch; G.shotRP = null; G.pg.watching = false;
  view.setTrail([]); if (isGlass()) view.setGlassSpent(G.game.state[0].spent, glassHalf(G.game.state[0]));
  pgApply([{ ...w, fc: R.rec.fc, nick: w.nick }, ...w.others]);
  toast(`${w.nick}: ${(+w.pts).toLocaleString()} points${w.others.length ? ' · ' + w.others.map(o => `${o.nick} ${(+o.pts).toLocaleString()}`).join(' · ') : ''}`, 3200);
  G.phase = 'ready'; placeForShot(); view.snapCamera(); ready();
}
function pgHudLines() {
  const pg = G && G.pg; if (!pg) return [];
  return Object.entries(pg.peers).filter(([n, p]) => Date.now() - p.at < 90000).slice(0, 5).map(([n, p]) => `<span style="color:${peerColor(n)}">●</span> ${esc(n)}: ${p.total.toLocaleString()}${p.done ? ' (done)' : ' (ball ' + Math.min(p.balls || 8, p.n + 1) + ')'}`);
}
// posting a weekly score from the results card: each player confirms the name it goes under
function weekPostHtml(gm) {
  return `<div class="pg-post"><h3>Weekly Challenge Leaderboard</h3>` + G.players.map((p, i) => `<div class="row"><input type="text" maxlength="16" data-pgn="${i}" value="${esc(isDefaultName(p.name) ? meNick() : BOARD.cleanNick(p.name))}" placeholder="Nickname"><button data-pgp="${i}">Post ${(bestOf(gm, gm.state[i]) || 0).toLocaleString()}</button></div>`).join('') + '<p class="small" id="pg-post-msg">Check the name your score goes under.</p><div id="pg-week-top"></div></div>';
}
function weekPostHook(gm) {
  const msg = $('pg-post-msg');
  document.querySelectorAll('[data-pgn]').forEach(i => { i.addEventListener('keydown', e => e.stopPropagation()); i.addEventListener('keyup', e => e.stopPropagation()); });
  document.querySelectorAll('[data-pgp]').forEach(b => b.onclick = async () => {
    const i = +b.dataset.pgp, inp = document.querySelector(`[data-pgn="${i}"]`), nick = BOARD.cleanNick(inp.value);
    if (nick.length < 2 || isDefaultName(nick)) { msg.textContent = 'Pick a nickname of 2 to 16 letters or numbers first.'; inp.focus(); return; }
    b.disabled = true; msg.textContent = 'Posting...';
    try {
      const st = gm.state[i], place = await BOARD.practicePost({ game: gm.kind, week: gm.seed, nickname: nick, input: matchInput(G.players[i]), level: LV.ORDER.includes(G.players[i].lvl) ? G.players[i].lvl : levelOfPlayer(G.players[i], 'game'), shots: gm.kind === 'poker' ? POKER.postShots(st.cards) : st.shots, hand: gm.kind === 'poker' ? POKER.bestHand(st.cards) : null, seconds: (Date.now() - G.startedAt) / 1000 });
      b.textContent = 'Posted'; msg.textContent = `${nick} is ${BOARD.ordinal(place)} in this week's Weekly Challenge.`; st.posted = true; G.undo = null; renderReads(); { const u = $('sc-notswing'); if (u) u.parentElement.remove(); }
      const rows = await BOARD.practiceTop(gm.kind, gm.seed, 10);
      $('pg-week-top').innerHTML = rows.map(r => gm.kind === 'poker' ? pokerBoardRow(r) : `<div class="lp"><span>${r.place}. <b>${esc(r.nickname)}</b></span><span>${(+r.score).toLocaleString()}</span></div>`).join('');
    } catch (e) { b.disabled = false; msg.textContent = BOARD.boardState === 'missing' ? 'The weekly leaderboard needs its script run on the server first (supabase/practice-games.sql).' : e.message; }
  });
}

// ---------------- scoring formats ----------------
// scoring formats: the rules are in formats.js
const stbl = F.stbl;
const matchState = () => F.matchState(G.players, holeSpecs);
const skinsState = () => F.skinsState(G.players, holeSpecs);
const holeSummary = () => F.holeSummary(G, holeSpecs);
const formatStanding = (P, tp, par) => F.formatStanding(G, holeSpecs, P, tp, par);

// ---------------- swing replay ----------------
// Plays the last swing in slow motion beside the course: the camera picture, the body lines and the hand path.
const RP = { clip: null, start: 0, playing: false, speed: 0.4, sw: null };
const RBONES = [[1, 2], [1, 3], [3, 5], [2, 4], [4, 6], [1, 7], [2, 8], [7, 8], [7, 9], [9, 11], [8, 10], [10, 12], [0, 1], [0, 2]];
function skeletonClip(c) { return { frames: c.frames.map(f => ({ t: +f.t.toFixed(3), lm: f.lm })), tStart: c.tStart, tTop: c.tTop, tImpact: c.tImpact, mirror: c.mirror, aspect: c.frames[0].img ? c.frames[0].img.width / c.frames[0].img.height : 16 / 9 }; }
function showReplay(clip, sw) {
  if (!clip || S.replay === false || !clip.frames || clip.frames.length < 5) return;
  RP.clip = clip; RP.sw = sw || RP.sw; RP.start = performance.now(); RP.playing = true;
  const c = $('hud-replay'); c.classList.remove('hidden');
  $('hud-cam').parentElement.classList.add('hidden');
  requestAnimationFrame(drawReplay);
}
function replayAgain() { if (RP.clip) showReplay(RP.clip); }
function drawReplay() {
  if (!RP.playing) return;
  const box = $('hud-replay'), c = box.querySelector('canvas'), clip = RP.clip, fr = clip.frames;
  const t0 = fr[0].t, t1 = fr[fr.length - 1].t;
  const el = (performance.now() - RP.start) / 1000;
  let t = t0 + el * RP.speed;
  const endHold = 1.4;
  if (t > t1) { if (el * RP.speed > (t1 - t0) + endHold * RP.speed) { RP.playing = false; box.classList.add('hidden'); if (G) hud(); return; } t = t1; }
  let i = 0; while (i < fr.length - 1 && fr[i + 1].t <= t) i++;
  const f = fr[i];
  const aspect = f.img ? f.img.width / f.img.height : clip.aspect || 16 / 9;
  const cw = Math.round((box.clientWidth || 320) * Math.min(2, window.devicePixelRatio || 1)), ch = Math.round(cw / aspect);
  if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
  const g = c.getContext('2d');
  g.save();
  if (clip.mirror) { g.translate(cw, 0); g.scale(-1, 1); }
  if (f.img) g.drawImage(f.img, 0, 0, cw, ch); else { g.fillStyle = '#0d2219'; g.fillRect(0, 0, cw, ch); }
  // hand path so far: blue going back, yellow coming down, white after impact
  g.lineWidth = Math.max(2, cw / 110); g.lineCap = 'round';
  for (let k = 1; k <= i; k++) {
    const a = fr[k - 1].lm, b = fr[k].lm; if (!a || !b) continue;
    const ha = [(a[5][0] + a[6][0]) / 2000, (a[5][1] + a[6][1]) / 2000], hb = [(b[5][0] + b[6][0]) / 2000, (b[5][1] + b[6][1]) / 2000];
    const tt = fr[k].t;
    g.strokeStyle = tt <= clip.tTop ? 'rgba(90,170,255,0.95)' : tt <= clip.tImpact ? 'rgba(255,222,89,0.95)' : 'rgba(255,255,255,0.8)';
    g.beginPath(); g.moveTo(ha[0] * cw, ha[1] * ch); g.lineTo(hb[0] * cw, hb[1] * ch); g.stroke();
  }
  if (f.lm) {
    g.strokeStyle = 'rgba(120,255,160,0.95)'; g.lineWidth = Math.max(2, cw / 150);
    for (const [a, b] of RBONES) { const p = f.lm[a], q = f.lm[b]; if (!p[2] || !q[2]) continue; g.beginPath(); g.moveTo(p[0] / 1000 * cw, p[1] / 1000 * ch); g.lineTo(q[0] / 1000 * cw, q[1] / 1000 * ch); g.stroke(); }
  }
  g.restore();
  // words and a timeline
  const phase = t < clip.tStart ? 'Address' : t < clip.tTop ? 'Backswing' : t < clip.tImpact ? 'Downswing' : 'Follow-through';
  const fs = Math.max(12, cw / 22);
  g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 0, cw, fs * 1.7);
  g.fillStyle = '#fff'; g.font = `bold ${fs}px sans-serif`; g.textBaseline = 'middle';
  g.fillText(phase, fs * 0.5, fs * 0.85);
  const tempo = (clip.tTop - clip.tStart) / Math.max(0.05, clip.tImpact - clip.tTop);
  g.textAlign = 'right'; g.font = `${fs * 0.8}px sans-serif`; g.fillText(`Tempo ${tempo.toFixed(1)} : 1 · slow motion`, cw - fs * 0.5, fs * 0.85); g.textAlign = 'left';
  if (Math.abs(t - clip.tImpact) < 0.05) { g.fillStyle = 'rgba(255,222,89,0.9)'; g.font = `900 ${fs * 1.6}px sans-serif`; g.textAlign = 'center'; g.fillText('IMPACT', cw / 2, ch * 0.5); g.textAlign = 'left'; }
  const bx = (v) => (v - t0) / (t1 - t0) * cw;
  g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, ch - fs * 0.5, cw, fs * 0.5);
  g.fillStyle = '#ffde59'; g.fillRect(0, ch - fs * 0.5, bx(t), fs * 0.5);
  g.fillStyle = '#fff'; for (const m of [clip.tTop, clip.tImpact]) g.fillRect(bx(m) - 1, ch - fs * 0.8, 3, fs * 0.8);
  requestAnimationFrame(drawReplay);
}

// ---------------- HUD ----------------
function hud() {
  if (!G) return;
  const spec = holeSpecs[G.hole], P = curPlayer();
  if (G.mode === 'range' && G.game.kind !== 'free') {
    const gm = G.game;
    $('hud-hole').textContent = RANGE_GAMES[gm.kind].name;
    $('hud-sub').innerHTML = rangeHudLines();
    $('hud-player').textContent = P.name + (G.players.length > 1 ? ' to hit' : '');
    // (on a phone the lines above are hidden: the ball count and score go on the player's line)
    if (gm.kind === 'flags') { const st = gm.state[G.turn], n = ballsFor(gm, st); $('hud-player').innerHTML = `${esc(P.name)}${G.players.length > 1 ? ' to hit' : ''}<span class="strk phone-only"> · Ball ${Math.min(n, st.shots.length + 1)} of ${n} · ${flagStandings(gm).map(r => `${esc(r.who)} ${r.flags}⚑`).join(' ')}</span>`; }
    if (gm.kind === 'poker') { const st = gm.state[G.turn], n = ballsFor(gm, st), h = POKER.bestHand(st.cards); $('hud-player').innerHTML = `${esc(P.name)}${G.players.length > 1 ? ' to hit' : ''}<span class="strk phone-only"> · Ball ${Math.min(n, st.shots.length + 1)} of ${n} · ${POKER.handName(h)}${(() => { const hs = G.players.map((q, i) => POKER.bestHand(gm.state[i].cards)), c = pokerChase(gm, hs, pokerLeader(hs)); return c ? '<br><span class="pk-chase">' + esc(c) + '</span>' : ''; })()}</span>`; }
    if (gm.kind === 'glass') { const st = gm.state[G.turn], n = ballsFor(gm, st); $('hud-player').innerHTML = `${esc(P.name)}<span class="strk phone-only"> · Ball ${Math.min(n, st.shots.length + 1)} of ${n} · ${bestOf(gm, st) || 0} pts</span>`; }
  } else if (G.mode === 'short') {
    const g = G.short, sp = g.spot;
    $('hud-hole').textContent = SHORT_GAMES[g.kind].name;
    $('hud-sub').innerHTML = (g.kind === 'free' ? '' : `Spot ${Math.min(g.n, g.i + 1)} of ${g.n} · `) + (sp ? SPOT_SAY[sp.kind] : '') + ` · Shot ${G.strokes + 1}` + (g.kind === 'updown' && g.state[G.turn].res.length ? `<br>Up and downs: ${g.state[G.turn].res.filter(v => v != null && v <= 2).length} of ${g.state[G.turn].res.length}` : '');
    $('hud-player').textContent = P.name + (G.players.length > 1 && g.kind !== 'free' ? ' to play' : '');
  } else if (G.mode === 'range') {
    $('hud-hole').textContent = 'Driving Range';
    $('hud-sub').innerHTML = G.rangeLog.length ? G.rangeLog.slice(0, 5).map(s => `${clubById(s.club).name}: ${yds(s.carry)} carry, ${s.label}`).join('<br>') : 'Swing away';
    $('hud-player').textContent = P.name;
  } else {
    $('hud-hole').innerHTML = `Hole ${spec._no} · Par ${spec.par} <span class="strk hole-strk">· This hole: ${G.strokes}</span>`;
    const tot = P.scores.reduce((a, s, i) => a + (s || 0), 0), par = P.scores.reduce((a, s, i) => a + (s != null ? holeSpecs[i].par : 0), 0);
    const tp = tot - par;
    $('hud-sub').textContent = `${course.name} · ${S.units === 'yd' ? spec.yd + ' yd' : Math.round(spec.yd * YD) + ' m'}`;
    // the round's total and the strokes taken on this hole, penalties included (Andrew, Dec 28)
    $('hud-player').innerHTML = `${esc(P.name)} · ${esc(formatStanding(P, tp, par))} <span class="strk">· Total: ${tot + G.strokes}</span>`;
  }
  { const hm = $('hud-match'), h = G.mode === 'course' ? matchHudHtml() : ''; hm.innerHTML = h; hm.classList.toggle('hidden', !h); }
  const club = clubById(G.clubId);
  // bottom left, little text (Andrew, Dec 25): the club and its full distance; the distance to the hole as one big
  // number (feet when putting); then short lines with arrows laid back on the ground for the wind and the green
  { const nf = club.id === 'P' ? null : nearFull(); $('hud-club').innerHTML = isPoker() ? pokerPanelHtml() : `${esc(club.name)}${club.id === 'P' ? '' : ` <span class="cn">${yds(clubStill(G.clubId))}</span>`}${nf ? ` <span class="nf">full swing here ${yds(nf)}</span>` : ''}`; $('hud-club').classList.toggle('poker', isPoker()); }
  const ls = lie();
  const lieName = { first: 'First cut', rough: 'Rough', native: 'Long grass', sand: 'Bunker', mud: 'Mud flats', fringe: 'Fringe', path: 'Path', ice: 'Ice', bounce: 'Bounce pad' }[ls] || '';
  const cond = [];
  const row = (k, v, extra = '') => `<div class="cond"><span class="k">${k}</span><b>${v}</b>${extra}</div>`;
  if (G.mode === 'range' && !goal()) $('hud-dist').innerHTML = '';
  else if (club.id === 'P') {
    const ft = Math.round(distToPin() * 3.281);
    $('hud-dist').innerHTML = `${FLAG_ICON}<span class="big">${ft}</span><span class="u">ft</span>`;
  } else {
    const D = distToPin(), carry = clubCarry(G.clubId);
    const plays = D * clubStill(G.clubId) / carry;
    $('hud-dist').innerHTML = `${FLAG_ICON}<span class="big">${yds(D)}</span><span class="u">${U()}</span>`;
    if (Math.abs(yds(plays) - yds(D)) >= 3) cond.push(row('Plays', `${yds(plays)} ${U()}`));
  }
  if (lieName && G.mode !== 'range') cond.push(row('Lie', lieName));
  const gs = greenSlope();
  if (gs && (club.id === 'P' || ls === 'green' || ls === 'fringe')) cond.push(row('Green', gs.pct < 0.4 ? 'Flat' : gs.pct.toFixed(1) + '%', gs.pct < 0.4 ? '' : groundArrow(gs.ang, { tilt: Math.min(1, gs.pct / 3), cls: 'green' })));
  if (G.aim && club.id !== 'P') cond.push(row('Aim', `${G.aim > 0 ? 'R' : 'L'} ${Math.abs(G.aim).toFixed(1)}°`));
  // what stance aiming reads, calmly: the turn as it follows, "square", or a word to settle (Andrew, Dec 29)
  if (club.id !== 'P' && stanceOn()) cond.push(row('Stance', G.stanceSay === 'settle' && !G.stance ? 'straight' : Math.abs(G.stance || 0) < 0.5 ? 'straight' : `${Math.abs(G.stance).toFixed(0)}° ${G.stance > 0 ? 'right' : 'left'}`));
  const pr = G.preview;
  if (pr && S.input === 'keyboard' && club.id !== 'P') {
    const sh = bendName(Math.sign(G.bend || 0) * (Math.abs(G.bend || 0) > 0.6 ? 2 : 1), handOf() === 'left') + (G.spin ? (G.spin > 0 ? ' · back spin' : ' · top spin') : '');
    if (G.bend || G.spin) cond.push(row('Shape', sh));
    if (pr.out || pr.result === 'water') cond.push(row('Full swing', pr.out ? 'Out of bounds' : 'In the water').replace('class="cond"', 'class="cond warn"'));
  }
  // the camera and touch shape, as a share of the biggest curl (the hand controls step it 5% at a time)
  if (club.id !== 'P' && G.bend && S.input !== 'keyboard') cond.push(row('Shape', bendLabel(G.bend, handOf() === 'left')));
  $('hud-cond').innerHTML = cond.join('');
  renderWind();
  idleMeter();
  const showTouch = S.input === 'keyboard' || (TOUCH && S.device === 'solo');
  $('hud-touch').classList.toggle('hidden', !showTouch);
  $('t-swing').classList.toggle('hidden', S.input !== 'keyboard');
  document.querySelectorAll('.t-bend').forEach(b => b.classList.toggle('hidden', S.input !== 'keyboard' || club.id === 'P'));
  $('t-club').textContent = club.name + (G.autoClub && G.mode !== 'range' ? ' (auto)' : '');
  $('t-club').classList.toggle('hidden', isPoker());   // (golf poker is played with the 9 iron alone: no club button)
  // the spin button shows the choice at a glance, like the club button (Andrew, Dec 28: it only said Spin, and he thought
  // spin had gone): a ball with the spin's arrow, and None, Backspin or Topspin under the word Spin
  { const sp = G.spin > 0 ? 'back' : G.spin < 0 ? 'top' : 'none', b = $('t-spin');
    if (b.dataset.sp !== sp) { b.dataset.sp = sp; b.innerHTML = `<svg class="spin-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.2" fill="currentColor" opacity="0.9"/>${sp === 'none' ? '' : `<path d="M${sp === 'back' ? '5 6.5 A9 9 0 0 0 5 17.5' : '19 6.5 A9 9 0 0 1 19 17.5'}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="${sp === 'back' ? 'M3 15.2 L5 17.8 L7.8 16.4' : 'M21 15.2 L19 17.8 L16.2 16.4'}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`}</svg><span class="sl"><i>Spin</i><b>${sp === 'none' ? 'None' : sp === 'back' ? 'Backspin' : 'Topspin'}</b></span>`; b.setAttribute('aria-label', 'Spin: ' + (sp === 'none' ? 'none' : sp + 'spin')); } }
  $('t-spin').classList.toggle('on', !!G.spin); $('t-spin').classList.toggle('hidden', G.clubId === 'P');
  document.querySelectorAll('#hud-touch .t-bend').forEach(b => b.classList.toggle('hidden', G.clubId === 'P'));
  $('hud-keys').classList.toggle('hidden', TOUCH);
  $('hud-cam').parentElement.style.bottom = $('hud-replay').style.bottom = showTouch ? 'calc(3vh + 104px)' : '';
  { const st = $('hud-status').style; if (showTouch) { st.bottom = 'calc(3vh + 104px)'; st.left = 'auto'; st.right = '2vw'; st.transform = 'none'; } else { st.bottom = st.left = st.right = st.transform = ''; } } $('hud-meter').style.bottom = showTouch ? 'calc(6vh + 110px)' : '';
  $('hud-cam').parentElement.classList.toggle('hidden', RP.playing || !(S.showCam && tracker && trackerStarted && S.device === 'solo' && S.input !== 'keyboard'));
  document.querySelectorAll('.t-bend').forEach(b => b.classList.toggle('kb-off', S.input === 'keyboard'));
  $('hud-keys').textContent = S.input === 'keyboard' || S.device === 'screen' ? (G && G.clubId === 'P' ? 'Space: start, power (a putt rolls on the second press)' : (S.input === 'keyboard' ? 'Space: start, power, then contact: butter straight, blue curls, ends mishit' : 'Space: start, power, line')) + ' · drag to look ahead · arrows aim' + (S.input === 'keyboard' ? '' : ' · Shift+left/right draw or fade') + ' · W/S spin · up/down club · A auto club · M mulligan · N next · O sound · P pause' : 'Arrows aim · Q/E club · X practice swing · R replay · M mulligan · N next · C camera · O sound · Space keyboard swing';
  // the practice games: only the keys that do something there (no auto club, mulligan or next spot)
  if (G && G.mode === 'range' && G.game && PRACTICE_GAMES.includes(G.game.kind)) $('hud-keys').textContent = (S.input === 'keyboard' ? 'Space: start, power, then contact' : 'Space: keyboard swing') + ' · drag to look · arrows aim · up/down club · W/S spin · R replay · P pause';
  if (S.input !== 'keyboard') $('hud-keys').textContent += ' · U not a swing · I missed my swing';
  if ((+S.keysShots || 0) >= 20 && !keysOpen) $('hud-keys').textContent = 'H Keys';
  else if (keysOpen) $('hud-keys').textContent += ' · H hide';
  drawMinimap();
}
function setStatus(t, cls) { if (G && G.handoff && !/handoff/.test(cls || '')) return;   // the handoff's countdown is all that shows
  if (!calmWriting) CALM.external(t);
  const s = $('hud-status'); s.textContent = t; s.className = 'hud-status' + (cls ? ' ' + cls : ''); s.classList.toggle('hidden', !t); }
// big words for the moments that matter: impact, landing near the pin, holing out
const PAD_SAY = { cannon: 'Boom! Fired at the green', geyser: 'The geyser blasts it on!', rocket: 'Lift off!', portal: 'Through the portal!', chimney: 'Up the chimney!', bounce: 'Boing!' };
// a callout always fits the window: long words get a smaller size rather than running off the edge
function fitCallout(el, text) {
  const vw = window.innerWidth || 800, base = Math.max(28, Math.min(96, vw * (document.body.classList.contains('phone') ? 0.045 : 0.064)));
  const per = 0.62, max = vw * 0.9 / Math.max(4, text.length * per);
  el.style.fontSize = Math.round(Math.min(base, max)) + 'px';
}
function callout(text, tone = 'good', ms = 1200) {
  const el = $('hud-callout'); if (!el) return;
  el.textContent = text; el.className = 'hud-callout ' + tone;
  fitCallout(el, text); void el.offsetWidth; el.classList.add('popping');
  clearTimeout(callout.t); callout.t = setTimeout(() => el.classList.remove('popping'), ms);
}
// how the strike felt, said at impact
function impactCallout(shot, sw) {
  if (shot.putt) return;
  if (shot.strike === 'fat' || shot.strike === 'thin') return;   // no fat or thin notices (Andrew, Dec 25)
  const mis = ['Topped', 'Skied'].some(w => (shot.label || '').startsWith(w)) || shot.strike !== 'pure';
  if (mis) { callout(shot.label, 'bad', 1000); return; }
  const bend = sw && sw.kb && sw.kb.bend;
  const clean = sw && sw.keyboard ? sw.kbPerfect : Math.abs(shot.dir) < 2.5;
  if (bend && ['Draw', 'Fade', 'Big draw', 'Big fade'].includes(shot.label)) callout(`Nice ${shot.label.toLowerCase()}!`, 'good');
  else if (clean && ['Pure', 'Solid'].includes(shot.label)) callout(shot.label === 'Pure' ? 'Perfect!' : 'Nice shot!', shot.label === 'Pure' ? 'gold' : 'good');
  else if (['Hook', 'Slice'].some(w => shot.label.includes(w)) || shot.label.startsWith('Push') || shot.label.startsWith('Pull')) callout(shot.label, 'bad', 1000);
  else callout('Good', 'good', 900);
}
function banner(t, s) { const b = $('hud-banner'); b.innerHTML = `<div class="t">${esc(t)}</div><div class="s">${s}</div>`; b.classList.remove('hidden'); }
function hideBanner() { $('hud-banner').classList.add('hidden'); }
function hideResult() { $('hud-result').classList.add('hidden'); }
// how hard the last camera swing was: a bar with the share of this player's normal full swing with that club (a putt:
// the share of the pace that just reaches the hole), as measured and used, shot help included. It stays up with
// "Last Shot:" until the next swing, so the player can adjust
function powerBar(shot) {
  if (!shot || !shot.camera || !(shot.power > 0)) return '';
  const p = Math.round(shot.power * 100), w = Math.min(100, p / 1.3), tone = p > 115 ? 'hot' : p < 50 ? 'soft' : '';
  return `<div class="pwr ${tone}"><span class="k">${shot.putt ? 'Pace' : 'Power'}</span><span class="bar"><i style="width:${w.toFixed(1)}%"></i><em></em></span><b>${p}%</b></div>`;
}
// One small panel from the landing until the next swing (Andrew, Dec 28: it used to open large for a moment and
// then shrink to "Last Shot:", which read as two screens): "Last Shot:", carry, total and offline (a putt: how far it
// left), the camera's power bar, and one short line only when something happened (in the hole, water, out of
// bounds, a tree, a plugged lie, a game's result).
function showResult(shot, msg, holed) {
  const el = $('hud-result');
  const inHole = holed ? (shot.gimme ? 'Good, ' + feet(shot.gimmeFt || 0) + ' gimme' : 'In the hole!') : '';
  const ev = [shot.gameLine, inHole, msg, (shot.notes || []).includes('Plugged in the bunker') ? 'Plugged in the bunker' : ''].filter(Boolean).join('. ');
  let nums;
  if (shot.putt) {
    const left = G && G.H && G.H.pin ? Math.hypot(G.ball.x - G.H.pin.x, G.ball.d - G.H.pin.d) : 0;
    nums = holed ? '' : `<div><b>${feet(left)}</b><span>left</span></div>`;
  } else {
    const off = shot.offline || 0;
    nums = `<div><b>${yds(shot.carry)}</b><span>carry ${U()}</span></div><div><b>${yds(shot.total)}</b><span>total ${U()}</span></div><div><b>${Math.abs(off) < 1 ? 'Online' : yds(Math.abs(off)) + (off > 0 ? ' R' : ' L')}</b><span>offline</span></div>`;
  }
  el.innerHTML = `<div class="last">Last Shot:</div>${nums ? `<div class="nums">${nums}</div>` : ''}${powerBar(shot)}${ev ? `<div class="ev">${esc(ev)}</div>` : ''}`;
  el.classList.remove('hidden'); el.classList.add('mini');
  setTimeout(renderReads, 30);   // (once the shot's phase is set)
}
// the hole map: a painted plan of the hole (fairway, green, sand, water, paths, trees and the lie of the land),
// drawn once per hole, with the ball, the aim and yardage rings over it
let miniCache = { key: '', can: null, view: null };
function miniView(H, w, h) {
  const end = H.green || { x: 0, d: H.total };
  const ang = Math.atan2(end.x, end.d);
  const rot = (x, d) => [x * Math.cos(ang) - d * Math.sin(ang), x * Math.sin(ang) + d * Math.cos(ang)];
  const pts = H.line.map(([x, d]) => rot(x, d));
  const xs = pts.map(p => p[0]), ds = pts.map(p => p[1]);
  const pad = 30, x0 = Math.min(...xs) - pad - 20, x1 = Math.max(...xs) + pad + 20, d0 = -20, d1 = Math.max(...ds) + 25;
  const sc = Math.min((w - 16) / (x1 - x0), (h - 16) / (d1 - d0));
  const P = (x, d) => { const [rx, rd] = rot(x, d); return [w / 2 + (rx - (x0 + x1) / 2) * sc, h - 8 - (rd - d0) * sc]; };
  const inv = (sx, sy) => { const rx = (sx - w / 2) / sc + (x0 + x1) / 2, rd = (h - 8 - sy) / sc + d0; return [rx * Math.cos(ang) + rd * Math.sin(ang), -rx * Math.sin(ang) + rd * Math.cos(ang)]; };
  return { P, inv, sc, ang };
}
function paintMini(H, w, h, V) {
  const R = 2, cw = Math.ceil(w * R), ch = Math.ceil(h * R);
  const can = document.createElement('canvas'); can.width = cw; can.height = ch;
  const g = can.getContext('2d');
  const st = H.style, hex = c => { const v = parseInt(String(c).replace('#', ''), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
  const col = { rough: hex(st.rough), fairway: hex(st.fairway), tee: hex(st.fairway), fringe: hex(st.fringe), green: hex(st.green), sand: hex(st.sand), mud: hex(st.mud || st.sand), water: hex(st.water), path: [201, 180, 140], native: (st.mini && st.mini.native) || [176, 168, 98], ice: (st.mini && st.mini.ice) || [206, 232, 244] };
  col.first = col.fairway.map((v, i) => Math.round(v * 0.55 + col.rough[i] * 0.45));
  col.bounce = hex(st.bounce || '#ff5fa2');
  col.lava = hex(st.lava || '#2e2c2e');
  col.tee = col.tee.map(v => Math.min(255, v + 18));
  // half resolution for the plan, smoothed up when drawn
  const S2 = 2, iw = Math.ceil(cw / S2), ih = Math.ceil(ch / S2);
  const img = g.createImageData(iw, ih), D = img.data;
  const sun = [-0.55, 0.62, 0.55];
  for (let j = 0; j < ih; j++) for (let i = 0; i < iw; i++) {
    const [x, d] = V.inv((i + 0.5) * S2 / R, (j + 0.5) * S2 / R);
    const s = H.surface(x, d);
    const k = (j * iw + i) * 4;
    if (s === 'ob') { D[k + 3] = 0; continue; }
    let c = col[s] || col.rough;
    if (H.pads && H.pads.length) for (const pd of H.pads) if (Math.hypot(x - pd.x, d - pd.d) < pd.r) c = hex(PAD_COL[pd.kind] || '#f0b840');
    // light and shade from the slope of the land
    const e = 1.5, hx = H.height(x + e, d) - H.height(x - e, d), hd = H.height(x, d + e) - H.height(x, d - e);
    const nx = -hx / (2 * e), nd = -hd / (2 * e), nl = Math.hypot(nx, 1, nd);
    let lit = (nx * sun[0] + sun[1] + nd * sun[2]) / nl;
    lit = 0.78 + 0.45 * (lit - 0.62);
    if (s === 'fairway') lit *= (Math.floor(d / 9) % 2) ? 1.04 : 0.97;
    if (s === 'green') lit *= 1.05;
    D[k] = Math.min(255, c[0] * lit); D[k + 1] = Math.min(255, c[1] * lit); D[k + 2] = Math.min(255, c[2] * lit); D[k + 3] = 255;
  }
  const tmp = document.createElement('canvas'); tmp.width = iw; tmp.height = ih; tmp.getContext('2d').putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(tmp, 0, 0, cw, ch);
  g.setTransform(R, 0, 0, R, 0, 0);
  // trees: a soft shadow, the crown, and a highlight
  const trees = [...H.trees].sort((a, b) => b.d - a.d);
  for (const t of trees) {
    if (H.surface(t.x, t.d) === 'ob' && t.kind !== 'gorse') continue;
    const [a, b] = V.P(t.x, t.d), r = Math.max(1.4, t.r * V.sc * (t.kind === 'gorse' ? 0.8 : 0.95));
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.arc(a + r * 0.35, b + r * 0.3, r, 0, 7); g.fill();
    g.fillStyle = t.kind === 'pine' ? '#2b5a36' : t.kind === 'gorse' ? '#5d7232' : (st.fall ? '#b8642e' : '#4f8a36'); g.beginPath(); g.arc(a, b, r, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,230,0.22)'; g.beginPath(); g.arc(a - r * 0.3, b - r * 0.3, r * 0.5, 0, 7); g.fill();
  }
  // themed obstacles: a small bright mark each, so you can see them coming
  const PC = { snowman: '#ffffff', cane: '#e0303a', gift: '#e8b83a', gifts: '#e8b83a', house: '#b8743c', wall: '#f4f8fb', sleigh: '#d02a30' };
  for (const pr of H.props || []) {
    const [a, b] = V.P(pr.x, pr.d), r = Math.max(1.6, pr.br * V.sc * 0.8);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(a, b, r + 0.8, 0, 7); g.fill();
    g.fillStyle = PC[pr.kind] || '#fff'; g.beginPath(); g.arc(a, b, r, 0, 7); g.fill();
  }
  // tee box
  const [tx, ty] = V.P(0, 0); g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(tx - 2.5, ty - 1.5, 5, 3);
  return can;
}
function drawMinimap() {
  const c = $('minimap'); if (!G || !G.H) return;
  const H = G.H, w = c.clientWidth, h = c.clientHeight; if (!w) return;
  if (c.width !== w * 2) { c.width = w * 2; c.height = h * 2; }
  const g = c.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, w, h);
  const key = (G.mode === 'range' ? course.id : course && course.name) + '|' + G.hole + '|' + w + 'x' + h + '|' + (H.pin ? H.pin.x.toFixed(1) + H.pin.d.toFixed(1) : '');
  if (miniCache.key !== key) { const V = miniView(H, w, h); miniCache = { key, view: V, can: paintMini(H, w, h, V) }; }
  let V = miniCache.view;
  // golf poker: the map is the table alone, filling the box (no range, no yardage rings)
  if (isPoker()) {
    const T = pokerTable(G.game.state[G.turn]), x0 = -T.wallX - 3, x1 = T.wallX + 3, d0 = -8, d1 = T.wallD + 3, sc = Math.min((w - 12) / (x1 - x0), (h - 12) / (d1 - d0));
    V = { sc, ang: 0, P: (x, d) => [w / 2 + x * sc, h - 6 - (d - d0) * sc - ((h - 12) - (d1 - d0) * sc) / 2], inv: (sx, sy) => [(sx - w / 2) / sc, (h - 6 - ((h - 12) - (d1 - d0) * sc) / 2 - sy) / sc + d0] };
  }
  const P = V.P;
  // (indoors the map is the warehouse's dark floor, not the outdoor ground under it)
  if (course && course.indoor) { g.fillStyle = '#151827'; g.fillRect(0, 0, w, h); } else if (course && course.cardRoom) { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); } else g.drawImage(miniCache.can, 0, 0, w, h);
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (G.mode === 'range' && G.game.kind === 'long') { g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1; for (const sx of [-LONG_HALF, LONG_HALF]) { const [a1, b1] = P(sx, 40); const [a2, b2] = P(sx, 340); g.beginPath(); g.moveTo(a1, b1); g.lineTo(a2, b2); g.stroke(); } }
  if (isGlass()) {
    // the glass field on the map: each block its colour, spent ones pale, so a plan can be read at a glance
    const F = G.game.field, sp = new Set(G.game.state[G.turn].spent), cs = GLASS.GF.cell;
    for (let i = 0; i < F.tiles.length; i++) {
      const b = F.tiles[i], x = GLASS.tileX(i), d = GLASS.tileD(i), [a0, b0] = P(x - cs / 2, d + cs / 2), [a1, b1] = P(x + cs / 2, d - cs / 2);
      g.globalAlpha = sp.has(i) ? 0.25 : 0.92; g.fillStyle = b.sp ? GLASS.SPECIAL[b.sp].c : GLASS.TIERS[b.tier].c;
      g.fillRect(Math.min(a0, a1) + 0.25, Math.min(b0, b1) + 0.25, Math.abs(a1 - a0) - 0.5, Math.abs(b1 - b0) - 0.5);
    }
    g.globalAlpha = 1;
  }
  if (isPoker()) {
    // the table on the map: the felt, and each card pale with its rank in its suit's ink
    const st = G.game.state[G.turn], T = pokerTable(st);
    const quad = (x0, d0, x1, d1) => { g.beginPath(); [[x0, d0], [x1, d0], [x1, d1], [x0, d1]].map(([x, d]) => P(x, d)).forEach(([a, b], k) => k ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); };
    quad(-T.wallX, -6, T.wallX, T.wallD); g.globalAlpha = 0.85; g.fillStyle = '#4f9a78'; g.fill();
    g.font = '700 8px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < POKER.ON_TABLE; i++) {
      const id = st.table[i]; if (id == null) continue;
      const c = POKER.cardOf(id), cl = POKER.cellOf(i % POKER.COLS, Math.floor(i / POKER.COLS), T);
      quad(cl.x0 + cl.gap / 2, cl.d0 + cl.gap / 2, cl.x1 - cl.gap / 2, cl.d1 - cl.gap / 2); g.globalAlpha = 0.95; g.fillStyle = '#f6efdc'; g.fill();
      const [a, b] = P(cl.x, cl.d); g.fillStyle = POKER.RED[c.lane] ? '#d9696d' : '#4b5566'; g.fillText(POKER.RANKS[c.row], a, b);
    }
    g.globalAlpha = 1;
  }
  if (isFlags()) {
    // the flags on the map: each ring in its holder's colour
    const HL = flagHolders(G.game);
    G.game.flags.forEach((f, i) => { const [a, b] = P(f.x, f.d); g.fillStyle = HL[i] ? whoColor(HL[i].who) : 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(a, b, Math.max(2.5, f.r * V.sc), 0, 7); g.fill(); });
  }
  if (G.mode === 'range' && G.targets) for (const t of G.targets) { const [a, b] = P(t.x, t.d); g.fillStyle = H.style.green; g.beginPath(); g.arc(a, b, Math.max(2, t.r * V.sc), 0, 7); g.fill(); }
  const [bx, by] = P(G.ball.x, G.ball.d);
  // yardage rings from the ball every 50 (yards or metres)
  if (G.phase === 'ready' && G.clubId !== 'P' && !isPoker()) {
    const step = 50 * (S.units === 'yd' ? 0.9144 : 1);
    g.font = '600 8px system-ui, sans-serif'; g.textAlign = 'center';
    for (let k = 1; k <= 6; k++) {
      const r = k * step * V.sc; if (r > h * 1.2) break;
      g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 0.8; g.setLineDash([2, 3]); g.beginPath(); g.arc(bx, by, r, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); g.setLineDash([]);
      const lx = bx, ly = by - r; if (ly > 6) { g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillText(String(k * 50), lx, ly - 1.5); }
    }
  }
  if (H.pin && G.mode !== 'range') { const [a, b] = P(H.pin.x, H.pin.d); g.fillStyle = '#fff'; g.fillRect(a - 0.6, b - 10, 1.2, 10); g.fillStyle = '#e8322c'; g.beginPath(); g.moveTo(a + 0.6, b - 10); g.lineTo(a + 7, b - 8); g.lineTo(a + 0.6, b - 6); g.fill(); }
  if (G.phase === 'ready') {
    if (G.preview && G.preview.pts) {
      // the shot as it will fly, and where it lands
      g.strokeStyle = 'rgba(169,228,255,0.95)'; g.lineWidth = 1.6; g.setLineDash([4, 3]); g.beginPath();
      G.preview.pts.forEach((p, i) => { const [a, b] = P(p.x, -p.z); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke(); g.setLineDash([]);
      const [lx, ly] = P(G.preview.land.x, -G.preview.land.z); g.strokeStyle = G.preview.out ? '#ff5a4a' : '#a9e4ff'; g.lineWidth = 1.5; g.beginPath(); g.arc(lx, ly, 3.5, 0, 7); g.stroke();
    } else {
      const hh = heading(), L = G.clubId === 'P' ? distToPin() : Math.min(clubCarry(G.clubId), 400); const [tx, ty] = P(G.ball.x + Math.sin(hh) * L, G.ball.d + Math.cos(hh) * L); g.strokeStyle = 'rgba(169,228,255,0.9)'; g.lineWidth = 1.5; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(bx, by); g.lineTo(tx, ty); g.stroke(); g.setLineDash([]);
    }
  }
  // the last shot's path
  if (G.lastShot && G.lastShot.land && G.prev && G.phase !== 'ready') { const [ax, ay] = P(G.prev.x, G.prev.d), [lx, ly] = P(G.lastShot.land.x, G.lastShot.land.d); g.strokeStyle = 'rgba(169,228,255,0.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(ax, ay); g.lineTo(lx, ly); g.stroke(); }
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.2; g.beginPath(); g.arc(bx, by, 3.6, 0, 7); g.fill(); g.stroke();
}

// ---------------- pause ----------------
function pauseGame() { if (!G || !$('scorecard').classList.contains('hidden')) return; cancelMeter(true); closePops(); G.paused = true; renderPauseQuick(); $('pause').classList.remove('hidden'); if (tracker) tracker.setArmed(false); }
function resumeGame() { if (!G) return; G.paused = false; $('pause').classList.add('hidden'); show(null); if (S.device === 'solo' && tracker) { tracker.setPreview($('hud-cam')); bindPlayTracker(); } if (G.phase === 'ready' && tracker) tracker.setArmed(true); hud(); }
$('hud-menu').addEventListener('click', pauseGame);
$('hud-sound').addEventListener('click', e => { e.stopPropagation(); togglePop('pop-sound'); });
$('hud-rp').addEventListener('click', e => { e.stopPropagation(); if (G && G.shotRP) rpBack(); else startShotRP(); });
$('rp-pause').addEventListener('click', e => { e.stopPropagation(); rpPause(); });
$('rp-slow').addEventListener('click', e => { e.stopPropagation(); rpSlow(); });
$('rp-again').addEventListener('click', e => { e.stopPropagation(); rpAgain(); });
$('rp-back').addEventListener('click', e => { e.stopPropagation(); rpBack(); });
$('rp-save').addEventListener('click', e => { e.stopPropagation(); openRpSave('shot'); });
$('hr-save').addEventListener('click', e => { e.stopPropagation(); openRpSave('holeout'); });
for (const id of ['hud-rp', 'rp-pause', 'rp-slow', 'rp-again', 'rp-back', 'rp-save', 'hr-save']) $(id).addEventListener('pointerdown', e => e.stopPropagation());
$('hud-wind').addEventListener('click', e => { e.stopPropagation(); togglePop('pop-wind'); });
document.addEventListener('pointerdown', e => { if (!e.target.closest('.pop, #hud-sound, #hud-wind')) closePops(); });
function renderPauseQuick() { const el = $('p-quick'); const draw = () => { el.innerHTML = ['sound', 'music', 'ambience', 'windNoise', 'wind'].map(ctrlHtml).join(''); bindCtrls(el, draw); }; draw(); }
$('p-resume').onclick = resumeGame;
$('p-card').onclick = () => { $('pause').classList.add('hidden'); showCardPeek(); };
function showCardPeek() { const ph = G.phase; showCard(false); stopAuto(); $('sc-next').textContent = 'Back to the Game'; $('sc-next').onclick = () => { $('scorecard').classList.add('hidden'); G.phase = ph; resumeGame(); }; }
$('p-skip').onclick = () => { $('pause').classList.add('hidden'); G.paused = false; if (G.mode === 'short') { resumeGame(); G.anim = null; shortNext(true); return; } if (G.mode === 'range') { if (G.game.kind === 'bag') { resumeGame(); bagNextClub(true); return; } resumeGame(); return; } G.anim = null; holeSpecs[G.hole] && (G.strokes = Math.max(G.strokes, holeSpecs[G.hole].par + 2)); holeOut(true); };
$('p-setup').onclick = () => { $('pause').classList.add('hidden'); openSetup(); };
$('p-settings').onclick = () => { $('pause').classList.add('hidden'); openSettings(); };
$('p-quit').onclick = () => { $('pause').classList.add('hidden'); quit(); };
// ---------------- resume a round ----------------
// The round is saved on this device after every shot, at each hole, and whenever the page is hidden or closed
// (a phone can close a tab with no warning). A ball still in the air is saved where it will come to rest, with
// the stroke counted, so leaving mid-shot never gives a free retake. The save is cleared when the round finishes.
const RESUME_KEY = 'homelinks_resume_v1';
let resuming = null;
const holeSig = specs => specs.map(h => `${h._no}:${h.par}:${h.yd}`).join(',');
// where a ball that went in the water or lava is dropped: where it was last over dry ground, stepped back
// toward where the shot came from until it's dry and in bounds
// how far a point is from a creek's middle line
function creekDist(c, x, d) {
  let best = 1e9;
  for (let k = 0; k < c.line.length - 1; k++) { const [x0, d0] = c.line[k], [x1, d1] = c.line[k + 1], ux = x1 - x0, ud = d1 - d0, L2 = ux * ux + ud * ud || 1;
    const t = Math.max(0, Math.min(1, ((x - x0) * ux + (d - d0) * ud) / L2)); best = Math.min(best, Math.hypot(x - x0 - ux * t, d - d0 - ud * t)); }
  return best;
}
// the penalty drop, seen: once the splash has settled the ball drops onto the grass where it will be played
function showDrop(b) {
  const H = G.H, hole = G.hole; if (!b) return;
  setTimeout(() => {
    if (!G || G.H !== H || G.hole !== hole || G.phase === 'flight') return;
    const gy = H.height(b.x, b.d), t0 = performance.now();
    const step = () => { if (!G || G.H !== H || G.phase === 'flight') return; const u = Math.min(1, (performance.now() - t0) / 380);
      view.setBall(b.x, gy + 1.1 * (1 - u * u), -b.d); if (u < 1) requestAnimationFrame(step); else view.burst && view.burst('land', { x: b.x, y: gy, z: -b.d }); };
    step();
  }, 1100);
}
function dropSpot(A) {
  // on dry, playable ground a couple of club lengths clear of the water as it is drawn, on the side the ball came
  // from and never nearer the hole (course.js dropNear); the same spot however the round is picked up again
  const path = (A.path || []).map(q => ({ x: q.x, d: -q.z }));
  const dr = dropNear(G.H, path, G.prev || G.ball, G.H.pin);
  return { x: dr.x, d: dr.d };
}
// the round as it will stand once any ball in the air has stopped
function settledNow() {
  const out = { ball: { ...G.ball }, strokes: G.strokes, pending: null, picked: false };
  const A = G.anim, P = curPlayer();
  if (G.phase === 'flight' && A) {
    const r = A.r, shot = A.shot || {}, holed = A.auto || r.result === 'holed' || shot.gimme;
    if (shot.gimme && !A.auto) out.strokes++;
    if (r.result === 'water' || r.result === 'lava') { out.strokes++; out.ball = dropSpot(A); }
    else if (r.result === 'ob' || shot.out) { out.strokes++; out.ball = { ...(G.prev || G.ball) }; }
    else if (!holed) out.ball = { x: r.end.x, d: -r.end.z };
    if (holed) out.pending = 'holed';
  } else if (G.phase === 'holed' || G.phase === 'card' || G.phase === 'replay') out.pending = 'holed';
  if (!out.pending && G.phase !== 'ready' && G.phase !== 'intro') {
    const spec = holeSpecs[G.hole], limit = G.format === 'stableford' ? spec.par + 2 : Math.max(10, spec.par + 5);
    if (out.strokes >= limit) { out.pending = 'holed'; out.picked = true; }
  }
  if (out.pending && P.scores[G.hole] != null) { out.strokes = P.scores[G.hole]; out.picked = !!(P.picked && P.picked[G.hole]); }
  return out;
}
function saveRound() {
  if (!G || G.mode !== 'course' || !course || G.finished || resuming) return;
  try {
    const st = settledNow();
    localStorage.setItem(RESUME_KEY, JSON.stringify({
      v: 1, at: Date.now(), id: course.id, gen: course.generated ? { seed: course.seed, n: course.holes.length } : null, name: course.name,
      which: G.which || 'all', sig: holeSig(holeSpecs), hole: G.hole, turn: G.turn, players: G.players,
      ball: st.ball, prev: G.prev, strokes: st.strokes, pending: st.pending, picked: st.picked,
      clubId: G.clubId, autoClub: G.autoClub, aim: G.aim || 0, bend: G.bend || 0, spin: G.spin || 0,
      format: G.format, style: G.style || 'hole', pb: G.pb || null, order: G.order || null, wind: G.wind, boardKey: G.boardKey, startedAt: G.startedAt, clubBall: G.clubBall == null ? null : G.clubBall,
      match: G.match ? { setup: G.match.setup, nick: G.match.nick } : null,
      challenge: G.challenge ? G.challenge.key : null, cond: G.cond || null
    }));
  } catch (e) { }
}
function clearSaved() { try { localStorage.removeItem(RESUME_KEY); } catch (e) { } }
// a saved round, checked: anything from an older version, a course that's gone, or holes that have changed since is dropped
function loadSaved() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(RESUME_KEY) || 'null'); } catch (e) { d = null; }
  const bad = () => { clearSaved(); return null; };
  if (!d || typeof d !== 'object') return null;
  try {
    if (d.v !== 1 || !Number.isInteger(d.hole) || !Number.isInteger(d.turn) || !Array.isArray(d.players) || !d.players.length || d.players.length > 4) return bad();
    const c = d.gen ? (Number.isInteger(d.gen.seed) && Number.isInteger(d.gen.n) ? generateCourse(d.gen.seed, d.gen.n) : null) : COURSES.find(x => x.id === d.id);
    if (!c || c.range) return bad();
    const specs = specsFor(c, d.which);
    if (d.hole < 0 || d.hole >= specs.length || d.turn < 0 || d.turn >= d.players.length) return bad();
    // the course's holes have changed since the round was saved (a hole redesigned): keep the scores so far and
    // start the saved hole again from its tee, rather than drop the round or leave the ball where the hole has moved
    // a round saved on an older layout of a redesigned course (its holes reordered and rebuilt) can't be carried on fairly
    if (d.challenge) {
      // a challenge round carries on only within its own week (or December's month), on the same course
      const ch = CH.challenge(0); if (!ch || ch.key !== d.challenge || ch.course.id !== c.id) return bad();
      d.challenge = ch;
    } else if (d.boardKey && d.boardKey !== BOARD.boardKey(c, d.which)) return bad();
    if (holeSig(specs) !== d.sig) {
      if (String(d.sig || '').split(',').length !== specs.length) return bad();
      d.sig = holeSig(specs); d.ball = { x: 0, d: 0 }; d.prev = null; d.pending = null; d.picked = false; d.turn = 0;
      d.strokes = 0; d.aim = 0; d.bend = 0; d.spin = 0; d.autoClub = true; d.wind = null; d.restart = true; d.pb = null;
      d.players.forEach(P => { if (Array.isArray(P.scores)) P.scores = P.scores.slice(0, d.hole); });
    }
    if (!d.ball || !isFinite(d.ball.x) || !isFinite(d.ball.d) || !isFinite(d.strokes)) return bad();
    return { d, c, spec: specs[d.hole] };
  } catch (e) { return bad(); }
}
function resumeRound() {
  const got = loadSaved(); if (!got) { renderMenu(); return; }
  playLastWay(async () => {
    await camForPlay();
    const g2 = loadSaved(); if (!g2) { show('scr-menu'); renderMenu(); return; }
    resuming = g2.d;
    try { startRound(g2.c, g2.d.which, null, g2.d.hole); }
    finally { resuming = null; }
  }, 'Pick up your round · ' + got.c.name);
}
// the camera on this device goes on for the round (with the phone as the camera, or the keyboard, nothing to do)
async function camForPlay() { if (S.device === 'solo' && S.input !== 'keyboard') { await startCamera($('hud-cam'), null); tracker.setPreview($('hud-cam')); bindPlayTracker(); } }
// called from startTurn while a saved round is being put back: the ball, strokes, club and aim as they were
function applyResume() {
  const d = resuming;
  G.turn = d.turn; G.ball = { x: d.ball.x, d: d.ball.d }; G.prev = d.prev && isFinite(d.prev.x) ? { x: d.prev.x, d: d.prev.d } : null;
  G.strokes = Math.max(0, Math.round(d.strokes)); G.aim = +d.aim || 0; G.bend = Math.max(-1, Math.min(1, +d.bend || 0)); G.spin = +d.spin || 0;
  G.autoClub = d.autoClub !== false; if (!G.autoClub && clubById(d.clubId)) G.clubId = d.clubId;
  // taking turns: every player's ball on the hole as it was
  if (G.style === 'turns' && Array.isArray(d.pb) && d.pb.length === G.players.length && d.pb.every(q => q && q.ball && isFinite(q.ball.x) && isFinite(q.ball.d))) {
    G.pb = d.pb.map(q => ({ ball: { x: +q.ball.x, d: +q.ball.d }, prev: q.prev && isFinite(q.prev.x) ? { x: +q.prev.x, d: +q.prev.d } : null, strokes: Math.max(0, Math.round(+q.strokes || 0)), done: !!q.done, out: !!q.out }));
    if (Array.isArray(d.order) && d.order.length === G.players.length) G.order = d.order.map(Number);
  }
  hideBanner && hideBanner();
  if (d.pending) {
    // the hole was finished: record it and carry on as the game would have
    const P = curPlayer(), pk = !!d.picked;
    if (P.scores[G.hole] == null) P.scores[G.hole] = G.strokes;
    P.picked = P.picked || []; P.picked[G.hole] = pk;
    placeForShot(); G.phase = 'holed'; hud();
    const turnNext = G.turn < G.players.length - 1;
    if (G.pb && G.pb[G.turn]) { G.pb[G.turn].done = true; G.pb[G.turn].strokes = G.strokes; }
    const g0 = G;
    setTimeout(() => {
      if (!G || G !== g0) return;
      if (G.style === 'turns' && G.pb) { if (!turnsMove()) holeOverAll(); return; }
      if (turnNext) { G.turn++; startTurn(false); return; }
      let final = G.hole === holeSpecs.length - 1;
      if (G.format === 'match' && matchState().decided) final = true;
      showCard(final);
    }, 50);
    return;
  }
  view.snapCamera();
  placeForShot(); hud();
  const spec = holeSpecs[G.hole];
  banner('Welcome back', d.restart ? `Hole ${spec._no} has changed since you left, so it starts again from the tee` : `${esc(curPlayer().name)} · hole ${spec._no}, shot ${G.strokes + 1}`); setTimeout(hideBanner, d.restart ? 3600 : 2200);
  resuming = null;
  G.keepWind = true;
  ready();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveRound(); });
window.addEventListener('pagehide', () => saveRound());

function quit() { setTimeout(() => { if (!G && view.unloadHole) view.unloadHole(); }, 0); if (G && G.pg) pgClose(); endReplays(); cancelMeter(true); stopAuto(); if (G && G.match) { clearInterval(G.match.timer); try { G.match.room && G.match.room.close(); } catch (e) { } } SND.stopScene(); G = null; $('hud').classList.add('hidden'); show(S.device === 'camera' ? 'scr-phone' : 'scr-menu'); renderMenu(); }

// ---------------- state to the phone ----------------
function sendState() {
  if (!room || S.device !== 'screen') return;
  if (current === 'scr-calib' && TR.on) { const on = ['run', 'block', 'stance'].includes(TR.step) && !TR.pending; room.send('state', { limits: calLimits(profile(TR.player)), armed: on, calib: true, putt: false, club: 'Training', mode: 'calib', zones: zoneLabels(), got: TR.kept.length, gotText: TR.gotText || '' }); return; }
  if (current === 'scr-calib') { const on = CB.step === 's7' || CB.step === 'sD'; room.send('state', { limits: calLimits(profile(CB.player)), armed: on, calib: true, putt: false, club: CB.step === 'sD' ? 'Driver' : '7 iron', mode: 'calib', zones: zoneLabels(), got: (CB.s7 || []).length + (CB.sD || []).length, gotText: CB.gotText || '' }); return; }
  if (!G) { room.send('state', { idle: true, setup: current === 'scr-check' || current === 'scr-pair' }); return; }
  const spec = holeSpecs[G.hole];
  room.send('state', {
    armed: G.phase === 'ready' && !G.paused && !G.handoff, handoff: G.handoff ? { name: G.handoff.name, left: Math.max(0, Math.ceil((G.handoff.until - performance.now()) / 1000)) } : null, putt: G.clubId === 'P', club: clubById(G.clubId).name, mode: G.mode,
    hole: spec ? spec._no : 0, par: spec ? spec.par : 0, toPin: G.mode === 'range' ? null : (G.clubId === 'P' ? feet(distToPin()) : yds(distToPin()) + ' ' + U()),
    zones: zoneLabels(), limits: limitsFor(profile(curPlayer().name)), player: curPlayer().name, strokes: G.strokes, practice: !!G.practice, last: G.lastShot ? { label: G.lastShot.label, carry: G.lastShot.carry != null ? yds(G.lastShot.carry) + ' ' + U() : null } : null
  });
}

// ---------------- phone layout ----------------
// A phone gets its own layout: left thumb aims and shapes, right thumb picks the club and swings.
function layoutClass() {
  const w = window.innerWidth, h = window.innerHeight, phone = Math.min(w, h) < 560 && (TOUCH || Math.max(w, h) < 1000);
  document.body.classList.toggle('phone', phone);
  document.body.classList.toggle('port', phone && h > w);
  document.body.classList.toggle('land', phone && h <= w);
}
window.addEventListener('resize', layoutClass); window.addEventListener('orientationchange', () => setTimeout(layoutClass, 200)); layoutClass();

// ---------------- play loop ----------------
let lastFrame = performance.now();
const NORENDER = /[?&]norender=1/.test(location.search);
// the screens where the camera reads you closely (tracking runs at full rate there)
const TRACK_SCREENS = new Set(['scr-calib', 'scr-setup', 'scr-check', 'scr-phone']);
// Between rounds the laptop's camera rests: 15 seconds after a round ends (time to start another at once), with the
// menus showing, the camera and its body tracking stop and its light goes off. The tracking model stays loaded, so
// the next round, the camera check or calibration starts it again in a second or so, before the ready tone can play.
function camRest(now) {
  const resting = S.device === 'solo' && S.input !== 'keyboard' && !G && !TRACK_SCREENS.has(current) && current !== 'scr-how' && trackerStarted && tracker && tracker.running;
  if (!resting) { camRest.since = 0; return; }
  if (!camRest.since) { camRest.since = now; return; }
  if (now - camRest.since > 15000) { camRest.since = 0; tracker.stop(); trackerStarted = false; }
}
let viewDt = 0, lastPoke = -1e9;
// anything you do (a key, a tap, a click) draws smoothly for a moment, so aiming and the meter always feel instant
for (const ev of ['keydown', 'pointerdown', 'wheel']) window.addEventListener(ev, () => { lastPoke = performance.now(); }, { passive: true, capture: true });
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000); lastFrame = now;
  runEvery(now);
  camRest(now);
  // the course clock: runs with the shot's own playback speed and stops while paused, so the moose is where
  // the physics said it would be when the ball gets there
  if (!(G && G.paused)) { courseT += dt * (TST.__golfFast || 1) * (G && G.anim && G.anim.fast || 1); view.setCourseTime(courseT); }
  // something on the hole moves (the moose): keep the shot preview showing where it will be when you swing
  if (G && G.phase === 'ready' && G.H && G.H.moose && G.H.moose.length && !G.paused && (movingT += dt) > 0.4) { movingT = 0; showPreview(); }
  if (G && G.anim && !G.paused) stepAnim(dt * (TST.__golfFast || 1));
  if (G && G.replay && !G.paused) stepReplay(dt * (TST.__golfFast || 1));
  if (G && G.shotRP) stepShotRP(dt * (TST.__golfFast || 1));
  if (G && G.pg) pgTick();
  rpButton();
  // while the ball is moving the screen belongs to the shot: the pre-shot panel and buttons step aside
  const inShot = !!(G && (G.anim || G.replay));
  if (view.look.on && !(G && G.phase === 'ready' && !G.paused)) { view.look.end(); lookUi(); }
  { const lk = !!(view.look.on && G && G.phase === 'ready'); if (lk !== frame.lk) { frame.lk = lk; lookUi(); } }
  // an online match: friends' balls on this hole (checked a few times a second)
  { const nowMs = performance.now(); if (view.setPeers && (!frame.peerT || nowMs - frame.peerT > 400)) { frame.peerT = nowMs; view.setPeers(peerMarkers()); } }
  // ghost balls (Andrew, Dec 28): there while the hole is shown and when a ball comes to rest, fading away as the
  // view goes to the shot so they never crowd it, faint while looking round, and gone for the swing
  if (ghostShow.pending && G && !G.paused && current === null) { ghostShow.pending = false; ghostShow.until = performance.now() + 3500; }
  if (view.setGhostFade) view.setGhostFade(!G ? 0 : (G.phase === 'intro' || G.phase === 'result' || (G.phase === 'ready' && performance.now() < ghostShow.until)) ? 1 : G.phase === 'ready' && view.look.on && !G.shotRP ? 0.3 : 0);
  if (inShot !== frame.inShot) { frame.inShot = inShot; document.body.classList.toggle('in-shot', inShot); }
  watchSpeed(); watchBall(now);
  // the camera and the game on one computer: between shots body tracking eases off (tracker setRelaxed), and while a
  // swing is awaited it gets the time it needs to read the swing
  const sharing = S.device === 'solo' && S.input !== 'keyboard' && trackerStarted && tracker && tracker.running;
  if (tracker && tracker.setRelaxed) tracker.setRelaxed(sharing && !(G && current === null && G.phase === 'ready' && !G.paused) && !TRACK_SCREENS.has(current));
  if (tracker && tracker.setPaused) tracker.setPaused(!!(sharing && G && current === null && (G.anim || G.replay || G.shotRP || view.flying)));
  // How often the picture is drawn: smoothly (up to 60 a second, also on faster screens) while anything moves fast,
  // the ball, the camera, looking around, or just after you aim or change club; 30 a second while you line up or in
  // a menu, which keeps grass, flags, water and animals moving smoothly; 15 when paused. The game itself, the meter
  // and the controls still run every frame. Hard-working computers draw less (see PERF).
  // between rounds the painted cover stands behind the menus, and the 3D view isn't drawn at all
  const covered = !G && S.device !== 'camera';
  if (covered !== frame.covered) { frame.covered = covered; document.body.classList.toggle('covered', covered); }
  if (covered && current === 'scr-menu' && !document.hidden) coverStart(); else coverStop();
  if (covered) { requestAnimationFrame(frame); return; }
  // while the meter runs, nothing extra is drawn in some pictures and not others (shadow redraws for an animal walking
  // nearby made a picture now and then much slower, and the meter's bar stuttered)
  view.calm = !!(G && M.phase !== 'off');
  const fast = G && (G.anim || G.replay || view.look.on || view.flying || view.motion > 0.05 || now - lastPoke < 450);
  const rate = Math.min(PERF.cap, !G ? 30 : G.paused ? 15 : fast ? 60 : PERF.still);
  viewDt += dt;
  const due = now - (frame.drawn || 0) >= 1000 / rate - 4;
  if (NORENDER || S.device === 'camera') { if (due) { frame.drawn = now; view.update(Math.min(viewDt, 0.1), true); viewDt = 0; } }
  else if (due) {
    const t0 = performance.now(); frame.drawn = now;
    perfBegin(); view.update(Math.min(viewDt, 0.1), false); perfEnd(); viewDt = 0;
    PERF.wantRate = (PERF.wantRate || 0) + rate;
    perfNote(now, performance.now() - t0, rate);
  }
  speedReadout(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// If the best graphics can't keep up on this computer, step down once and say so
// Easing off when the computer is working hard. Each drawn frame's time on the graphics card is measured where the
// browser allows it (otherwise how often frames arrive late); over each few seconds, if the card is busy most of
// the time or frames can't keep up, the least visible extra goes first: the picture's sharpness steps down a little
// at a time (never below 85%), then the lining-up redraw rate drops from 30 to 24 a second, and only then, on Best,
// the graphics step down to Normal (said on screen, once). When there's plenty of room again it steps back up.
const PERF = { cap: 60, still: 30, res: 1, win: 0, draws: 0, want: 0, gpu: 0, gpuN: 0, calm: 0, toNormal: false, q: null, ext: undefined, log: [] };
const RES_STEPS = [1, 0.9, 0.8, 0.7], RES_FLOOR = 0.85;
function perfGl() { try { return view.renderer.getContext(); } catch (e) { return null; } }
const GPU_T = gpuTimer(perfGl, PERF), perfBegin = GPU_T.begin, perfEnd = GPU_T.end, perfPoll = GPU_T.poll;
function setRes(k) {
  PERF.res = k; if (view.setResScale) view.setResScale(k);
}
// the speed readout (Settings, Display): pictures drawn a second, the longest gap between two of them, and the body
// tracking's own time per look and looks a second, or that it is resting while the ball flies

const SPD = { at: 0, n: 0, worst: 0, last: 0, dets: 0, el: null, rafLast: 0, seg: null, fly: null, shot: null };
// every frame of a flyover and of a shot: the longest gap between two and how many were over 25 ms (on all
// computers, whether or not the readout is showing, so it is ready when turned on)
window.__speed = SPD;
function speedSegments(now) {
  const gap = SPD.rafLast ? now - SPD.rafLast : 0; SPD.rafLast = now;
  const kind = !G ? null : view.flying && !view.flyHeld ? 'fly' : (G.anim || G.phase === 'flight') ? 'shot' : null;
  if (SPD.seg && SPD.seg.kind !== kind) { const g = SPD.seg; SPD[g.kind] = { worst: Math.round(g.worst), slow: g.slow, n: g.n, ms: Math.round(now - g.t0) }; SPD.seg = null; }
  if (kind && !SPD.seg) { SPD.seg = { kind, worst: 0, slow: 0, n: 0, t0: now }; return; }
  if (SPD.seg && gap) { SPD.seg.n++; SPD.seg.worst = Math.max(SPD.seg.worst, gap); if (gap > 25) SPD.seg.slow++; }
}
function speedReadout(now) {
  speedSegments(now);
  if (S.speed !== true || !G) { if (SPD.el && !SPD.el.classList.contains('hidden')) SPD.el.classList.add('hidden'); SPD.at = 0; return; }
  if (!SPD.el) { SPD.el = document.createElement('div'); SPD.el.id = 'hud-speed'; SPD.el.className = 'hud-speed'; document.body.appendChild(SPD.el); }
  SPD.el.classList.remove('hidden');
  if (frame.drawn === now) { if (SPD.last) SPD.worst = Math.max(SPD.worst, now - SPD.last); SPD.last = now; SPD.n++; }
  if (!SPD.at) { SPD.at = now; SPD.n = 0; SPD.worst = 0; SPD.dets = tracker && tracker.dets || 0; return; }
  if (now - SPD.at < 1000) return;
  const fps = SPD.n * 1000 / (now - SPD.at);
  let cam = '';
  if (tracker && S.input !== 'keyboard' && tracker.running) {
    const d = (tracker.dets || 0) - SPD.dets, lps = d * 1000 / (now - SPD.at);
    cam = tracker.paused && d === 0 ? ' · tracking resting' : ` · tracking ${Math.round(tracker.detMs || 0)} ms a look, ${Math.round(lps)} looks a second`;
  }
  const seg = (name, r) => r ? ` · last ${name}: slowest ${r.worst} ms, ${r.slow} over 25 ms` : '';
  SPD.el.textContent = `${Math.round(fps)} pictures a second · slowest ${Math.round(SPD.worst)} ms${cam}${seg('flyover', SPD.fly)}${seg('shot', SPD.shot)}`;
  SPD.at = now; SPD.n = 0; SPD.worst = 0; SPD.dets = tracker && tracker.dets || 0;
}
function perfNote(now, cpuMs, rate) {
  if (!PERF.win) { PERF.win = now; PERF.draws = 0; PERF.want = 0; PERF.gpu = 0; PERF.gpuN = 0; PERF.drawsTimed = 0; return; }
  PERF.draws++; PERF.want += 0;
  const span = now - PERF.win;
  if (span < 3000) return;
  // what the window asked for: the average rate it wanted, and how much of it the card was busy
  const got = PERF.draws * 1000 / span, wanted = PERF.wantRate ? PERF.wantRate / PERF.draws : rate;
  const busy = PERF.gpuN ? PERF.gpu / PERF.gpuN * got / 1000 : null;
  PERF.win = now; PERF.draws = 0; PERF.wantRate = 0; PERF.gpu = 0; PERF.gpuN = 0;
  if (NORENDER || /[?&]keepq=1/.test(location.search) || !G || G.paused || current !== null || document.visibilityState !== 'visible') return;
  const strained = got < wanted * 0.85 || (busy != null && busy > 0.7);
  const roomy = got >= wanted * 0.97 && (busy == null ? true : busy < 0.35);
  PERF.log.push({ t: Math.round(now), got: +got.toFixed(1), wanted: +wanted.toFixed(1), busy: busy == null ? null : +busy.toFixed(2), res: PERF.res, still: PERF.still });
  if (PERF.log.length > 40) PERF.log.shift();
  // changing the picture's size or the graphics in the middle of a flyover or a shot makes a hitch of its own: such
  // a change waits until the view is still (the window it measured still counts)
  if ((strained || roomy) && (view.flying || G.anim || G.replay || G.shotRP || view.motion > 0.05 || M.phase !== 'off')) { if (strained) PERF.calm = 0; PERF.held = (PERF.held || 0) + 1; return; }
  if (strained) {
    PERF.calm = 0;
    const i = RES_STEPS.indexOf(PERF.res), next = RES_STEPS[i + 1];
    if (next != null && next >= RES_FLOOR - 1e-6 || (next != null && view.resBase && view.resBase() * next >= 1)) { setRes(next); return; }
    if (PERF.still > 24) { PERF.still = 24; return; }
    if (S.quality >= 2 && !PERF.toNormal && got < 27) { PERF.toNormal = true; S.quality = 1; save(); view.setQuality(1); setRes(1); PERF.still = 30; toast('Graphics set to Normal to keep the game smooth on this computer. You can change it in Settings.', 6000); }
    return;
  }
  if (roomy && ++PERF.calm >= 7) {
    PERF.calm = 0;
    if (PERF.still < 30) { PERF.still = 30; return; }
    const i = RES_STEPS.indexOf(PERF.res); if (i > 0) setRes(RES_STEPS[i - 1]);
  }
}
function watchSpeed() { perfPoll(); }

function bindPlayTracker() {
  if (!tracker) return;
  tracker.setHandlers({
    onSwing: (s, r) => onSwing(s, r, 'local'),
    onState: (st, why) => onTrackState(st, why),
    onReject: (t, reason, e) => onReject(t, reason, e),
    onZone: (id, rep) => zoneFire(id, rep), onZoneProgress: (id, k) => zoneShow(id, k)
  });
  tracker.setZoneLabels(zoneLabels);
  applyLimits();
}

// ---------------- hands free ----------------
// With the camera judging swings, a round needs no touch and no key: the scorecard counts down to the next hole,
// calibration moves on by itself, and one hand held up at a marked spot round the body (zones.js) aims, curves
// the shot, sets spin, or moves on, holds and skips. The spots show on the camera picture and on the big screen.
const phoneLinked = () => peerSeen > 0 && performance.now() - peerSeen < 15000;
function handsFree() { return (S.device === 'solo' && S.input !== 'keyboard') || (S.device === 'screen' && phoneLinked()); }
const zonesOn = () => S.zones !== false && handsFree();
let autoNext = null;   // a countdown that moves on by itself: { end, go, show, held }
function startAuto(sec, go, show) {
  stopAuto(); if (S.autoNext === false) { show(null); return; }
  autoNext = { end: performance.now() + sec * 1000, go, show, held: false }; tickAuto();
}
function stopAuto() { if (autoNext) { clearTimeout(autoNext.timer); const a = autoNext; autoNext = null; a.show(null); } }
function tickAuto() {
  const a = autoNext; if (!a || a.held) return;
  const left = Math.ceil((a.end - performance.now()) / 1000);
  if (left <= 0) { autoNext = null; a.show(null); a.go(); return; }
  a.show(left); a.timer = setTimeout(tickAuto, 250);
}
function holdAuto() { if (!autoNext || autoNext.held) return false; autoNext.held = true; clearTimeout(autoNext.timer); autoNext.show(null); toast('Held. Raise a hand over your head to go on.', 3500); renderZones(); return true; }
function goAuto() { if (!autoNext) return false; const a = autoNext; autoNext = null; clearTimeout(a.timer); a.show(null); a.go(); return true; }
// what each spot does right now, with its label: { spot: [label, act] }
function zoneActions() {
  if (!zonesOn()) return null;
  const hold = autoNext && !autoNext.held ? { outL: ['Hold', holdAuto], outR: ['Hold', holdAuto] } : {};
  if (current === 'scr-calib') {
    if (TR.on) return trainZones(hold);
    if (CB.step === 'askD') return { top: [autoNext ? 'Go now' : +CB.carryD ? 'Driver swings' : 'Finish', () => goAuto() || calibNext()], ...hold };
    if (CB.step === 'done') return { top: ['Done', () => { stopAuto(); closeCalib(); }], ...hold };
    return null;
  }
  if (current === 'scr-style') return { outL: ['Turn based', () => pickStyle('turns')], top: ['Skins', () => pickStyle('skins')], outR: ['Whole hole each', () => pickStyle('hole')] };
  if (!G || current !== null || G.paused) return null;
  // the handoff's countdown: only the centre spot, as Ready (Andrew, Dec 29), which ends it; a hand already held up
  // there when the countdown began has to come down first
  if (G.handoff) return { top: ['Ready', () => { if (G.handoff && G.handoff.armTop) endHandoff(); }] };
  if (!$('scorecard').classList.contains('hidden')) return { top: [autoNext ? 'Go now' : $('sc-next').dataset.base || 'Next hole', () => { if (!goAuto()) $('sc-next').click(); }], ...hold };
  if (G.phase === 'intro') return { top: ['Skip', () => view.skipFly()] };
  if (G.phase === 'replay') return { top: ['Skip', () => { if (G.replay) G.replay.skip = true; }] };
  if (G.phase === 'result' && G.mode !== 'range') return { top: ['Next shot', () => command('next')] };
  if (G.phase !== 'ready') return null;
  const a = { outL: ['Aim left', () => command('aimL')], outR: ['Aim right', () => command('aimR')] };
  if (G.clubId !== 'P' && !shapeLocked()) {
    const lefty = handOf() === 'left';
    // bendL starts the ball left and curves it back right: a fade for a right-hander, a draw for a left-hander
    // each steps the one scale 5% of the biggest curl, and rests a moment at straight on the way across
    a.highL = [bendName(1, lefty), () => bendStep(BEND_HAND)]; a.highR = [bendName(-1, lefty), () => bendStep(-BEND_HAND)];
    a.top = [!G.spin ? 'Spin: none' : G.spin > 0 ? 'Spin: back' : 'Spin: top', () => command('spinCycle')];
  }
  return a;
}
function zoneActionsAll() {
  let a = zoneActions();
  if (zonesOn() && canTakeBack()) a = { ...(a || {}), both: ['Not a swing', () => notASwing()] };
  return a;
}
function zoneLabels() { const a = zoneActionsAll(); if (!a) return null; const o = {}; for (const k in a) o[k] = a[k][0]; return o; }
// the spots that keep stepping while a hand stays there: aim, and the draw and fade scale
const ZONE_REPEATS = { outL: 1, outR: 1, highL: 1, highR: 1 };
let zoneSkip = 0;   // steps to sit out: crossing straight rests there for two steps (about a second)
function zoneFire(id, rep) {
  if (G && G.shotRP) return;
  const a = zoneActionsAll(), z = a && a[id]; if (!z) return;
  if (rep && !ZONE_REPEATS[id] || rep && z[0] === 'Hold') return;
  if (rep && (!G || current !== null)) return;   // stepping again is only for aim and shape in play (training's Keep and Redo fire once)
  const now = performance.now() / 1000;
  if (!rep) zoneSkip = 0;
  if (rep && zoneSkip > 0) { zoneSkip--; return; }   // resting at straight
  // at the end of the scale it stops (no more steps, no more blips)
  if (rep && (id === 'highL' || id === 'highR') && Math.abs(G.bend || 0) >= 1 && Math.sign(G.bend) === (id === 'highL' ? 1 : -1)) return;
  const atZero = z[1](); SND.blip(id !== 'outL' && id !== 'highL');
  // crossing from fade to draw (or back) rests a moment at straight
  if ((id === 'highL' || id === 'highR') && atZero === true) zoneSkip = 2;
  const el = document.querySelector(`#hud-zones [data-z="${id}"]`); if (el) { el.classList.remove('fired'); void el.offsetWidth; el.classList.add('fired'); }
  // a spot that steps again refills from empty each step, so every step shows
  if (ZONE_REPEATS[id]) zoneRefill = { id, at: now };
  renderZones(); sendState();
}
// The rings are drawn on every screen frame, not only when the camera reads a picture (Andrew, Dec 29: the fill was
// "clunky ... like it needs more frames"). A hold fills at its known rate from when it began; each new reading only
// confirms it, pauses it (the hand lost for a moment) or cancels it, and a hand taken away lets the ring ease back down.
const ZONE_HOLD = 0.75, ZONE_REPEAT = 0.5;
let zoneNow = { id: null, k: 0, at: 0 }, zoneDraw = { id: null, k: 0, t: 0 }, zoneRefill = null, zoneRaf = 0, trackSt = 'nobody';
function zoneShow(id, k) {
  const now = performance.now() / 1000;
  if (G && G.handoff && id !== 'top') G.handoff.armTop = true;
  if (id !== zoneNow.id) zoneRefill = null;
  zoneNow = { id, k: +k || 0, at: now };
  zoneKick();
}
function zoneKick() { if (!zoneRaf) zoneRaf = requestAnimationFrame(zoneFrame); }
function zoneShown(now) {
  const n = zoneNow, d = zoneDraw, dt = Math.min(0.1, Math.max(0, now - (d.t || now)));
  let id = d.id, k = d.k;
  if (n.id) {
    if (id !== n.id) { id = n.id; k = 0; }
    let want;
    if (zoneRefill && zoneRefill.id === n.id) { want = Math.min(1, (now - zoneRefill.at) / ZONE_REPEAT); k = want; }
    else {
      // between readings the fill runs on at its rate, for a moment at most (a reading that doesn't come pauses it)
      want = n.k >= 1 ? 1 : Math.min(0.995, n.k + Math.min(0.25, now - n.at) / (n.id === 'both' ? ZONE_HOLD * 1.6 : ZONE_HOLD));
      k = Math.max(k, want);
    }
  } else if (k > 0) { k = Math.max(0, k - dt * 2.6); if (!k) id = null; }
  else id = null;
  zoneDraw = { id, k, t: now };
  return zoneDraw;
}
function zoneFrame() {
  zoneRaf = 0;
  const box = $('hud-zones'), d = zoneShown(performance.now() / 1000);
  if (!box.classList.contains('hidden')) box.querySelectorAll('.zp').forEach(el => {
    const k = d.id === el.dataset.z ? d.k : 0, q = Math.round(k * 400) / 400;
    if (el._k !== q) { el._k = q; el.style.setProperty('--k', q); el.classList.toggle('on', q > 0 && zoneNow.id === el.dataset.z); }
  });
  if (d.id || zoneNow.id) zoneKick();
}
// the draw and fade spots: an arrow that curls the way the shot does, then the word
const BEND_IC = {
  L: '<svg class="bend-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="13" cy="21" r="1.8" fill="currentColor"/><path d="M13 18.4 C5 14 5.5 6.5 14.2 3.9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M9.6 2.4 L15.2 3.6 L11.4 7.9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  R: '<svg class="bend-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="21" r="1.8" fill="currentColor"/><path d="M11 18.4 C19 14 18.5 6.5 9.8 3.9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M14.4 2.4 L8.8 3.6 L12.6 7.9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
function renderZones() {
  const box = $('hud-zones'), labels = zoneLabels(), on = !!labels && current === null && !!G;
  box.classList.toggle('hidden', !on);
  if (!on) return;
  box.querySelectorAll('.zp').forEach(el => {
    const z = el.dataset.z, t = labels[z] || '';
    el.classList.toggle('hidden', !t);
    const html = z === 'highL' || z === 'highR' ? (t ? BEND_IC[z.slice(-1)] + '<b>' + t + '</b>' : '') : z === 'both' ? (t ? 'Both hands up: <b>' + t + '</b>' : '') : t;
    const sp = el.querySelector('span'); if (sp._h !== html) { sp._h = html; if (z === 'highL' || z === 'highR' || z === 'both') sp.innerHTML = html; else sp.textContent = html; }
    el._k = null;
  });
  // where the shape stands now, between the draw and fade spots
  const v = box.querySelector('.zv'), sh = labels.highL && G && G.bend ? bendLabel(G.bend, handOf() === 'left') : '';
  v.textContent = sh; v.classList.toggle('hidden', !sh);
  zonesClear(box);
  zoneFrame();
}
// The spots are pictures of where to hold a hand (the camera reads the hand itself, from where it is round the body,
// not from where the picture is). So they can be rearranged when the screen is crowded (Andrew, Dec 29): each one
// starts at its own place (the centre spot in the centre, the left ones on the left, the right ones on the right),
// and a spot that would sit on a panel, on another spot or off the screen moves to the nearest clear place on its
// own side, all of them a little smaller if there isn't room. The layout is kept until the screen or the spots change,
// or a panel comes over one, so the spots don't jump about between shots.
const ZONE_AT = { top: [0.5, 0.13], highL: [0.27, 0.31], highR: [0.73, 0.31], outL: [0.07, 0.57], outR: [0.93, 0.57], zv: [0.5, 0.31] };
const ZONE_ORDER = ['top', 'highL', 'highR', 'outL', 'outR', 'zv'];
let zoneLay = { key: '', pos: null };
function zonesClear(box) {
  const W = window.innerWidth, H = window.innerHeight, M = 6;
  const keep = ['#hud-result:not(.hidden)', '#hud-reads:not(.hidden)', '#hud-handoff:not(.hidden)', '.hud-tl', '.hud-bl', '#minimap', '.hud-quick', '#hud-status:not(.hidden)', '#hud-banner:not(.hidden)', '#hud-touch:not(.hidden) button', '#hud-lookback:not(.hidden)', '#hud-replay:not(.hidden)', '.cam-wrap:not(.hidden)']
    .flatMap(q => [...document.querySelectorAll(q)]).map(e => e.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0);
  // the "both hands up" pill's place at the top is kept free whether it shows or not, so it never shuffles the spots
  { const zb = box.querySelector('.zb'), f = zb ? parseFloat(getComputedStyle(zb).fontSize) || 14 : 14, hw = 8 * f, hh = 1.3 * f, cy = 0.045 * H;
    keep.push({ left: W / 2 - hw, right: W / 2 + hw, top: cy - hh, bottom: cy + hh }); }
  const els = ZONE_ORDER.map(z => box.querySelector(z === 'zv' ? '.zv:not(.hidden)' : `.zp[data-z="${z}"]:not(.hidden)`)).filter(Boolean);
  const id = el => el.dataset.z || 'zv';
  const key = W + 'x' + H + ':' + els.map(id).join(',');
  const hitR = (a, b) => a.l < b.right + M && a.r > b.left - M && a.t < b.bottom + M && a.b > b.top - M;
  const boxOf = (cx, cy, w, h) => ({ l: cx - w / 2, r: cx + w / 2, t: cy - h / 2, b: cy + h / 2 });
  const fits = (bx, placed) => bx.l >= M && bx.r <= W - M && bx.t >= M && bx.b <= H - M && !keep.some(q => hitR(bx, q)) && !placed.some(q => bx.l < q.r + M && bx.r > q.l - M && bx.t < q.b + M && bx.b > q.t - M);
  // the kept layout still clear of everything: leave it
  if (zoneLay.key === key && zoneLay.pos) {
    const placed = []; let clear = true;
    for (const el of els) { const p = zoneLay.pos[id(el)]; if (!p) { clear = false; break; } const bx = boxOf(p.x, p.y, p.w, p.h); if (!fits(bx, placed)) { clear = false; break; } placed.push(bx); }
    if (clear) { apply(zoneLay.pos); return; }
  }
  function apply(pos) { for (const el of els) { const p = pos[id(el)]; if (!p) continue; el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; el.style.fontSize = p.fs ? p.fs + 'px' : ''; } }
  for (const el of els) { el.style.left = el.style.top = el.style.fontSize = ''; }
  const base = els.map(el => ({ el, w: el.offsetWidth, h: el.offsetHeight, fs: parseFloat(getComputedStyle(el).fontSize) }));
  for (const scale of [1, 0.86, 0.74, 0.64]) {
    const pos = {}, placed = []; let ok = true;
    for (const { el, w: w0, h: h0, fs } of base) {
      const z = id(el), w = w0 * scale, h = h0 * scale, side = z.endsWith('L') ? -1 : z.endsWith('R') ? 1 : 0;
      const [ax, ay] = ZONE_AT[z];
      const x0 = Math.min(W - M - w / 2, Math.max(M + w / 2, ax * W)), y0 = Math.min(H - M - h / 2, Math.max(M + h / 2, ay * H));
      let got = null;
      // nearest clear place: up or down a little at a time, then in toward the middle (never past it), for the centre
      // ones a little to either side
      const xs = side ? [0, 1, 2, 3, 4, 5].map(k => x0 - side * k * W * 0.045).filter(x => side < 0 ? x < W / 2 - w / 2 : x > W / 2 + w / 2) : [0, 1, -1, 2, -2].map(k => x0 + k * W * 0.06);
      for (const x of xs) { for (let k = 0; k <= 30 && !got; k++) { const y = y0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * H * 0.025; const bx = boxOf(x, y, w, h); if (fits(bx, placed)) got = { x, y, bx }; } if (got) break; }
      if (!got) { ok = false; break; }
      placed.push(got.bx); pos[z] = { x: Math.round(got.x), y: Math.round(got.y), w, h, fs: scale < 1 ? +(fs * scale).toFixed(1) : 0 };
    }
    if (ok) { zoneLay = { key, pos }; apply(pos); return; }
  }
  // no clear layout at all: the spots stay where their style puts them
  zoneLay = { key: '', pos: null };
}
let zoneSent = '';
every(500, () => { if (!(G || current === 'scr-calib')) { $('hud-zones').classList.add('hidden'); return; } renderZones(); if (S.device === 'screen') { const k = JSON.stringify(zoneLabels()); if (k !== zoneSent) { zoneSent = k; sendState(); } } });

// ---------------- swing calibration ----------------
// 1. what you swing, your height and the carries you really hit; 2. five smooth full 7 iron swings;
// 3. three driver swings (optional); 4. the result: scale, steadiness and your bag. Works with the laptop
// camera or with the phone camera linked to the big screen.
const CB = { step: 'intro', impl: 'club', height: '', carry7: '', carryD: '', s7: [], sD: [], player: '' };
function calibUnits(m) { return S.units === 'yd' ? Math.round(m / YD) : Math.round(m); }
async function openCalib(who) {
  const name = who && S.profiles[who] ? who : playersList()[0], prof = profile(name);
  const tab = clubDistances(prof);
  Object.assign(CB, { step: 'intro', player: name, impl: prof.implement || 'club', height: prof.heightCm || '', carry7: calibUnits(tab.find(c => c.id === '7i').carry), carryD: '', s7: [], sD: [], rises: [], shortTry: [], shortOK: false });
  show('scr-calib');
  renderCalib();
  if (S.device === 'screen') { $('calib-msg').textContent = 'Swing in front of the phone camera'; return; }
  const ok = await startCamera($('calib-cam'), $('calib-msg'));
  if (!ok) return;
  tracker.setPreview($('calib-cam'));
  tracker.setPutt(false);
  tracker.setHandlers({
    onSwing: (s) => onSwing(s, null, 'local'),
    onState: (st, why) => { const t = { nobody: 'I can\'t see you yet', idle: { hands: 'I can\'t see your hands', low: 'Hands down in front of you, as at address', still: 'Hold still at address a moment', apart: 'Hands together on the club' }[why] || 'Stand still at address', address: 'Ready: swing!', backswing: 'Backswing...', downswing: '', follow: '', cooldown: '' }[st]; if (t != null && t !== '' && !(CB.noteT && performance.now() - CB.noteT < 3500 && st !== 'address' && st !== 'backswing')) $('calib-msg').textContent = t; },
    onReject: (t) => { if (CB.step === 's7' || CB.step === 'sD') { $('calib-msg').textContent = t; } },
    onZone: (id, rep) => zoneFire(id, rep), onZoneProgress: (id, k) => zoneShow(id, k)
  });
  tracker.setZoneLabels && tracker.setZoneLabels(zoneLabels);
  tracker.setArmed && tracker.setArmed(true);
  tracker.setLimits && tracker.setLimits(calLimits(profile(name)));
}
function closeCalib() { if (S.device === 'solo' && tracker) { tracker.setPreview($('hud-cam')); bindPlayTracker(); } if (S.device === 'camera') bindPhoneTracker(); const then = calibThen; calibThen = null; if (then && !G) { then(); return; } show(G ? null : 'scr-menu'); if (G) resumeGame(); else renderMenu(); }
$('calib-close').onclick = () => { stopAuto(); if (TR.on) closeTraining(); else closeCalib(); };
$('btn-calib').onclick = () => { leaveSetup(); openTraining(); };
function calibSwing(sw) {
  if (CB.step !== 's7' && CB.step !== 'sD') return;
  if (sw.putt || sw.rise == null || sw.rise < CAL_SHORT) { calNote('That looked like a chip. Make your full, smooth swing.'); return; }
  const list = CB.step === 's7' ? CB.s7 : CB.sD, rs = CB.rises = CB.rises || [];
  // A full swing is this player's own full swing (Andrew, Dec 29: his father-in-law's swing "is more limited in range of
  // motion ... that's exactly as he would swing on the course"). A shorter one that is a real swing counts once two of
  // them agree; a player whose swings so far were long and who makes one short one is asked for another.
  let note = '';
  if (sw.rise < CAL_FULL && !CB.shortOK) {
    const longs = rs.filter(r => r >= CAL_FULL).length, prevShort = CB.shortTry || [];
    if (longs >= 1) { calNote('That one was shorter than your others. Make another of your full swings.'); return; }
    const last = prevShort[prevShort.length - 1];
    if (last && Math.abs(last.rise - sw.rise) > 0.3 * Math.max(last.rise, sw.rise)) {
      // two short ones that don't agree: keep the newer one and ask again
      const i = list.indexOf(last.speed); if (i >= 0) list.splice(i, 1); const j = rs.indexOf(last.rise); if (j >= 0) rs.splice(j, 1);
      CB.shortTry = [{ rise: sw.rise, speed: sw.handSpeed }];
      list.push(sw.handSpeed); rs.push(sw.rise);
      calNote('Those two were different lengths. Make your usual full swing again.'); renderCalib(); return;
    }
    CB.shortTry = prevShort.concat([{ rise: sw.rise, speed: sw.handSpeed }]);
    if (CB.shortTry.length >= 2) CB.shortOK = true;
    note = 'Got it. If that\'s your full swing, keep going.';
  } else if (sw.rise >= CAL_FULL && CB.shortTry && CB.shortTry.length && !CB.shortOK) {
    // a short first one, then a long one: the short one was the slip
    for (const q of CB.shortTry) { const i = list.indexOf(q.speed); if (i >= 0) list.splice(i, 1); const j = rs.indexOf(q.rise); if (j >= 0) rs.splice(j, 1); }
    CB.shortTry = [];
  }
  { const p = profile(CB.player); learnAccepted(p, sw, performance.now() / 1000); S.profiles[CB.player] = p; }   // calibration swings also teach how this player sets up and swings
  list.push(sw.handSpeed); rs.push(sw.rise);
  if (note) calNote(note);
  SND.whoosh(1, CB.step === 's7' ? '7i' : 'D');
  const need = CB.step === 's7' ? 5 : 3;
  // a big "got it" on the picture and two bright notes, so it reads from your spot a few metres away
  CB.gotText = `Got it: ${Math.min(list.length, need)} of ${need}`; calibFlash(CB.gotText); setTimeout(() => SND.gotIt(), 250);
  if (list.length >= need) {
    const r = robust(list);
    // ask for a couple more if they were all over the place
    if (r.spread > 0.09 && list.length < need + 3) { CB.gotText = 'Got it. A couple more smooth ones'; calNote('Those varied quite a bit. A couple more smooth ones, please.'); renderCalib(); return; }
    CB.step = CB.step === 's7' ? 'askD' : 'done';
    if (CB.step === 'done') { finishCalib(); calibDoneAuto(); }
    else startAuto(6, calibNext, left => { const b = $('cb-d'); if (b) b.textContent = (+CB.carryD > 50 ? 'Driver swings' : 'Finish') + (left ? ` in ${left}` : ''); });
  }
  renderCalib();
}
// in calibration: a swing reaching at least this high counts as a full one for anyone, and down to CAL_SHORT as a
// compact full swing once two of them agree (lower than that is a chip)
const CAL_FULL = 1.0, CAL_SHORT = 0.42;
// a note about the last swing stays up a few seconds, over the "stand still" lines that follow it
function calNote(t) { $('calib-msg').textContent = t; CB.noteT = performance.now(); }
// the swing reader's limits while calibrating: the player's own, with any real swing down to CAL_SHORT read as full
const calLimits = p => ({ ...limitsFor(p), minRiseFull: CAL_SHORT });
function calibFlash(t) { const el = $('calib-got'); el.textContent = t; el.classList.remove('hidden'); clearTimeout(calibFlash.t); calibFlash.t = setTimeout(() => el.classList.add('hidden'), 1600); sendState(); }
// after the 7 iron swings: on to the driver swings if there's a driver carry to work from, or finish
function calibNext() {
  stopAuto();
  if (CB.step !== 'askD') return;
  if (+CB.carryD > 50) { CB.step = 'sD'; CB.sD = []; $('calib-msg').textContent = 'Now three driver swings'; }
  else { CB.step = 'done'; finishCalib(); calibDoneAuto(); }
  renderCalib();
}
function calibDoneAuto() { startAuto(30, () => { if (current === 'scr-calib') closeCalib(); }, left => { const b = $('cb-close'); if (b) b.textContent = left ? `Done (${left})` : 'Done'; }); }
function finishCalib() {
  const name = CB.player, prof = profile(name);
  const toM = v => S.units === 'yd' ? v * YD : v;
  const h = +CB.height; prof.heightCm = h > 100 && h < 230 ? h : (h > 3 && h < 8 ? null : prof.heightCm);
  const p = calibrateFrom(prof, CB.impl, CB.s7, toM(+CB.carry7), CB.sD.length ? CB.sD : null, +CB.carryD ? toM(+CB.carryD) : null);
  // the calibration swings are full ones, so they also say how far back this player's full swing goes
  { const rs = (CB.rises || []).slice().sort((a, b) => a - b); if (rs.length >= 3) { p.riseHist = rs.slice(-10); p.fullRise = Math.max(FULL_RISE_FLOOR, Math.min(4.2, rs[Math.floor(rs.length / 2)])); } CB.rises = []; CB.shortTry = []; CB.shortOK = false; }
  S.profiles[name] = p; save(); tabCache.key = '';
  // this player's own full-swing length goes to the swing reader from now on (and to the phone, with the state)
  if (tracker && tracker.setLimits) tracker.setLimits(limitsFor(p)); sendState();
  CB.result = p;
}
function renderCalib() {
  sendState();
  const el = $('calib-side'), u = U();
  const swingsLine = (list, need, club) => `<div class="cal-swings">${Array.from({ length: Math.max(need, list.length) }, (_, i) => `<span class="${i < list.length ? 'on' : ''}">${i < list.length ? Math.round(list[i] * 10) / 10 : i + 1}</span>`).join('')}</div><p class="small">Make ${need} full, smooth ${club} swings at your normal pace. Hand speed shows in metres a second as the camera reads it.</p>`;
  if (CB.step === 'intro') {
    el.innerHTML = `
      <h3>What Are You Swinging?</h3>
      <div class="choices three">${Object.entries(IMPLEMENTS).map(([k, v]) => impBtn(CB.impl === k, k, v)).join('')}</div>
      <p class="small">Each one gets its own calibration. The camera follows your hands, and they move faster with a light stick than with a real club.</p>
      <h3>About You</h3>
      <label class="field">Your height in cm <input id="cb-height" type="number" inputmode="numeric" placeholder="optional, e.g. 178" value="${esc(String(CB.height || ''))}"></label>
      <label class="field">How far your 7 iron really carries (${u}) <input id="cb-c7" type="number" inputmode="numeric" value="${esc(String(CB.carry7 || ''))}"></label>
      <label class="field">How far your driver carries (${u}) <input id="cb-cd" type="number" inputmode="numeric" placeholder="optional" value="${esc(String(CB.carryD || ''))}"></label>
      <p class="small">Not sure? Most players carry a 7 iron 130 to 160 yards. You can calibrate again any time.</p>
      <div class="row"><button id="cb-go" class="primary">Start: 7 Iron Swings</button></div>`;
    el.querySelectorAll('[data-impl]').forEach(b => b.onclick = () => { CB.impl = b.dataset.impl; renderCalib(); });
    const keep = () => { CB.height = $('cb-height').value; CB.carry7 = $('cb-c7').value; CB.carryD = $('cb-cd').value; };
    ['cb-height', 'cb-c7', 'cb-cd'].forEach(id => $(id).oninput = keep);
    $('cb-go').onclick = () => { keep(); if (!(+CB.carry7 > 20)) { toast('Put in how far your 7 iron carries'); return; } CB.step = 's7'; CB.s7 = []; CB.rises = []; $('calib-msg').textContent = 'Stand still at address, then swing'; renderCalib(); };
  } else if (CB.step === 's7') {
    el.innerHTML = `<h3>7 iron: swing ${Math.min(CB.s7.length + 1, 5)}</h3>${swingsLine(CB.s7, 5, '7 iron')}<div class="row"><button id="cb-redo">Start Over</button></div>`;
    $('cb-redo').onclick = () => { CB.s7 = []; renderCalib(); };
  } else if (CB.step === 'askD') {
    el.innerHTML = `<h3>7 Iron Done</h3>${swingsLine(CB.s7, 5, '7 iron')}<p>Three driver swings make long clubs more accurate${+CB.carryD ? '' : ' (put in your driver carry first)'}.</p>
      ${+CB.carryD ? '' : `<label class="field">Driver carry (${u}) <input id="cb-cd2" type="number" inputmode="numeric"></label>`}
      <div class="row"><button id="cb-d" class="primary">Driver Swings</button><button id="cb-skip">Skip, Finish</button></div>${zonesOn() ? '<p class="small">It goes on by itself. Hold a hand up over your head to go now, or out to the side to wait.</p>' : ''}`;
    if ($('cb-cd2')) $('cb-cd2').oninput = () => { CB.carryD = $('cb-cd2').value; };
    $('cb-d').onclick = () => { if (!(+CB.carryD > 50)) { if ($('cb-cd2')) { toast('Put in how far your driver carries'); return; } } calibNext(); };
    $('cb-skip').onclick = () => { stopAuto(); CB.step = 'done'; finishCalib(); calibDoneAuto(); renderCalib(); };
  } else if (CB.step === 'sD') {
    el.innerHTML = `<h3>Driver: swing ${Math.min(CB.sD.length + 1, 3)}</h3>${swingsLine(CB.sD, 3, 'driver')}<div class="row"><button id="cb-skip">Skip, Finish</button></div>`;
    $('cb-skip').onclick = () => { CB.sD = []; CB.step = 'done'; finishCalib(); calibDoneAuto(); renderCalib(); };
  } else if (CB.step === 'done' && CB.result) {
    const p = CB.result, c = p.cal[CB.impl];
    const tab = clubDistances(p);
    const sp = Math.round(c.spread * 100), carryWobble = Math.round(c.spread * 1.6 * +CB.carry7);
    el.innerHTML = `<h3>Calibrated: ${IMPLEMENTS[CB.impl].short}</h3>
      <p>Your ${c.n} swings were steady to about <b>±${sp}%</b>, so a normal 7 iron will read within about <b>±${carryWobble} ${u}</b> of ${CB.carry7}. ${sp > 6 ? 'That is a wide spread: a steadier camera, more light or smoother swings will tighten it.' : 'That is a good, steady reading.'}</p>
      <table class="cal-bag"><tr><th>Club</th><th>Carry</th></tr>${tab.filter(t => ['D', '3W', '4H', '5i', '7i', '9i', 'PW', 'SW'].includes(t.id)).map(t => `<tr><td>${clubById(t.id).name}</td><td>${calibUnits(t.carry)} ${u}</td></tr>`).join('')}</table>
      <p class="small">What the camera measures: how fast and on what path your hands move, your tempo and your body at impact. What it estimates: club speed, from your hands and this calibration. Only your own swings on a real course or a launch monitor can confirm the numbers.</p>
      <div class="row"><button id="cb-close" class="primary">Done</button><button id="cb-again">Calibrate Again</button></div>${zonesOn() ? '<p class="small">Hold a hand up over your head when you are done, or out to the side to keep reading.</p>' : ''}`;
    $('cb-close').onclick = () => { stopAuto(); closeCalib(); };
    $('cb-again').onclick = () => { stopAuto(); CB.step = 'intro'; renderCalib(); };
  }
}

// ---------------- Swing Training ----------------
// Replaces calibration (the plan of Dec 29 and 30, part 3; Andrew: calibration was "not helpful", "not clear what it's
// collecting or why swings aren't registering"). Pick what you swing and 15, 30 or 50 swings; the stance first; then
// each asked swing, which always counts, however slow or short, with a stick figure replay and the power read, kept with
// a hand up on the right or redone with a hand up on the left; and 30 second blocks of moves that aren't swings. The
// game says one calm line at a time and keeps the details out of sight. Stopping early keeps what's done.
const TR = { on: false, step: 'intro', player: '', impl: 'club', tier: 15, steps: [], i: 0, kept: [], falseMoves: 0, askedNo: 0, pending: null,
  block: null, stance: null, result: null, gotText: '', clipT: 0 };
// the camera line on the training screen: get set, ready, quiet for the swing (js/calm.js)
const TCALM = createCalm(t => { if (TR.on && current === 'scr-calib') $('calib-msg').textContent = t; },
  { enabled: () => TR.on && current === 'scr-calib' && TR.step === 'run' && !TR.pending });
const trainProf = () => profile(TR.player);
// a try's ball speed with a 7 iron, as play would take it (0 when the reader measured no speed)
function trainBall(sw) { if (!(sw.handSpeed > 0)) return 0; try { return makeShot({ ...sw, full: sw.rise == null || sw.rise >= 1, keyboard: false }, clubById('7i'), camProf(trainProf()), 'fairway', null).ballSpeed || 0; } catch (e) { return 0; } }
const trainSay = (t, cls, hold) => TCALM.say(t, cls, hold);
// the big words on the picture: what to do now, readable from a few metres away
function trainPrompt(t) { TR.gotText = t || ''; const el = $('calib-got'); el.textContent = TR.gotText; el.classList.toggle('hidden', !TR.gotText); el.classList.toggle('tr', TR.on); clearTimeout(calibFlash.t); sendState(); }
async function openTraining(who) {
  const name = who && S.profiles[who] ? who : playersList()[0], prof = profile(name);
  Object.assign(TR, { missed: 0, on: true, step: 'intro', player: name, impl: prof.implement || 'club', steps: [], i: 0, kept: [], falseMoves: 0, askedNo: 0, pending: null, block: null, stance: null, result: null });
  CB.player = name;
  const h2 = document.querySelector('#scr-calib .bar h2'); if (h2) h2.textContent = 'Swing Training';
  show('scr-calib');
  trainPrompt(''); $('calib-msg').textContent = '';
  renderTrain();
  if (S.device === 'screen') { $('calib-msg').textContent = 'Swing in front of the phone camera'; return; }
  const ok = await startCamera($('calib-cam'), $('calib-msg'));
  if (!ok) return;
  tracker.setPreview($('calib-cam'));
  tracker.setPutt(false);
  tracker.setHandlers({
    onSwing: s => onSwing(s, null, 'local'),
    onState: (st, why) => { trackSt = st; TCALM.state(st, why); },
    onReject: (t, r, e) => onReject(t, r, e),
    onZone: (id, rep) => zoneFire(id, rep), onZoneProgress: (id, k) => zoneShow(id, k)
  });
  tracker.setZoneLabels && tracker.setZoneLabels(zoneLabels);
  tracker.setZoneBig && tracker.setZoneBig(true);
  tracker.setArmed && tracker.setArmed(true);
  tracker.setLimits && tracker.setLimits(calLimits(prof));
}
function closeTraining() {
  if (tracker && tracker.setZoneBig) tracker.setZoneBig(false);
  clearInterval(TR.blockTimer); stopAuto();
  if (TR.on && TR.kept.length && !TR.result) finishTraining();   // stopping early keeps what's done
  TR.on = false; trainPrompt(''); $('calib-got').classList.remove('tr');
  const h2 = document.querySelector('#scr-calib .bar h2'); if (h2) h2.textContent = 'Calibrate My Swing';
  closeCalib();
}
// the next step of the session
function trainNext() {
  stopAuto(); clearInterval(TR.blockTimer); TR.pending = null; TR.block = null;
  if (TR.i >= TR.steps.length) { finishTraining(); TR.step = 'done'; trainPrompt('All done'); trainSay(''); startAuto(30, () => { if (current === 'scr-calib' && TR.on) closeTraining(); }, left => { const b = $('tr-close'); if (b) b.textContent = left ? `Done (${left})` : 'Done'; }); renderTrain(); return; }
  const s = TR.steps[TR.i];
  if (s.block) { trainBlock(s.block); return; }
  TR.step = 'run';
  trainPrompt(TRAIN.ASK[s.kind]);
  TCALM.fresh();
  renderTrain();
}
// ---- the stance: stand at address, then turn a little left and a little right and watch the line follow ----
// (Dec 30: nothing is saved here now; each shot in play starts straight, and this shows how turning moves it)
function trainStance() {
  TR.step = 'stance'; TR.stance = { part: 'address', since: 0, line: createStanceLine(aimFrom) };
  trainPrompt('Stand at address');
  $('calib-msg').textContent = 'Set up to the ball as if aiming straight at the target, and hold still.';
  renderTrain();
  clearInterval(TR.stanceTimer);
  TR.stanceTimer = setInterval(stanceTrainTick, 150);
}
function stanceTrainTick() {
  if (!TR.on || TR.step !== 'stance' || current !== 'scr-calib') { clearInterval(TR.stanceTimer); return; }
  const st = TR.stance, now = performance.now(), aim = st.line.step(now / 1000, stanceRaw(), trackSt);
  if (st.part === 'address') {
    if (st.line.base == null) return;
    st.part = 'left'; st.since = 0; SND.gotIt && SND.gotIt();
    trainPrompt('Now turn a little left'); $('calib-msg').textContent = 'Turn your feet, hips and shoulders together, as if aiming left of the target';
  } else {
    // a turn of 6 degrees or more the way asked, held for a moment (aim: + is right of the target)
    const want = st.part === 'left' ? -1 : 1;
    if (Math.sign(aim) === want && Math.abs(aim) >= 6) {
      if (!st.since) st.since = now;
      if (now - st.since < 800) return;
      SND.gotIt && SND.gotIt();
      if (st.part === 'left') { st.part = 'right'; st.since = 0; trainPrompt('Now a little right'); $('calib-msg').textContent = 'The same, aiming right of the target'; }
      else { clearInterval(TR.stanceTimer); trainPrompt('Got your stance'); setTimeout(() => { if (TR.on && TR.step === 'stance') trainNext(); }, 1500); }
    } else st.since = 0;
  }
  renderTrain();
}
// ---- a swing that was asked for: every try counts, however slow or short ----
function trainTry(sw, counted, reason) {
  if (TR.pending) return;
  const s = TR.steps[TR.i]; if (!s || !s.kind) return;
  // the power as play would take it: this swing's ball speed with a 7 iron, next to this player's full swings so far
  const bs = trainBall(sw), ref = TRAIN.median(TR.kept.filter(k => k.kind === 'full' && k.ball > 0).map(k => k.ball));
  const power = bs > 0 && ref ? Math.round(Math.min(1.2, bs / ref) * 100) : s.kind === 'full' && bs > 0 ? 100 : null;
  TR.pending = { kind: s.kind, sw, counted, reason, speed: sw.handSpeed || 0, ball: bs, rise: sw.rise, tempo: sw.backswing && sw.downswing ? sw.backswing / sw.downswing : null, power, t: performance.now() / 1000 };
  TR.step = 'review';
  SND.whoosh && SND.whoosh(1, '7i');
  trainPrompt('');
  $('calib-msg').textContent = 'Right hand up to keep it, left hand up to redo it';
  trainTakeClip();
  startAuto(8, trainKeep, left => { const b = $('tr-keep'); if (b) b.textContent = left ? `Keep (${left})` : 'Keep'; });
  renderTrain();
}
function trainKeep() {
  const r = TR.pending; if (!r) return;
  stopAuto();
  const p = trainProf(), e = r.sw;
  // everything asked for is a swing: what the reader turned down teaches it that this player's swing is a swing
  if (!r.counted) { learnRejected(p, { ...e, reason: r.reason }, r.t, limitsFor(p)); learnMissed(p, r.t + 0.01); }
  learnAccepted(p, e, r.t + 0.02);
  S.profiles[TR.player] = p;
  TR.kept.push({ kind: r.kind, speed: r.speed, ball: r.ball, rise: r.rise, tempo: r.tempo, counted: r.counted });
  saveTrainSwing(r);
  TR.i++; trainNext();
}
function trainRedo() { stopAuto(); TR.pending = null; trainNext(); }
// a swing the reader didn't see at all: the player says so (a hand up on the left, or the button), and it moves on.
// A near miss the reader turned down a moment ago then counts toward this player's swing, as "Missed my swing" does
function trainSkip() {
  if (TR.step !== 'run') return;
  const p = trainProf(); learnMissed(p, performance.now() / 1000); S.profiles[TR.player] = p;
  TR.missed = (TR.missed || 0) + 1; TR.i++; trainNext();
}
// the stick figure replay of the last try, in slow motion, on the side panel
// a stick figure replay in slow motion, from joint positions only, fitted to the canvas so the body fills it, with the
// hands' path behind it (blue going back, yellow coming down); it loops while alive() says so
function drawJointClip(c, clip, alive) {
  if (!c || !clip || !clip.frames || clip.frames.length < 5) return false;
  c.classList.remove('empty');
  const fr = clip.frames.filter(f => f.lm), t0 = fr[0].t, t1 = fr[fr.length - 1].t, start = performance.now();
  // the box round every joint in the clip, in picture units
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const f of fr) for (const p of f.lm) if (p[2]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  if (!(x1 > x0 && y1 > y0)) return false;
  const asp = 16 / 9;   // a picture unit across is wider than one down
  const draw = () => {
    if (!c.isConnected || !alive()) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), cw = c.width = Math.round((c.clientWidth || 320) * dpr), ch = c.height = Math.round((c.clientHeight || (c.clientWidth || 320) * 0.75) * dpr), g = c.getContext('2d');
    const bw = (x1 - x0) * asp, bh = y1 - y0, k = Math.min(cw * 0.86 / bw, ch * 0.86 / bh);
    const X = v => (clip.mirror ? x1 - v : v - x0) * asp * k + (cw - bw * k) / 2, Y = v => (v - y0) * k + (ch - bh * k) / 2;
    const t = t0 + (((performance.now() - start) / 1000) * 0.45) % (t1 - t0 + 0.8);
    let i = 0; while (i < fr.length - 1 && fr[i + 1].t <= t) i++;
    g.clearRect(0, 0, cw, ch);
    g.lineCap = 'round'; g.lineWidth = Math.max(3, cw / 90);
    for (let j = 1; j <= i; j++) { const a = fr[j - 1].lm, b = fr[j].lm; if (!a[5][2] || !b[5][2] || !a[6][2] || !b[6][2]) continue;
      g.strokeStyle = fr[j].t <= (clip.tTop || t0) ? 'rgba(110,180,255,0.85)' : 'rgba(255,214,90,0.9)';
      g.beginPath(); g.moveTo(X((a[5][0] + a[6][0]) / 2), Y((a[5][1] + a[6][1]) / 2)); g.lineTo(X((b[5][0] + b[6][0]) / 2), Y((b[5][1] + b[6][1]) / 2)); g.stroke(); }
    const f = fr[i];
    g.strokeStyle = 'rgba(150,240,190,0.98)'; g.lineWidth = Math.max(4, cw / 55);
    for (const [a, b] of RBONES) { const p = f.lm[a], q = f.lm[b]; if (!p[2] || !q[2]) continue; g.beginPath(); g.moveTo(X(p[0]), Y(p[1])); g.lineTo(X(q[0]), Y(q[1])); g.stroke(); }
    if (f.lm[0][2]) { g.fillStyle = 'rgba(150,240,190,0.98)'; g.beginPath(); g.arc(X(f.lm[0][0]), Y(f.lm[0][1]), Math.max(5, cw / 40), 0, 7); g.fill(); }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  return true;
}
function trainClip(clip) {
  if (!clip) return;
  TR.clip = clip; TR.clipT = performance.now();
  drawJointClip($('tr-replay'), clip, () => TR.on && TR.clip === clip);
}
// the clip of the last try: the swing's own clip, or the last few seconds of joints for one the reader turned down
function trainTakeClip() {
  if (S.device !== 'solo' || !tracker) return;
  const fallback = () => tracker.jointClip ? tracker.jointClip(3.2) : null;
  tracker.takeClip(c => trainClip(c && c.frames && c.frames.length >= 5 ? c : fallback()));
}
// ---- the 30 second blocks ----
function trainBlock(kind) {
  TR.step = 'block'; TR.block = { kind, end: performance.now() + TRAIN.BLOCK_SECONDS * 1000, move: 0, paused: 0 };
  trainPrompt(kind === 'not' ? TRAIN.MOVES[0] : 'Move around, and swing whenever you like');
  $('calib-msg').textContent = kind === 'not' ? 'None of these is a swing. Nobody has to answer.' : 'If I think I saw a swing, I\'ll ask';
  blockRun();
  renderTrain();
}
function blockRun() {
  clearInterval(TR.blockTimer);
  TR.blockTimer = setInterval(() => {
    const b = TR.block; if (!TR.on || !b || TR.step !== 'block') return;
    const left = b.end - performance.now();
    if (left <= 0) { clearInterval(TR.blockTimer); TR.i++; trainNext(); return; }
    if (b.kind === 'not') { const m = Math.floor((TRAIN.BLOCK_SECONDS * 1000 - left) / (TRAIN.MOVE_SECONDS * 1000)) % TRAIN.MOVES.length; if (m !== b.move) { b.move = m; trainPrompt(TRAIN.MOVES[m]); } }
    const el = $('tr-left'); if (el) el.textContent = Math.ceil(left / 1000) + ' s';
  }, 250);
}
// something the reader took for a swing in a block
function trainBlockSwing(sw) {
  const b = TR.block, p = trainProf(), t = performance.now() / 1000;
  if (b.kind === 'not') { learnNotSwing(p, t); S.profiles[TR.player] = p; TR.falseMoves++; renderTrain(); return; }
  // mix it up: freeze and ask
  b.paused = b.end - performance.now(); clearInterval(TR.blockTimer);
  TR.pending = { kind: 'mix', sw, counted: true, speed: sw.handSpeed || 0, rise: sw.rise, tempo: sw.backswing && sw.downswing ? sw.backswing / sw.downswing : null, t };
  TR.step = 'ask'; trainPrompt(''); $('calib-msg').textContent = 'Was that a swing? Right hand up for yes, left hand up for no';
  trainTakeClip();
  renderTrain();
}
function trainAnswer(yes) {
  const r = TR.pending, b = TR.block; if (!r || !b) return;
  const p = trainProf();
  if (yes) { learnAccepted(p, r.sw, r.t); TR.kept.push({ kind: 'mix', speed: r.speed, rise: r.rise, tempo: r.tempo, counted: true }); saveTrainSwing(r); }
  else { learnNotSwing(p, r.t); TR.askedNo++; }
  S.profiles[TR.player] = p;
  TR.pending = null; TR.step = 'block'; b.end = performance.now() + Math.max(3000, b.paused);
  trainPrompt('Move around, and swing whenever you like'); $('calib-msg').textContent = 'If I think I saw a swing, I\'ll ask';
  blockRun(); renderTrain();
}
// what the camera sent while training
function trainSwing(sw) {
  if (TR.step === 'run') trainTry(sw, true, null);
  else if (TR.step === 'block' && TR.block) trainBlockSwing(sw);
}
function trainReject(text, reason, e) {
  if (reason === 'practice' || !e || !(e.backswing > 0)) return;
  if (TR.step === 'run') {
    const sw = { ...e, handSpeed: (e.handSpeed || 0) * bodyScale(trainProf()), scaled: true };
    trainTry(sw, false, reason);
  }
}
// the end: this player's full swing sets 100% (the same clubs for everyone, so a full swing goes the bag's distance),
// their full swing's length is kept, and how long their chips and half swings go is kept for the power by size
function finishTraining() {
  const s = TRAIN.sums(TR.kept, TR.falseMoves, TR.askedNo, TR.missed || 0);
  let p = trainProf();
  const full = TR.kept.filter(k => k.kind === 'full');
  if (s.fullSpeeds.length >= 3) {
    const bag7 = clubDistances({ ...defaultPlayer(), driverMph: mphFor(BAG_YDS), gamma: 1 }).find(c => c.id === '7i').carry;
    p = calibrateFrom(p, TR.impl, s.fullSpeeds, bag7, null, null);
    const rs = full.map(k => k.rise).filter(v => v > 0).sort((a, b) => a - b);
    if (rs.length >= 3) { p.riseHist = rs.slice(-10); p.fullRise = Math.max(FULL_RISE_FLOOR, Math.min(4.2, rs[Math.floor(rs.length / 2)])); }
  }
  p.trained = { at: Date.now(), tier: TR.tier, impl: TR.impl, swings: s.swings, caught: s.caught, falseMoves: s.falseMoves, halfRise: s.halfRise, chipRise: s.chipRise, pitchRise: s.pitchRise, tempo: s.tempo,
    total: ((trainProf().trained || {}).total || 0) + s.swings };
  S.profiles[TR.player] = p; save(); tabCache.key = '';
  if (tracker && tracker.setLimits) tracker.setLimits(limitsFor(p));
  TR.result = s; sendState();
  return s;
}
// each kept try, as joint positions only (never a picture), on this computer
function saveTrainSwing(r) {
  const clip = TR.clip && performance.now() - TR.clipT < 15000 ? TR.clip : null;
  const rec = { at: Date.now(), player: TR.player, kind: r.kind, counted: r.counted, reason: r.reason || '', speed: r.speed, rise: r.rise, tempo: r.tempo,
    frames: clip ? clip.frames.map(f => ({ t: f.t, lm: f.lm })) : null };
  // one at a time, so none is lost to another being written
  TR.saveQ = (TR.saveQ || Promise.resolve()).then(() => addTrainSwing(rec)).catch(() => {});
}
function trainZones(hold) {
  if (TR.step === 'run') return { highL: ['Missed it', trainSkip] };
  if (TR.step === 'review') return { highR: ['Keep', trainKeep], highL: ['Redo', trainRedo] };
  if (TR.step === 'ask') return { highR: ['Yes', () => trainAnswer(true)], highL: ['No', () => trainAnswer(false)] };
  if (TR.step === 'done') return { top: ['Done', () => { stopAuto(); closeTraining(); }], ...hold };
  return null;
}
function renderTrain() {
  sendState();
  const el = $('calib-side');
  if (TR.step === 'intro') {
    const p = trainProf(), done = p.trained ? `<p class="small">${esc(TR.player)} has trained ${p.trained.total || p.trained.swings} swings so far. More always helps.</p>` : '';
    el.innerHTML = `
      <h3>Who's Training?</h3><div class="choices three tr-who">${playersList().map(n => `<button class="choice ${n === TR.player ? 'on' : ''}" data-trp="${esc(n)}"><b>${n === TR.player ? TICK_SVG : ''}${esc(n)}</b></button>`).join('')}<button class="choice add" id="tr-add" aria-label="Add New Player"><b>${PLUS_SVG}New Player</b></button></div>
      <h3>${esc(TR.player)}: What Are You Swinging?</h3>
      <div class="choices three">${Object.entries(IMPLEMENTS).map(([k, v]) => impBtn(TR.impl === k, k, v)).join('')}</div>
      <h3>How Many Swings?</h3>
      <div class="choices three">${[15, 30, 50].map(n => `<button class="choice" data-tier="${n}"><b>${n}</b><span>${n === 15 ? 'about 5 minutes' : n === 30 ? 'about 10 minutes' : 'about 15 minutes'}</span></button>`).join('')}</div>
      <p class="small">Stance, then swings, with two short breaks. Stopping early keeps what's done.</p>${done}`;
    el.querySelectorAll('[data-impl]').forEach(b => b.onclick = () => { TR.impl = b.dataset.impl; renderTrain(); });
    const pickTr = n => { if (!playersList().includes(n)) return; TR.player = n; CB.player = n; TR.impl = profile(n).implement || 'club'; if (tracker && tracker.setLimits) tracker.setLimits(calLimits(profile(n))); renderTrain(); };
    el.querySelectorAll('[data-trp]').forEach(b => b.onclick = () => pickTr(b.dataset.trp));
    if ($('tr-add')) $('tr-add').onclick = () => addPlayerBox($('tr-add'), n => { if (n && playersList().includes(n)) pickTr(n); else renderTrain(); });
    el.querySelectorAll('[data-tier]').forEach(b => b.onclick = () => {
      TR.tier = +b.dataset.tier; TR.steps = TRAIN.plan(TR.tier, TST.__trainSeed != null ? TST.__trainSeed : Date.now() % 1000); TR.missed = 0; TR.i = 0; TR.kept = [];
      const p = trainProf(); p.implement = TR.impl; S.profiles[TR.player] = p; save();
      if (S.device === 'solo' && S.stanceAim !== false) trainStance(); else trainNext();
    });
    return;
  }
  const n = TRAIN.swingsIn(TR.steps), at = Math.min(n, TR.kept.filter(k => k.kind !== 'mix').length + (TR.pending && TR.pending.kind !== 'mix' ? 1 : 0));
  const bar = `<div class="tr-bar"><i style="width:${(100 * TR.i / Math.max(1, TR.steps.length)).toFixed(1)}%"></i></div>`;
  if (TR.step === 'stance') {
    const st = TR.stance || {};
    el.innerHTML = `<h3>Your Stance</h3><p>${st.part === 'address' ? 'Set up to the ball as if aiming straight at the target, and hold still.' : st.part === 'left' ? 'Turn a little left, as if aiming left of the target.' : 'Now a little right.'}</p>
      <p class="small">In play, every shot starts straight at the target, and turning your body from there turns the shot. Putts keep their own aim.</p><div class="row"><button id="tr-skip">Skip</button></div>`;
    $('tr-skip').onclick = () => { clearInterval(TR.stanceTimer); trainNext(); };
  } else if (TR.step === 'run') {
    const s = TR.steps[TR.i];
    el.innerHTML = `<h3>Swing ${at + 1} of ${n}</h3>${bar}<p class="tr-ask">${TRAIN.ASK[s.kind]}</p><canvas id="tr-replay" class="tr-replay empty"></canvas><p class="small">If I didn't catch a swing, raise your left hand or press Missed it.</p><div class="row"><button id="tr-skip">Missed It</button><button id="tr-stop">Stop Here</button></div>`;
    $('tr-skip').onclick = trainSkip; $('tr-stop').onclick = () => closeTraining();
  } else if (TR.step === 'review') {
    const r = TR.pending;
    el.innerHTML = `<h3>Swing ${at} of ${n}: ${TRAIN.ASK[r.kind].replace(/^A /, '').toLowerCase()}</h3>${bar}<canvas id="tr-replay" class="tr-replay big empty"></canvas><p class="tr-power">${r.power != null ? `Power ${r.power}%` : 'Got it'}</p>
      <div class="row"><button id="tr-keep" class="primary">Keep</button><button id="tr-redo">Redo</button></div>`;
    $('tr-keep').onclick = trainKeep; $('tr-redo').onclick = trainRedo;
    if (TR.clip) trainClip(TR.clip);
  } else if (TR.step === 'block' || TR.step === 'ask') {
    const b = TR.block || {};
    el.innerHTML = `<h3>${b.kind === 'not' ? 'Not a swing' : 'Mix it up'}</h3>${bar}<p>${b.kind === 'not' ? 'Do what the picture says. None of it is a swing, so there\'s nothing to answer.' : 'Move around and swing whenever you like. If I think I saw a swing, I\'ll ask.'}</p>
      <p class="tr-ask" id="tr-left"></p>${TR.step === 'ask' ? '<canvas id="tr-replay" class="tr-replay big empty"></canvas><div class="row"><button id="tr-yes" class="primary">Yes, a Swing</button><button id="tr-no">No</button></div>' : ''}`;
    if ($('tr-yes')) { $('tr-yes').onclick = () => trainAnswer(true); $('tr-no').onclick = () => trainAnswer(false); }
  } else if (TR.step === 'done') {
    const s = TR.result || TRAIN.sums(TR.kept, TR.falseMoves, TR.askedNo, TR.missed || 0);
    el.innerHTML = `<h3>Training Done</h3><p>${esc(TRAIN.endLine(s))}</p><div class="row"><button id="tr-close" class="primary">Done</button><button id="tr-more">Train More</button></div>`;
    $('tr-close').onclick = () => { stopAuto(); closeTraining(); };
    $('tr-more').onclick = () => { stopAuto(); TR.step = 'intro'; TR.result = null; renderTrain(); };
  }
}

// ---------------- "Is this a swing?" after a round (the Swing Training plan, part 5) ----------------
// Up to five moments the reader wasn't sure about, shown right after the round as stick figure replays: swings it
// turned down for being slow, rushed or short of a follow-through, and odd ones it counted. Yes to one it turned down
// teaches it that this player's swing looks like that; no to one it counted is learned as a false read. Joint positions
// only, kept for this round alone. It can be skipped.
const UNSURE_MAX = 5;
function noteUnsure(kind, reason, e) {
  if (!G || G.challenge || S.device !== 'solo' || !tracker || !tracker.jointClip || S.input === 'keyboard') return;
  const clip = tracker.jointClip(3.2); if (!clip) return;
  const keep = {}; for (const k of ['backswing', 'downswing', 'rise', 'follow', 'tempo', 'settle', 'waggles', 'addrSpread', 'shape', 'legs', 'putt']) if (e[k] != null) keep[k] = e[k];
  (G.unsure = G.unsure || []).push({ kind, reason, at: performance.now() / 1000, clip, player: curPlayer().name, e: keep });
  if (G.unsure.length > 12) G.unsure.shift();
}
function askUnsure() {
  if (!G || !G.unsure || !G.unsure.length || $('unsure')) return;
  // turned-down swings first (those are what a player misses most), newest first
  const list = G.unsure.slice().sort((a, b) => (a.kind === 'reject' ? 0 : 1) - (b.kind === 'reject' ? 0 : 1) || b.at - a.at).slice(0, UNSURE_MAX);
  G.unsure = [];
  const box = document.createElement('div'); box.id = 'unsure'; box.className = 'unsure'; document.body.appendChild(box);
  let i = 0;
  const done = () => { box.remove(); save(); };
  const show = () => {
    if (i >= list.length) { done(); toast('Thanks. That helps me read your swing.'); return; }
    const u = list[i];
    box.innerHTML = `<div class="unsure-card"><div class="bar"><h2>Is This a Swing?</h2><span class="small">${i + 1} of ${list.length}</span></div>
      <p class="small">${esc(u.player)}: ${u.kind === 'reject' ? 'I didn\'t count this one.' : 'I counted this one.'}</p>
      <canvas class="tr-replay big empty"></canvas>
      <div class="row"><button class="primary" data-a="yes">Yes, a Swing</button><button data-a="no">No</button><button data-a="skip">Skip the Rest</button></div></div>`;
    drawJointClip(box.querySelector('canvas'), u.clip, () => box.isConnected && list[i] === u);
    box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a; if (a === 'skip') { done(); return; }
      const p = profile(u.player);
      if (a === 'yes' && u.kind === 'reject') { learnRejected(p, { ...u.e, reason: u.reason }, u.at, limitsFor(p)); learnMissed(p, u.at + 0.01); learnAccepted(p, u.e, u.at + 0.02); }
      if (a === 'no' && u.kind === 'swing') learnNotSwing(p, u.at);
      S.profiles[u.player] = p;
      if (tracker && tracker.setLimits && G && curPlayer() && curPlayer().name === u.player) tracker.setLimits(limitsFor(p));
      i++; show();
    });
  };
  show();
}

// ---------------- menu ----------------
function renderMenu() {
  syncLead();
  $('btn-be-camera').classList.toggle('hidden', !TOUCH);
  const box = $('menu-players');
  box.classList.add('hidden');
  box.innerHTML = '<span class="small">Players:</span>' + playersList().map((n, i) => `<span class="chip">${esc(n)} <button data-del="${i}" title="Remove">×</button></span>`).join('') + '<button id="add-player">Add Player</button>';
  box.querySelectorAll('[data-rbdel]').forEach(b => b.onclick = () => { if (S.players.length > 1) { S.players.splice(+b.dataset.rbdel, 1); save(); renderMenu(); } });
  $('add-player').onclick = () => {
    const chip = document.createElement('span'); chip.className = 'chip';
    chip.innerHTML = '<input type="text" maxlength="16" placeholder="Name" style="width:140px"> <button>Add</button>';
    box.insertBefore(chip, $('add-player'));
    const inp = chip.querySelector('input'); inp.focus();
    const add = () => { const v = inp.value.trim(); if (v && S.players.length < 4 && !S.players.includes(v)) { S.players.push(v); save(); } renderMenu(); };
    chip.querySelector('button').onclick = add; inp.onkeydown = e => { if (e.key === 'Enter') add(); };
  };
  // a round left part way through on this device
  { const rb = $('resume-box'), got = loadSaved();
    if (got) {
      const d = got.d, who = d.players[d.turn] && d.players[d.turn].name, multi = d.players.length > 1;
      const where = d.pending ? `finished hole ${got.spec._no}` : `hole ${got.spec._no}, shot ${Math.round(d.strokes) + 1}`;
      rb.innerHTML = `<div class="what"><b>Pick Up Your Round</b><span>${esc(got.d.challenge ? chBoardName(got.d.challenge) : got.c.name)} · ${where}${multi && !d.pending ? ' · ' + esc(String(who || '')) + ' to play' : ''}</span></div><div class="acts"><button id="btn-resume" class="primary">Resume</button><button id="btn-resume-drop">Start Fresh</button></div>`;
      rb.classList.remove('hidden');
      $('btn-resume').onclick = () => resumeRound();
      $('btn-resume-drop').onclick = () => { clearSaved(); renderMenu(); };
    } else { rb.classList.add('hidden'); rb.innerHTML = ''; }
  }
  renderPendingPosts();
  renderChallenge();
  $('menu-note').textContent = S.how === 'keys' ? 'Space to swing · arrows aim · up and down change club' : 'F for full screen';
  renderLink();
}
// ---- the week's challenges on the main menu (Andrew, Dec 31: "add a weekly poker and glass games to the main screen,
// make the round of golf 9 holes and make it weekly too"): three squares, the golf nine, Golf Poker and the Glass
// Field, each straight into its weekly game; the golf leaders and last week's winners under them ----
function startChallenge(ch) {
  playVia(async () => { await camForPlay(); challengeStart = ch; startRound(ch.course, ch.which); }, ch.title + ' · ' + ch.name);
}
const chBoardName = ch => `${ch.title}: ${ch.name}`;
function startWeekGame(kind) { pgKind = kind; backTo = 'scr-menu'; pgStart({ week: true, seed: GLASS.weekSeed() }); }
const TROPHY_SVG = '<svg class="sq-badge" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v3a5 5 0 0 1-10 0z M7 5H4.5a2.5 2.5 0 0 0 2.6 3.6 M17 5h2.5a2.5 2.5 0 0 1-2.6 3.6 M12 12v4 M8.5 20h7 M10 16h4l.6 4h-5.2z"/></svg>';
function renderChallenge() {
  const box = $('mc-box'), ch = CH.challenge(0); if (!box) return;
  if (!ch) { box.classList.add('hidden'); return; }
  const last = CH.challenge(-1), left = ch.daysLeft === 1 ? 'Last day' : ch.daysLeft + ' days left';
  const golfPic = THUMBS[ch.course.id];
  const sq = (id, pic, b, sub) => `<button class="choice sq mc-sq" id="${id}" aria-label="${b}${ch.weekly || id !== 'mc-play' ? ', weekly challenge' : ', ' + esc(ch.title)}"><img class="thumb" alt="" decoding="async" width="160" height="100"${pic ? ` src="${pic}"` : ''}>${TROPHY_SVG}<b>${b}</b><span>${sub}</span></button>`;
  // (until midnight tonight, Dec 31, the golf square is still December's month on Holly Hills; the games are weekly)
  box.innerHTML = `<div class="mc-head"><h3>${ch.weekly ? 'This Week' : 'Challenges'}</h3><span class="mc-left">${ch.weekly ? left : ''}</span><button id="mc-board" class="mc-boardbtn">Leaderboard</button></div>`
    + `<div class="choices squares mc-row">`
    + sq('mc-play', golfPic, 'Golf', esc(ch.name) + (ch.weekly ? '' : ` · ${ch.month}, ${left.toLowerCase()}`))
    + sq('mc-poker', MENU_THUMBS['poker-week'] || MENU_THUMBS.poker, 'Golf Poker', '<i class="mc-hint">Best hand wins</i>')
    + sq('mc-glass', MENU_THUMBS['glass-week'] || MENU_THUMBS.glass, 'Glass Field', '<i class="mc-hint">Top score wins</i>')
    + `</div><div class="mc-leads" id="mc-leads">${online() ? 'Loading the leaders…' : ''}</div>`
    + (last ? `<div class="mc-last" id="mc-last"></div>` : '');
  box.classList.remove('hidden');
  $('mc-play').onclick = () => startChallenge(ch);
  $('mc-poker').onclick = () => startWeekGame('poker');
  $('mc-glass').onclick = () => startWeekGame('glass');
  $('mc-board').onclick = () => openBoard(ch.course, ch.key, ch.holes, chBoardName(ch));
  if (!online()) return;
  const lead = async (c, el, label) => {
    let failed = false;
    const rows = await Promise.all(INPUTS.map(inp => BOARD.topRounds(c.key, c.holes, inp, 1).then(r => r[0] ? { inp, r: r[0] } : null).catch(() => { failed = true; return null; })));
    const got = rows.filter(Boolean);
    if (!el) return;
    if (failed && !got.length) { el.innerHTML = ''; return; }
    el.innerHTML = got.length ? `<span class="small">${label}</span>` + got.map(x => `<span class="mc-lead"><span class="badge ${x.inp}">${BOARD.BADGE[x.inp]}</span> ${esc(x.r.nickname)} ${BOARD.toPar(x.r.to_par)}</span>`).join('')
      : (label.startsWith('Golf') ? `<span class="small">No golf rounds yet ${ch.weekly ? 'this week' : 'this month'}. Set the first score.</span>` : '');
  };
  lead(ch, $('mc-leads'), 'Golf leaders:');
  if (last) lead(last, $('mc-last'), last.lastTitle + ':');
}
$('btn-play').onclick = () => { matchPick = null; renderCourses(); backTo = 'scr-menu'; show('scr-courses'); };
$('btn-practice').onclick = () => { backTo = 'scr-menu'; show('scr-practice'); };
// Swing Training straight from the front page (Andrew, Dec 30); with more than one player, it asks who first
$('btn-training').onclick = () => { calibThen = null; openTraining(); };
$('btn-range').onclick = () => { backTo = 'scr-practice'; show('scr-range'); };
$('btn-short').onclick = () => { backTo = 'scr-practice'; show('scr-short'); };
$('btn-games').onclick = () => { backTo = 'scr-practice'; show('scr-games'); };
document.querySelectorAll('[data-short]').forEach(b => b.onclick = () => playVia(async () => { await camForPlay(); startRound(SHORT, 'all', b.dataset.short); hud(); }, 'Short game · ' + b.querySelector('b').textContent));
document.querySelectorAll('[data-game]').forEach(b => b.onclick = () => { const pg = PRACTICE_GAMES.includes(b.dataset.game); playVia(async () => { await camForPlay(); startRound(pg ? courseForGame(b.dataset.game) : RANGE, 'all', b.dataset.game); hud(); }, (pg ? 'Practice · ' : 'Driving range · ') + b.querySelector('b').textContent); });
$('btn-setup').onclick = () => openSetup();
$('btn-input').onclick = () => { S.input = S.input === 'keyboard' ? 'camera' : 'keyboard'; save(); cameraIdle(); renderMenu(); };
$('btn-settings').onclick = () => openSettings();

let selCourse = null, randomSeed = Math.floor(Math.random() * 900) + 100;
// the course list, in groups: real-world courses, tropical ones, themed ones, and made-up ones to try
const GROUPS = [['traditional', 'Traditional', 'Classic courses and famous holes'], ['tropical', 'Tropical', 'Islands, lagoons and palms'], ['themed', 'Themed', 'Christmas, dinosaurs, pirates and more, with a few silly holes'], ['surprise', 'Surprise me', 'Courses made up by the game']];
const courseGroup = c => c.generated ? 'surprise' : c.group || (c.theme ? 'themed' : 'traditional');
// a strip in the course's own colours: sky, trees, fairway, sand and water
function courseStrip(c) {
  const st = STYLES[c.style] || STYLES.parkland, sky = (st.sky && st.sky[0]) || '#9fd0f5';
  const water = c.backdrop === 'sea' || c.holes.some(h => (h.hz || []).some(z => /ocean|water|pond|island|creek/.test(z.t))) ? st.water : st.rough;
  // a picture rendered from the game sits over the strip once it loads (tests/thumbs.cjs makes them); the strip shows until then
  const pic = THUMBS[c.generated ? 'gen-' + c.style : c.id];
  return `<span class="strip" style="background:linear-gradient(180deg, ${sky} 0 30%, ${st.hills || st.deep} 30% 45%, ${st.rough} 45% 62%, ${st.fairway} 62% 78%, ${st.sand} 78% 86%, ${water} 86%)">${pic ? `<img src="${pic}" alt="" loading="lazy" decoding="async" onload="this.classList.add('on')" onerror="this.remove()">` : ''}</span>`;
}
function renderCourses() {
  const list = [...COURSES, generateCourse(1, 9), generateCourse(2, 18), generateCourse(3, 9), generateCourse(4, 18), generateCourse(randomSeed, 9)];
  const card = (c, i) => `<button class="course" data-i="${i}">${courseStrip(c)}<b>${esc(c.name)}</b><span class="small">${esc(c.where)}</span><span class="meta">${c.holes.length} holes · par ${coursePar(c)} · ${S.units === 'yd' ? courseYards(c).toLocaleString() + ' yd' : Math.round(courseYards(c) * YD).toLocaleString() + ' m'}</span><span class="how">${esc(c.how)}</span><span class="rec" data-rec="${i}"></span></button>`;
  const groups = GROUPS.map(([id, name, sub]) => ({ id, name, sub, items: list.map((c, i) => [c, i]).filter(([c]) => courseGroup(c) === id) })).filter(g => g.items.length);
  $('course-jump').innerHTML = groups.map(g => `<button data-jump="${g.id}">${g.name}</button>`).join('') + '<button data-jump="range">Practice Range</button>';
  $('course-list').innerHTML = groups.map(g => `<section class="cgroup" id="cg-${g.id}"><h3>${g.name} <span class="small">${g.sub}</span></h3><div class="course-grid">${g.items.map(([c, i]) => card(c, i)).join('')}</div></section>`).join('');
  $('course-jump').querySelectorAll('[data-jump]').forEach(b => b.onclick = () => {
    if (b.dataset.jump === 'range') { backTo = 'scr-courses'; show('scr-range'); return; }
    const el = $('cg-' + b.dataset.jump); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  if (online()) courseRecords(list);
  boardList = list;
  $('course-list').querySelectorAll('.course').forEach(b => b.onclick = async () => {
    const c = list[+b.dataset.i];
    if (matchPick) { newMatch(c, $('sel-holes').value); return; }
    const which = $('sel-holes').value, part = partName(c, which).replace(/^, /, ' · ');
    playVia(async () => { await camForPlay(); askStyle(() => startRound(c, which)); }, c.name + part, { level: true });
  });
  if (S.format === 'skins') S.format = 'stroke';   // (Skins is picked in the turns question now)
  $('sel-format').value = S.format || 'stroke';
  holesUi();
}
// 3, 9 or 18 holes: the buttons pick how many (the last way is remembered) and the list beside them which ones
const HOLES_FIRST = { 3: 't1', 9: 'front', 18: 'all' };
const holesCount = w => w === 'all' ? 18 : w === 'front' || w === 'back' ? 9 : 3;
function holesUi() {
  const sel = $('sel-holes'); if (!sel) return;
  if (S.holes && [...sel.options].some(o => o.value === S.holes) && !sel.dataset.set) { sel.value = S.holes; sel.dataset.set = '1'; }
  const n = holesCount(sel.value);
  document.querySelectorAll('.holes-pick [data-hn]').forEach(b => { b.classList.toggle('on', +b.dataset.hn === n); b.onclick = () => { sel.value = HOLES_FIRST[b.dataset.hn]; S.holes = sel.value; save(); holesUi(); }; });
  sel.onchange = () => { S.holes = sel.value; save(); holesUi(); };
}
$('sel-format').onchange = () => { S.format = $('sel-format').value; save(); };
$('btn-random').onclick = () => { randomSeed = Math.floor(Math.random() * 9000) + 100; renderCourses(); const el = $('cg-surprise'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); toast('New course added to Surprise me'); };

// ---------------- setup screen ----------------
let checkTimer = null;
async function openSetup() {
  backTo = G ? null : 'scr-menu';
  show('scr-setup');
  const ok = await startCamera($('setup-cam'), $('setup-msg'));
  camDiag($('setup-diag'));
  if (!ok) { clearInterval(checkTimer); checkTimer = setInterval(() => camDiag($('setup-diag')), 700); return; }
  tracker.setPreview($('setup-cam'));
  tracker.setHandlers({
    onSwing: (s, r) => setupSwing(s, r),
    onState: st => { const t = { nobody: 'I can\'t see anyone yet', idle: 'Stand still at address to start', address: 'Ready: swing!', backswing: 'Backswing...', downswing: 'Downswing...', follow: 'Follow-through...', cooldown: '' }[st]; if (t) $('setup-msg').textContent = t; },
    onReject: (t) => { $('swing-test').textContent = t; }
  });
  const cams = await listCameras();
  $('sel-camera').innerHTML = '<option value="">Default camera</option>' + cams.map((c, i) => `<option value="${esc(c.deviceId)}" ${c.deviceId === S.cameraId ? 'selected' : ''}>${esc(c.label || 'Camera ' + (i + 1))}</option>`).join('');
  clearInterval(checkTimer);
  checkTimer = setInterval(() => { renderChecks(); camDiag($('setup-diag')); }, 500);
}
$('btn-cam-restart').onclick = async () => { const bt = $('btn-cam-restart'); bt.textContent = 'Restarting...'; bt.disabled = true; try { const ok = await restartCamera($('setup-cam'), $('setup-msg')); if (ok && current === 'scr-setup') openSetup(); } finally { bt.textContent = 'Restart camera'; bt.disabled = false; } };
$('btn-phone-restart').onclick = async () => { const bt = $('btn-phone-restart'); bt.textContent = 'Restarting...'; bt.disabled = true; try { const ok = await restartCamera($('phone-cam'), $('phone-msg')); if (ok) bindPhoneTracker(); } finally { bt.textContent = 'Restart camera'; bt.disabled = false; } };
every(700, () => { if (current === 'scr-phone') camDiag($('phone-diag')); });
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
  const mph = sw.handSpeed * swingFactor(prof) * lever(prof, clubById('7i')) * MPH;
  let t = `Swing seen. Tempo ${sw.tempo.toFixed(1)} to 1 (pros are about 3 to 1). About ${Math.round(mph)} mph with a 7 iron.`;
  if (!sw.full) t = `Short swing seen (chip). Tempo ${sw.tempo.toFixed(1)} to 1.`;
  if (reading && reading.launch != null) t += ` Ball launched about ${Math.round(reading.launch)}°.`;
  if (reading && reading.hit) t += ' Ball hit.';
  $('swing-test').textContent = t;
}

// ---------------- settings: tabs, switches and sliders ----------------
// Each setting: key, label, choices (or 'toggle' / 'slider'), a short help line, and when it applies.
const isCam = () => S.input !== 'keyboard';
const SET = {
  readySound: ['Ready Sound', [['pulse', 'Chime, then a pulse'], ['chime', 'Chime only'], ['off', 'Off']], 'Tells you the camera is ready for your swing, so you can keep your eyes on the ball. The pulse plays for as long as it is ready, and stops while you swing.', isCam],
  input: ['How You Swing', [['keyboard', 'Keyboard or touch'], ['camera', 'Camera reads my swing']]],
  assist: ['Shot Help', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], 'How much small misses are smoothed. Big mistakes still happen.'],
  hand: ['Golfer', [['right', 'Right-handed'], ['left', 'Left-handed']]],
  units: ['Distances', [['yd', 'Yards'], ['m', 'Metres']]],
  putting: ['Putting', [['auto', 'Putt for me on the green'], ['swing', 'I make the stroke']], null, isCam],
  gimme: ['Gimmes', [[0, 'None'], [0.6, '2 ft'], [0.9, '3 ft'], [1.5, '5 ft']], 'A ball that stops this close is picked up, and the tap-in counts as a stroke. A ball within 6 inches always drops in.'],
  ghosts: ['Ghosts', 'toggle', 'Small markers where the best few players on the leaderboard left each shot on this hole.'],
  nearGreen: ['Short Shots Near the Green', 'toggle', 'With the camera, within about 60 yards of the hole a full swing is cut down to the shot that\'s left: a three-quarter swing reaches the hole. Off: every swing is full length.', isCam],
  aimGuide: ['Aim Guide', [['full', 'Full Guide'], ['line', 'Direction Only']], 'Full shows the ball\'s flight, wind and all; Direction only leaves the wind to you. On the courses. The practice games always use direction only, and the challenge always shows the full guide.'],
  matchNudge: ['Match Reminders', 'toggle', 'In an online match, a short note between shots when your friends are a hole or more ahead of you, or a hole back.'],
  holeReplay: ['Hole-Out Replays', 'toggle', 'Watch it again from by the hole when you hole out from off the green.'],
  device: ['This Device', [['solo', 'Camera and game'], ['screen', 'Big screen only'], ['camera', 'Phone camera']], 'Big screen only: your phone is the camera.', isCam],
  view: ['Camera Position', [['face-on', 'In front of me'], ['down-the-line', 'Behind me']], 'In front works best: it must see you head to feet, and the club at the top.', isCam],
  mirror: ['Mirror the Preview', 'toggle', null, isCam],
  facing: ['Phone Camera', [['user', 'Front'], ['environment', 'Back (sharper)']], null, () => isCam() && S.device !== 'screen'],
  model: ['Body Tracking', [['full', 'Accurate'], ['lite', 'Fast']], 'Fast is for older laptops.', isCam],
  readBall: ['Read the Wiffle Ball', 'toggle', 'Uses the ball to measure launch and line.', isCam],
  replay: ['Swing Replay', 'toggle', 'Slow motion after each swing. R plays it again.', isCam],
  zones: ['Hand Controls', 'toggle', 'Hold one hand up at a marked spot to aim, curve the shot, set spin or move on, with nothing to touch.', isCam],
  autoNext: ['Move On by Itself', 'toggle', 'With the camera, the scorecard and calibration go on to the next step after a few seconds.', isCam],
  weather: ['Weather and Light', [['changes', 'Changes each round'], ['clear', 'Always clear midday']], 'Morning, late afternoon or sunset light, and now and then haze, cloud, light rain or sea fog by the sea. Light rain makes fairways softer and greens slower.'],
  wind: ['Wind', [['off', 'Off'], ['light', 'Light'], ['breezy', 'Breezy'], ['windy', 'Windy']], 'Each hole gets its own. Links and seaside courses blow a little harder.'],
  firm: ['Fairways', [['soft', 'Soft'], ['normal', 'Normal'], ['firm', 'Firm']], 'Firm fairways bounce and run.'],
  greens: ['Green Speed', [['slow', 'Slow'], ['medium', 'Medium'], ['fast', 'Fast']]],
  sound: ['Sound', 'toggle'],
  volSfx: ['Shots and the Ball', 'slider'],
  music: ['Music', 'toggle'], volMusic: ['Music volume', 'slider'],
  ambience: ['Course Sounds', 'toggle', 'Birds, water and wind.'], volAmb: ['Course sounds volume', 'slider'],
  // (in Settings each of these two shows its volume and its switch on one row, as in the sound panel on the course)
  windNoise: ['Wind Noise', 'toggle', 'Turn the wind off and keep the birds.'],
  quality: ['Graphics', [[0.6, 'Fast'], [1, 'Normal'], [2, 'Best']], 'Fast suits older laptops and projectors.'],
  flyover: ['Hole Flyover', 'toggle', 'A look down each hole before you tee off.'],
  jolt: ['Perfect-Strike Jolt', 'toggle', 'The screen shake, sparks and buzz on a perfect hit.'],
  stanceAim: ['Stance Aiming', 'toggle', 'Turn your stance at address and the aim line follows. Small wobbles are ignored, and it holds once you start back. Not for putts.', isCam],
  stanceSens: ['Stance Sensitivity', [['low', 'Low'], ['normal', 'Normal'], ['high', 'High']], 'How far the aim line moves when you turn your stance. On Normal, turned 15 degrees it aims about 8; High is the old, quicker setting.', () => isCam() && S.stanceAim !== false],
  speed: ['Speed Readout', 'toggle', 'A small line at the top of the screen: pictures drawn a second, the slowest one, and how long each look of the body tracking takes.']
};
// ---- Beginner, Intermediate and Advanced (Andrew, Dec 30: "keeping all the granular settings but having 'beginner
// intermediate and advanced' quick settings that toggle a bunch of these"). A level sets only what makes the game
// easier or harder; every setting stays in its tab, and a change by hand afterwards reads as Custom. Nothing changes
// until a level is tapped. Shot help is each player's own (Player setup), so a level sets it for every player on this
// device; the rest are this device's settings. The challenge keeps its own locked settings whatever the level.
const LEVELS = LV.LEVELS;
const LEVEL_NAME = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
const LEVEL_SAYS = {
  beginner: 'Full aim guide, no wind, 5 ft gimmes, high shot help, slow greens, soft fairways, putts played for you, short swings near the green.',
  intermediate: 'Full aim guide, light wind, 3 ft gimmes, medium shot help, medium greens, normal fairways, putts played for you, short swings near the green.',
  advanced: 'Direction-only aim guide, windy, no gimmes, low shot help, fast greens, firm fairways, you make every putt, every swing full length.'
};
function levelValue(k) {
  if (k === 'putting') return S.puttingSet ? S.putting : 'auto';
  if (k === 'nearGreen') return S.nearGreen !== false;
  if (k === 'assist') { const a = [...new Set(playersList().map(n => profile(n).assist || 'medium'))]; return a.length === 1 ? a[0] : null; }
  return S[k];
}
function levelNow() {
  for (const [key, L] of Object.entries(LEVELS)) if (Object.entries(L).every(([k, v]) => String(levelValue(k)) === String(v))) return key;
  return 'custom';
}
function applyLevel(key) {
  const L = LEVELS[key]; if (!L) return;
  for (const [k, v] of Object.entries(L)) {
    if (k === 'assist') { for (const n of playersList()) profile(n).assist = v; continue; }
    if (k === 'putting') S.puttingSet = true;
    S[k] = v;
  }
  save(); applySettings();
}
function levelHtml(id) {
  const now = levelNow();
  const chips = levelChips();
  let says = now === 'custom' ? (id === 'set-level' ? 'Custom: set by hand in the tabs below. Tap a level to set them all at once.' : 'Custom: set by hand in Settings. Tap a level to set them all at once.') : LEVEL_NAME[now] + ': ' + LEVEL_SAYS[now];
  if (!isCam()) says = says.replace(', putts played for you', '');
  if (G && G.challenge) says += ' The challenge keeps its own locked settings.';
  const counts = now === 'custom' && !(G && G.challenge) ? levelCounts() : null;
  return `<div class="level-row" id="${id}"><span class="level-l">Level</span><div class="seg">${Object.keys(LEVELS).map(k => `<button data-level="${k}" class="${now === k ? 'on' : ''}">${LEVEL_NAME[k]}</button>`).join('')}<button class="custom ${now === 'custom' ? 'on' : ''}" disabled>Custom</button></div><div class="level-chips" role="list" aria-label="${esc(says)}">${chips}</div>${counts ? `<div class="level-counts">Scores count as <b>${LEVEL_NAME[counts]}</b></div>` : ''}</div>`;
}
const LI = {
  aim: '<path d="M4 18c4-10 12-12 16-12"/><circle cx="20" cy="6" r="1.8" class="f"/>',
  line: '<path d="M4 18L20 6"/>',
  wind: '<path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3"/>',
  gimme: '<path d="M7 20V4l10 4-10 4"/><ellipse cx="12" cy="20" rx="7" ry="1.6"/>',
  help: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>',
  green: '<ellipse cx="12" cy="15" rx="9" ry="4.5"/><path d="M12 15V4l5 2-5 2"/>',
  fair: '<path d="M3 17c4-3 7 2 11-1s5-6 7-6"/><path d="M3 21h18"/>',
  putt: '<path d="M8 3l2 15h5"/><circle cx="18" cy="19" r="1.6" class="f"/>',
  near: '<path d="M4 19c3-8 7-10 10-10"/><path d="M14 9l-3-1M14 9l-1 3"/><path d="M17 19h4"/>'
};
const lico = k => `<svg viewBox="0 0 24 24" aria-hidden="true" class="lic">${LI[k]}</svg>`;
function levelChips() {
  const v = k => levelValue(k), a = v('assist');
  const g = +v('gimme'), w = v('wind');
  const list = [
    [v('aimGuide') === 'line' ? 'line' : 'aim', v('aimGuide') === 'line' ? 'Line only' : 'Full guide'],
    ['wind', { off: 'No wind', light: 'Light wind', breezy: 'Breezy', windy: 'Windy' }[w] || 'Wind'],
    ['gimme', g ? `${g === 0.6 ? 2 : g === 0.9 ? 3 : g === 1.5 ? 5 : Math.round(g * 3.28)} ft gimme` : 'No gimme'],
    ['help', a ? { low: 'Low help', medium: 'Some help', high: 'High help' }[a] : 'Mixed help'],
    ['green', { slow: 'Slow greens', medium: 'Medium greens', fast: 'Fast greens' }[v('greens')] || 'Greens'],
    ['fair', { soft: 'Soft fairways', normal: 'Normal fairways', firm: 'Firm fairways' }[v('firm')] || 'Fairways']
  ];
  if (isCam()) list.push(['putt', v('putting') === 'swing' ? 'You putt' : 'Auto putt'], ['near', v('nearGreen') ? 'Easy chips' : 'Full swings']);
  return list.map(([k, t]) => `<span class="lchip" role="listitem">${lico(k)}${tc(t)}</span>`).join('');
}
function bindLevel(root, redraw) { root.querySelectorAll('[data-level]').forEach(b => b.onclick = () => { applyLevel(b.dataset.level); redraw(); }); }
const TABS = [
  ['play', 'Play', ['putting', 'gimme', 'nearGreen', 'aimGuide', 'holeReplay', 'ghosts', 'matchNudge']],
  ['swing', 'Camera', ['view', 'mirror', 'facing', 'model', 'readBall', 'replay', 'zones', 'autoNext', 'stanceAim', 'stanceSens']],
  ['course', 'Course', ['weather', 'wind', 'firm', 'greens']],
  ['sound', 'Sound', ['readySound', 'sound', 'volSfx', 'music', 'ambience', 'windNoise']],
  ['display', 'Display', ['quality', 'flyover', 'jolt', 'speed']]
];
// (in the glass field's warehouse the music is off unless it is turned on there: Andrew, Dec 29)
const ON = k => k === 'music' && isGlass() ? S.glassMusic === true : S[k] !== false;
const SET_VOL = { music: 'volMusic', ambience: 'volAmb' };
function ctrlHtml(k) {
  const d = SET[k]; if (!d) return '';
  const [label, opts, help, when] = d;
  if (when && !when()) return '';
  let c;
  if (opts === 'toggle') c = (SET_VOL[k] ? `<input type="range" min="0" max="100" step="5" data-vol="${SET_VOL[k]}" value="${Math.round((S[SET_VOL[k]] ?? 1) * 100)}" aria-label="${label} volume">` : '') + `<button class="sw ${ON(k) ? 'on' : ''}" data-tog="${k}" role="switch" aria-checked="${ON(k)}" aria-label="${label}"><span></span></button>`;
  else if (opts === 'slider') c = `<input type="range" min="0" max="100" step="5" data-vol="${k}" value="${Math.round((S[k] ?? 1) * 100)}" aria-label="${label}">`;
  else c = `<div class="seg">${opts.map(([v, t]) => `<button data-k="${k}" data-v="${v}" class="${String(k === 'putting' ? (S.puttingSet ? S.putting : 'auto') : S[k]) === String(v) ? 'on' : ''}">${tc(t)}</button>`).join('')}</div>`;
  return `<div class="set-row"><div class="set-l"><div class="set-name">${label}${help ? `<button class="info" data-info aria-expanded="false" aria-label="About ${label}">i</button>` : ''}</div>${help ? `<div class="help hid">${help}</div>` : ''}</div><div class="set-c">${c}</div></div>`;
}
// what each change does at once, so a change made in the middle of a hole shows on the same shot
function applySetting(k) {
  if (k === 'putting') S.puttingSet = true;   // picked by the player, so it holds from now on
  // the Ghosts switch works at once (Andrew, Dec 29): off clears them; on loads this hole's and shows them for a few
  // seconds once the menus close, then they fade for the shot as usual
  if (k === 'ghosts' && G && G.mode === 'course') { if (S.ghosts === false) { view.setGhosts(null); ghostShow.pending = false; } else { ghostShow.pending = true; showGhosts(G.hole); } }
  save();
  if (['sound', 'ambience', 'music', 'windNoise', 'volSfx', 'volAmb', 'volMusic'].includes(k)) SND.setOptions(soundOpts());
  if (k === 'device') setDevice(S.device);
  if (k === 'quality') view.setQuality(S.quality);
  if (k === 'model' && tracker) tracker.loadModel(S.model);
  if (k === 'facing') trackerStarted = false;
  if (k === 'view' && tracker) tracker.setView(S.view);
  if (k === 'wind' && G) { G.wind = makeWind(); applyWind(); if (G.phase === 'ready') showPreview(); hud(); }
  if ((k === 'firm' || k === 'greens') && G && !lockedSetup()) { applyConditions(); if (G.phase === 'ready') showPreview(); hud(); }
  if (k === 'input') { cameraIdle(); if (G && S.input !== 'keyboard') camForPlay(); }   // back to the camera mid-round: start it again
  if ((k === 'input' || k === 'units' || k === 'hand') && G) { if (G.phase === 'ready') showPreview(); hud(); }
}
function bindCtrls(root, redraw) {
  bindInfo(root);
  root.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
    const k = b.dataset.k; let v = b.dataset.v;
    if (v === 'true') v = true; else if (v === 'false') v = false; else if (!isNaN(+v) && k !== 'device') v = +v;
    S[k] = v; applySetting(k); redraw();
  });
  root.querySelectorAll('[data-tog]').forEach(b => b.onclick = () => { const k = b.dataset.tog; if (k === 'music' && isGlass()) S.glassMusic = !ON(k); else S[k] = !ON(k); applySetting(k); redraw(); });
  root.querySelectorAll('[data-vol]').forEach(r => r.oninput = () => { S[r.dataset.vol] = +r.value / 100; applySetting(r.dataset.vol); });
}
// a small i opens the line that explains a setting (Andrew, Dec 30: less text on screen)
function bindInfo(root) {
  root.querySelectorAll('[data-info]').forEach(b => b.onclick = e => { e.stopPropagation(); const h = b.closest('.set-l').querySelector('.help'); if (!h) return; const open = h.classList.toggle('hid') === false; b.setAttribute('aria-expanded', String(open)); b.classList.toggle('on', open); });
}
document.querySelectorAll('[data-more-help]').forEach(b => b.onclick = () => { const m = b.parentElement.querySelector('.more-help'); const open = m.classList.toggle('hid') === false; b.setAttribute('aria-expanded', String(open)); b.classList.toggle('on', open); });
let setTab = 'play';
function openSettings(tab) {
  backTo = G ? null : (S.device === 'camera' ? 'scr-phone' : 'scr-menu');
  if (tab) setTab = tab;
  closePops();
  renderSettings();
  show('scr-settings');
}
function renderSettings() {
  const tabs = TABS.filter(t => t[0] !== 'swing' || isCam());
  if (!tabs.some(t => t[0] === setTab)) setTab = 'play';
  const cur = tabs.find(t => t[0] === setTab);
  let html = levelHtml('set-level') + `<div class="tabs" role="tablist">${tabs.map(([id, name]) => `<button role="tab" data-tab="${id}" class="${id === setTab ? 'on' : ''}">${name}</button>`).join('')}</div><div class="tab-body">`;
  html += cur[2].map(ctrlHtml).join('');
  if (setTab === 'play') html += `<div class="set-row"><div class="set-l"><div class="set-name">Players</div><div class="help">Each golfer's name, hand, height, shot help, distances and calibration.</div></div><div class="set-c"><button id="set-players">Player Setup</button></div></div>`;
  if (setTab === 'swing') html += `<div class="set-row"><div class="set-l"><div class="set-name">Camera setup</div><div class="help">Pick which camera, mark the ball on the mat, and try a test swing.</div></div><div class="set-c"><button id="set-camsetup">Camera Setup</button></div></div>`;
  if (setTab === 'swing') html += `<div class="set-row" id="set-reads"><div class="set-l"><div class="set-name">Swing reader recordings</div><div class="help">Kept when you press Not a swing or Missed my swing: the last 20, on this device. Each holds about 10 seconds of the positions of your joints and what the reader decided. No pictures or video. <span class="rd-n"></span></div></div><div class="set-c"><button id="reads-save">Save as a File</button><button id="reads-clear">Delete</button></div></div>`;
  if (setTab === 'play') html += `<div class="set-foot"><button id="set-reset">Reset Settings to Defaults</button><span class="help">Keeps your players, calibration and club distances.</span></div>`;
  html += '</div>';
  $('settings').innerHTML = html;
  $('settings').querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { setTab = b.dataset.tab; renderSettings(); });
  bindCtrls($('settings'), renderSettings); bindLevel($('settings'), renderSettings);
  bindReadsRow();
  if ($('set-reset')) $('set-reset').onclick = () => {
    for (const k of Object.keys(SET)) { if (k in DEFAULTS) S[k] = DEFAULTS[k]; else delete S[k]; applySetting(k); }
    toast('Settings back to their defaults'); renderSettings();
  };
  if ($('set-calib')) $('set-calib').onclick = () => openTraining();
  if ($('set-players')) $('set-players').onclick = () => openPlayers();
  if ($('set-camsetup')) $('set-camsetup').onclick = () => openSetup();
  $('settings').querySelectorAll('[data-cal]').forEach(inp => inp.onchange = () => {
    const name = playersList()[+inp.dataset.cal]; const v = +inp.value; if (!v) return;
    const yd = S.units === 'yd' ? v : v / YD;
    const p = profile(name);
    // scale the player's speed so the 7 iron carries that far
    let lo = 40, hi = 140;
    for (let i = 0; i < 25; i++) { const mid = (lo + hi) / 2; const t = clubDistances({ ...p, driverMph: mid }).find(c => c.id === '7i').carry / YD; if (t < yd) lo = mid; else hi = mid; }
    const newMph = (lo + hi) / 2;
    const kk = newMph / p.driverMph; p.factor *= kk; if (p.cal) for (const c of Object.values(p.cal)) if (c) c.factor *= kk; p.driverMph = newMph;
    S.profiles[name] = p; save(); toast(`${name}: 7 iron set to ${v} ${U()}`);
    if (G && G.phase === 'ready') { placeForShot(); hud(); }
  });
  if ($('reset-bag')) $('reset-bag').onclick = () => { for (const n of playersList()) { const p = profile(n); p.bag = {}; } save(); toast('Measured club distances cleared'); renderSettings(); };
  if ($('reset-learn')) $('reset-learn').onclick = () => { for (const n of playersList()) { const p = profile(n); relearn(p); S.profiles[n] = p; } save(); applyLimits(); toast('I\'ll learn your swing again from the next few full swings'); };
}

// ---------------- quick controls on the play screen: sound, and the wind ----------------
function closePops() { for (const id of ['pop-sound', 'pop-wind']) { const el = $(id); if (el) el.classList.add('hidden'); } }
function togglePop(id) {
  const el = $(id), open = el.classList.contains('hidden');
  closePops();
  if (!open || !G || current !== null || G.paused) return;
  const draw = () => {
    if (id === 'pop-sound') {
      // one line per sound: its name, a volume slider where it has one, and a switch
      const line = (name, tog, vol) => `<div class="q-row"><span class="q-n">${name}</span>${vol ? `<input type="range" min="0" max="100" step="5" data-vol="${vol}" value="${Math.round((S[vol] ?? 1) * 100)}" aria-label="${name} volume">` : '<span></span>'}${tog ? `<button class="sw ${ON(tog) ? 'on' : ''}" data-tog="${tog}" role="switch" aria-checked="${ON(tog)}" aria-label="${name}"><span></span></button>` : '<span></span>'}</div>`;
      el.innerHTML = `<div class="pop-h">Sound <button class="x" aria-label="Close">&times;</button></div>${line('All sound', 'sound', null)}<div class="${ON('sound') ? '' : 'q-dim'}">${line('Shots', null, 'volSfx')}${line('Music', 'music', 'volMusic')}${line('Course', 'ambience', 'volAmb')}${line('Wind noise', 'windNoise', null)}</div><div class="pop-f">Press O to open this · <a href="#" data-more="sound">more settings</a></div>`;
    }
    else el.innerHTML = `<div class="pop-h">Wind for this round <button class="x" aria-label="Close">&times;</button></div>${ctrlHtml('wind')}`;
    bindCtrls(el, draw);
    el.querySelector('.x').onclick = closePops;
    const more = el.querySelector('[data-more]'); if (more) more.onclick = e => { e.preventDefault(); closePops(); pauseGame(); $('pause').classList.add('hidden'); openSettings('sound'); };
  };
  draw();
  el.classList.remove('hidden');
}
function applySettings() { if (G && !lockedSetup()) applyConditions(); else if (!G) setConditions({ firm: S.firm, greens: S.greens }); if (G) { if (S.wind === 'off' && !lockedSetup()) G.wind = makeWind(); applyWind(); if (G.phase === 'ready') placeForShot(); hud(); } }

// ---------------- device modes ----------------
function setDevice(d) {
  S.device = d; save();
  if (d === 'screen') { if (!S.room) { S.room = newCode(); save(); } openLink(S.room, 'screen'); }
  else if (room && d === 'solo') { room.close(); room = null; $('link-box').classList.add('hidden'); }
}
// a phone opened first: one button makes it the camera for the big screen
$('btn-be-camera').onclick = () => { setDevice('camera'); S.input = 'camera'; save(); openPhone(); };
$('phone-stop').onclick = () => {
  if (room) { room.close(); room = null; } roomCode = ''; phoneWelcomed = false;
  if (tracker && tracker.stop) { tracker.stop(); trackerStarted = false; }
  S.device = 'solo'; save(); show('scr-menu'); renderMenu();
};

// ---------------- how will you be playing? ----------------
// Once a course, a range game or a match is picked (or a round is picked up), the game asks how you'll play, with the
// last way first, and walks through only the setup that way needs:
// - this computer's camera (or this phone's): a quick look that it sees you head to feet, then off you go
// - my phone as the camera: this screen shows a QR code; scanning it opens the game on the phone, already linked
// - keyboard (or tapping, on a phone): straight in
// Calibration is offered only when the player hasn't done it, and can always be skipped.
const ON_PHONE = TOUCH && Math.min(screen.width || innerWidth, screen.height || innerHeight) < 600;
const HOWS = {
  webcam: { name: 'This Computer\'s Camera', line: 'Stand back and swing.', pic: 'cam' },
  phone: { name: 'My Phone as the Camera', line: 'Your phone watches, this screen shows.', pic: 'phone' },
  keys: { name: 'Keyboard', line: 'Space bar. No camera.', pic: 'keys' },
  touch: { name: 'Tap to Swing', line: 'Right here on this phone.', pic: 'touch' },
  phonecam: { name: 'This Phone\'s Camera', line: 'Stand it up, step back, swing.', pic: 'stand' }
};
// small line pictures for the choices (drawn here, our own)
const PIC = {
  cam: '<svg viewBox="0 0 80 56" aria-hidden="true"><rect x="14" y="6" width="52" height="34" rx="4"/><path d="M6 46h68l-6 6H12z"/><circle cx="40" cy="12" r="2.5" class="f"/><circle cx="40" cy="24" r="4"/><path d="M33 38c1-5 4-7 7-7s6 2 7 7"/></svg>',
  phone: '<svg viewBox="0 0 80 56" aria-hidden="true"><rect x="4" y="6" width="46" height="30" rx="3"/><path d="M20 44h14M27 36v8"/><path d="M12 28l9-8 7 5 10-11 6 5"/><rect x="58" y="16" width="16" height="30" rx="3"/><circle cx="66" cy="21" r="1.8" class="f"/><path d="M50 22c3-2 5-2 7 0" class="d"/></svg>',
  keys: '<svg viewBox="0 0 80 56" aria-hidden="true"><rect x="4" y="12" width="72" height="34" rx="5"/><path d="M12 21h6M24 21h6M36 21h6M48 21h6M60 21h8M12 29h6M24 29h6M36 29h6M48 29h6M60 29h8"/><rect x="22" y="36" width="36" height="5" rx="2" class="f"/></svg>',
  touch: '<svg viewBox="0 0 80 56" aria-hidden="true"><rect x="24" y="2" width="32" height="52" rx="5"/><path d="M34 8h12"/><circle cx="40" cy="34" r="7"/><circle cx="40" cy="34" r="2" class="f"/><path d="M28 34c0-7 5-12 12-12" class="d"/></svg>',
  stand: '<svg viewBox="0 0 80 56" aria-hidden="true"><rect x="8" y="10" width="16" height="30" rx="3"/><path d="M8 48h18l-4-8"/><circle cx="56" cy="10" r="5"/><path d="M56 15v18M56 33l-7 15M56 33l7 15M56 20l-9 9M56 20l7 10"/><path d="M24 25c8-3 16-3 22 0" class="d"/></svg>'
};
const howList = () => ON_PHONE ? ['touch', 'phonecam'] : ['webcam', 'phone', 'keys'];
let howNext = null, howWhat = '', howBack = 'scr-menu', camCount = null, howLevel = false;
const lead = () => playersList()[0];
const calibrated = p => !!(p.cal && Object.keys(p.cal).some(k => p.cal[k]));
// the first player's own units are the ones the round shows
function syncLead() { const p = profile(lead()); if (p.units && p.units !== S.units) { S.units = p.units; save(); } }
function playVia(go, what, opts) {
  howNext = go; howWhat = what || ''; howLevel = !!(opts && opts.level);
  if (current !== 'scr-how' && current !== 'scr-pair' && current !== 'scr-check') howBack = current || 'scr-menu';
  renderHow(); show('scr-how');
  if (camCount == null && navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) navigator.mediaDevices.enumerateDevices().then(d => { camCount = d.filter(x => x.kind === 'videoinput').length; if (current === 'scr-how') renderHow(); }).catch(() => { });
}
// "Add new player" beside the names (Andrew, Dec 30): a name is all it takes, and the new player joins the round
// straight away without leaving the screen. A round holds 4 at most, so with 4 already in it the new player is kept
// (in Player setup too) and shows untucked, to swap in with a tap.
const PLUS_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" class="ico"><path d="M12 5v14M5 12h14"/></svg>';
// small pictures for what you swing (Dec 31: the three cards were bare words): a club with its head and a ball, a plain
// stick, and an open hand
const IMP_SVG = {
  club: '<svg viewBox="0 0 40 40" aria-hidden="true" class="imp-ico"><path d="M27 4 L15 31"/><path d="M15 31 q-1.5 3.6 -6.5 3.2 q-2.2-0.3 -1.2-2.6 l2.1-1.5 z" class="fill"/><circle cx="31" cy="33" r="3" class="fill"/></svg>',
  stick: '<svg viewBox="0 0 40 40" aria-hidden="true" class="imp-ico"><path d="M28 4 L12 36"/></svg>',
  air: '<svg viewBox="0 0 40 40" aria-hidden="true" class="imp-ico"><path d="M14 22 V10 a2 2 0 0 1 4 0 V20 M18 19 V7 a2 2 0 0 1 4 0 V19 M22 19 V9 a2 2 0 0 1 4 0 V21 M26 21 V13 a2 2 0 0 1 4 0 V25 q0 9 -8 9 h-3 q-4 0 -7 -4 l-5 -7 a2 2 0 0 1 3 -2.6 L14 24"/></svg>'
};
const impBtn = (on, k, v) => `<button class="choice imp ${on ? 'on' : ''}" data-impl="${k}">${IMP_SVG[k] || ''}<b>${v.short}</b></button>`;
// title case for buttons, chips and badges (Andrew, Dec 30: names and buttons are titles): small joining words and
// units stay lower case, except as the first word; "Right-handed" becomes "Right-Handed"
const TC_SMALL = new Set(['a', 'an', 'and', 'or', 'the', 'of', 'on', 'in', 'to', 'for', 'by', 'at', 'as', 'with', 'then', 'ft', 'yd', 'm', 'mph', 'km/h']);
const tc = t => String(t).replace(/[A-Za-z][A-Za-z']*/g, (w, i) => (i > 0 && TC_SMALL.has(w.toLowerCase())) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1));
const TICK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" class="ico"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function addPlayerBox(btn, after) {
  const box = document.createElement('span'); box.className = 'add-who';
  box.innerHTML = `<input type="text" maxlength="16" placeholder="Name" aria-label="New player's name" autocomplete="off"><button class="primary" aria-label="Add this player">Add</button>`;
  btn.replaceWith(box);
  const inp = box.querySelector('input'); inp.focus();
  inp.onkeyup = e => e.stopPropagation();
  const add = () => {
    const v = inp.value.replace(/\s+/g, ' ').trim().slice(0, 16);
    if (!v) { after(null); return; }
    const have = Object.keys(S.profiles || {}).find(n => n.toLowerCase() === v.toLowerCase());
    const lv = levelNow(), n = have || v; profile(n);
    // a new player starts on the level everyone is on, so the round doesn't turn Custom
    if (!have && LEVELS[lv]) profile(n).assist = LEVELS[lv].assist;
    if (!S.players.includes(n)) { if (S.players.length < 4) S.players.push(n); else toast('4 players at most in a round: tap a name to swap'); }
    const order = Object.keys(S.profiles); S.players = order.filter(x => S.players.includes(x));
    save(); syncLead(); after(n);
  };
  box.querySelector('button').onclick = add;
  inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') add(); else if (e.key === 'Escape') after(null); };
}
function renderHow() {
  const list = howList(), last = S.how && list.includes(S.how) ? S.how : null;
  const order = last ? [last, ...list.filter(k => k !== last)] : list;
  $('how-what').textContent = howWhat;
  const names = Object.keys(S.profiles || {});
  const who = $('how-who');
  if (names.length >= 1) {
    who.innerHTML = '<span class="small">Who\'s playing?</span>' + names.map(n => `<button class="who ${S.players.includes(n) ? 'on' : ''}" data-who="${esc(n)}" aria-pressed="${S.players.includes(n)}">${S.players.includes(n) ? TICK_SVG : ''}${esc(n)}</button>`).join('') + `<button class="who add" id="how-add" aria-label="Add New Player">${PLUS_SVG}<span>New Player</span></button>`;
    $('how-add').onclick = () => addPlayerBox($('how-add'), () => renderHow());
    who.querySelectorAll('[data-who]').forEach(b => b.onclick = () => {
      const n = b.dataset.who, i = S.players.indexOf(n);
      if (i >= 0) { if (S.players.length > 1) S.players.splice(i, 1); }
      else if (S.players.length < 4) S.players.push(n); else toast('Up to 4 players');
      // keep the order of Player setup, so the first player stays first
      S.players = names.filter(x => S.players.includes(x)); save(); syncLead(); renderHow();
    });
  } else who.innerHTML = '';
  $('how-level').innerHTML = howLevel ? levelHtml('how-lv') : ''; bindLevel($('how-level'), renderHow);
  $('how-cards').innerHTML = order.map(k => {
    const h = HOWS[k], none = k === 'webcam' && camCount === 0;
    return `<button class="how-card${k === last ? ' last' : ''}" data-how="${k}">${PIC[h.pic]}<span class="how-t"><b>${h.name}</b>${k === last ? '<em>Last time</em>' : ''}</span><span class="how-l">${h.line}</span>${none ? '<span class="how-warn">No camera found on this computer</span>' : ''}</button>`;
  }).join('');
  $('how-cards').querySelectorAll('[data-how]').forEach(b => b.onclick = () => chooseHow(b.dataset.how));
}
function chooseHow(k) {
  S.how = k; syncLead();
  if (k === 'keys' || k === 'touch') { S.input = 'keyboard'; save(); setDevice('solo'); cameraIdle(); runHow(); return; }
  S.input = 'camera'; save();
  if (k === 'phone') { setDevice('screen'); if (phoneLinked()) openCheck(); else openPair(); return; }
  setDevice('solo'); openCheck();
}
// ---- the same room's way of taking turns, asked after the course and players are picked (Andrew, Dec 29) ----
let styleNext = null, styleStart = null;
function askStyle(go) {
  if (playersList().length < 2) { styleStart = null; go(); return; }
  styleNext = go;
  const last = ['turns', 'skins', 'hole'].includes(S.playStyle) ? S.playStyle : 'turns';
  document.querySelectorAll('#scr-style [data-style]').forEach(b => { b.classList.toggle('last', b.dataset.style === last); b.onclick = () => pickStyle(b.dataset.style); });
  $('style-hint').textContent = zonesOn() ? 'Tap one, press 1, 2 or 3, or hold a hand out: to the left for Turn based, straight up for Skins, to the right for Whole hole each.' : 'Tap one, or press 1, 2 or 3.';
  show('scr-style');
  setTimeout(() => { const b = document.querySelector(`#scr-style [data-style="${last}"]`); if (b) b.focus(); }, 50);
}
function pickStyle(k) {
  if (current !== 'scr-style' || !styleNext) return;
  S.playStyle = k; save();
  const go = styleNext; styleNext = null; styleStart = k; go();
}
function runHow() {
  clearInterval(pairTimer); clearInterval(checkTimer2);
  const go = howNext; howNext = null;
  if (go) go(); else { show('scr-menu'); renderMenu(); }
}
// the way the round is played was picked earlier (a round picked up, a match): go through that way's setup again
function playLastWay(go, what) {
  if (!S.how || !howList().includes(S.how)) { playVia(go, what); return; }
  howNext = go; howWhat = what || ''; howBack = current || 'scr-menu';
  chooseHow(S.how);
}

// ---- phone as the camera: the big screen shows a QR code and the room code ----
let pairTimer = null, pairT0 = 0, pairLinkedAt = 0, pairNext = null;
function phoneUrl(code) {
  const u = new URL(location.href); u.search = ''; u.hash = '';
  u.searchParams.set('cam', code); if (!online()) u.searchParams.set('local', '1');
  return u.toString();
}
function drawQR(canvas, text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), quiet = 3, size = canvas.width, cell = Math.floor(size / (n + quiet * 2)), off = Math.floor((size - cell * n) / 2);
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, size, size); g.fillStyle = '#0d2a36';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(off + c * cell, off + r * cell, cell, cell);
}
function openPair(next) {
  pairNext = next || null;
  if (!S.room) { S.room = newCode(); save(); }
  if (S.device !== 'screen') setDevice('screen');
  else if (!room || roomCode !== S.room) openLink(S.room, 'screen');
  drawQR($('pair-qr'), phoneUrl(S.room));
  $('pair-code').textContent = S.room;
  $('pair-alt').innerHTML = `No camera app on the phone? Open <b>${esc(location.host + location.pathname.replace(/index\.html$/, ''))}</b> on it, tap <b>Use This Phone as the Camera</b> and type the room code.${online() ? '' : ' (Test mode: only another tab of this browser can join.)'}`;
  pairT0 = performance.now(); pairLinkedAt = 0;
  clearInterval(pairTimer); pairTimer = setInterval(renderPair, 400);
  show('scr-pair'); renderPair();
}
function linkTrouble() {
  if (linkState === 'refused') return 'The link server turned the room down. In your Supabase project, open the Realtime settings and allow public channels (switch off "private channels only"), then come back here. Nothing else needs to change.';
  if ((linkState === 'error' || linkState === 'reconnecting' || linkState === 'connecting') && performance.now() - pairT0 > 9000)
    return 'I can\'t reach the link server. Check this screen is online. If it is, open your Supabase project: if it says it is paused, restore it, and check Realtime is switched on.';
  return '';
}
function renderPair() {
  if (current !== 'scr-pair') { clearInterval(pairTimer); return; }
  const el = $('pair-status');
  if (phoneLinked()) {
    if (!pairLinkedAt) { pairLinkedAt = performance.now(); SND.gotIt && SND.gotIt(); }
    const left = Math.ceil(2 - (performance.now() - pairLinkedAt) / 1000);
    el.className = 'pair-status ok'; el.textContent = 'Phone linked!';
    if (left <= 0) { clearInterval(pairTimer); const n = pairNext; pairNext = null; if (n) n(); else openCheck(); }
    return;
  }
  const bad = linkTrouble();
  el.className = 'pair-status' + (bad ? ' bad' : '');
  el.textContent = bad || (linkState === 'open' ? 'Waiting for your phone...' : 'Getting the room ready...');
}
$('pair-keys').onclick = () => { S.how = ON_PHONE ? 'touch' : 'keys'; S.input = 'keyboard'; save(); setDevice('solo'); cameraIdle(); if (pairNext) { pairNext = null; show('scr-players'); return; } runHow(); };

// ---- a quick look that the camera sees you (this device's camera, or the phone's) ----
let checkTimer2 = null, checkGood = 0, phoneFraming = null, phoneFramingAt = 0, calibThen = null;
async function openCheck() {
  stopAuto(); checkGood = 0;
  const viaPhone = S.device === 'screen';
  $('check-camwrap').classList.toggle('hidden', viaPhone);
  $('check-title').textContent = viaPhone ? 'Stand where the phone can see you' : 'Stand in your golf spot';
  $('check-note').textContent = viaPhone ? 'The phone shows its picture, and the same checks.' : '';
  renderCheckSide();
  show('scr-check');
  sendState();
  clearInterval(checkTimer2); checkTimer2 = setInterval(renderCheck, 300);
  if (!viaPhone) {
    $('check-msg').textContent = 'Starting the camera...';
    const ok = await startCamera($('check-cam'), $('check-msg'));
    if (current !== 'scr-check') return;
    if (!ok) { checkFailed(); return; }
    tracker.setPreview($('check-cam'));
    tracker.setHandlers({ onSwing: () => { }, onState: () => { }, onReject: () => { }, onZone: null, onZoneProgress: null });
    tracker.setArmed && tracker.setArmed(false);
  }
}
function checkFailed() {
  clearInterval(checkTimer2);
  $('check-go').innerHTML = '<b>The camera didn\'t start.</b> Allow the camera in the browser (the camera sign in the address bar), then press Try Again. Or play with the keyboard.';
  $('check-start').textContent = 'Play with the Keyboard';
  $('check-start').onclick = () => { S.how = ON_PHONE ? 'touch' : 'keys'; S.input = 'keyboard'; save(); runHow(); };
  $('check-calib').textContent = 'Try Again'; $('check-calib').classList.remove('hidden');
  $('check-calib').onclick = () => openCheck();
}
// what you're swinging is asked once per player, and calibration is offered once, both only for camera play
function renderCheckSide() {
  const p = profile(lead());
  const sw = $('check-swing');
  if (!p.implement) {
    sw.innerHTML = `<div class="set-name">${S.players.length > 1 || Object.keys(S.profiles).length > 1 ? esc(lead()) + ', what' : 'What'} are you swinging?</div><div class="seg big">${Object.entries(IMPLEMENTS).map(([k, v]) => `<button data-impl="${k}">${v.short}</button>`).join('')}</div>`;
    sw.querySelectorAll('[data-impl]').forEach(b => b.onclick = () => { p.implement = b.dataset.impl; S.profiles[lead()] = p; save(); renderCheckSide(); });
  } else sw.innerHTML = `<div class="small">${esc(lead())} · ${IMPLEMENTS[p.implement].short} · <button class="linkish" id="check-impl">change</button></div>`;
  if ($('check-impl')) $('check-impl').onclick = () => { delete p.implement; renderCheckSide(); };
  const cal = calibrated(p);
  $('check-calib').classList.toggle('hidden', cal);
  $('check-calib').textContent = 'Swing Training first';
  $('check-calib').onclick = () => { clearInterval(checkTimer2); calibThen = () => openCheck(); openTraining(lead()); };
  $('check-start').textContent = 'Start Now';
  $('check-start').onclick = () => runHow();
  $('check-note').textContent = (S.device === 'screen' ? 'The phone shows its picture and the same checks. ' : '') + (cal ? '' : 'Calibrating once (about 2 minutes) makes your distances true to your swing. You can skip it, and do it any time in Player setup.');
}
function renderCheck() {
  if (current !== 'scr-check') { clearInterval(checkTimer2); return; }
  const viaPhone = S.device === 'screen';
  if (viaPhone && !phoneLinked()) { clearInterval(checkTimer2); openPair(); return; }
  const f = viaPhone ? (performance.now() - phoneFramingAt < 3000 ? phoneFraming : null) : (tracker && tracker.running ? tracker.framing() : null);
  const fps = viaPhone ? (f && f.fps) || 0 : tracker ? tracker.fps : 0;
  const items = f ? [[f.seen, 'I can see you'], [f.seen && f.head && f.feet, 'Head to feet in the picture'], [f.seen && f.faceOn, 'Camera is in front of you'], [f.seen && f.roomAbove, 'Room above your head for the club']].concat(S.zones !== false ? [[f.seen && f.handRoom, 'Room for a hand held up over your head (the hand signals)']] : []) : [];
  if (f && fps) items.push([fps >= 20, `Camera speed: ${Math.round(fps)} frames a second${fps < 20 ? ' (more light helps)' : ''}`]);
  $('check-list').innerHTML = items.map(([ok, t]) => `<li class="${ok ? 'ok' : ''}">${esc(t)}</li>`).join('');
  const go = $('check-go');
  if (!f) { go.textContent = viaPhone ? 'Waiting for the phone\'s picture...' : 'Getting body tracking ready...'; checkGood = 0; return; }
  if (!profile(lead()).implement) { go.textContent = 'Pick what you\'re swinging, and I\'ll start.'; checkGood = 0; return; }
  const good = f.seen && f.head && f.feet;
  if (!good) { checkGood = 0; go.textContent = !f.seen ? 'Step into the picture.' : 'Step back until your head and feet are both in the picture.'; return; }
  if (!checkGood) checkGood = performance.now();
  const left = Math.ceil(3 - (performance.now() - checkGood) / 1000);
  if (left <= 0) { go.textContent = 'Off you go!'; clearInterval(checkTimer2); runHow(); return; }
  go.textContent = `I can see you. Starting in ${left}...`;
}

// ---- the phone dropped out in the middle of a round: say so, and show how to link it again ----
let lostShown = false;
every(1000, () => {
  const lost = S.device === 'screen' && S.input !== 'keyboard' && G && !G.replay && current === null && peerSeen > 0 && !phoneLinked();
  if (lost && !lostShown) { drawQR($('lost-qr'), phoneUrl(roomCode || S.room)); $('lost-code').textContent = roomCode || S.room; }
  if (lost !== lostShown) { $('link-lost').classList.toggle('hidden', !lost); lostShown = lost; if (!lost && G) toast('Phone camera linked again'); }
});

// ---------------- player setup: a profile for each golfer ----------------
// Name, hand, height, what they swing, shot help, distances, calibration (once per player) and what the game has
// learned about their swing. Profiles stay on this device. When the phone is the camera, the big screen's profiles count.
let editing = null, playersBack = 'scr-menu', delArmed = false;
function openPlayers(name) {
  if (current !== 'scr-players' && current !== 'scr-calib') playersBack = current || 'scr-menu';
  if (!Object.keys(S.profiles).length) profile(lead());
  editing = name || null; delArmed = false;
  renderPlayers(); show('scr-players');
}
const heightText = p => !p.heightCm ? 'height not set' : S.units === 'yd' ? `${Math.floor(p.heightCm / 2.54 / 12)} ft ${Math.round(p.heightCm / 2.54 % 12)} in` : `${p.heightCm} cm`;
function playerLine(n) {
  const p = profile(n), h = p.habits && p.habits.seen;
  // only what's set, short (Dec 30: less text)
  return [p.hand === 'left' ? 'Left-handed' : 'Right-handed', p.heightCm ? heightText(p) : '', p.implement ? IMPLEMENTS[p.implement].short : '', p.trained ? 'trained' : calibrated(p) ? 'calibrated' : 'not trained yet', h ? `${h} swing${h === 1 ? '' : 's'} learned` : ''].filter(Boolean).join(' · ');
}
function renderPlayers() {
  const names = Object.keys(S.profiles);
  $('players-list').classList.toggle('hidden', !!editing);
  $('player-edit').classList.toggle('hidden', !editing);
  if (!editing) {
    $('players-list').innerHTML = 
      names.map(n => `<button class="player-card" data-edit="${esc(n)}"><b>${esc(n)}</b><span>${esc(playerLine(n))}</span><em>Edit</em></button>`).join('') +
      (names.length < 8 ? '<button class="player-card add" id="pl-add"><b>+ New Player</b></button>' : '');
    $('players-list').querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { editing = b.dataset.edit; delArmed = false; renderPlayers(); });
    if ($('pl-add')) $('pl-add').onclick = () => {
      let i = names.length + 1, n = 'Player ' + i; while (S.profiles[n]) n = 'Player ' + (++i);
      profile(n); if (S.players.length < 4 && !S.players.includes(n)) S.players.push(n);
      save(); editing = n; renderPlayers(); setTimeout(() => { const el = $('pe-name'); if (el) { el.focus(); el.select(); } }, 50);
    };
    return;
  }
  const n = editing, p = profile(n), d = describe(p), yd = S.units === 'yd';
  const seg = (k, opts, cur) => `<div class="seg">${opts.map(([v, t]) => `<button data-pk="${k}" data-pv="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${tc(t)}</button>`).join('')}</div>`;
  const row = (label, ctl, help) => `<div class="set-row"><div class="set-l"><div class="set-name">${label}</div>${help ? `<div class="help">${help}</div>` : ''}</div><div class="set-c">${ctl}</div></div>`;
  const c7 = Math.round(clubDistances(p).find(c => c.id === '7i').carry / (yd ? YD : 1));
  const ft = p.heightCm ? Math.floor(p.heightCm / 2.54 / 12) : '', inch = p.heightCm ? Math.round(p.heightCm / 2.54 % 12) : '';
  const cal = calibrated(p), calInfo = cal ? Object.entries(p.cal).filter(([, c]) => c).map(([k, c]) => `${IMPLEMENTS[k] ? IMPLEMENTS[k].short : k}${c.at ? ', ' + new Date(c.at).toLocaleDateString([], { month: 'short', day: 'numeric' }) : ''}`).join(' · ') : '';
  $('player-edit').innerHTML = `<div class="row"><button id="pe-back">All Players</button></div>
    ${row('Name', `<input id="pe-name" type="text" maxlength="16" value="${esc(n)}" style="width:220px">`)}
    ${row('Golfer', seg('hand', [['right', 'Right-handed'], ['left', 'Left-handed']], p.hand))}
    ${row('Height', yd ? `<input id="pe-ft" type="number" min="3" max="7" value="${ft}" style="width:80px"> ft <input id="pe-in" type="number" min="0" max="11" value="${inch}" style="width:80px"> in` : `<input id="pe-cm" type="number" min="100" max="220" value="${p.heightCm || ''}" style="width:100px"> cm`, 'Helps the camera judge your swing before you calibrate.')}
    ${row('What you swing', seg('implement', Object.entries(IMPLEMENTS).map(([k, v]) => [k, v.short]), p.implement || ''), 'A real club with a wiffle ball reads best. Any stick works too.')}
    ${row('Shot help', seg('assist', SET.assist[1], p.assist || 'medium'), SET.assist[2])}
    ${row('Distances in', seg('units', SET.units[1], p.units || S.units))}
    ${row('Clubs', 'The same for everyone', `A full driver carries about ${yd ? BAG_YDS + ' yards' : Math.round(BAG_YDS * YD) + ' metres'}, and the other clubs in proportion. How hard you swing still counts: it's measured against your own full swing.`)}
    <div class="set-block"><h3>Swing Training</h3><p class="help">${p.trained ? `${p.trained.total || p.trained.swings} swings trained, last on ${new Date(p.trained.at).toLocaleDateString([], { month: 'short', day: 'numeric' })}. More always helps.` : cal ? 'Calibrated: ' + esc(calInfo) + '. Swing Training teaches the game your swing, chips and moves that aren\'t swings.' : 'Not done yet. 15 swings take about 5 minutes, and the game can be played without it.'}</p>
      <div class="row"><button id="pe-cal" class="${p.trained ? '' : 'primary'}">${p.trained ? 'Train more' : 'Start Swing Training'}</button></div></div>
    <div class="set-block"><h3>What I've Learned About Your Swing</h3>${d.lines.map(x => `<p class="help">${esc(x)}</p>`).join('')}${d.changed.map(x => `<p class="help learned">${esc(x)}</p>`).join('')}${d.facts ? `<p class="small">${esc(d.facts)}</p>` : ''}
      <div class="row"><button id="pe-relearn">Start Learning Again</button>${p.bag && Object.keys(p.bag).length ? '<button id="pe-bag">Clear Measured Club Distances</button>' : ''}</div></div>
    ${Object.keys(S.profiles).length > 1 ? `<div class="row"><button id="pe-del" class="${delArmed ? 'danger' : ''}">${delArmed ? 'Press again to delete ' + esc(n) : 'Delete this player'}</button></div>` : ''}`;
  const ed = $('player-edit');
  $('pe-back').onclick = () => { editing = null; renderPlayers(); };
  ed.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => {
    const k = b.dataset.pk; p[k] = b.dataset.pv; S.profiles[n] = p;
    if (k === 'units' && n === lead()) S.units = p.units;
    save(); renderPlayers(); if (G && G.phase === 'ready') { placeForShot(); hud(); }
  });
  $('pe-name').onchange = () => {
    const v = $('pe-name').value.trim().slice(0, 16);
    if (!v || v === n) { $('pe-name').value = n; return; }
    if (S.profiles[v]) { toast('There is already a player called ' + v); $('pe-name').value = n; return; }
    const np = {}; for (const [k, x] of Object.entries(S.profiles)) np[k === n ? v : k] = x; S.profiles = np;   // same place in the list
    S.players = S.players.map(x => x === n ? v : x);
    if (S.nicks && S.nicks[n]) { S.nicks[v] = S.nicks[n]; delete S.nicks[n]; }
    if (G) for (const P of G.players) if (P.name === n) P.name = v;
    editing = v; save(); renderPlayers();
  };
  const setH = cm => { if (cm >= 100 && cm <= 230) { p.heightCm = Math.round(cm); S.profiles[n] = p; save(); } };
  if ($('pe-cm')) $('pe-cm').onchange = () => setH(+$('pe-cm').value);
  if ($('pe-ft')) $('pe-ft').onchange = $('pe-in').onchange = () => setH(((+$('pe-ft').value || 0) * 12 + (+$('pe-in').value || 0)) * 2.54);
  $('pe-cal').onclick = () => calibrateFor(n);
  $('pe-relearn').onclick = () => { relearn(p); S.profiles[n] = p; save(); applyLimits(); toast('I\'ll learn ' + n + '\'s swing again from the next swings'); renderPlayers(); };
  if ($('pe-bag')) $('pe-bag').onclick = () => { p.bag = {}; S.profiles[n] = p; save(); toast('Measured club distances cleared'); renderPlayers(); };
  if ($('pe-del')) $('pe-del').onclick = () => {
    if (!delArmed) { delArmed = true; renderPlayers(); return; }
    delete S.profiles[n]; S.players = S.players.filter(x => x !== n);
    if (!S.players.length) S.players = [Object.keys(S.profiles)[0]];
    editing = null; delArmed = false; save(); syncLead(); renderPlayers();
  };
}
// scale a player's speed so their 7 iron carries that far
function setCarry7(name, v) {
  const yd = S.units === 'yd' ? v : v / YD, p = profile(name);
  let lo = 40, hi = 140;
  for (let i = 0; i < 25; i++) { const mid = (lo + hi) / 2; const t = clubDistances({ ...p, driverMph: mid }).find(c => c.id === '7i').carry / YD; if (t < yd) lo = mid; else hi = mid; }
  const newMph = (lo + hi) / 2;
  const kk = newMph / p.driverMph; p.factor *= kk; if (p.cal) for (const c of Object.values(p.cal)) if (c) c.factor *= kk; p.driverMph = newMph;
  S.profiles[name] = p; save(); toast(`${name}: 7 iron set to ${v} ${U()}`);
  if (G && G.phase === 'ready') { placeForShot(); hud(); }
}
// calibrate one player, with whichever camera they play with (the phone's if that's the way, linking it first)
function calibrateFor(name) {
  calibThen = () => openPlayers(name);
  if (S.how === 'phone') { S.input = 'camera'; save(); if (phoneLinked()) openTraining(name); else openPair(() => openTraining(name)); return; }
  if (S.device !== 'solo') setDevice('solo');
  if (S.how !== 'webcam' && S.how !== 'phonecam') { S.how = ON_PHONE ? 'phonecam' : 'webcam'; }
  S.input = 'camera'; save();
  openTraining(name);
}
$('btn-players').onclick = () => openPlayers();

// ---- learning each player's habits as they play ----
function habitPlayer() { return G ? curPlayer().name : lead(); }
function applyLimits() {
  const L = limitsFor(profile(habitPlayer()));
  if (tracker && tracker.setLimits) tracker.setLimits(L);
  return L;
}
function learnFromSwing(sw) {
  if (sw.keyboard || sw.putt || !(sw.backswing > 0)) return;
  const n = habitPlayer(), p = profile(n);
  const t = performance.now() / 1000; learnAccepted(p, sw, t); lastLearnT = t; S.profiles[n] = p; applyLimits();
}
let lastLearnT = null;
function learnFromReject(reason, e) {
  if (!e || !G || current !== null) return;
  const n = habitPlayer(), p = profile(n);
  learnRejected(p, Object.assign({}, e, { reason }), performance.now() / 1000, limitsFor(p)); S.profiles[n] = p;
}

// ---------------- "Not a swing" and "Missed my swing" ----------------
// (Andrew, Dec 29: "I was standing up from typing to you here, and the game thought I was swinging. It would be great
// to help you train.") Not a swing takes the stroke back on a course and puts the ball back where it was; the reader
// learns that read was false. In the range, the short game and the practice games the shot stands (a game's balls
// count the same for everyone) and the read is kept for checking. Missed my swing is for a real swing the camera
// didn't take. Both keep the last 10 seconds of the reader's joint positions (never a picture): see reads.js.
// The challenge allows two taken back a round, so it can't be a free do-over; every taken-back shot shows
// on the leaderboard ("*1 shot taken back").
const CH_TAKE_BACK = 2;
let lastReject = null;
function swingSummary(sw) {
  const o = {}; for (const k of ['backswing', 'downswing', 'tempo', 'rise', 'follow', 'speed', 'handSpeed', 'full', 'putt', 'legs', 'settle', 'waggles']) if (sw[k] != null && typeof sw[k] !== 'object') o[k] = typeof sw[k] === 'number' ? +sw[k].toFixed(3) : sw[k];
  return o;
}
function canTakeBack() {
  if (!(G && G.undo && G.undo.hole === G.hole && !G.shotRP && !G.replay && current === null)) return false;
  // in the range's games also from the results, once the last ball ended the game (unless the score was posted)
  if (G.phase === 'card') return G.mode === 'range' && !!G.undo.game && !G.game.state.some(st => st.posted);
  return G.phase === 'result' || G.phase === 'ready';
}
// what the joint log holds now: this device's reader, or the phone's when the phone is the camera
function getSnapshot() {
  if (S.device === 'screen') {
    if (!room) return Promise.resolve(null);
    return new Promise(res => { const id = Math.random().toString(36).slice(2, 8); snapWait[id] = res; room.send('snapReq', { id }); setTimeout(() => { if (snapWait[id]) { delete snapWait[id]; res(null); } }, 5000); });
  }
  return Promise.resolve(tracker && tracker.snapshot ? tracker.snapshot(10) : null);
}
const snapWait = {};
function readWhere() { return G ? { mode: G.mode, game: G.game && G.game.kind || null, course: G.course && G.course.name || null, hole: G.hole + 1, club: G.clubId, player: curPlayer() && curPlayer().name || null } : null; }
async function keepRead(kind, said) {
  const data = await getSnapshot();
  if (!data) { toast('The camera\'s recording couldn\'t be read just now'); return false; }
  const id = await addRead({ at: Date.now(), kind, where: readWhere(), said, data });
  if (!id) { toast('This device couldn\'t keep the recording'); return false; }
  return true;
}
async function notASwing() {
  if (!canTakeBack()) return;
  const u = G.undo, P = (u && G.players[u.turn]) || curPlayer(), course = G.mode === 'course';
  if (course && G.challenge && (P.takenBack || 0) >= CH_TAKE_BACK) { toast(`The challenge allows ${CH_TAKE_BACK} shots taken back a round`, 2600); return; }
  const shot = G.lastShot, said = { label: shot && shot.label || '', power: shot && shot.power != null ? +shot.power.toFixed(3) : null, reader: u.sw };
  G.undo = null;
  { const n = P ? P.name : habitPlayer(), p = profile(n); learnNotSwing(p, performance.now() / 1000, u.learnT); S.profiles[n] = p; applyLimits(); }
  if (!course && (u.game || u.short)) {
    // the range's games and the short game: the ball back, and everything the shot did undone (tiles broken, points,
    // multipliers, extra balls, flags taken, the ball count and whose turn it is), the game put back as it was
    const shooter = G.players[u.turn] && G.players[u.turn].name;
    if (u.game) {
      const old = G.game, ng = JSON.parse(u.game);
      if (old.field) ng.field = old.field;
      // flags: friends' claims that came in since stay; only this shot's own claims go
      if (old.kind === 'flags') { const lc = old.lastClaims, me = G.pg ? G.pg.nick : shooter; ng.claims = old.claims.filter(c => !(lc && c.t === lc.t && c.who === me && !c.sid)); }
      G.game = ng;
    }
    if (u.short) G.short = JSON.parse(u.short);
    if (u.rangeLog) G.rangeLog = u.rangeLog;
    G.turn = u.turn; G.readyTurn = u.turn; if (G.handoff) { G.handoff = null; clearTimeout(handoffTick.t); renderHandoffScore(); } G.strokes = u.strokes; G.ball = { ...u.ball }; G.prev = null; G.lastShot = null; G.lastRec = null;
    $('scorecard').classList.add('hidden');
    hideResult(); G.aim = 0; G.bend = 0; G.spin = 0; G.clubId = u.club || G.clubId;
    if (isGlass()) view.setGlassSpent(G.game.state[G.turn].spent, glassHalf(G.game.state[G.turn]));
    if (G.mode === 'range' && ['ctp', 'target', 'flags', 'long', 'poker'].includes(G.game.kind)) gameMarks();
    if (G.pg) pgSend('pg-undo', { sid: u.sid });
    placeForShot(); view.snapCamera && view.snapCamera(); ready(); hud(); saveRound();
    toast('Taken back: that ball is yours to hit again', 2200);
  } else if (course) {
    if (G.style === 'turns' && G.pb && u.turn !== G.turn && G.pb[u.turn]) {
      // the turn had passed on: back to the player whose shot it was
      turnStash(); G.turn = u.turn; G.readyTurn = u.turn;
      if (G.handoff) { G.handoff = null; clearTimeout(handoffTick.t); renderHandoffScore(); }
    }
    if (u.pushed) { const sh = P.shots && P.shots[G.hole]; if (sh && sh.length) sh.pop(); }
    P.used = P.used || {}; if (u.kind && +P.used[u.kind] > 0) P.used[u.kind] = +P.used[u.kind] - 1;
    P.takenBack = (P.takenBack || 0) + 1;
    G.strokes = u.strokes; G.ball = { ...u.ball }; G.prev = null; G.lastShot = null;
    // the shot taken back can't be watched or saved; the one before it can
    G.holeRecs = (G.holeRecs || []).filter(x => x.sid !== u.sid); G.lastRec = G.holeRecs.length ? G.holeRecs[G.holeRecs.length - 1].rec : null;
    hideResult(); G.aim = 0; G.bend = 0; G.spin = 0; G.autoClub = true; G.clubId = u.club || G.clubId;
    placeForShot(); ready(); hud(); saveRound();
    if (G.match) { G.match.saidHi = 0; matchSend('hello', {}); }   // the others see the ball back where it was
    toast('Taken back: the ball is where it was', 2200);
  }
  renderReads(); sendState();
  keepRead('not-swing', said);
}
async function missedSwing() {
  if (!G) return;
  // a near miss the reader turned down just before was a real swing: the reader learns from it
  const n = habitPlayer(), p = profile(n), learned = learnMissed(p, performance.now() / 1000);
  if (learned) { S.profiles[n] = p; save(); applyLimits(); }
  const ok = await keepRead('missed', { state: trackSt, learned, lastReject: lastReject && Date.now() - lastReject.at < 15000 ? lastReject.reason : null });
  if (learned) toast('Learned from that one: swings like it will count', 2600);
  else if (ok) toast('Kept for checking. Thanks', 2400);
}
// the two buttons, under the quick buttons on the right, in camera play only
function renderReads() {
  const box = $('hud-reads'); if (!box) return;
  const on = !!G && current === null && !G.paused && S.input !== 'keyboard' && !G.shotRP && !G.replay;
  const ns = on && canTakeBack(), ms = on && G.phase === 'ready' && !G.handoff;
  $('btn-notswing').classList.toggle('hidden', !ns); $('btn-missed').classList.toggle('hidden', !ms);
  box.classList.toggle('hidden', !(ns || ms));
  if (ns || ms) { const q = document.querySelector('.hud-quick'), r = q && q.getBoundingClientRect();
    if (r && r.width) { box.style.top = Math.round(r.bottom + 8) + 'px'; box.style.right = Math.round(window.innerWidth - r.right) + 'px'; } }
}
every(400, renderReads);
$('btn-notswing').onclick = () => notASwing();
$('btn-missed').onclick = () => missedSwing();
// Settings, Camera: how many are kept, save them as one file, delete them
const READS_ABOUT = 'Cozy Links swing reader recordings. Each one holds about 10 seconds of the positions of the joints the camera read (head, shoulders, elbows, wrists, hips, knees, ankles and feet, and a depth guess for the shoulders, hips and ankles), what the swing reader decided frame by frame, its limits and how fast it was reading. No pictures, video or sound.';
async function fillReadsRow() {
  const el = $('set-reads'); if (!el) return;
  const list = await listReads();
  const n = list.length, nNot = list.filter(r => r.kind === 'not-swing').length;
  el.querySelector('.rd-n').textContent = n ? `${n} kept (${nNot} not a swing, ${n - nNot} missed)` : 'None kept yet';
  el.querySelector('#reads-save').disabled = !n; el.querySelector('#reads-clear').disabled = !n;
}
function bindReadsRow() {
  const el = $('set-reads'); if (!el) return;
  fillReadsRow();
  $('reads-save').onclick = async () => {
    const txt = await readsFile(READS_ABOUT), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = `cozy-links-swing-reads-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  };
  $('reads-clear').onclick = async () => { await clearReads(); toast('Recordings deleted from this device'); fillReadsRow(); };
}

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
  if (roomCode) { $('phone-info').textContent = 'Linking to the big screen...'; return; }
  $('phone-info').innerHTML = `<b>Use This Phone as the Camera</b><br>On the big screen, pick a course and choose <b>My Phone as the Camera</b>. Point this phone's camera app at the code it shows, or type the room code here.<div class="row"><label>Room code <input id="phone-code" type="text" maxlength="4" autocapitalize="characters" style="width:110px;text-transform:uppercase" value="${esc(S.room || '')}"></label><button id="phone-join" class="primary">Link</button></div>`;
  $('phone-join').onclick = () => { const v = $('phone-code').value.trim().toUpperCase(); if (v.length !== 4) { toast('The code has 4 letters'); return; } S.room = v; save(); openLink(v, 'camera'); $('phone-info').textContent = 'Linking...'; };
}
function phoneFlash(t) { const el = $('phone-got'); if (!el) return; el.textContent = t; el.classList.remove('hidden'); clearTimeout(phoneFlash.t); phoneFlash.t = setTimeout(() => el.classList.add('hidden'), 1600); }
function bindPhoneTracker() {
  tracker.setPreview($('phone-cam'));
  tracker.setHandlers({
    onSwing: (s, r) => { if (current === 'scr-setup') { setupSwing(s, r); return; } if (!phoneArmed) { $('phone-msg').textContent = 'Swing seen, but the big screen isn\'t ready'; return; } room && room.send('swing', { s, reading: r }); $('phone-msg').textContent = 'Swing sent'; tracker.takeClip(cl => { if (cl && S.replay !== false) room && room.send('clip', { c: skeletonClip(cl) }); }); },
    onState: (st, why) => { room && room.send('track', { state: st, why }); PCALM.state(st, why); },
    onReject: (t, reason, e) => { room && room.send('reject', { text: t, reason, m: e && e.backswing ? { backswing: e.backswing, downswing: e.downswing, tempo: e.tempo, rise: e.rise, follow: e.follow, slowDown: e.slowDown, shape: e.shape, legs: e.legs } : null }); if (current === 'scr-phone' && !phoneHandoff) $('phone-msg').textContent = t; },
    onZone: (id, rep) => { room && room.send('cmd', { c: 'zone', id, rep: !!rep }); },
    onZoneProgress: (id, k) => { const q = Math.floor(k * 4) / 4; if (id !== phoneZone.id || q !== phoneZone.k) { phoneZone = { id, k: q }; room && room.send('zone', { id, k: q }); } }
  });
  tracker.setZoneLabels(() => phoneZoneLabels);
}
let phoneZone = { id: null, k: 0 }, phoneZoneLabels = null, phoneGot = 0, phoneHandoff = null;
function phoneState(d) {
  phoneArmed = !!d.armed;
  phoneHandoff = d.handoff && typeof d.handoff.name === 'string' ? d.handoff : null;
  if (phoneHandoff) { $('phone-msg').textContent = ''; }
  phoneZoneLabels = d.zones || null;
  if (d.calib && d.got > phoneGot) phoneFlash(d.gotText || 'Got it'); phoneGot = d.got || 0;
  if (tracker) { tracker.setPutt(!!d.putt); tracker.setArmed(!!d.armed); if (d.limits && tracker.setLimits) tracker.setLimits(d.limits); }
  if (d.idle) { $('phone-info').innerHTML = d.setup ? '<b>Linked to the big screen.</b> Stand the phone up 2 to 3 metres in front of you, about waist high, so it sees you head to feet. The round starts by itself.' : 'Linked. Pick a course on the big screen.'; return; }
  if (d.calib) { $('phone-info').innerHTML = `<b>Calibrating</b> · ${esc(d.club)}<br>${d.armed ? '<b style="color:var(--accent)">Swing when ready</b>' : 'Follow the big screen'}`; return; }
  $('phone-info').innerHTML = `<b>${esc(d.player || '')}</b> · ${d.mode === 'range' ? 'Range' : 'Hole ' + d.hole + ' · Par ' + d.par} · ${esc(d.club)}${d.toPin ? ' · ' + esc(d.toPin) : ''}<br>${d.armed ? (d.practice ? '<b style="color:var(--accent)">Practice swing</b>' : '<b style="color:var(--accent)">Your shot</b>') : 'Wait...'}${d.last ? ' · Last: ' + esc(d.last.label) + (d.last.carry ? ', ' + esc(d.last.carry) : '') : ''}`;
}
document.querySelectorAll('[data-cmd]').forEach(b => b.onclick = () => room && room.send('cmd', { c: b.dataset.cmd }));
$('phone-ball').onclick = () => { const b = tracker && tracker.autoFindBall(); if (b) { S.ball = b; save(); toast('Ball found'); } else toast('No ball found. Use Settings, Camera setup, to tap it.'); };
$('phone-setup').onclick = () => { openSetup(); };

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }

// finished rounds go to the player's history, and a full stroke round to the course records
function cloudRound() { }   // (cloud saves on hold: the round history isn't sent; js/cloud.js keeps how)

// ---------------- floating things go where there is room ----------------
// The meter, the status line, the shot result, banners and Back to shot each have a preferred spot; if that
// spot would cover a fixed part of the screen (hole card, map, club card, touch buttons, camera) or another
// floating thing, it moves up or down to the nearest free space. Runs on resize and a few times a second.
const FIXED = ['.hud-tl', '#minimap', '.hud-quick', '.hud-bl', '#hud-touch', '.hud-br', '#hud-replay'];
const FLOATS = ['#hud-meter', '#hud-status', '#hud-lookback', '#hud-result', '#hud-banner'];
function layoutHud() {
  const hud = $('hud'); if (!hud || hud.classList.contains('hidden')) return;
  // upright on a phone the top line may wrap to two lines (a long name, the strokes): the club strip follows it down
  { const tl = document.querySelector('.hud-tl'), bl = document.querySelector('.hud-bl'), B = document.body.classList;
    if (tl && bl) { if (B.contains('phone') && B.contains('port')) { const y = Math.round(tl.getBoundingClientRect().bottom + 6); if (bl.style.top !== y + 'px') bl.style.top = y + 'px'; } else if (bl.style.top) bl.style.top = ''; } }
  // the lowest the ball may sit on screen: above whatever stands across the middle of the bottom (the power meter,
  // the swing buttons, the boxes), so the camera keeps it in clear view (render keepBallInView)
  { const W0 = innerWidth, H0 = innerHeight; let top = H0;
    for (const q of ['#hud-meter', '#hud-bl', '#hud-touch button', '#hud-status', '#hud-result']) for (const el of document.querySelectorAll(q)) {
      // the meter is measured where it shows even while it is hidden, so the ball is placed clear of it from the start
      let r; if (el.id === 'hud-meter' && el.classList.contains('hidden')) { el.classList.remove('hidden'); r = el.getBoundingClientRect(); el.classList.add('hidden'); } else { if (el.classList.contains('hidden')) continue; r = el.getBoundingClientRect(); }
      if (!r.width || !r.height) continue;
      if (r.left < W0 / 2 + 30 && r.right > W0 / 2 - 30 && r.top > H0 * 0.35) top = Math.min(top, r.top); }
    if (top < H0) view.setBallSafe(Math.min(0.76, (top - 22) / H0)); }
  // the Last Shot bar between shots, on a wide screen: at the left, under the hole info (Andrew, Dec 29), unless the
  // bottom-left box leaves no room there; upright on a phone it keeps its own place
  { const res = $('hud-result'), tl = document.querySelector('.hud-tl'), bl = document.querySelector('.hud-bl'), B = document.body.classList;
    const side = res && tl && res.classList.contains('mini') && !res.classList.contains('hidden') && !(B.contains('phone') && B.contains('port'));
    res && res.classList.remove('side');
    if (side) {
      res.classList.add('side');
      const t = tl.getBoundingClientRect(), r = res.getBoundingClientRect(), b = bl && getComputedStyle(bl).display !== 'none' ? bl.getBoundingClientRect() : null;
      const top = Math.round(t.bottom + 8);
      if (b && b.width && top + r.height > b.top - 8) res.classList.remove('side');
      else { res.style.setProperty('--side-top', top + 'px'); res.style.setProperty('--side-left', Math.round(t.left) + 'px'); }
    }
  }
  const seen = el => { if (!el || el.classList.contains('hidden')) return false; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return false; const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const pad = 6, W = innerWidth, Hh = innerHeight;
  const taken = FIXED.map(q => document.querySelector(q)).filter(seen).map(el => el.getBoundingClientRect());
  const hit = (r, list) => list.some(o => r.left < o.right + pad && r.right > o.left - pad && r.top < o.bottom + pad && r.bottom > o.top - pad);
  for (const q of FLOATS) {
    const el = document.querySelector(q); if (!el) continue;
    el.style.top = ''; el.style.bottom = ''; el.style.maxWidth = '';
    if (!seen(el)) continue;
    let r = el.getBoundingClientRect();
    // too wide for the gap? let it narrow to the screen
    if (r.width > W - 16) { el.style.maxWidth = (W - 16) + 'px'; r = el.getBoundingClientRect(); }
    if (!hit(r, taken)) { taken.push(r); continue; }
    const h = r.height, y0 = r.top; let best = null;
    for (let dy = 4; dy < Hh; dy += 4) {
      for (const y of [y0 - dy, y0 + dy]) {
        if (y < 4 || y + h > Hh - 4) continue;
        const c = { left: r.left, right: r.right, top: y, bottom: y + h };
        if (!hit(c, taken)) { best = y; break; }
      }
      if (best !== null) break;
    }
    if (best !== null) { el.style.top = best + 'px'; el.style.bottom = 'auto'; r = el.getBoundingClientRect(); }
    taken.push(r);
  }
}
// laid out again when something on the panels changes (a line of text, a box shown or hidden) or the window does, and
// once a second in case a change came some other way; while it lays out it doesn't watch its own changes
const hudWatch = new MutationObserver(() => hudSoon());
let hudQueued = false;
function hudSoon() { if (hudQueued) return; hudQueued = true; requestAnimationFrame(() => { hudQueued = false; hudLayoutNow(); }); }
function hudLayoutNow() { hudWatch.disconnect(); try { layoutHud(); } finally { hudWatch.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden'] }); } }
addEventListener('resize', hudSoon);
every(1000, hudLayoutNow);
hudLayoutNow();

// ---------------- one panel at a time ----------------
// The small panels (club list, sound, wind) and the full-screen ones (pause, scorecard, leaderboard) never stack:
// opening one closes the small ones, and while any is open the floating bits of the game screen (Back to shot,
// the shot result, the status line, the meter) step out of the way, so nothing sits on top of anything else.
{
  const LIGHT = ['club-pick', 'pop-sound', 'pop-wind'], MODAL = ['pause', 'scorecard', 'board'], ALL = [...LIGHT, ...MODAL, 'hud-ask'];
  const shown = id => { const el = $(id); return el && !el.classList.contains('hidden'); };
  let last = new Set(), busy = false;
  const sync = () => {
    if (busy) return; busy = true;
    const now = new Set(ALL.filter(shown));
    // a panel that has just opened closes the other small panels
    const opened = [...now].filter(id => !last.has(id));
    if (opened.length) for (const id of LIGHT) if (now.has(id) && !opened.includes(id)) { $(id).classList.add('hidden'); now.delete(id); }
    if (opened.some(id => MODAL.includes(id))) for (const id of LIGHT) if (now.has(id)) { $(id).classList.add('hidden'); now.delete(id); }
    last = now;
    const b = document.body.classList;
    b.toggle('panel-open', [...now].some(id => LIGHT.includes(id) || id === 'hud-ask'));
    b.toggle('modal-open', [...now].some(id => MODAL.includes(id)));
    busy = false;
  };
  const mo = new MutationObserver(sync);
  for (const id of ALL) { const el = $(id); if (el) mo.observe(el, { attributes: true, attributeFilter: ['class'] }); }
  sync();
}

// ---------------- global leaderboard ----------------
// A finished round can go on the course's board under a nickname, labelled with the easiest way it was played.
// Rounds with a mulligan or a picked-up hole don't count. The game never waits on the board.
function boardEligible(P) {
  if (!G || G.mode !== 'course' || !G.boardKey) return 'not a course';
  if (P.scores.filter(x => x != null).length !== holeSpecs.length) return 'not finished';
  if ((P.picked || []).some(Boolean)) return 'a hole was picked up';
  if (P.mull) return 'a mulligan was used';
  if (G.challenge && !CH.sameMonth(G.challenge)) return `the ${G.challenge.title} ended during the round`;
  if (!roundInput(P)) return 'no shots recorded';
  return '';
}
// A name like "Player 1" is a stand-in, not a name to put on a leaderboard
const isDefaultName = n => !n || /^(player|golfer|guest|p)\s*\d*$/i.test(String(n).trim());
// the name a player last posted under (kept with their profile), or their own name if it's a real one
function postName(name) {
  const prof = (S.profiles || {})[name], saved = (prof && prof.nick) || (S.nicks || {})[name];
  if (saved && !isDefaultName(name)) return BOARD.cleanNick(saved);
  return isDefaultName(name) ? '' : BOARD.cleanNick(name);
}
function rememberPostName(name, nick) {
  if (isDefaultName(name)) return;   // a stand-in name is asked for again each time, as someone else may be playing as it
  S.nicks = S.nicks || {}; S.nicks[name] = nick; if (S.profiles && S.profiles[name]) S.profiles[name].nick = nick; save();
}
// A finished round waits here until each player posts it or chooses not to, so it isn't lost if the page closes
// before they've confirmed their name. Kept for 14 days; a challenge round only until its week ends.
const PKEY = 'homelinks_pending_v1';
const pendingPosts = () => { try { const l = JSON.parse(localStorage.getItem(PKEY) || '[]'); return Array.isArray(l) ? l.filter(x => Date.now() - x.at < 14 * 864e5 && (!x.ym || (CH.challenge(0) && CH.challenge(0).ym === x.ym))) : []; } catch (e) { return []; } };
const setPending = l => { try { localStorage.setItem(PKEY, JSON.stringify(l.slice(-12))); } catch (e) { } };
function addPending(P, i) {
  const id = `${G.startedAt}-${i}`, l = pendingPosts().filter(x => x.id !== id);
  l.push({ id, at: Date.now(), player: P.name, key: G.boardKey, ym: G.challenge ? G.challenge.ym : null,
    courseName: G.challenge ? chBoardName(G.challenge) : course.name + partName(course, G.which),
    input: roundInput(P), kb: kbShots(P), back: P.takenBack || 0, autoPutt: !!(P.used && P.used.autoPutt), level: LV.ORDER.includes(P.lvl) ? P.lvl : null, cond: condKey(), prints: holeSpecs.map(holePrintOf), card: P.scores.slice(0, holeSpecs.length), shots: holeSpecs.map((h, k) => (P.shots && P.shots[k] || []).slice(0, 12)), pars: holeSpecs.map(h => h.par), seconds: (Date.now() - G.startedAt) / 1000, month: G.challenge ? G.challenge.month : null, title: G.challenge ? G.challenge.title : null });
  setPending(l); return id;
}
const dropPending = id => setPending(pendingPosts().filter(x => x.id !== id));
// one row: "Post as [name]  Post · Don't post"
function postRowHtml(id, who, inp, auto, kb = 0, back = 0) {
  const nick = postName(who), dflt = isDefaultName(who);
  return `<div class="post-row" data-pid="${esc(id)}"><b>${esc(who)}</b><span class="badge ${inp}">${BOARD.BADGE[inp]}${kbStar(kb, back)}</span><label class="post-as">Post as <input type="text" maxlength="16" value="${esc(nick)}" placeholder="${dflt ? 'Your name' : 'Nickname'}" aria-label="Name to show on the leaderboard" autocomplete="nickname"></label><button class="primary"${nick.length < 2 ? ' disabled' : ''}>Post</button><button class="link no-post">Don't Post</button><span class="msg">${dflt ? 'Type the name to show on the leaderboard.' : auto && inp !== 'keys' ? 'The game putted for you, so this round goes with the keyboard rounds for now.' : ''}</span></div>`;
}
function boardPostHtml() {
  if (!online() || G.mode !== 'course') return '';
  const rows = G.players.map((P, i) => {
    const why = boardEligible(P), inp = roundInput(P);
    if (why) return `<div class="post-row"><b>${esc(P.name)}</b><span class="msg">Not posted to the leaderboard: ${esc(why)}.</span></div>`;
    if (P.posted) return `<div class="post-row"><b>${esc(P.name)}</b><span class="msg good">${esc(P.posted)}</span></div>`;
    if (P.noPost) return `<div class="post-row"><b>${esc(P.name)}</b><span class="msg">Not posted.</span></div>`;
    P.pendingId = addPending(P, i);
    return postRowHtml(P.pendingId, P.name, inp, !!(P.used && P.used.autoPutt), kbShots(P), P.takenBack || 0);
  }).join('');
  return `<div class="post-box"><h3>Global Leaderboard</h3>${rows}<div class="post-row"><button id="sc-board">See the Leaderboard</button></div></div>`;
}
// wire up every post row on the page: from the scorecard or from the menu's "rounds to post"
function bindPostRows(root, after) {
  root.querySelectorAll('[data-pid]').forEach(row => {
    const id = row.dataset.pid, inp = row.querySelector('input'), btn = row.querySelector('button.primary'), no = row.querySelector('.no-post'), msg = row.querySelector('.msg');
    const P = G && G.players ? G.players.find(q => q.pendingId === id) : null;
    const ok = () => { btn.disabled = BOARD.cleanNick(inp.value).length < 2; };
    inp.oninput = ok;
    inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && !btn.disabled) btn.click(); };
    inp.onkeyup = e => e.stopPropagation();
    no.onclick = () => { dropPending(id); if (P) P.noPost = true; row.innerHTML = `<b>${esc(row.querySelector('b').textContent)}</b><span class="msg">Not posted.</span>`; if (after) after(); };
    btn.onclick = async () => {
      const rec = pendingPosts().find(x => x.id === id); if (!rec) { msg.textContent = 'This round can no longer be posted.'; return; }
      const nick = BOARD.cleanNick(inp.value);
      if (nick.length < 2) { msg.textContent = 'Names on the leaderboard are 2 to 16 letters or numbers.'; inp.focus(); return; }
      if (isDefaultName(nick)) { msg.textContent = 'Use your own name, not a stand-in like Player 1.'; inp.focus(); return; }
      inp.value = nick; btn.disabled = true; no.disabled = true; msg.className = 'msg'; msg.textContent = 'Posting...';
      try {
        const res = await BOARD.postRound({ course: rec.key, courseName: rec.courseName, nickname: nick, input: rec.input, card: rec.card, pars: rec.pars, seconds: rec.seconds, autoPutt: rec.autoPutt, shots: rec.shots, kb: rec.kb || 0, back: rec.back || 0, level: rec.level || null, cond: rec.cond || null, prints: rec.prints || null }), place = res.place;
        rememberPostName(rec.player, nick); dropPending(id); forgetGhosts(rec.key);
        const done = `Posted as ${nick}: ${BOARD.ordinal(place)} ${rec.title ? 'in the ' + rec.title : rec.month ? 'in the ' + rec.month + ' Challenge' : 'on this course'}` + (res.board === 'keys' && rec.input !== 'keys' ? ', with the keyboard rounds, because the game putted for you (the leaderboard can\'t note automatic putts yet).' : res.noted ? ', noted as automatic putts.' : '.');
        if (P) P.posted = done;
        msg.className = 'msg good'; msg.textContent = done; inp.disabled = true; btn.remove(); no.remove();
        if (after) after();
      } catch (err) { btn.disabled = false; no.disabled = false; msg.className = 'msg'; msg.textContent = err.message.replace(/\.?$/, '.'); }
    };
  });
}
function bindBoardPost() {
  const sb = $('sc-board'); if (sb) sb.onclick = () => openBoard(course, G.boardKey, holeSpecs.length, G.challenge ? chBoardName(G.challenge) : null);
  bindPostRows(document);
}
// rounds finished but not yet posted (the page was closed at the scorecard), offered on the menu
function renderPendingPosts() {
  const box = $('post-pending'); if (!box) return;
  const l = online() ? pendingPosts() : [];
  if (!l.length) { box.classList.add('hidden'); box.innerHTML = ''; return; }
  box.innerHTML = `<div class="what"><b>Rounds to Post</b><span>Finished, but not on the leaderboard yet.</span></div>` + l.map(x => `<div class="small">${esc(x.courseName)} · ${x.card.reduce((a, b) => a + (b || 0), 0)} strokes</div>` + postRowHtml(x.id, x.player, x.input, x.autoPutt, x.kb || 0, x.back || 0)).join('');
  box.classList.remove('hidden');
  bindPostRows(box, () => { if (!pendingPosts().length) setTimeout(renderPendingPosts, 2500); });
}
let boardList = [], boardIn = '', boardLv = '', boardAt = null, boardShown = 25;
function courseRecords(list) {
  list.forEach(async (c, i) => {
    try {
      const rows = await BOARD.topRounds(BOARD.boardKey(c, 'all'), c.holes.length, null, 1);
      const el = document.querySelector(`[data-rec="${i}"]`);
      if (el && rows[0]) { const kb = Math.max(0, Math.round(+rows[0].kb_shots || 0)), bk = Math.max(0, Math.round(+rows[0].taken_back || 0)); el.innerHTML = `Course record: ${rows[0].strokes}${kbStar(kb, bk)} (${BOARD.toPar(rows[0].to_par)}) by ${esc(rows[0].nickname)}, ${esc(BOARD.BADGE[rows[0].input].toLowerCase())}`; }
    } catch (e) { }
  });
}
// The leaderboards (Andrew, Dec 31: "all scores ever achieved should go on leaderboard for the games or courses", and
// beside keyboard, stick or club, the level each score counts as). A course or nine shows every round ever posted on
// it, its weekly challenge rounds included (supabase/all-time.sql), best first, 25 at a time. The weekly challenge
// keeps its own board, each player's best, grouped by way of playing. Golf Poker, the Glass Field and Flag Stealing
// show every score ever posted, any week.
const GAME_BOARDS = [['poker', 'Golf Poker'], ['glass', 'Glass Field'], ['flags', 'Flag Stealing']];
// the challenge boards that played a course's nine (or a nine-hole course): their rounds go on its all-time board too
function challengeKeysFor(c, which) {
  return CH.pastChallenges().filter(ch => ch.course.id === c.id && (ch.which === which || (ch.which === 'all' && which === 'all' && c.holes.length <= 9))).map(ch => ch.key);
}
function boardChoices() {
  const out = [];
  // this week's challenge and last week's first, then the games, then every course
  for (const ch of [CH.challenge(0), CH.challenge(-1)]) if (ch) out.push({ kind: 'challenge', key: ch.key, holes: ch.holes, name: chBoardName(ch) });
  for (const [g, name] of GAME_BOARDS) out.push({ kind: 'game', game: g, key: 'game:' + g, name: `${name} (all time)` });
  const list = boardList.length ? boardList : COURSES;
  const add = (c, which, holes, name) => { const key = BOARD.boardKey(c, which); out.push({ kind: 'course', key, keys: [key, ...challengeKeysFor(c, which)], holes, name }); };
  for (const c of list) {
    add(c, 'all', c.holes.length, `${c.name} (${c.holes.length} holes)`);
    if (c.holes.length >= 18) {
      add(c, 'front', 9, `${c.name}, front 9`); add(c, 'back', 9, `${c.name}, back 9`);
      // each stretch of three has its own board, so a 3-hole score is never set beside a full round
      for (let k = 1; k <= 6; k++) add(c, 't' + k, 3, c.name + partName(c, 't' + k));
    }
  }
  return out;
}
function openBoard(c, key, holes, name) {
  const ch = boardChoices();
  if (key && !ch.some(x => x.key === key)) ch.unshift({ kind: CH.isChallengeKey(key) ? 'challenge' : 'course', key, keys: [key], holes, name: name || (c ? c.name : key) });
  boardAt = ch.find(x => x.key === key) || boardAt || ch[0]; boardShown = 25;
  $('bd-course').innerHTML = ch.map((x, i) => `<option value="${i}"${x.key === boardAt.key ? ' selected' : ''}>${esc(x.name)}</option>`).join('');
  $('bd-course').onchange = () => { boardAt = ch[+$('bd-course').value]; boardShown = 25; drawBoard(); };
  document.querySelectorAll('#bd-tabs button').forEach(b => { b.classList.toggle('on', b.dataset.in === boardIn); b.onclick = () => { boardIn = b.dataset.in; boardShown = 25; document.querySelectorAll('#bd-tabs button').forEach(x => x.classList.toggle('on', x === b)); drawBoard(); }; });
  document.querySelectorAll('#bd-lv button').forEach(b => { b.classList.toggle('on', b.dataset.lv === boardLv); b.onclick = () => { boardLv = b.dataset.lv; boardShown = 25; document.querySelectorAll('#bd-lv button').forEach(x => x.classList.toggle('on', x === b)); drawBoard(); }; });
  $('bd-close').onclick = () => $('board').classList.add('hidden');
  $('board').classList.remove('hidden');
  drawBoard();
}
// a score's level, small beside its way of playing (rounds from before Dec 31 have none)
const lvlBadge = lv => BOARD.LEVEL[lv] && lv !== 'custom' ? `<span class="lvl lvl-${lv}" title="${BOARD.LEVEL[lv]}" aria-label="Level: ${BOARD.LEVEL[lv]}"><span class="lvl-w">${BOARD.LEVEL[lv]}</span><span class="lvl-s">${BOARD.LEVEL_SHORT[lv]}</span></span>` : '';
const shortDate = d => { try { const t = new Date(d + 'T12:00:00'); return t.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: t.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); } catch (e) { return ''; } };
const TROPHY_MINI = '<svg class="bd-wk" viewBox="0 0 24 24" aria-label="Weekly challenge round"><path d="M7 4h10v3a5 5 0 0 1-10 0z M12 12v4 M8.5 20h7 M10 16h4l.6 4h-5.2z"/></svg>';
// cache of loaded rows per board and filter, so Show More doesn't load them again
const boardRows = new Map();
async function boardPage(at, need) {
  const k = `${at.key}|${boardIn}|${boardLv}`, have = boardRows.get(k) || { rows: [], total: null, at: Date.now() };
  if (Date.now() - have.at > 60000) { have.rows = []; have.total = null; have.at = Date.now(); }
  // a game's list comes in one go (Golf Poker puts it in poker order itself); a course's 100 rounds at a time
  while ((have.total == null || have.rows.length < Math.min(need, have.total))) {
    const off = have.rows.length, r = at.kind === 'game' ? await BOARD.practiceAll(at.game, boardIn || null, boardLv || null, 0, 500) : await BOARD.allRounds(at.keys, at.holes, boardIn || null, boardLv || null, off, 100);
    if (at.kind === 'game') { have.rows = r.rows; have.total = r.rows.length; break; }
    have.rows = have.rows.concat(r.rows); have.total = r.total; if (!r.rows.length) break;
  }
  boardRows.set(k, have); return have;
}
function gameRowHtml(game, r, mine) {
  if (game === 'poker') return pokerBoardRow({ ...r, nickname: r.nickname }).replace('</b> <span class="badge', `</b>${lvlBadge(r.level)} <span class="badge`).replace('class="lp pk-lp"', `class="lp pk-lp${mine ? ' me' : ''}"`);
  return `<div class="lp${mine ? ' me' : ''}"><span>${r.place}. <b>${esc(r.nickname)}</b> <span class="badge ${esc(r.input)}">${BOARD.BADGE[r.input] || ''}</span>${lvlBadge(r.level)}</span><span class="lp-when small">${shortDate(r.played)}</span><b>${(+r.score).toLocaleString()}</b></div>`;
}
async function drawBoard() {
  const at = boardAt, body = $('bd-body'); if (!at) return;
  $('bd-lv').classList.toggle('hidden', at.kind === 'challenge');
  $('bd-help').textContent = at.kind === 'challenge' ? 'This week\'s best round per player, by way of playing.' : 'Every score posted, best first, with the level it counts as.';
  if (!body.children.length || body.dataset.at !== at.key) body.innerHTML = '<p class="empty">Loading...</p>';
  body.dataset.at = at.key;
  try {
    const mine = new Set(Object.values(S.nicks || {}).map(n => n.toLowerCase()));
    if (at.kind === 'challenge' && !boardIn) {
      // a challenge: each way of playing has its own standings, hardest first
      const parts = await Promise.all(['club', 'stick', 'keys'].map(inp => BOARD.topRounds(at.key, at.holes, inp, 10).then(rows => ({ inp, rows }))));
      if (at !== boardAt) return;
      const any = parts.some(x => x.rows.length);
      body.innerHTML = any ? parts.filter(x => x.rows.length).map(x => `<h3 class="bd-group"><span class="badge ${x.inp}">${BOARD.BADGE[x.inp]}</span></h3><table><tr><th>#</th><th>Nickname</th><th class="n">Score</th><th class="n">To par</th></tr>${x.rows.map(r => `<tr class="${mine.has(String(r.nickname).toLowerCase()) ? 'me' : ''}"><td>${r.place}</td><td>${esc(r.nickname)}${r.auto_putt ? ' <span class="small">auto putts</span>' : ''}</td><td class="n">${r.strokes}${kbStar(Math.max(0, Math.round(+r.kb_shots || 0)), Math.max(0, Math.round(+r.taken_back || 0)))}</td><td class="n"><b>${BOARD.toPar(r.to_par)}</b></td></tr>`).join('')}</table>`).join('')
        : '<p class="empty">No rounds posted for this challenge yet. Finish the challenge round and post it from the final scorecard.</p>';
      return;
    }
    if (at.kind === 'challenge') {
      const rows = await BOARD.topRounds(at.key, at.holes, boardIn || null, 25);
      if (at !== boardAt) return;
      body.innerHTML = rows.length ? courseTable(rows, mine, false) : '<p class="empty">No rounds posted for this challenge yet.</p>';
      return;
    }
    let page;
    try { page = await boardPage(at, boardShown); }
    catch (e) {
      if (BOARD.boardState !== 'missing') throw e;
      // the server doesn't have the all-time lists yet (supabase/all-time.sql): the best round per player, as before
      if (at !== boardAt) return;
      if (at.kind === 'game') { body.innerHTML = '<p class="empty">The all-time list shows once the new leaderboard script is run on the server. This week\'s best are on the game\'s own page.</p>'; return; }
      const rows = await BOARD.topRounds(at.key, at.holes, boardIn || null, 25);
      if (at !== boardAt) return;
      body.innerHTML = (rows.length ? courseTable(rows, mine, false) : '<p class="empty">No rounds posted here yet.</p>') + '<p class="small bd-note">Each player\'s best round for now. Every round shows once the new leaderboard script is run on the server.</p>';
      return;
    }
    if (at !== boardAt) return;
    const rows = page.rows.slice(0, boardShown), more = Math.max(0, page.total - rows.length);
    const what = [boardIn ? BOARD.BADGE[boardIn].toLowerCase() : '', boardLv ? BOARD.LEVEL[boardLv] : ''].filter(Boolean).join(', ');
    if (!rows.length) { body.innerHTML = `<p class="empty">No ${at.kind === 'game' ? 'scores' : 'rounds'} posted here yet${what ? ' (' + what + ')' : ''}.</p>`; return; }
    body.innerHTML = (at.kind === 'game' ? `<div class="bd-game">${rows.map(r => gameRowHtml(at.game, r, mine.has(String(r.nickname).toLowerCase()))).join('')}</div>` : courseTable(rows, mine, true))
      + `<div class="bd-foot"><span class="small">${rows.length} of ${page.total}</span>${more ? `<button id="bd-more">Show ${Math.min(25, more)} More</button>` : ''}</div>`;
    if ($('bd-more')) $('bd-more').onclick = () => { boardShown += 25; drawBoard(); };
  } catch (e) { if (at === boardAt) body.innerHTML = `<p class="empty">${esc(e.message)}. The game works the same without it.</p>`; }
}
// one table of rounds: place, name, way of playing and level, score, to par, and (all time) the date
function courseTable(rows, mine, dated) {
  return `<table class="bd-all"><tr><th>#</th><th>Nickname</th><th>Played with</th><th class="n">Score</th><th class="n">To par</th>${dated ? '<th class="n bd-date">Date</th>' : ''}</tr>${rows.map(r => `<tr class="${mine.has(String(r.nickname).toLowerCase()) ? 'me' : ''}"><td>${r.place}</td><td>${esc(r.nickname)}${CH.isChallengeKey(r.course) ? TROPHY_MINI : ''}${r.auto_putt ? ' <span class="small">auto putts</span>' : ''}</td><td><span class="badge ${esc(r.input)}">${BOARD.BADGE[r.input] || esc(r.input)}</span>${lvlBadge(r.level)}</td><td class="n">${r.strokes}${kbStar(Math.max(0, Math.round(+r.kb_shots || 0)), Math.max(0, Math.round(+r.taken_back || 0)))}</td><td class="n"><b>${BOARD.toPar(r.to_par)}</b></td>${dated ? `<td class="n bd-date small">${shortDate(r.played)}</td>` : ''}</tr>`).join('')}</table>`;
}
$('btn-board').onclick = () => openBoard(null, null, null);

// ---------------- start ----------------
// No hole is built at opening: the painted cover stands behind the menus and the 3D view isn't drawn until a
// round starts, so a hidden starter hole only held memory (its grass, ground and colour maps).
// ---------------- online matches: play with people in other places ----------------
// A match is one course, its holes, wind and conditions, shared by code or link. Everyone plays their own round on
// their own device under a nickname. Live: shots and scores go to the others as they happen (match.js). In your
// own time: each card is kept on the server, so the match shows whose score is in and the result once all are done.
let matchPick = null, matchStart = null, lobby = null, challengeStart = null;
const meNick = () => BOARD.cleanNick(S.nick || (isDefaultName(playersList()[0]) ? '' : playersList()[0]) || '');   // a stand-in like Player 1 isn't offered as the name others see
const matchInput = P => roundInput(P) || (S.input === 'keyboard' ? 'keys' : 'stick');
function courseFor(m) { return m.gen ? generateCourse(m.gen.seed, m.gen.n) : COURSES.find(c => c.id === m.id) || null; }
function windWord(w) { return { off: 'no wind', light: 'light wind', breezy: 'breezy', windy: 'windy' }[w] || 'no wind'; }
function onlineMsg(t) { $('on-msg').textContent = t || ''; }

function openOnline() {
  backTo = 'scr-menu';
  closeLobby();
  $('on-nick').value = meNick();
  onlineMsg('');
  $('on-lobby').classList.add('hidden');
  show('scr-online');
  renderMyMatches();
}
function saveNick() {
  const n = BOARD.cleanNick($('on-nick').value);
  if (n.length < 2) { onlineMsg('Pick a nickname of 2 to 16 letters or numbers first.'); $('on-nick').focus(); return null; }
  if (isDefaultName(n)) { onlineMsg('Pick your own name first, not a stand-in like Player 1, so the others know who you are.'); $('on-nick').focus(); return null; }
  $('on-nick').value = n; S.nick = n; save(); return n;
}
async function renderMyMatches() {
  const list = MATCH.myMatches(), el = $('on-list');
  if (!list.length) { el.innerHTML = ''; return; }
  el.innerHTML = '<h3>Your Matches</h3>' + list.map((m, i) => `<button class="match-row" data-mi="${i}"><b>${esc(m.name)}</b><span class="small">Code ${m.code} · ${m.holes || ''} holes · ${windWord(m.wind)}</span><span class="small st" data-mst="${m.code}"></span></button>`).join('');
  el.querySelectorAll('[data-mi]').forEach(b => b.onclick = () => openLobby(list[+b.dataset.mi]));
  if (!MATCH.storeOn()) return;
  for (const m of list.slice(0, 6)) {
    try {
      const got = await MATCH.getMatch(m.code); const st = el.querySelector(`[data-mst="${m.code}"]`);
      if (st && got) st.textContent = matchLine(got);
    } catch (e) { if (MATCH.storeState === 'missing') break; }
  }
}
function matchLine(got) {
  const rows = MATCH.standings(got.players || [], got.pars || [], got.holes);
  if (!rows.length) return 'Nobody has teed off yet';
  const all = rows.every(r => r.done);
  return (all ? 'Final: ' : '') + rows.slice(0, 4).map(r => `${r.nickname} ${BOARD.toPar(r.toPar)}${r.done ? '' : ' thru ' + r.thru}`).join(', ');
}
$('btn-online').onclick = () => openOnline();
$('btn-replays').onclick = () => openBank();
$('on-new').onclick = () => { if (!saveNick()) return; matchPick = true; renderCourses(); backTo = 'scr-online'; show('scr-courses'); toast('Pick the course for your match'); };
$('on-code').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') $('on-join').click(); });
$('on-code').addEventListener('keyup', e => e.stopPropagation());
$('on-nick').addEventListener('keydown', e => e.stopPropagation());
$('on-nick').addEventListener('keyup', e => e.stopPropagation());
$('on-join').onclick = async () => {
  if (!saveNick()) return;
  const code = MATCH.cleanCode($('on-code').value);
  if (code.length !== 5) { onlineMsg('Match codes are 5 letters.'); return; }
  const known = MATCH.myMatches().find(m => m.code === code);
  if (known) { openLobby(known); return; }
  onlineMsg('Looking for match ' + code + '...');
  let m = null;
  if (MATCH.storeOn()) try { const got = await MATCH.getMatch(code); if (got) m = MATCH.checkSetup({ ...got.setup, code }); } catch (e) { }
  if (!m) m = await askLive(code);
  if (!m) { onlineMsg(MATCH.storeState === 'missing' ? `No one in match ${code} is online right now. Ask for the match link, which works any time.` : `There's no match ${code}. Check the code, or ask for the match link.`); return; }
  MATCH.rememberMatch(m); openLobby(m);
};
// before the setup script is run, a code can still be found from anyone in the match who's online now
function askLive(code) {
  return new Promise(res => {
    let done = false, rm = null;
    const end = v => { if (done) return; done = true; try { rm && rm.close(); } catch (e) { } res(v); };
    rm = MATCH.liveRoom(code, (ev, d) => { if (ev === 'setup' && d) end(MATCH.checkSetup({ ...d, code })); }, st => { if (st === 'open') rm.send('ask', {}); });
    setTimeout(() => end(null), 3500);
  });
}
// a new match from the course list
async function newMatch(c, which) {
  matchPick = null;
  const specs = specsFor(c, which), part = partName(c, which);
  const m = { code: MATCH.newMatchCode(), id: c.generated ? null : c.id, gen: c.generated ? { seed: c.seed, n: c.holes.length } : null, which: which || 'all',
    name: (c.name + part).slice(0, 60), wind: S.wind || 'off', seed: Math.floor(Math.random() * 1e9), firm: S.firm || '', greens: S.greens || '', holes: specs.length };
  let note = '';
  if (MATCH.storeOn()) {
    try { await MATCH.createMatch(m, BOARD.boardKey(c, which), specs.map(h => h.par)); }
    catch (e) { note = MATCH.storeState === 'missing' ? 'Matches in your own time aren\'t set up on the server yet, so share the link (not just the code). Live play works now.' : e.message; }
  }
  MATCH.rememberMatch(m);
  openLobby(m, note);
}
// the match's page: its code and link, who's in, and Tee off
async function openLobby(m, note) {
  backTo = 'scr-menu';
  show('scr-online');
  $('on-nick').value = meNick();
  closeLobby();
  lobby = { m, peers: {}, stored: null, room: null };
  const link = MATCH.matchLink(m);
  const el = $('on-lobby');
  el.innerHTML = `<div class="lobby-top"><div><b>${esc(m.name)}</b><span class="small">${m.holes || ''} holes · ${windWord(m.wind)} · everyone plays the same course and wind</span></div><div class="code">${m.code}</div></div>
    <div class="row"><input id="on-link" type="text" readonly value="${esc(link)}"><button id="on-copy">Copy Link</button>${navigator.share ? '<button id="on-share">Share</button>' : ''}</div>
    <div id="on-players" class="lobby-players"></div>
    <div class="row"><button id="on-tee" class="primary big">Tee Off</button><button id="on-close">Leave This Page</button></div>`;
  el.classList.remove('hidden');
  onlineMsg(note || '');
  $('on-copy').onclick = async () => { try { await navigator.clipboard.writeText(link); toast('Link copied'); } catch (e) { $('on-link').select(); document.execCommand && document.execCommand('copy'); toast('Link copied'); } };
  if ($('on-share')) $('on-share').onclick = () => navigator.share({ title: 'Cozy Links match ' + m.code, text: `Play ${m.name} with me in Cozy Links. Match code ${m.code}`, url: link }).catch(() => { });
  $('on-close').onclick = () => { closeLobby(); el.classList.add('hidden'); renderMyMatches(); };
  $('on-tee').onclick = () => teeOff(m);
  // who's online now, and anyone asking this page for the match's settings gets them
  if (MATCH.liveOn()) {
    lobby.room = MATCH.liveRoom(m.code, (ev, d) => {
      if (!lobby) return;
      if (ev === 'ask') { lobby.room.send('setup', m); return; }
      if (d && d.nick) { lobby.peers[d.nick] = { ...d, at: Date.now() }; renderLobbyPlayers(); }
      if (ev === 'hello' && d && d.ask) lobby.room.send('hello', { nick: meNick(), lobby: true });
    }, st => { if (st === 'open' && lobby) lobby.room.send('hello', { nick: meNick(), lobby: true, ask: true }); });
  }
  if (MATCH.storeOn()) try { lobby.stored = await MATCH.getMatch(m.code); } catch (e) { }
  renderLobbyPlayers();
}
function closeLobby() { if (lobby && lobby.room) { try { lobby.room.close(); } catch (e) { } } lobby = null; }
function renderLobbyPlayers() {
  if (!lobby) return;
  const m = lobby.m, pars = (lobby.stored && lobby.stored.pars) || [], players = {};
  for (const p of (lobby.stored && lobby.stored.players) || []) players[p.nickname.toLowerCase()] = { nickname: p.nickname, card: p.card, done: p.done, input: p.input };
  for (const [n, p] of Object.entries(lobby.peers)) { const k = n.toLowerCase(); players[k] = { ...(players[k] || { nickname: n }), live: Date.now() - p.at < 45000, card: p.card || (players[k] && players[k].card) || [], done: p.done || (players[k] && players[k].done) }; }
  const rows = MATCH.standings(Object.values(players), pars.length ? pars : (courseFor(m) ? specsFor(courseFor(m), m.which).map(h => h.par) : []), m.holes);
  const mine = rows.find(r => r.nickname.toLowerCase() === meNick().toLowerCase());
  const all = rows.length && rows.every(r => r.done);
  $('on-players').innerHTML = rows.length ? `<h3>${all ? 'Final result' : 'Players'}</h3>` + rows.map((r, i) => `<div class="lp"><span>${all && i === 0 ? '🏆 ' : ''}<b>${esc(r.nickname)}</b>${r.live ? ' <span class="live">online</span>' : ''}</span><span>${r.thru ? `${r.strokes} (${BOARD.toPar(r.toPar)})${r.done ? ', done' : ', thru ' + r.thru}` : 'not started'}</span></div>`).join('')
    : `<p class="small">Nobody has teed off yet. Send the link to the people you're playing with: they can play now with you, or later in their own time.</p>`;
  if (!lobby.stored && MATCH.storeState === 'missing') $('on-players').innerHTML += '<p class="small">Scores from people who aren\'t online now show once matches are set up on the server.</p>';
  if (mine && mine.done) { $('on-tee').textContent = 'Your round is in'; $('on-tee').disabled = true; }
}
async function teeOff(m) {
  const nick = saveNick(); if (!nick) return;
  const c = courseFor(m); if (!c) { onlineMsg('This match is on a course this version of the game doesn\'t have.'); return; }
  closeLobby();
  playVia(async () => { await camForPlay(); matchStart = { setup: m, nick }; startRound(c, m.which); }, 'Online match · ' + c.name);
}
// in a round: the live room, and what the others are doing
function matchConnect() {
  const mt = G && G.match; if (!mt || !MATCH.liveOn()) return;
  if (mt.room) { try { mt.room.close(); } catch (e) { } }
  mt.peers = mt.peers || {};
  mt.room = MATCH.liveRoom(mt.setup.code, (ev, d) => onMatchMsg(ev, d), st => { mt.status = st; if (st === 'open') matchSend('hello', { ask: true }); hud(); });
  clearInterval(mt.timer); mt.timer = setInterval(() => matchSend('hello', {}), 20000);
}
function myCard() { const P = G.players[0]; const out = []; for (let i = 0; i < holeSpecs.length; i++) { if (P.scores[i] == null) break; out.push(P.scores[i]); } return out; }
function matchSend(ev, extra) {
  const mt = G && G.match; if (!mt || !mt.room) return;
  if (ev === 'hello') { if (Date.now() - (mt.saidHi || 0) < 2500 && !extra.ask) return; mt.saidHi = Date.now(); }
  mt.room.send(ev, { nick: mt.nick, card: myCard(), hole: G.hole, strokes: G.strokes, done: !!G.finished, input: matchInput(G.players[0]), kb: kbShots(G.players[0]), pos: myPos(), ...extra });
}
// where my ball lies now, for the others' markers (also in every hello, so someone joining mid-hole sees it)
function myPos() {
  if (!G || G.mode !== 'course' || !G.ball) return null;
  const holed = G.phase === 'holed' || (G.players[0].scores[G.hole] != null);
  return { h: G.hole, x: Math.round(G.ball.x * 10) / 10, d: Math.round(G.ball.d * 10) / 10, n: G.strokes, holed };
}
// the flight of a shot, cut down to a few dozen points (to the decimetre) for the others' tracer
function flightFor(r, holed) {
  const P = r && r.pts; if (!P || P.length < 2) return null;
  const n = Math.min(40, P.length), out = [];
  for (let i = 0; i < n; i++) { const q = P[Math.round(i * (P.length - 1) / (n - 1))]; out.push([Math.round(q.x * 10) / 10, Math.round(q.y * 10) / 10, Math.round(q.z * 10) / 10]); }
  if (holed && G.H && G.H.pin) { const e = out[out.length - 1]; e[0] = Math.round(G.H.pin.x * 10) / 10; e[2] = Math.round(-G.H.pin.d * 10) / 10; }
  return out;
}
// what arrives from the others is checked before it's used: a spot on a real hole of this course, a short flight of
// plain numbers near the course, a name of a sensible length
function cleanPos(q) {
  if (!q || typeof q !== 'object' || !Number.isInteger(q.h) || !holeSpecs[q.h]) return null;
  const x = +q.x, d = +q.d; if (!isFinite(x) || !isFinite(d) || Math.abs(x) > 800 || d < -150 || d > 1600) return null;
  return { h: q.h, x, d, n: Math.max(0, Math.min(30, Math.floor(+q.n) || 0)), holed: q.holed === true };
}
function cleanFlight(a) {
  if (!Array.isArray(a) || a.length < 2 || a.length > 64) return null;
  for (const p of a) if (!Array.isArray(p) || p.length !== 3 || !p.every(v => typeof v === 'number' && isFinite(v) && Math.abs(v) < 2000)) return null;
  return a.map(p => p.slice());
}
const PEER_COLORS = ['#ff8a5c', '#7fd0ff', '#c79bff', '#7ee08a', '#ffd166', '#ff9fc4'];
function peerColor(nick) { let h = 0; for (const ch of String(nick).toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return PEER_COLORS[h % PEER_COLORS.length]; }
// the others still playing: heard from in the last minute and not finished
function activePeers() { const mt = G && G.match, now = Date.now(); return mt ? Object.values(mt.peers || {}).filter(p => now - p.at < 60000 && !p.done) : []; }
// friends' balls on the hole I'm playing, one marker a spot (two balls within a metre and a half share it)
function peerMarkers() {
  // taking turns in the room: the others' balls on this hole, each with its player's name
  if (G && G.style === 'turns' && G.pb && G.mode === 'course' && !G.match)
    return G.pb.map((q, i) => i === G.turn || q.done || !(q.strokes > 0) ? null : { x: q.ball.x, d: q.ball.d, color: peerColor(G.players[i].name), name: G.players[i].name }).filter(Boolean);
  if (!G || !G.match || G.mode !== 'course') return null;
  const spots = [];
  for (const p of activePeers()) {
    const q = p.pos; if (!q || q.h !== G.hole || q.holed) continue;
    const near = spots.find(s => Math.hypot(s.x - q.x, s.d - q.d) < 1.5);
    if (near) { near.names.push(p.nick); continue; }
    spots.push({ x: q.x, d: q.d, names: [p.nick], color: peerColor(p.nick) });
  }
  return spots.map(s => ({ x: s.x, d: s.d, color: s.color, name: s.names.length > 2 ? `${s.names[0]} +${s.names.length - 1}` : s.names.join(', ') }));
}
// a gentle note between shots, at most once a hole: friends a hole or more ahead, or the whole group a hole back
function matchNudge() {
  const mt = G && G.match; if (!mt || G.mode !== 'course' || S.matchNudge === false || mt.nudged === G.hole) return;
  const on = p => p.pos ? p.pos.h + (p.pos.holed ? 1 : 0) : (p.card || []).length;
  const act = activePeers().filter(p => on(p) < holeSpecs.length);
  if (!act.length) return;
  const ahead = act.filter(p => on(p) > G.hole);
  let msg = '';
  if (ahead.length) {
    const h = Math.min(...ahead.map(on)), names = ahead.map(p => p.nick);
    const who = names.length === 1 ? names[0] : names.length === 2 ? names.join(' and ') : `${names[0]}, ${names[1]} and ${names.length - 2 === 1 ? 'one more' : (names.length - 2) + ' more'}`;
    msg = `${who} ${names.length === 1 ? 'is' : 'are'} up ahead on ${holeSpecs[h]._no}`;
  } else if (act.every(p => on(p) < G.hole)) {
    const back = G.hole - Math.max(...act.map(on));
    msg = `The group is ${back === 1 ? 'a hole' : back + ' holes'} back, if you'd like to wait`;
  }
  if (!msg) return;
  mt.nudged = G.hole; toast(msg, 4500);
}
function onMatchMsg(ev, d) {
  const mt = G && G.match; if (!mt || !d || typeof d.nick !== 'string' || !d.nick.trim() || d.nick.length > 24) return;
  if (ev === 'ask') { mt.room.send('setup', mt.setup); return; }
  if (d.lobby) return;
  if (d.nick.toLowerCase() === mt.nick.toLowerCase()) return;
  const was = mt.peers[d.nick], pos = cleanPos(d.pos), fl = ev === 'shot' ? cleanFlight(d.fl) : null;
  mt.peers[d.nick] = { ...(was || {}), ...d, fl: undefined, pos: pos || (d.pos === undefined && was ? was.pos : null), card: Array.isArray(d.card) ? d.card.slice(0, 18).map(v => +v) : (was && was.card) || [], at: Date.now() };
  // their shot on the hole I'm on: its tracer flies now, without touching my camera, aim or meter
  if (fl && pos && pos.h === G.hole && G.mode === 'course') view.peerShot && view.peerShot(fl, peerColor(d.nick));
  if (ev === 'hello' && d.ask) matchSend('hello', {});
  if (ev === 'hole' && Number.isInteger(d.hole) && holeSpecs[d.hole]) {
    const s = d.card && d.card[d.hole], par = holeSpecs[d.hole].par, nm = s === 1 ? 'a hole in one' : ({ '-3': 'an albatross', '-2': 'an eagle', '-1': 'a birdie', '0': 'par', '1': 'a bogey', '2': 'a double bogey' })[s - par] || s;
    if (s) toast(`${d.nick}: ${nm} on ${holeSpecs[d.hole]._no}`, 3200);
  }
  if (ev === 'done') toast(`${d.nick} has finished the round`, 3200);
  hud();
}
function matchHudHtml() {
  const mt = G && G.match; if (!mt) return '';
  const pars = holeSpecs.map(h => h.par), now = Date.now();
  const others = Object.values(mt.peers || {}).filter(p => now - p.at < 60000 || p.done);
  const rows = MATCH.standings(others.map(p => ({ nickname: p.nick, card: p.card, done: p.done, kb: Math.max(0, Math.min(99, Math.round(+p.kb || 0))) })), pars, holeSpecs.length);
  const st = mt.status === 'open' ? '' : mt.status === 'reconnecting' || mt.status === 'connecting' ? ' · connecting' : mt.status === 'error' || mt.status === 'refused' ? ' · offline' : '';
  return `<div class="hm-h">Match ${mt.setup.code}${st}</div>` + (rows.length ? rows.slice(0, 4).map(r => `<div>${esc(r.nickname)} ${r.thru ? BOARD.toPar(r.toPar) + kbStar(r.kb) : ''}${r.done ? ' · done' : r.thru ? ' · thru ' + r.thru : ' · on 1'}</div>`).join('') : '<div class="small">No one else on the course right now</div>');
}
async function matchStore(done) {
  const mt = G && G.match; if (!mt || !MATCH.storeOn()) return;
  try { await MATCH.postCard(mt.setup.code, mt.nick, matchInput(G.players[0]), myCard(), done, kbShots(G.players[0])); mt.storeNote = ''; }
  catch (e) { mt.storeNote = MATCH.storeState === 'missing' ? 'not kept' : e.message; if (/nickname/.test(e.message)) toast(e.message); }
}
async function matchCardHtml() {
  const mt = G && G.match; if (!mt) return '';
  let got = null; if (MATCH.storeOn()) try { got = await MATCH.getMatch(mt.setup.code); } catch (e) { }
  const players = {}, pars = holeSpecs.map(h => h.par);
  for (const p of (got && got.players) || []) players[p.nickname.toLowerCase()] = { nickname: p.nickname, card: p.card, done: p.done, kb: Math.max(0, Math.round(+p.kb_shots || 0)) };
  for (const p of Object.values(mt.peers || {})) { const k = p.nick.toLowerCase(); if (!players[k] || (p.card || []).length > (players[k].card || []).length) players[k] = { nickname: p.nick, card: p.card, done: p.done, kb: Math.max(0, Math.min(99, Math.round(+p.kb || 0))) }; }
  players[mt.nick.toLowerCase()] = { nickname: mt.nick, card: myCard(), done: !!G.finished, kb: kbShots(G.players[0]) };
  const rows = MATCH.standings(Object.values(players), pars, holeSpecs.length), all = rows.every(r => r.done);
  const waiting = rows.filter(r => !r.done).map(r => r.nickname);
  return `<div class="post-box match-box"><h3>Match ${mt.setup.code}: ${all ? 'final result' : 'so far'}</h3>${rows.map((r, i) => `<div class="post-row"><b>${all && i === 0 ? '🏆 ' : ''}${esc(r.nickname)}</b><span>${r.thru ? `${r.strokes}${kbStar(r.kb)} (${BOARD.toPar(r.toPar)})` : ''}${r.done ? '' : ' thru ' + r.thru}</span></div>`).join('')}
    ${waiting.length ? `<p class="small">Waiting for ${esc(waiting.join(', '))}. ${MATCH.storeState === 'missing' ? 'Their scores show here if they finish while you\'re online.' : 'Open the match from Play online to see the result later.'}</p>` : ''}</div>`;
}
// the link opens straight into the match
{ const q = new URLSearchParams(location.search), code = MATCH.cleanCode(q.get('code'));
  if (q.get('pg') && code.length === 5) setTimeout(() => { if (S.device === 'camera') return; openPGame(q.get('pg')); $('pg-code').value = code; if (BOARD.cleanNick($('pg-nick').value).length >= 2) $('pg-join').click(); else $('pg-msg').textContent = 'Pick a nickname, then press Join.'; }, 400);
}
{ const q = new URLSearchParams(location.search), code = MATCH.cleanCode(q.get('match'));
  if (code.length === 5) {
    const m = q.get('m') ? MATCH.decodeSetup(q.get('m')) : null;
    setTimeout(async () => {
      if (S.device === 'camera') return;
      // a round of this match left part way through on this device: offer to pick it up instead of the lobby
      const got = loadSaved(); if (got && got.d && got.d.match && got.d.match.setup && got.d.match.setup.code === code) { renderMenu(); return; }
      if (m && m.code === code) { MATCH.rememberMatch(m); openLobby(m); return; }
      openOnline(); $('on-code').value = code; $('on-join').click();
    }, 400);
  }
}

const qs = new URLSearchParams(location.search);
if (qs.get('device')) S.device = qs.get('device');
// the QR code on the big screen opens the game here with ?cam=CODE: this phone is the camera, linked to that room
{ const cam = (qs.get('cam') || '').toUpperCase().replace(/[^A-Z]/g, '');
  if (cam.length === 4) {
    S.device = 'camera'; S.input = 'camera'; S.room = cam; save();
    const q2 = new URLSearchParams(location.search); q2.delete('cam');
    history.replaceState(null, '', location.pathname + (q2.toString() ? '?' + q2 : ''));
  } }
if (!S.device) { S.device = 'solo'; save(); }
if (S.device === 'camera') { setDevice('camera'); openPhone(); if (S.room && qs.get('join') !== '0') { openLink(S.room, 'camera'); $('phone-info').textContent = 'Linking to room ' + S.room + '...'; } }
else { setDevice(S.device); show('scr-menu'); renderMenu(); }

// test hooks (used by the automated browser tests)
window.__golf = {
  startChallenge, challengeNow: () => { const ch = CH.challenge(0); challengeStart = ch; startRound(ch.course, ch.which); return ch; }, setting: k => setting(k), makeWind: () => makeWind(),
  get G() { return G; }, goal: () => goal(), get S() { return S; }, readyAt: () => { placeForShot(); ready(); }, rpWhy: () => ({ can: canReplayShot(), cur: current, m: M.phase, shown: rpShown }), get autoNext() { return autoNext; }, zoneLabels, handsFree, get CB() { return CB; }, courseT: () => courseT, callout: (t, k, ms) => callout(t, k, ms), COURSES, generateCourse, RANGE,
  startRound: (i, which, game, opts) => startRound(i === 'range' ? RANGE : i === 'practice' ? PRACTICE : i === 'field' ? FIELD : i === 'table' ? TABLE : i === 'short' ? SHORT : (typeof i === 'number' ? COURSES[i] : i), which || 'all', game, 0, opts || null),
  camSwing: p => { const prof = profile(curPlayer().name), club = clubById(G.clubId); onSwing({ handSpeed: expectedClubSpeed(prof, club) * p / (swingFactor(prof) * lever(prof, club)), scaled: true, full: p > 0.7, tempo: 3, backswing: 0.9, downswing: 0.3, rise: p * 3, handDip: 0, lift: 0, headLift: 0, sway: 0.15, handLead: 0, shOpen: 0.9, hipOpen: 0.6, pathDeg: 0, early: 0.2, putt: false }, null, 'test'); },
  nearFull: () => nearFull(), nearFactor: () => nearFactor(), openSettings: t => openSettings(t), notASwing: () => notASwing(), readsWhy: () => ({ can: canTakeBack(), cur: current }),
  pgPack: (p) => pgPack(G.lastRec, p || 0), pgUnpack: s => pgUnpack(s),
  pgState: () => G && G.pg ? { code: G.pg.code, nick: G.pg.nick, peers: G.pg.peers, queue: G.pg.queue.length, watching: G.pg.watching, watchedAt: G.pg.watchedAt, status: G.pg.status } : null, openPGame, pgLobby: () => pgLobby, pgSeed,
  ballInfo: () => view.ballInfo(), POKER, GLASS, CH, glassState: () => isGlass() ? { seed: G.game.seed, turn: G.turn, state: G.game.state.map(st => ({ shots: st.shots.slice(), balls: st.balls, spent: st.spent.length })), view: view.glassInfo(), wind: G.wind, aim: hardAim(), preview: !!G.preview } : null,
  BOARD, openBoard, onReject: (t, r, e) => onReject(t, r, e), zoneFire: (id, rep) => zoneFire(id, rep), zoneShow: (id, k) => zoneShow(id, k), showCard: f => showCard(f), swing: (s, r) => onSwing(s, r, 'test'), askClubBall, answerClubBall, roundInput, keyboardSwing, meterPress, M, CZ, contactTime, contactAt, command, skip: () => view.skipFly(),
  groundArrow, PERF, tracker: () => tracker, openCalib, openTraining, levelNow, levelOfPlayer: P => levelOfPlayer(P), settingFor: k => setting(k), LEVELS, TR, view, setDevice, EVENTS, showReplay, RP, windRel, clubTable, goal,
  puttScale, startGame: k => startRound(RANGE, "all", k),
  applySetting: k => applySetting(k), MATCH, openOnline, openLobby, newMatch, teeOff, peerMarkers: () => peerMarkers(), matchNudge: () => matchNudge(), cleanPos, cleanFlight, matchHudHtml, myCard, kbShots,
  playVia, openPair, openCheck, openPlayers, limitsFor, applyLimits, readyState: () => SND.readyState(),
  goHole: i => { G.hole = i; loadHole(i); }, resumeRound, loadSaved, saveRound, clearSaved, renderMenu: () => renderMenu(), quit: () => quit(), headingNow: () => heading(), refreshPreview: () => showPreview(), get lastLand() { return G && G.lastLand; }, specsNow: () => holeSpecs.map(h => h._no), partName: (c, w) => partName(c, w), turnsMove: () => turnsMove(), peerMarkersNow: () => peerMarkers(), askStyle: go => askStyle(go), cardReplays: () => cardReplays(), canSaveReplay: () => canSaveReplay(), get lastPath() { return G && G.lastFlight; }, placeForShot: () => placeForShot(), aimPts: () => view.aimPts(), fullPts: () => view.fullPts(),
  simLand: (id, p = 1) => { const keep = G.clubId; G.clubId = id; const r = simKb(p); G.clubId = keep; return { carry: r.carry, vel: r.f.vel, t: r.f.t, shot: { speed: r.shot.ballSpeed, launch: r.shot.launch, dir: r.shot.dir, back: r.shot.back, side: r.shot.side } }; },
  simCarry: (id, p = 1) => { const keep = G.clubId; G.clubId = id; const c = simKb(p).carry; G.clubId = keep; return c; },
  // tests only: the power a sensible player would judge for this shot (the game itself never suggests one)
  suggestedPower: () => {
    if (G.clubId === 'P') return Math.min(1, distToPin() / 0.3048 / puttScale());
    const D = distToPin(), want = D - (D > 150 ? 14 : D * 0.06);
    let lo = 0.15, hi = 1;
    if (simKb(1).carry <= want) return 1;
    for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (simKb(m).carry < want) lo = m; else hi = m; }
    return (lo + hi) / 2;
  },
  miniPNG: (H, w, h) => { const V = miniView(H, w, h); return paintMini(H, w, h, V).toDataURL(); }
};
