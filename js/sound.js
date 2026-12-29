// Sounds, all made on the fly with Web Audio: no files to load.
// Club strikes by club and strike, landings by surface, the cup, a crowd, and a living background:
// wind and leaves, birds, water, and a soft musical bed.

let ctx = null, master = null, sfx = null, amb = null, mus = null, windBus = null, verb = null, verbIn = null;
// each group's reverb goes in through its own gate, so muting music or ambience also mutes its echo
let sfxWet = null, ambWet = null, musWet = null;
let enabled = true, ambOn = true, musicOn = true, windOn = true;
const VOL = { sfx: 1, amb: 1, music: 1 };
let noiseBuf = null, pinkBuf = null;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.2;
  master = ctx.createGain(); master.gain.value = 0.9;
  master.connect(comp).connect(ctx.destination);
  sfx = ctx.createGain(); sfx.gain.value = 1; sfx.connect(master);
  amb = ctx.createGain(); amb.gain.value = 0; amb.connect(master);
  mus = ctx.createGain(); mus.gain.value = 0; mus.connect(master);
  windBus = ctx.createGain(); windBus.gain.value = 1; windBus.connect(amb);
  // a soft outdoor reverb, made from decaying noise
  verb = ctx.createConvolver(); verb.buffer = impulse(2.6, 2.8);
  verbIn = ctx.createGain(); verbIn.gain.value = 1; verbIn.connect(verb);
  const vOut = ctx.createGain(); vOut.gain.value = 0.32; verb.connect(vOut).connect(master);
  sfxWet = ctx.createGain(); ambWet = ctx.createGain(); musWet = ctx.createGain();
  for (const w of [sfxWet, ambWet, musWet]) { w.gain.value = 0; w.connect(verbIn); }
  noiseBuf = makeNoise(2, false); pinkBuf = makeNoise(4, true);
  applyGains(0);
  return ctx;
}
function impulse(len, decay) {
  const n = Math.floor(ctx.sampleRate * len), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay) * (i < 400 ? i / 400 : 1); }
  return b;
}
function makeNoise(sec, pink) {
  const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    if (!pink) { d[i] = w; continue; }
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
  }
  return b;
}
export function unlock() { ensure(); }
// sound: everything; ambience: birds, water and wind; windNoise: the wind on its own; vol: { sfx, amb, music } 0 to 1
export function setOptions({ sound, ambience, music, windNoise, vol } = {}) {
  const wasMusic = enabled && musicOn;
  if (sound !== undefined) enabled = sound !== false;
  if (ambience !== undefined) ambOn = ambience !== false;
  if (music !== undefined) musicOn = music !== false;
  if (windNoise !== undefined) windOn = windNoise !== false;
  if (vol) Object.assign(VOL, vol);
  if (!ctx) return;
  applyGains(1);
  // switched back on: start the music now rather than at the next chord, up to 8 seconds away
  if (!wasMusic && enabled && musicOn && scene.on) restartMusic();
}
// the level of each group, from the switches and sliders; quick = 0 sets it at once
function applyGains(quick) {
  const t = ctx.currentTime, k = quick ? 1 : 0.001;
  const sfxL = VOL.sfx, ambL = enabled && ambOn && scene.on ? 0.55 * VOL.amb : 0, musL = enabled && musicOn && scene.on ? 0.16 * VOL.music : 0;
  master.gain.setTargetAtTime(enabled ? 0.9 : 0, t, 0.05 * k);
  sfx.gain.setTargetAtTime(sfxL, t, 0.05 * k); sfxWet.gain.setTargetAtTime(sfxL, t, 0.05 * k);
  amb.gain.setTargetAtTime(ambL, t, 0.3 * k); ambWet.gain.setTargetAtTime(ambL ? 1 : 0, t, 0.3 * k);
  windBus.gain.setTargetAtTime(windOn ? 1 : 0, t, 0.3 * k);
  mus.gain.setTargetAtTime(musL, t, 0.4 * k); musWet.gain.setTargetAtTime(musL / 0.16, t, 0.4 * k);
}

// ---------- small building blocks ----------
function out(dest, pan = 0, wet = 0) {
  const g = ctx.createGain();
  let node = g;
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); node = p; }
  node.connect(dest);
  if (wet > 0) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w).connect(dest === amb ? ambWet : dest === mus ? musWet : sfxWet); }
  return g;
}
// a burst of filtered noise
function burst(t, { dur = 0.05, type = 'bandpass', f = 2000, q = 1, gain = 0.5, attack = 0.001, curve = 6, dest = sfx, pan = 0, wet = 0.15, f2 = null }) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.playbackRate.value = 0.9 + Math.random() * 0.2;
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = out(dest, pan, wet);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(fl).connect(g); src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  void curve;
}
// a ringing tone that dies away
function ping(t, { f = 1000, dur = 0.1, gain = 0.2, type = 'sine', dest = sfx, pan = 0, wet = 0.2, bend = 1, attack = 0.001 }) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f * bend, t + dur);
  const g = out(dest, pan, wet);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); o.start(t); o.stop(t + dur + 0.05);
}
const rr = (a, b) => a + Math.random() * (b - a);

// ---------- the strike ----------
// club: id; strike: 'pure' | 'thin' | 'topped' | 'fat' | 'skied'; lie: surface; power 0..1
export function strike(club, strikeKind = 'pure', lie = 'fairway', power = 1) {
  if (!ensure() || !enabled) return;
  const t = ctx.currentTime + 0.005;
  const pure = strikeKind === 'pure', p = Math.max(0.25, Math.min(1.1, power));
  const wood = club === 'D' || club === '3W' || club === '5W';
  if (club === 'P') {
    // a soft, woody tock
    ping(t, { f: rr(820, 900), dur: 0.07, gain: 0.32 * p, wet: 0.05 });
    ping(t, { f: rr(1700, 1800), dur: 0.03, gain: 0.1 * p, wet: 0.05 });
    burst(t, { dur: 0.02, type: 'lowpass', f: 2500, gain: 0.25 * p, wet: 0.02 });
    return;
  }
  if (lie === 'sand') {
    // the club splashes through the sand
    burst(t, { dur: 0.32, type: 'lowpass', f: 1400, f2: 500, q: 0.6, gain: 0.7 * p, attack: 0.004, wet: 0.2 });
    burst(t, { dur: 0.06, type: 'bandpass', f: 3000, q: 1.2, gain: 0.25 * p });
    return;
  }
  if (wood) {
    // a hollow metal crack with a bright ring
    const k = pure ? 1 : 0.55;
    burst(t, { dur: 0.012, type: 'highpass', f: 3500, gain: 0.9 * p, wet: 0.25 });
    burst(t, { dur: 0.05, type: 'bandpass', f: 1100, q: 0.8, gain: 0.55 * p, wet: 0.2 });
    ping(t, { f: rr(1580, 1700) * (club === 'D' ? 1 : 1.12), dur: 0.16 * k, gain: 0.2 * p * k, wet: 0.35, bend: 0.985 });
    ping(t, { f: rr(3150, 3350), dur: 0.08 * k, gain: 0.08 * p * k, wet: 0.35 });
    ping(t, { f: rr(5200, 5600), dur: 0.04 * k, gain: 0.04 * p * k, wet: 0.3 });
    ping(t, { f: 180, dur: 0.06, gain: 0.22 * p, wet: 0.1, bend: 0.6 });
  } else {
    // irons and wedges: a compressed click, then the turf
    const wedge = club === 'PW' || club === 'GW' || club === 'SW';
    burst(t, { dur: 0.008, type: 'highpass', f: 4200, gain: 0.85 * p, wet: 0.2 });
    burst(t, { dur: 0.035, type: 'bandpass', f: wedge ? 2600 : 2100, q: 1.4, gain: (pure ? 0.6 : 0.4) * p, wet: 0.25 });
    ping(t, { f: rr(2300, 2500), dur: pure ? 0.05 : 0.025, gain: 0.12 * p, wet: 0.3 });
    ping(t, { f: 240, dur: 0.05, gain: 0.18 * p, wet: 0.1, bend: 0.5 });
    if (lie !== 'tee' && strikeKind !== 'topped') burst(t + 0.006, { dur: wedge ? 0.16 : 0.12, type: 'bandpass', f: 1500, f2: 700, q: 0.7, gain: (strikeKind === 'fat' ? 0.55 : 0.3) * p, wet: 0.15 });
  }
  if (strikeKind === 'topped' || strikeKind === 'thin') burst(t, { dur: 0.03, type: 'lowpass', f: 900, gain: 0.4 * p });
  if (lie === 'rough') burst(t + 0.004, { dur: 0.2, type: 'highpass', f: 2500, gain: 0.25 * p, wet: 0.1 });
}
// the club moving through the air (keyboard swings, practice swings)
export function whoosh(power = 1, club = '7i') {
  if (!ensure() || !enabled) return;
  const t = ctx.currentTime, dur = club === 'P' ? 0.25 : 0.32;
  burst(t, { dur, type: 'bandpass', f: club === 'P' ? 500 : 380, f2: club === 'P' ? 700 : 1800, q: 1.6, gain: (club === 'P' ? 0.03 : 0.12) * power, attack: dur * 0.8, wet: 0.05 });
}

// ---------- landings ----------
export function land(surf, speed = 10, pan = 0) {
  if (!ensure() || !enabled) return;
  const t = ctx.currentTime, k = Math.max(0.08, Math.min(1, speed / 20));
  if (surf === 'green' || surf === 'fringe' || surf === 'fairway' || surf === 'tee') {
    ping(t, { f: rr(110, 140), dur: 0.09, gain: 0.35 * k, bend: 0.6, pan, wet: 0.15 });
    burst(t, { dur: 0.05, type: 'lowpass', f: surf === 'green' ? 700 : 900, gain: 0.3 * k, pan });
  } else if (surf === 'rough' || surf === 'ob') {
    burst(t, { dur: 0.12, type: 'bandpass', f: 1800, q: 0.6, gain: 0.22 * k, pan });
    ping(t, { f: 90, dur: 0.06, gain: 0.18 * k, bend: 0.6, pan });
  } else if (surf === 'sand' || surf === 'mud') {
    burst(t, { dur: 0.22, type: 'lowpass', f: 1100, f2: 400, gain: 0.4 * k, pan });
  } else if (surf === 'path') {
    burst(t, { dur: 0.015, type: 'highpass', f: 2500, gain: 0.6 * k, pan, wet: 0.3 });
    ping(t, { f: rr(2100, 2400), dur: 0.05, gain: 0.15 * k, pan, wet: 0.3 });
  } else if (surf === 'water') splash(k, pan);
  else if (surf === 'bounce') { ping(t, { f: rr(170, 210), dur: 0.28, gain: 0.32 * k, bend: 2.4, pan, wet: 0.2 }); ping(t, { f: 90, dur: 0.12, gain: 0.2 * k, bend: 0.7, pan }); }
  else if (surf === 'ice') ping(t, { f: rr(1800, 2200), dur: 0.08, gain: 0.12 * k, pan, wet: 0.4 });
}
// a launch pad firing: a cannon's boom, a geyser's whoosh, a rocket's roar, a portal's shimmer
export function launch(kind = 'cannon') {
  if (!ensure() || !enabled) return;
  const t = ctx.currentTime;
  if (kind === 'portal' || kind === 'chimney') { for (let i = 0; i < 6; i++) ping(t + i * 0.05, { f: (kind === 'portal' ? 520 : 780) * (1 + i * 0.25), dur: 0.3, gain: 0.08, type: 'triangle', wet: 0.6 }); burst(t, { dur: 0.5, type: 'bandpass', f: 1600, f2: 4000, gain: 0.2, wet: 0.5 }); return; }
  burst(t, { dur: kind === 'cannon' ? 0.5 : 0.9, type: 'lowpass', f: kind === 'cannon' ? 600 : 1400, f2: 120, gain: 0.8, wet: 0.35, curve: 4 });
  ping(t, { f: kind === 'cannon' ? 70 : 110, dur: 0.5, gain: 0.5, bend: 0.4, wet: 0.2 });
  if (kind !== 'cannon') burst(t + 0.05, { dur: 1.1, type: 'bandpass', f: 900, f2: 2600, q: 0.7, gain: 0.25, wet: 0.4 });
}
export function tree(pan = 0) {
  if (!ensure() || !enabled) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 4; i++) burst(t + i * rr(0.04, 0.09), { dur: 0.02, type: 'bandpass', f: rr(1200, 2600), q: 2, gain: rr(0.15, 0.35), pan, wet: 0.3 });
  burst(t, { dur: 0.45, type: 'highpass', f: 3000, gain: 0.18, pan, wet: 0.2 });
}
export function splash(k = 1, pan = 0) {
  if (!ensure() || !enabled) return;
  const t = ctx.currentTime;
  burst(t, { dur: 0.5, type: 'lowpass', f: 2200, f2: 300, q: 0.7, gain: 0.55 * k, attack: 0.006, pan, wet: 0.35 });
  for (let i = 0; i < 6; i++) ping(t + rr(0.08, 0.5), { f: rr(500, 1400), dur: 0.05, gain: 0.05 * k, bend: 1.8, pan, wet: 0.4 });
}
export function cup() {
  if (!ensure() || !enabled) return;
  const t = ctx.currentTime;
  [0, 0.07, 0.12, 0.16].forEach((d, i) => burst(t + d, { dur: 0.02, type: 'bandpass', f: [1900, 2300, 2100, 2500][i], q: 3, gain: [0.35, 0.22, 0.14, 0.08][i], wet: 0.1 }));
  ping(t + 0.05, { f: 260, dur: 0.18, gain: 0.25, bend: 0.8, wet: 0.2 });
}
// the glass field: a clear glassy tink as the ball touches a block, higher for the better blocks (a pentatonic
// step each), a bright little chord for a multiplier or a ball; a spent block (-1) just ticks
const GLASS_NOTES = [784, 880, 1047, 1175, 1319, 1568];
export function glass(tier = 0, pan = 0) {
  if (!ensure() || !enabled) return;
  const t = ctx.currentTime + 0.003;
  burst(t, { dur: 0.012, type: 'highpass', f: 4200, q: 0.7, gain: tier < 0 ? 0.08 : 0.16, pan, wet: 0.05 });
  if (tier < 0) return;
  if (tier === 6) { [1047, 1319, 1568, 2093].forEach((f, i) => ping(t + i * 0.045, { f, dur: 0.5, gain: 0.09, pan, wet: 0.35 })); return; }
  const f = GLASS_NOTES[Math.max(0, Math.min(5, tier))];
  ping(t, { f, dur: 0.55, gain: 0.12, pan, wet: 0.35 });
  ping(t, { f: f * 2.76, dur: 0.22, gain: 0.04, pan, wet: 0.3 });   // the glass's own inharmonic ring
}
// a boost tile: a quick rising whoosh with a bright zap on top
export function boost(pan = 0) {
  if (!ensure() || !enabled) return;
  const t = ctx.currentTime + 0.003;
  burst(t, { dur: 0.28, type: 'bandpass', f: 900, f2: 4200, q: 1.4, gain: 0.32, pan, wet: 0.25, curve: 2 });
  ping(t, { f: 440, dur: 0.35, gain: 0.11, type: 'triangle', bend: 3.2, pan, wet: 0.3 });
  ping(t + 0.05, { f: 1320, dur: 0.25, gain: 0.06, bend: 1.6, pan, wet: 0.3 });
}
// a small gallery of claps; big = louder and longer
export function applause(big = false) {
  if (!ensure() || !enabled) return;
  const t = ctx.currentTime, n = big ? 90 : 40, len = big ? 3.2 : 2;
  for (let i = 0; i < n; i++) {
    const tt = t + 0.15 + Math.pow(Math.random(), 1.6) * len;
    burst(tt, { dur: rr(0.012, 0.025), type: 'bandpass', f: rr(1100, 2600), q: rr(0.8, 1.6), gain: rr(0.03, 0.08) * (big ? 1.2 : 1), pan: rr(-0.8, 0.8), wet: 0.4 });
  }
}
// a perfect strike: a deep, crisp thwack under the usual club sound
export function thwack(club = '7i') {
  if (!ensure() || !enabled) return;
  const t = ctx.currentTime + 0.004, wood = club === 'D' || club === '3W' || club === '5W';
  burst(t, { dur: 0.006, type: 'highpass', f: 5200, gain: 0.9, wet: 0.15 });
  ping(t, { f: wood ? 120 : 150, dur: 0.16, gain: 0.55, wet: 0.08, bend: 0.45 });
  ping(t, { f: wood ? 62 : 75, dur: 0.22, gain: 0.45, wet: 0.05, bend: 0.6 });
  burst(t, { dur: 0.05, type: 'bandpass', f: 1300, q: 1.1, gain: 0.5, wet: 0.35 });
  ping(t + 0.02, { f: 2637, dur: 0.35, gain: 0.05, type: 'triangle', wet: 0.7 });
}
// a hand control changed something: a short soft blip, higher for one way than the other
export function blip(up = true) {
  if (!ensure() || !enabled) return;
  const t = ctx.currentTime;
  ping(t, { f: up ? 880 : 660, dur: 0.12, gain: 0.12, type: 'triangle', wet: 0.3 });
}
// a swing was counted (calibration): two bright notes that carry across a room
export function gotIt() {
  if (!ensure() || !enabled) return;
  const t = ctx.currentTime;
  ping(t, { f: 784, dur: 0.25, gain: 0.2, type: 'triangle', wet: 0.4 }); ping(t + 0.12, { f: 1175, dur: 0.4, gain: 0.2, type: 'triangle', wet: 0.5 });
}
export function chime() {
  if (!ensure() || !enabled) return;
  const t = ctx.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => ping(t + i * 0.09, { f, dur: 0.6, gain: 0.07, type: 'triangle', wet: 0.6 }));
}

// ---------- "ready for your swing" ----------
// A soft, low two-note chime when the camera becomes ready for a swing, then a low, calm pulse (about one every
// 1.4 seconds) for as long as it stays ready, so the golfer can keep their eyes on the ball. The pulse fades out
// as the backswing starts, so the swing itself is quiet. It goes through the shot sounds' volume and mute.
const RDY = { out: null, nodes: [], level: 0, on: false, chimes: 0 };
export function readyChime() {
  if (!ensure() || !enabled) return;
  const t = ctx.currentTime; RDY.chimes++;
  ping(t, { f: 392, dur: 0.9, gain: 0.16, type: 'sine', wet: 0.5 }); ping(t + 0.16, { f: 587.33, dur: 1.1, gain: 0.13, type: 'sine', wet: 0.6 });
}
export function readyPulse(on) {
  if (on && (!ensure() || !enabled)) on = false;
  if (on === RDY.on) return;
  RDY.on = on;
  const t = ctx ? ctx.currentTime : 0;
  if (on) {
    const out = ctx.createGain(); out.gain.value = 0; out.connect(sfx);
    const g = ctx.createGain(); g.gain.value = 0.5; g.connect(out);
    // two soft low notes, swelling and fading with a slow wave (never fully silent between, never sharp)
    const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 196; const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 293.66;
    const g2 = ctx.createGain(); g2.gain.value = 0.35; o2.connect(g2).connect(g); o1.connect(g);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.7; const lg = ctx.createGain(); lg.gain.value = 0.47; lfo.connect(lg).connect(g.gain);
    for (const o of [o1, o2, lfo]) o.start(t);
    RDY.out = out; RDY.nodes = [o1, o2, lfo]; RDY.level = -1;
    readyLevel(1);
  } else {
    const { out, nodes } = RDY; RDY.out = null; RDY.nodes = []; RDY.level = 0;
    if (out) { out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, 0.08); for (const o of nodes) try { o.stop(t + 0.6); } catch (e) { } }
  }
}
// 1: sounding; 0: faded out while the swing goes (the pulse can come back if it was only a waggle)
export function readyLevel(k) {
  if (!RDY.out || k === RDY.level) return;
  RDY.level = k;
  const t = ctx.currentTime; RDY.out.gain.cancelScheduledValues(t); RDY.out.gain.setTargetAtTime(k * 0.11, t, k ? 0.25 : 0.06);
}
export function readyState() { return { pulsing: RDY.on, level: RDY.on ? RDY.level : 0, chimes: RDY.chimes, audio: ctx ? ctx.state : 'none' }; }

// ---------- the living background ----------
const scene = { on: false, style: 'parkland', wind: 2, water: 0, sea: false, timers: [], nodes: [] };
export function startScene({ style = 'parkland', wind = 2, water = 0, sea = false } = {}) {
  if (!ensure()) return;
  stopScene(true);
  Object.assign(scene, { on: true, style, wind, water, sea });
  const t = ctx.currentTime;
  // wind: soft pink noise that rises and falls in gusts
  {
    const src = ctx.createBufferSource(); src.buffer = pinkBuf; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500 + wind * 60; lp.Q.value = 0.3;
    const g = ctx.createGain(); g.gain.value = 0.05 + Math.min(0.2, wind * 0.024);   // it was too loud: a background, not a gale
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07 + Math.random() * 0.05; const lg = ctx.createGain(); lg.gain.value = g.gain.value * 0.6; lfo.connect(lg).connect(g.gain);
    const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.13; const lg2 = ctx.createGain(); lg2.gain.value = 180; lfo2.connect(lg2).connect(lp.frequency);
    src.connect(lp).connect(g).connect(windBus); src.start(t); lfo.start(t); lfo2.start(t);
    scene.nodes.push(src, lfo, lfo2);
    // leaves rustling in the trees, following the gusts (none indoors)
    if (style !== 'links' && style !== 'warehouse') {
      const s2 = ctx.createBufferSource(); s2.buffer = noiseBuf; s2.loop = true;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3800;
      const g2 = ctx.createGain(); g2.gain.value = 0.02 + Math.min(0.06, wind * 0.008);
      const lg3 = ctx.createGain(); lg3.gain.value = g2.gain.value * 0.9; lfo.connect(lg3).connect(g2.gain);
      s2.connect(hp).connect(g2).connect(windBus); s2.start(t); scene.nodes.push(s2);
    }
  }
  // waves for the sea, a gentle lap for ponds
  if (sea || water) {
    const src = ctx.createBufferSource(); src.buffer = pinkBuf; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = sea ? 700 : 900;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(lp).connect(g).connect(amb); src.start(t); scene.nodes.push(src);
    const swell = () => {
      if (!scene.on) return;
      const now = ctx.currentTime, per = sea ? rr(6, 9) : rr(2.5, 4), peak = sea ? rr(0.35, 0.55) : 0.05;
      g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(peak, now + per * 0.45); g.gain.linearRampToValueAtTime(peak * 0.15, now + per);
      lp.frequency.setValueAtTime(sea ? 500 : 800, now); lp.frequency.linearRampToValueAtTime(sea ? 1400 : 1000, now + per * 0.45); lp.frequency.linearRampToValueAtTime(sea ? 450 : 800, now + per);
      scene.timers.push(setTimeout(swell, per * 1000));
    };
    swell();
  }
  // indoors: a low room hum and the fans' air instead of birds
  if (style === 'warehouse') {
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o1.frequency.value = 58; o2.frequency.value = 116.5; g.gain.value = 0.035;
    o1.connect(g); o2.connect(g); g.connect(amb); o1.start(t); o2.start(t); scene.nodes.push(o1, o2);
    setOptions({});
    return;
  }
  // birds
  const birdLoop = () => {
    if (!scene.on) return;
    if (ambOn && enabled) {
      const r = Math.random();
      const tropic = style === 'hawaii' || style === 'fiji' || style === 'cove' || style === 'pirate';
      if (tropic) { if (r < 0.35) parrot(); else if (r < 0.7) whistler(); else if (r < 0.85 && sea) gull(); else songbird(); }
      else if (style === 'capebreton') { if (sea && r < 0.35) gull(); else if (r < 0.6) chickadee(); else songbird(r < 0.8); }
      else if (style === 'links' || (style === 'coastal' && r < 0.4)) gull();
      else if (style === 'coastal' && sea && r > 0.9) seal();
      else if ((style === 'parkland' || style === 'autumn') && r > 0.86) chickadee();
      else if (r < 0.45) songbird(); else if (r < 0.7) twitter(); else if (r < 0.85 && style !== 'autumn') dove(); else songbird(true);
    }
    scene.timers.push(setTimeout(birdLoop, rr(1800, 6500)));
  };
  scene.timers.push(setTimeout(birdLoop, 800));
  // crickets on autumn evenings
  if (style === 'autumn') {
    const cr = () => { if (!scene.on) return; if (ambOn && enabled) { const n = Math.floor(rr(3, 7)), f = rr(4300, 4800), pan = rr(-0.8, 0.8); for (let i = 0; i < n; i++) ping(ctx.currentTime + i * 0.055, { f, dur: 0.03, gain: 0.012, dest: amb, pan, wet: 0.3 }); } scene.timers.push(setTimeout(cr, rr(700, 1600))); };
    cr();
  }
  startMusic();
  setOptions({});
}
export function setWind(w) { scene.wind = w; }
export function stopScene(keepMusic) {
  scene.on = false;
  scene.timers.forEach(clearTimeout); scene.timers = [];
  const t = ctx ? ctx.currentTime : 0;
  scene.nodes.forEach(n => { try { n.stop(t + 0.6); } catch (e) { } }); scene.nodes = [];
  if (ctx) applyGains(1);
  if (!keepMusic) stopMusic();
}
function songbird(alt) {
  const t = ctx.currentTime, pan = rr(-0.9, 0.9), base = rr(2600, 4200), n = Math.floor(rr(3, 7));
  for (let i = 0; i < n; i++) {
    const tt = t + i * rr(0.08, 0.16), f = base * (alt ? (i % 2 ? 1.25 : 1) : rr(0.85, 1.3));
    ping(tt, { f, dur: rr(0.05, 0.12), gain: 0.025, dest: amb, pan, wet: 0.45, bend: rr(0.75, 1.35), attack: 0.01 });
  }
}
function twitter() {
  const t = ctx.currentTime, pan = rr(-0.9, 0.9), f = rr(5000, 6500);
  const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(); o.frequency.value = f; lfo.frequency.value = rr(18, 30); lg.gain.value = f * 0.12;
  lfo.connect(lg).connect(o.frequency);
  const g = out(amb, pan, 0.4); const d = rr(0.3, 0.7);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.015, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); o.start(t); lfo.start(t); o.stop(t + d + 0.05); lfo.stop(t + d + 0.05);
}
function dove() {
  const t = ctx.currentTime, pan = rr(-0.7, 0.7), f = rr(430, 520);
  [[0, 0.35], [0.45, 0.25], [0.75, 0.5]].forEach(([d, l]) => ping(t + d, { f, dur: l, gain: 0.02, dest: amb, pan, wet: 0.5, bend: 0.9, attack: 0.08, type: 'sine' }));
}
// a black-capped chickadee's two whistled notes, high then lower ("fee-bee")
function chickadee() {
  const t = ctx.currentTime, pan = rr(-0.9, 0.9), f = rr(3700, 4100);
  ping(t, { f, dur: 0.32, gain: 0.022, dest: amb, pan, wet: 0.45, bend: 0.98, attack: 0.03, type: 'sine' });
  ping(t + 0.42, { f: f * 0.86, dur: 0.38, gain: 0.02, dest: amb, pan, wet: 0.45, bend: 0.99, attack: 0.03, type: 'sine' });
}
// a parrot far off in the trees: a short harsh squawk or two
function parrot() {
  const t = ctx.currentTime, pan = rr(-0.9, 0.9), n = Math.floor(rr(1, 3));
  for (let i = 0; i < n; i++) {
    const tt = t + i * rr(0.18, 0.3), o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(rr(900, 1300), tt); o.frequency.linearRampToValueAtTime(rr(1500, 2200), tt + 0.06); o.frequency.linearRampToValueAtTime(rr(800, 1100), tt + 0.16);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 2.5;
    const g = out(amb, pan, 0.4); g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.02, tt + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.18);
    o.connect(bp).connect(g); o.start(tt); o.stop(tt + 0.2);
  }
}
// a tropical songbird: a rising, liquid whistle
function whistler() {
  const t = ctx.currentTime, pan = rr(-0.9, 0.9), f = rr(1600, 2400), n = Math.floor(rr(2, 4));
  for (let i = 0; i < n; i++) ping(t + i * rr(0.2, 0.3), { f: f * (1 + i * 0.12), dur: rr(0.14, 0.22), gain: 0.02, dest: amb, pan, wet: 0.5, bend: rr(1.25, 1.5), attack: 0.02, type: 'sine' });
}
// a harbour seal grunting on the rocks
function seal() {
  const t = ctx.currentTime, pan = rr(-0.8, 0.8);
  for (let i = 0; i < 2; i++) {
    const tt = t + i * 0.35, o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(rr(240, 300), tt); o.frequency.exponentialRampToValueAtTime(rr(150, 190), tt + 0.25);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    const g = out(amb, pan, 0.5); g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.02, tt + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.28);
    o.connect(lp).connect(g); o.start(tt); o.stop(tt + 0.3);
  }
}
function gull() {
  const t = ctx.currentTime, pan = rr(-0.9, 0.9), n = Math.floor(rr(1, 4));
  for (let i = 0; i < n; i++) {
    const tt = t + i * rr(0.28, 0.4), o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(rr(1300, 1600), tt); o.frequency.exponentialRampToValueAtTime(rr(700, 900), tt + 0.28);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 2.5;
    const g = out(amb, pan, 0.5); g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.02, tt + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.3);
    o.connect(bp).connect(g); o.start(tt); o.stop(tt + 0.35);
  }
}

// ---------- music: slow warm chords and a few soft notes ----------
let musicTimer = null, musicStep = 0;
const PROG = [[62, 66, 69, 73], [59, 62, 66, 69], [55, 59, 62, 66], [57, 61, 64, 67]];   // D, Bm, G, A (with sevenths)
const PENTA = [74, 76, 78, 81, 83, 86];
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function startMusic() {
  if (musicTimer) return;
  const step = () => {
    if (!ctx) return;
    const t = ctx.currentTime + 0.05, chord = PROG[musicStep % PROG.length], len = 8;
    if (musicOn && enabled) {
      for (const m of chord) for (const det of [-4, 4]) {
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(m - 12); o.detune.value = det;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 2.5); g.gain.linearRampToValueAtTime(0.04, t + len - 1.5); g.gain.linearRampToValueAtTime(0.0001, t + len + 1.5);
        const w = ctx.createGain(); w.gain.value = 0.8;
        o.connect(lp).connect(g); g.connect(mus); g.connect(w).connect(musWet);
        o.start(t); o.stop(t + len + 1.6);
      }
      // a bass note
      { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = mtof(chord[0] - 24); const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09, t + 1.5); g.gain.linearRampToValueAtTime(0.0001, t + len + 1); o.connect(g).connect(mus); o.start(t); o.stop(t + len + 1.1); }
      // soft bell notes now and then
      const notes = Math.floor(rr(1, 4));
      for (let i = 0; i < notes; i++) {
        const tt = t + rr(1, len - 1), f = mtof(PENTA[Math.floor(Math.random() * PENTA.length)]);
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 2.01;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.06, tt + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, tt + 2.2);
        const g2 = ctx.createGain(); g2.gain.value = 0.25;
        o.connect(g); o2.connect(g2).connect(g); g.connect(mus); const w = ctx.createGain(); w.gain.value = 1.2; g.connect(w).connect(musWet);
        o.start(tt); o2.start(tt); o.stop(tt + 2.3); o2.stop(tt + 2.3);
      }
    }
    musicStep++;
    musicTimer = setTimeout(step, len * 1000);
  };
  step();
}
function stopMusic() { clearTimeout(musicTimer); musicTimer = null; if (ctx) { mus.gain.setTargetAtTime(0, ctx.currentTime, 0.5); musWet.gain.setTargetAtTime(0, ctx.currentTime, 0.5); } }
function restartMusic() { clearTimeout(musicTimer); musicTimer = null; startMusic(); }
