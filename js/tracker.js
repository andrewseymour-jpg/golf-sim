// Camera + body tracking + swing detector + wiffle ball frames.
// Works the same on a laptop webcam and an iPhone (Safari).
import { createSwingDetector, STATES, REJECT_TEXT } from './swing.js';
import { readLaunch, ballVisible, findBall } from './ball.js';

const MP_BASE = new URL('../vendor/mediapipe/', import.meta.url).href;
const MODELS = { lite: new URL('../vendor/models/pose_landmarker_lite.task', import.meta.url).href, full: new URL('../vendor/models/pose_landmarker_full.task', import.meta.url).href };

const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [0, 11], [0, 12]];

export function createTracker({ video, preview: preview0, onSwing, onState, onReject, onStatus, settings }) {
  let preview = preview0;
  let landmarker = null, stream = null, running = false, lastT = -1, fps = 0, fpsFrames = 0, fpsT = 0;
  let modelName = settings.model || 'full';
  let lastLm = null, lastSeenAt = 0;
  const det = createSwingDetector(handle, { view: settings.view || 'face-on' });
  // ball reading: small grey crops kept for the last couple of seconds
  const work = document.createElement('canvas');
  const wctx = work.getContext('2d', { willReadFrequently: true });
  const frames = [];
  let ball = settings.ball || null;          // {x,y,r} in 0..1 of the video frame (r as a fraction of height)
  let refFrame = null, armed = true;
  let pendingSwing = null;
  const W = 320;
  // swing replay: small colour frames and the body points for the last few seconds
  const RW = 240, KEEP = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  const replayFrames = [];
  const pool = [];
  let lastClip = null;
  function keepReplayFrame(t, lm) {
    if (settings.replay === false) return;
    const vw = video.videoWidth, vh = video.videoHeight;
    const rh = Math.round(RW * vh / vw);
    let c = pool.pop();
    if (!c) c = document.createElement('canvas');
    if (c.width !== RW || c.height !== rh) { c.width = RW; c.height = rh; }
    c.getContext('2d').drawImage(video, 0, 0, RW, rh);
    replayFrames.push({ t, img: c, lm: lm ? KEEP.map(i => [Math.round(lm[i].x * 1000), Math.round(lm[i].y * 1000), lm[i].visibility > 0.4 ? 1 : 0]) : null });
    while (replayFrames.length && t - replayFrames[0].t > 3.2) pool.push(replayFrames.shift().img);
  }
  function cutClip(e) {
    const from = e.tStart - 0.35, to = e.tImpact + 0.6;
    const picked = replayFrames.filter(f => f.t >= from && f.t <= to);
    // the clip keeps its pictures; the recorder makes new ones
    for (const f of picked) { const i = replayFrames.indexOf(f); if (i >= 0) replayFrames.splice(i, 1); }
    if (picked.length < 5) return null;
    return { frames: picked, tStart: e.tStart, tTop: e.tTop, tImpact: e.tImpact, mirror: !!settings.mirror, keep: KEEP };
  }

  function handle(e) {
    if (e.type === 'state') {
      if (e.state === STATES.ADDRESS) refFrame = frames.length ? frames[frames.length - 1] : null;
      onState && onState(e.state);
    } else if (e.type === 'reject') onReject && onReject(REJECT_TEXT[e.reason] || 'That didn\'t count', e.reason);
    else if (e.type === 'swing') {
      if (!armed) return;
      // wait a moment so the frames after impact (and the empty tee) are in
      pendingSwing = { s: e, at: e.tImpact + 0.42 };
    }
  }

  let delegate = settings.delegate || (/[?&]cpu=1/.test(location.search) ? 'CPU' : 'GPU');
  let slowSince = 0, switching = false;
  async function loadModel(name) {
    onStatus && onStatus('Loading body tracking...');
    const vision = await import('../vendor/mediapipe/vision_bundle.mjs');
    const fileset = await vision.FilesetResolver.forVisionTasks(MP_BASE + 'wasm');
    const make = (delegate) => vision.PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODELS[name] || MODELS.full, delegate },
      runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5
    });
    const old = landmarker;
    if (delegate === 'GPU') { try { landmarker = await make('GPU'); } catch (err) { console.warn('GPU tracking failed, using CPU', err); delegate = 'CPU'; landmarker = await make('CPU'); } }
    else landmarker = await make('CPU');
    if (old && old !== landmarker) try { old.close(); } catch (e) { }
    modelName = name;
    onStatus && onStatus('');
  }

  async function start(deviceId) {
    stop();
    const cons = { audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60, min: 24 } } };
    if (deviceId) cons.video.deviceId = { exact: deviceId };
    else if (settings.facing) cons.video.facingMode = settings.facing;
    try { stream = await navigator.mediaDevices.getUserMedia(cons); }
    catch (err) {
      // some cameras refuse 60 fps or 720p: try plainer settings
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: deviceId ? { deviceId: { exact: deviceId } } : (settings.facing ? { facingMode: settings.facing } : true) }); }
      catch (e2) { throw e2; }
    }
    video.srcObject = stream;
    video.muted = true; video.playsInline = true; video.setAttribute('playsinline', '');
    await video.play().catch(() => {});
    if (!landmarker) await loadModel(modelName);
    running = true;
    loop();
    const tr = stream.getVideoTracks()[0];
    return tr && tr.getSettings ? tr.getSettings() : {};
  }
  function stop() {
    running = false;
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  }

  function loop() {
    if (!running) return;
    const go = (now, meta) => {
      if (!running) return;
      try { step(meta && meta.mediaTime != null ? meta.mediaTime : video.currentTime, now); } catch (err) { console.error(err); }
      schedule();
    };
    const schedule = () => { if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(go); else requestAnimationFrame(t => go(t, null)); };
    schedule();
  }

  function step(mediaTime, now) {
    if (!landmarker || video.readyState < 2) return;
    const t = mediaTime;
    if (t <= lastT) return;
    lastT = t;
    fpsFrames++; if (now - fpsT > 1000) { fps = fpsFrames * 1000 / (now - fpsT); fpsFrames = 0; fpsT = now; checkSpeed(now); }
    const vw = video.videoWidth, vh = video.videoHeight;
    // grey frame for the ball reader
    const H = Math.round(W * vh / vw);
    if (work.width !== W) { work.width = W; work.height = H; }
    wctx.drawImage(video, 0, 0, W, H);
    const px = wctx.getImageData(0, 0, W, H).data;
    const grey = new Uint8Array(W * H);
    for (let i = 0, j = 0; i < grey.length; i++, j += 4) grey[i] = (px[j] * 77 + px[j + 1] * 150 + px[j + 2] * 29) >> 8;
    frames.push({ w: W, h: H, data: grey, t });
    while (frames.length && t - frames[0].t > 2.5) frames.shift();
    // body
    const res = landmarker.detectForVideo(video, Math.round(t * 1000) + 1);
    const lm = res.landmarks && res.landmarks[0], wl = res.worldLandmarks && res.worldLandmarks[0];
    if (lm) { lastLm = lm; lastSeenAt = t; }
    keepReplayFrame(t, lm);
    det.feed({ t, lm: lm || null, wl: wl || null, aspect: vw / vh });
    if (pendingSwing && t >= pendingSwing.at) finishSwing();
    draw(lm);
  }

  // if tracking can't keep up, try the other engine, then the lighter model
  function checkSpeed(now) {
    if (switching) return;
    if (fps >= 14) { slowSince = 0; return; }
    if (!slowSince) { slowSince = now; return; }
    if (now - slowSince < 5000) return;
    slowSince = 0; switching = true;
    let next = null;
    if (delegate === 'GPU') { delegate = 'CPU'; next = modelName; }
    else if (modelName === 'full') next = 'lite';
    if (!next) { switching = false; return; }
    console.warn('Tracking slow (' + fps.toFixed(1) + ' fps): switching to', delegate, next);
    loadModel(next).finally(() => { switching = false; onStatus && onStatus(''); });
  }

  function finishSwing() {
    const e = pendingSwing.s; pendingSwing = null;
    lastClip = cutClip(e);
    let reading = null;
    if (ball && settings.readBall !== false && refFrame) {
      const f0 = frames[0];
      const bpx = { x: ball.x * f0.w, y: ball.y * f0.h, r: Math.max(2, ball.r * f0.h) };
      const post = frames.filter(f => f.t >= e.tImpact - 0.02 && f.t <= e.tImpact + 0.2);
      const after = frames[frames.length - 1];
      reading = readLaunch(refFrame, post, after, bpx, e.targetSide, e.view);
      // the ball didn't move: a practice swing
      if (reading.hit === false) { onReject && onReject('Practice swing: the ball is still there', 'practice', e); return; }
    }
    onSwing && onSwing(e, reading);
  }

  function draw(lm) {
    if (!preview) return;
    const c = preview, g = c.getContext('2d');
    const vw = video.videoWidth || 640, vh = video.videoHeight || 360;
    const cw = c.clientWidth || 320, ch = Math.round(cw * vh / vw);
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    g.save();
    if (settings.mirror) { g.translate(cw, 0); g.scale(-1, 1); }
    g.drawImage(video, 0, 0, cw, ch);
    if (lm) {
      g.lineWidth = Math.max(2, cw / 160); g.strokeStyle = 'rgba(120,255,160,0.9)';
      for (const [a, b] of BONES) { const p = lm[a], q = lm[b]; if (p.visibility < 0.4 || q.visibility < 0.4) continue; g.beginPath(); g.moveTo(p.x * cw, p.y * ch); g.lineTo(q.x * cw, q.y * ch); g.stroke(); }
      g.fillStyle = '#ffde59';
      for (const i of [15, 16]) { const p = lm[i]; if (p.visibility > 0.4) { g.beginPath(); g.arc(p.x * cw, p.y * ch, Math.max(3, cw / 90), 0, 7); g.fill(); } }
    }
    if (ball) {
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.setLineDash([4, 3]); g.lineWidth = 2;
      g.beginPath(); g.arc(ball.x * cw, ball.y * ch, Math.max(5, ball.r * ch * 1.6), 0, 7); g.stroke(); g.setLineDash([]);
    }
    g.restore();
  }

  // ---- ball setup ----
  function setBallAt(nx, ny) {
    const f = frames[frames.length - 1];
    if (!f) return null;
    // look for the brightest round spot near the tap
    const guessR = Math.max(2, Math.round(f.h * 0.012));
    const box = { x0: Math.round(nx * f.w - 20), x1: Math.round(nx * f.w + 20), y0: Math.round(ny * f.h - 20), y1: Math.round(ny * f.h + 20) };
    let best = null;
    for (const r of [guessR, guessR + 1, guessR + 2, Math.max(2, guessR - 1)]) { const b = findBall(f, box, r); if (b && (!best || b.score > best.score)) best = b; }
    ball = best ? { x: best.x / f.w, y: best.y / f.h, r: best.r / f.h } : { x: nx, y: ny, r: guessR / f.h };
    return { found: !!best, ball };
  }
  function autoFindBall() {
    const f = frames[frames.length - 1];
    if (!f) return null;
    // search the lower part of the frame between the feet
    let box = { x0: 0, x1: f.w, y0: Math.round(f.h * 0.6), y1: f.h };
    if (lastLm) {
      const la = lastLm[27], ra = lastLm[28];
      const cx = (la.x + ra.x) / 2 * f.w, fy = Math.max(la.y, ra.y) * f.h, span = Math.abs(la.x - ra.x) * f.w + f.w * 0.15;
      box = { x0: Math.round(cx - span), x1: Math.round(cx + span), y0: Math.round(fy - f.h * 0.12), y1: Math.min(f.h, Math.round(fy + f.h * 0.08)) };
    }
    const r = Math.max(2, Math.round(f.h * 0.012));
    let best = null;
    for (const rr of [r - 1, r, r + 1, r + 2]) { if (rr < 2) continue; const b = findBall(f, box, rr); if (b && (!best || b.score > best.score)) best = b; }
    if (best) ball = { x: best.x / f.w, y: best.y / f.h, r: best.r / f.h };
    return best ? ball : null;
  }
  function ballStatus() {
    const f = frames[frames.length - 1];
    if (!f || !ball) return null;
    return ballVisible(f, { x: ball.x * f.w, y: ball.y * f.h, r: Math.max(2, ball.r * f.h) });
  }
  // how well the camera sees the player: whole body in view, size in frame
  function framing() {
    if (!lastLm || lastT - lastSeenAt > 1) return { seen: false };
    const L = lastLm;
    const vis = i => L[i].visibility > 0.5;
    const head = vis(0), feet = vis(27) || vis(28), hands = vis(15) && vis(16);
    const top = Math.min(...[0, 11, 12].map(i => L[i].y)), bottom = Math.max(...[27, 28].map(i => L[i].y));
    const height = bottom - top;
    const shW = Math.abs(L[11].x - L[12].x) * (video.videoWidth / video.videoHeight), torso = Math.abs((L[11].y + L[12].y) / 2 - (L[23].y + L[24].y) / 2);
    return { seen: true, head, feet, hands, height, faceOn: shW / Math.max(0.01, torso) > 0.3, centred: Math.abs((L[23].x + L[24].x) / 2 - 0.5) < 0.25, roomAbove: top > 0.12 };
  }

  return {
    start, stop, loadModel,
    get fps() { return fps; },
    get model() { return modelName; },
    get engine() { return delegate; },
    get state() { return det.state; },
    setPutt: v => det.setPutt(v),
    setView: v => det.setView(v),
    setArmed: v => { armed = v; },
    setBallAt, autoFindBall, ballStatus, framing,
    get ball() { return ball; }, set ball(b) { ball = b; },
    clearBall() { ball = null; },
    feedTest: (f) => det.feed(f),
    setPreview(c) { preview = c; },
    get running() { return running; },
    // the replay of the last swing (pictures and body points), taken once
    takeClip() { const c = lastClip; lastClip = null; return c; },
    setHandlers(h) { if (h.onSwing) onSwing = h.onSwing; if (h.onState) onState = h.onState; if (h.onReject) onReject = h.onReject; if (h.onStatus) onStatus = h.onStatus; }
  };
}

export async function listCameras() {
  try { const d = await navigator.mediaDevices.enumerateDevices(); return d.filter(x => x.kind === 'videoinput'); } catch (e) { return []; }
}
