// Camera + body tracking + swing detector + wiffle ball frames.
// Works the same on a laptop webcam and an iPhone (Safari).
import { createSwingDetector, STATES, REJECT_TEXT } from './swing.js?v=c6c211d77c';
import { readLaunch, ballVisible, findBall } from './ball.js?v=1ab3dc2169';
import { createStanceReader } from './stance.js?v=00a7fa7346';
import { createZoneReader, zoneMarks } from './zones.js?v=5f27a3b30f';
import { BUILD } from './build.js?v=27f3dca8b0';
import { createPosePicker } from './pose.js?v=7c0a74bb62';

const MP_BASE = new URL('../vendor/mediapipe/', import.meta.url).href;
const MODELS = { lite: new URL('../vendor/models/pose_landmarker_lite.task', import.meta.url).href, full: new URL('../vendor/models/pose_landmarker_full.task', import.meta.url).href };

const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [0, 11], [0, 12]];

// paint the covers (js/pose.js) on a copy of the picture: a soft grey disc over each, in picture fractions
export function paintCovers(ctx, covers, w, h) {
  for (const c of covers) { ctx.fillStyle = '#7f7f7f'; ctx.beginPath(); ctx.arc(c.x * w, c.y * h, c.r * w, 0, Math.PI * 2); ctx.fill(); }
}

export function createTracker({ video, preview: preview0, onSwing, onState, onReject, onStatus, settings }) {
  let preview = null;
  // The picture you see is the camera's own video element, shown full size under a see-through canvas that only
  // draws the body lines and the ball ring. So the picture moves even if our code or the tracking stalls: an
  // iPhone can stop updating a video that is hidden, and a copy of it on a canvas then shows one still.
  function placeVideo(c) {
    const home = c && c.parentElement;
    if (home) { if (video.parentElement !== home || video.nextSibling !== c) home.insertBefore(video, c); video.classList.add('cam-live'); }
    else { if (video.parentElement !== document.body) document.body.appendChild(video); video.classList.remove('cam-live'); }
    video.style.transform = settings.mirror ? 'scaleX(-1)' : '';
  }
  function setPreview(c) { preview = c || null; placeVideo(preview); }
  setPreview(preview0);
  let landmarker = null, stream = null, running = false, lastT = -1, fps = 0, fpsFrames = 0, fpsT = 0;
  // phones start on the light model: the full one can take seconds per frame at first on an iPhone and look frozen
  const PHONE = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
  let modelName = settings.model === 'lite' || PHONE ? 'lite' : (settings.model || 'full');
  // what the camera is doing, for the line on the setup screen and the messages there
  let paused = false, pausedFrames = 0, dets = 0, relaxed = false, lastDetAt = 0, lastError = '', loopMode = '', gen = 0, lastFrameAt = 0, detMs = 0, detFails = 0, loading = null, lastDevice = null, drawn = 0, lastTs = 0;
  let lastLm = null, lastSeenAt = 0;
  // which body is the player: only someone standing, and the same one from look to look; a body lying down (a bed
  // behind the player, Andrew, Dec 28) has its head covered in the picture the tracker reads, so the tracker can't
  // lock on to it (js/pose.js)
  const picker = createPosePicker();
  let coverCan = null, coverCtx = null;
  // the picture for the tracker: the camera's own, or a copy with the covers painted on
  function trackerSource() {
    const cv = picker.covers; if (!cv.length) return video;
    const vw = video.videoWidth, vh = video.videoHeight, w = Math.min(960, vw), h = Math.round(w * vh / vw);
    if (!coverCan) { coverCan = document.createElement('canvas'); coverCtx = coverCan.getContext('2d'); }
    if (coverCan.width !== w || coverCan.height !== h) { coverCan.width = w; coverCan.height = h; }
    coverCtx.drawImage(video, 0, 0, w, h); paintCovers(coverCtx, cv, w, h);
    return coverCan;
  }
  const det = createSwingDetector(handle, { view: settings.view || 'face-on' });
  // the body's turn at address, for stance aiming (stance.js)
  const stance = createStanceReader();
  // hand controls: one hand held up at a marked spot round the body (zones.js)
  let onZone = null, onZoneProgress = null, zoneLabels = null, zoneBig = false;
  const zones = createZoneReader({ onFire: (id, rep) => onZone && onZone(id, rep), onProgress: (id, k) => onZoneProgress && onZoneProgress(id, k) });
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
    const rf = { t, img: c, lm: packLm(lm) };
    replayFrames.push(rf);
    while (replayFrames.length && t - replayFrames[0].t > 3.2) pool.push(replayFrames.shift().img);
    return rf;
  }
  const packLm = lm => lm ? KEEP.map(i => [Math.round(lm[i].x * 1000), Math.round(lm[i].y * 1000), lm[i].visibility > 0.4 ? 1 : 0]) : null;
  function cutClip(e) {
    const from = e.tStart - 0.35, to = e.tImpact + 0.6;
    const picked = replayFrames.filter(f => f.t >= from && f.t <= to);
    // the clip keeps its pictures; the recorder makes new ones
    for (const f of picked) { const i = replayFrames.indexOf(f); if (i >= 0) replayFrames.splice(i, 1); }
    if (picked.length < 5) return null;
    return { frames: picked, tStart: e.tStart, tTop: e.tTop, tImpact: e.tImpact, mirror: !!settings.mirror, keep: KEEP };
  }

  // The joint log: the last 12 seconds of what the swing reader saw, for "Not a swing" and "Missed my swing" (Andrew,
  // Dec 29). Only the positions of the body's joints, the reader's state and what it decided: never a picture.
  // Each entry: time, reader state, and per joint x, y (thousandths of the picture) and seen (0 or 1); world depth
  // (centimetres, from the tracker's 3D guess) for shoulders, hips and ankles.
  const LOG_SECS = 30, LOG_PTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32], LOG_Z = [11, 12, 23, 24, 27, 28];
  const jlog = [], jev = [];
  function logFrame(t, lm, wl) {
    jlog.push({ t: +t.toFixed(3), s: det.state, p: lm ? LOG_PTS.map(i => [Math.round(lm[i].x * 1000), Math.round(lm[i].y * 1000), lm[i].visibility > 0.5 ? 1 : 0]) : null,
      z: wl ? LOG_Z.map(i => Math.round((wl[i].z || 0) * 100)) : null });
    while (jlog.length && t - jlog[0].t > LOG_SECS) jlog.shift();
    while (jev.length && t - jev[0].t > LOG_SECS) jev.shift();
  }
  function logEvent(t, e) {
    const keep = {}; for (const k in e) { const v = e[k]; if (v == null || typeof v === 'object' && !Array.isArray(v)) continue; keep[k] = typeof v === 'number' ? +v.toFixed(3) : v; }
    jev.push({ t: +(+t).toFixed(3), ...keep });
  }
  function snapshot(secs = 10) {
    const tEnd = jlog.length ? jlog[jlog.length - 1].t : 0;
    // the last fast movement of the hands (a swing), and the 7 seconds before it and 3 after, if that is earlier than
    // the last 10 seconds (walking over to the laptop after a missed swing)
    let peak = null, best = 0;
    for (let i = 1; i < jlog.length; i++) { const a = jlog[i - 1], b = jlog[i]; if (!a.p || !b.p || b.t - a.t <= 0) continue;
      const hx = q => (q.p[5][0] + q.p[6][0]) / 2, hy = q => (q.p[5][1] + q.p[6][1]) / 2, sh = q => Math.max(30, Math.abs(q.p[7][1] - q.p[1][1]));
      const v = Math.hypot(hx(b) - hx(a), hy(b) - hy(a)) / sh(b) / (b.t - a.t);
      if (v > 4 && (v >= best * 0.6 || b.t > (peak || 0) + 2)) { if (b.t > (peak || 0) + 2 || v > best) best = v; peak = b.t; } }
    const from = Math.max(tEnd - 25, Math.min(tEnd - secs, peak != null ? peak - 7 : tEnd - secs));
    return { build: BUILD, joints: LOG_PTS, depth: LOG_Z, secs, view: settings.view || 'face-on', mirror: !!settings.mirror, model: modelName, engine: delegate,
      fps: Math.round(fps), detMs: Math.round(detMs), aspect: video.videoWidth ? +(video.videoWidth / video.videoHeight).toFixed(4) : null, limits: det.options,
      fastAt: peak, frames: jlog.filter(f => f.t >= from), events: jev.filter(f => f.t >= from) };
  }

  function handle(e) {
    logEvent(lastT > 0 ? lastT : 0, e);
    if (e.type === 'state') {
      if (e.state === STATES.ADDRESS) refFrame = frames.length ? frames[frames.length - 1] : null;
      onState && onState(e.state);
    } else if (e.type === 'why') { onState && onState(det.state, e.why);
    } else if (e.type === 'reject') onReject && onReject(REJECT_TEXT[e.reason] || 'That didn\'t count', e.reason, e);
    else if (e.type === 'swing') {
      if (!armed) return;
      // wait a moment so the frames after impact (and the empty tee) are in
      // the ball reading needs the frames just after impact; without it the shot goes at once
      pendingSwing = { s: e, at: e.tImpact + (ball && settings.readBall !== false && refFrame ? 0.42 : 0) };
    }
  }

  let delegate = settings.delegate || (/[?&]cpu=1/.test(location.search) ? 'CPU' : 'GPU');
  let slowSince = 0, switching = false;
  let loadGen = 0;
  async function loadModel(name) {
    const lg = loadGen;
    onStatus && onStatus('Loading body tracking...');
    // in the background where the browser can (the game then never waits for a look); otherwise as before
    if (canWorker()) {
      const ok = await loadInWorker(name);
      if (lg !== loadGen) return;
      if (ok) {
        const old = landmarker;
        landmarker = { inWorker: true, close() { if (worker) worker.postMessage({ type: 'close' }); } };
        if (old && !old.inWorker) try { old.close(); } catch (e) { }
        detFails = 0; modelName = name; onStatus && onStatus(''); return;
      }
      workerBroken = true; stopWorker();
    }
    const vision = await import('../vendor/mediapipe/vision_bundle.mjs');
    const fileset = await vision.FilesetResolver.forVisionTasks(MP_BASE + 'wasm');
    const make = (delegate) => vision.PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODELS[name] || MODELS.full, delegate },
      runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5
    });
    const old = landmarker;
    let made;
    if (delegate === 'GPU') { try { made = await make('GPU'); } catch (err) { console.warn('GPU tracking failed, using CPU', err); lastError = 'GPU tracking failed: ' + (err && err.message || err); delegate = 'CPU'; made = await make('CPU'); } }
    else made = await make('CPU');
    if (lg !== loadGen) { try { made.close(); } catch (e) { } return; }   // unloaded while it was loading
    landmarker = made; detFails = 0;
    if (old && old !== landmarker) try { old.close(); } catch (e) { }
    modelName = name;
    onStatus && onStatus('');
  }

  // ---- the background worker for body tracking
  let worker = null, workerBroken = false, wBusy = false, wBusyAt = 0, wN = 0, wLoad = null, wGen = 0, wDets = 0, wDetsT = 0, wRate = 0;
  const rfByT = new Map();
  function canWorker() {
    return !workerBroken && !PHONE && typeof Worker === 'function' && typeof createImageBitmap === 'function' && typeof OffscreenCanvas !== 'undefined'
      && !/[?&]noworker=1/.test(location.search) && !window.__trackerTest;
  }
  function stopWorker() { if (worker) { try { worker.terminate(); } catch (e) { } } worker = null; wBusy = false; rfByT.clear(); if (wLoad) { const cb = wLoad; wLoad = null; cb(false); } }
  function loadInWorker(name) {
    return new Promise(res => {
      try {
        if (!worker) {
          worker = new Worker(new URL('./trackworker.js?v=369fc039e9', import.meta.url), { type: 'module' });
          worker.onmessage = onWorkerMsg;
          worker.onerror = ev => { console.warn('Tracking worker failed', ev && ev.message); lastError = 'Background tracking failed: ' + (ev && ev.message || 'error'); fallBack(); };
        }
      } catch (err) { console.warn('No tracking worker', err); res(false); return; }
      const g = ++wGen, to = setTimeout(() => { if (wLoad) { wLoad = null; res(false); } }, 30000);
      wLoad = (ok, d) => { clearTimeout(to); wLoad = null; if (ok && d) delegate = d; res(ok); };
      worker.postMessage({ type: 'load', gen: g, bundle: new URL('../vendor/mediapipe/vision_bundle.mjs', import.meta.url).href, wasm: MP_BASE + 'wasm', model: MODELS[name] || MODELS.full, delegate });
    });
  }
  // something went wrong in the background: carry on the old way, on the page itself
  function fallBack() {
    if (workerBroken) return;
    workerBroken = true; stopWorker();
    if (landmarker && landmarker.inWorker) { landmarker = null; loadModel(modelName).catch(err => { lastError = 'Tracking: ' + (err && err.message || err); }); }
  }
  function onWorkerMsg(e) {
    const m = e.data;
    if (m.type === 'loaded' || m.type === 'loadError') { if (m.type === 'loadError') { console.warn('Background tracking could not load:', m.error); lastError = 'Background tracking: ' + m.error; } if (wLoad && m.gen === wGen) wLoad(m.type === 'loaded', m.delegate); return; }
    if (m.n !== wN) return;   // an answer to a look from before a restart
    wBusy = false;
    if (m.type === 'error') { detFails++; lastError = 'Tracking: ' + m.error; if (detFails >= 5) fallBack(); return; }
    detFails = 0; dets++; wDets++; detMs = detMs * 0.8 + m.ms * 0.2;
    lookResult(m.t, m.list || (m.lm ? [{ lm: m.lm, wl: m.wl }] : []));
  }
  // what a look found, at the time the camera took the picture (not when the answer came back), so swing timing
  // reads the same however long the look took
  function lookResult(t, list) {
    const vw = video.videoWidth || 16, vh = video.videoHeight || 9;
    const chosen = picker.pick(list || [], t, vw / vh), lm = chosen ? chosen.lm : null, wl = chosen ? chosen.wl : null;
    if (lm) { lastLm = lm; lastSeenAt = t; }
    const rf = rfByT.get(t); if (rf) { if (lm) rf.lm = packLm(lm); rfByT.delete(t); }
    det.feed({ t, lm: lm || null, wl: wl || null, aspect: vw / vh });
    logFrame(t, lm, wl); stance.feed(t, lm, wl, det.state);
    zones.feed(t, lm || null, vw / vh, det.state);
    if (pendingSwing && t >= pendingSwing.at) finishSwing();
    clipStep(t);
  }

  async function start(deviceId) {
    stop();
    const my = ++gen; lastDevice = deviceId || null; lastError = ''; picker.reset();
    const cons = { audio: false, video: PHONE ? { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } : { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } } };
    if (deviceId) cons.video.deviceId = { exact: deviceId };
    else if (settings.facing) cons.video.facingMode = settings.facing;
    try { stream = await navigator.mediaDevices.getUserMedia(cons); }
    catch (err) {
      // some cameras refuse 60 fps or 720p: try plainer settings
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: deviceId ? { deviceId: { exact: deviceId } } : (settings.facing ? { facingMode: settings.facing } : true) }); }
      catch (e2) { throw e2; }
    }
    if (my !== gen) { stream.getTracks().forEach(t => t.stop()); return {}; }   // started again meanwhile
    video.srcObject = stream;
    video.muted = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.setAttribute('muted', '');
    const tr = stream.getVideoTracks()[0];
    // the camera can be taken away (another app, the phone locked): say so and try to get it back
    if (tr) {
      tr.addEventListener('ended', () => { if (my !== gen || !running) return; lastError = 'The camera stopped'; onStatus && onStatus('The camera stopped. Getting it back...'); setTimeout(() => { if (my === gen && running) start(lastDevice).catch(err => { lastError = errText(err); onStatus && onStatus(errText(err)); }); }, 600); });
      tr.addEventListener('mute', () => { if (my === gen) onStatus && onStatus('The camera is paused by the phone. It comes back when you return here.'); });
      tr.addEventListener('unmute', () => { if (my === gen) onStatus && onStatus(''); });
    }
    await playVideo();
    running = true;
    loop(my);
    // body tracking loads behind the moving picture
    if (!landmarker && !loading) { onStatus && onStatus('Getting body tracking ready...'); loading = loadModel(modelName).catch(err => { console.error(err); lastError = 'Body tracking could not load: ' + (err && err.message || err); onStatus && onStatus('Body tracking could not load. Tap Restart camera to try again.'); }).finally(() => { loading = null; }); }
    return tr && tr.getSettings ? tr.getSettings() : {};
  }
  // Safari can refuse to play until the page is touched: then ask for a tap on the picture
  async function playVideo() {
    try { await video.play(); }
    catch (err) {
      lastError = 'The picture could not start: ' + (err && err.name || err);
      onStatus && onStatus('Tap the picture to start the camera');
      const go = () => { video.play().then(() => { onStatus && onStatus(''); lastError = ''; }).catch(e => { lastError = 'The picture could not start: ' + (e && e.name || e); }); };
      (preview || document).addEventListener('click', go, { once: true });
    }
  }
  function stop() {
    running = false; gen++;
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  }
  // the player went over to the keyboard: stop the camera and let go of everything swing reading keeps in memory (the
  // body tracking model, the grey frames for the ball reader, the swing replay pictures). start() loads it all again.
  function unload() {
    stop();
    loadGen++; loading = null;
    if (landmarker) { try { landmarker.close(); } catch (e) { } landmarker = null; }
    stopWorker();
    frames.length = 0; refFrame = null; replayFrames.length = 0; pool.length = 0; lastClip = null; pendingSwing = null;
    work.width = work.height = 1;
    try { video.srcObject = null; } catch (e) { }
  }
  // back from another app or a locked phone: get the camera going again
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !running) return;
    const tr = stream && stream.getVideoTracks()[0];
    if (!tr || tr.readyState === 'ended') start(lastDevice).catch(err => { lastError = errText(err); onStatus && onStatus(errText(err)); });
    else if (video.paused) playVideo();
  });

  // The frame loop. Frames come from the video's frame callback where there is one, timed by our own clock: an
  // iPhone's camera can report the same frame time every frame, which used to stop everything after the first
  // picture. If frame callbacks stop coming for a moment it falls back to the screen's refresh.
  function loop(my) {
    if (!running) return;
    let useRvfc = !!video.requestVideoFrameCallback && !/[?&]norvfc=1/.test(location.search), lastCb = performance.now(), lastStepAt = 0;
    loopMode = useRvfc ? 'frame callback' : 'screen refresh';
    const go = (now, meta) => {
      if (!running || my !== gen) return;
      lastCb = performance.now();
      // without frame callbacks, step at a steady rate whatever the video's clock says (an iPhone's may not move)
      const tnow = performance.now(), fresh = useRvfc || tnow - lastStepAt >= 1000 / 30;
      if (fresh) { lastStepAt = tnow; try { step(tnow / 1000, tnow); } catch (err) { console.error(err); lastError = String(err && err.message || err); } }
      schedule();
    };
    const schedule = () => { if (useRvfc) video.requestVideoFrameCallback(go); else requestAnimationFrame(t => go(t, null)); };
    schedule();
    const dog = setInterval(() => {
      if (!running || my !== gen) { clearInterval(dog); return; }
      if (useRvfc && performance.now() - lastCb > 900 && document.visibilityState === 'visible') { useRvfc = false; loopMode = 'screen refresh'; schedule(); }
    }, 500);
  }

  function step(t, now) {
    if (video.readyState < 2 || !video.videoWidth) return;
    // nobody can see or use the game while its tab is hidden: no tracking until it's back
    if (document.visibilityState === 'hidden' && !(window.__trackerTest && window.__trackerTest.hidden)) return;
    if (t <= lastT) return;
    lastT = t; lastFrameAt = now;
    fpsFrames++; if (now - fpsT > 1000) { fps = fpsFrames * 1000 / (now - fpsT); fpsFrames = 0; fpsT = now; if (landmarker) checkSpeed(now); }
    // the picture first, every frame, so it always moves; the body lines are added once tracking is ready
    placeVideo(preview);
    if (window.__trackerTest && window.__trackerTest.hold) { drawn++; return; }   // a test is feeding made-up frames itself
    if (!landmarker) { draw(null); drawn++; return; }
    // while the ball flies, a flyover or a replay plays, no swing can be taken and the hands aren't read: body
    // tracking stops so the game has the computer to itself (it held up the drawing, down to 10 frames a second).
    // A swing still being read, or its replay clip still being cut, finishes first.
    if (paused && !pendingSwing && !clipFor) { draw(null); drawn++; pausedFrames++; return; }
    // on a phone, track at most 20 times a second so the page stays responsive
    // on a phone, track at most 20 times a second; and while no swing can be taken (the ball is in the air, a replay,
    // the scorecard), about 11 times a second, which is plenty for the hand controls and leaves the graphics card
    // to the game when the game and the camera share one computer
    const gap = Math.max(PHONE ? 50 : 0, relaxed ? 90 : 0);
    if (gap && now - lastDetAt < gap) { draw(lastLm && lastT - lastSeenAt < 0.3 ? lastLm : null); drawn++; return; }
    lastDetAt = now;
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
    if (landmarker.inWorker) {
      const rf = keepReplayFrame(t, null);
      if (!wBusy || now - wBusyAt > 1500) {
        const ts = Math.max(lastTs + 1, Math.round(t * 1000)); lastTs = ts;
        wBusy = true; wBusyAt = now; const n = ++wN;
        if (rf) { rfByT.set(t, rf); if (rfByT.size > 30) rfByT.delete(rfByT.keys().next().value); }
        createImageBitmap(video).then(bmp => { if (!worker || n !== wN) { bmp.close(); return; } worker.postMessage({ type: 'detect', bmp, ts, t, n, covers: picker.covers.slice() }, [bmp]); })
          .catch(err => { if (n === wN) wBusy = false; lastError = 'Tracking picture: ' + (err && err.message || err); });
      }
      if (now - wDetsT > 1000) { wRate = wDets * 1000 / Math.max(1, now - wDetsT); wDets = 0; wDetsT = now; }
      draw(lastLm && lastT - lastSeenAt < 0.3 ? lastLm : null); drawn++;
      return;
    }
    // body
    // tracking times must always go up, also across a restart of the camera
    const ts = Math.max(lastTs + 1, Math.round(t * 1000)); lastTs = ts;
    let res = null; const d0 = performance.now();
    const src = trackerSource();
    try { res = (window.__trackerTest && window.__trackerTest.detect) ? window.__trackerTest.detect(landmarker, src, ts) : landmarker.detectForVideo(src, ts); detFails = 0; }
    catch (err) {
      // a tracking failure never stops the picture: note it, and after a few in a row try the other engine
      detFails++; lastError = 'Tracking: ' + (err && err.message || err);
      if (detFails === 5 && !switching) { switching = true; let next = modelName; if (delegate === 'GPU') delegate = 'CPU'; else if (modelName === 'full') next = 'lite'; onStatus && onStatus('Body tracking hit a problem. Restarting it...'); loadModel(next).catch(e => { lastError = 'Body tracking could not restart: ' + (e && e.message || e); }).finally(() => { switching = false; }); }
    }
    detMs = detMs * 0.8 + (performance.now() - d0) * 0.2; dets++;
    const list = res && res.landmarks ? res.landmarks.map((l, k) => ({ lm: l, wl: res.worldLandmarks && res.worldLandmarks[k] })) : [];
    const chosen = picker.pick(list, t, vw / vh), lm = chosen ? chosen.lm : null, wl = chosen ? chosen.wl : null;
    if (lm) { lastLm = lm; lastSeenAt = t; }
    keepReplayFrame(t, lm);
    det.feed({ t, lm: lm || null, wl: wl || null, aspect: vw / vh });
    logFrame(t, lm, wl); stance.feed(t, lm, wl, det.state);
    zones.feed(t, lm || null, vw / vh, det.state);
    if (pendingSwing && t >= pendingSwing.at) finishSwing();
    clipStep(t);
    draw(lm); drawn++;
  }

  // if tracking can't keep up, try the other engine, then the lighter model
  function checkSpeed(now) {
    if (switching) return;
    // very slow tracking (a phone on the full model) switches straight away rather than after five seconds
    const rate = landmarker && landmarker.inWorker ? Math.max(wRate, wDetsT ? 0 : fps) : fps;
    if (rate >= 14 && detMs < 90) { slowSince = 0; return; }
    if (detMs > 250 && modelName === 'full') { slowSince = 0; switching = true; loadModel('lite').finally(() => { switching = false; }); return; }
    if (!slowSince) { slowSince = now; return; }
    if (now - slowSince < 5000) return;
    slowSince = 0; switching = true;
    // first the lighter model on the same engine (switching a computer's graphics card off for tracking usually makes
    // it slower), then the other engine
    let next = null;
    if (modelName === 'full') next = 'lite';
    else if (delegate === 'GPU') { delegate = 'CPU'; next = modelName; }
    if (!next) { switching = false; return; }
    console.warn('Tracking slow (' + fps.toFixed(1) + ' fps): switching to', delegate, next);
    loadModel(next).finally(() => { switching = false; onStatus && onStatus(''); });
  }

  // the slow-motion clip of the last swing: cut 0.6 s after impact, then handed to whoever asked for it
  let clipFor = null, clipWant = [];
  function clipStep(t) {
    if (!clipFor || t < clipFor.tImpact + 0.62) return;
    lastClip = cutClip(clipFor); clipFor = null;
    const w = clipWant; clipWant = []; for (const cb of w) { const c = lastClip; lastClip = null; cb(c); }
  }
  function finishSwing() {
    const e = pendingSwing.s; pendingSwing = null;
    lastClip = null; clipFor = e;   // the replay clip is cut once the follow-through frames are in (clipStep)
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

  // the marked spots follow the body smoothly: a reading's small wobble is eased out, a real move is followed at once
  let markS = null;
  function glideMarks(mk) {
    if (!markS) { markS = JSON.parse(JSON.stringify(mk)); return markS; }
    for (const id in mk) { const a = markS[id], b = mk[id]; if (!a) { markS[id] = { ...b }; continue; }
      const far = Math.hypot(a.x - b.x, a.y - b.y) > b.r * 1.5, f = far ? 1 : 0.3;
      a.x += (b.x - a.x) * f; a.y += (b.y - a.y) * f; a.r += (b.r - a.r) * f; }
    return markS;
  }
  function draw(lm) {
    // the camera picture is only drawn while it's on screen
    if (!preview || !preview.offsetWidth) return;
    const c = preview, g = c.getContext('2d');
    const vw = video.videoWidth || 640, vh = video.videoHeight || 360;
    const cw = c.clientWidth || 320, ch = Math.round(cw * vh / vw);
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    // the picture's shape, for the page to size it so it fits the screen whole (style.css .cam-wrap)
    { const ar = (vw / vh).toFixed(4), wrap = c.parentElement; if (wrap && wrap.dataset.ar !== ar) { wrap.dataset.ar = ar; wrap.style.setProperty('--cam-ar', ar); } }
    g.save();
    g.clearRect(0, 0, cw, ch);
    if (settings.mirror) { g.translate(cw, 0); g.scale(-1, 1); }
    if (lm) {
      g.lineWidth = Math.max(2, cw / 160); g.strokeStyle = 'rgba(120,255,160,0.9)';
      for (const [a, b] of BONES) { const p = lm[a], q = lm[b]; if (p.visibility < 0.4 || q.visibility < 0.4) continue; g.beginPath(); g.moveTo(p.x * cw, p.y * ch); g.lineTo(q.x * cw, q.y * ch); g.stroke(); }
      g.fillStyle = '#ffde59';
      for (const i of [15, 16]) { const p = lm[i]; if (p.visibility > 0.4) { g.beginPath(); g.arc(p.x * cw, p.y * ch, Math.max(3, cw / 90), 0, 7); g.fill(); } }
    }
    const labels = lm && zoneLabels && zoneLabels();
    if (labels) {
      const mk = glideMarks(zoneMarks(lm, vw / vh)), cur = zones.zone, k = zones.ringAt(lastT);
      for (const id in labels) { const m = mk[id]; if (!m || !labels[id]) continue;
        const x = m.x * cw, y = m.y * ch, rr = Math.max(14, m.r * ch) * (zoneBig ? 1.45 : 1), on = id === cur;
        g.lineWidth = Math.max(2, cw / 200); g.strokeStyle = on ? 'rgba(255,222,89,0.95)' : 'rgba(255,255,255,0.55)'; g.fillStyle = on ? 'rgba(255,222,89,0.22)' : 'rgba(10,30,20,0.25)';
        g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); g.stroke();
        if (on && k > 0) { g.lineWidth = Math.max(4, cw / 90); g.strokeStyle = '#ffde59'; g.beginPath(); g.arc(x, y, rr, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.stroke(); }
      }
    }
    if (ball) {
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.setLineDash([4, 3]); g.lineWidth = 2;
      g.beginPath(); g.arc(ball.x * cw, ball.y * ch, Math.max(5, ball.r * ch * 1.6), 0, 7); g.stroke(); g.setLineDash([]);
    }
    g.restore();
    if (labels) {
      const mk = markS || zoneMarks(lm, vw / vh); g.font = `${zoneBig ? 800 : 600} ${Math.max(11, Math.round(cw / (zoneBig ? 14 : 34)))}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const id in labels) { const m = mk[id]; if (!m || !labels[id]) continue; const x = (settings.mirror ? 1 - m.x : m.x) * cw, y = m.y * ch;
        g.lineWidth = zoneBig ? 6 : 3; g.strokeStyle = 'rgba(0,0,0,0.6)'; g.strokeText(labels[id], x, y); g.fillStyle = '#fff'; g.fillText(labels[id], x, y); }
    }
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
    return { seen: true, head, feet, hands, height, faceOn: shW / Math.max(0.01, torso) > 0.3, centred: Math.abs((L[23].x + L[24].x) / 2 - 0.5) < 0.25, roomAbove: top > 0.12,
      // room for a hand held straight up over the head (the hand signal for spin, next and go): about 1.3 torso lengths above the shoulders
      handRoom: (L[11].y + L[12].y) / 2 - 1.3 * torso > 0.01 };
  }

  return {
    start, stop, unload, loadModel,
    // one line for the setup screen: frames a second, engine, model, and the last problem
    diag() { return { build: BUILD, playing: !video.paused, vt: +video.currentTime.toFixed(1), fps: Math.round(fps), engine: landmarker ? delegate + (landmarker.inWorker ? ' in the background' : '') : 'loading', model: modelName, loop: loopMode, detMs: Math.round(detMs), size: video.videoWidth ? video.videoWidth + 'x' + video.videoHeight : '-', stale: running && lastFrameAt ? Math.round(performance.now() - lastFrameAt) : null, drawn, error: lastError, running }; },
    get lastError() { return lastError; },
    get fps() { return fps; },
    get model() { return modelName; },
    get engine() { return delegate; },
    get state() { return det.state; },
    setPutt: v => det.setPutt(v),
    // the current player's own swing limits, learned from their habits (see habits.js)
    setLimits: x => det.setOptions(x),
    // the swing reader starts fresh (a new player's turn): nothing half read carries over
    resetReader: () => { det.reset(); pendingSwing = null; stance.clear(); },
    // the body's turn at address (degrees, the middle of the still moment), or null when not at address
    get stanceRaw() { return det.state === 'nobody' ? null : stance.raw(); },
    get stanceSettled() { return stance.settled; },
    get limits() { return det.options; },
    setView: v => det.setView(v),
    setArmed: v => { armed = v; },
    setRelaxed: v => { relaxed = !!v; },
    setPaused: v => { paused = !!v; },
    get paused() { return paused; },
    get detMs() { return detMs; },
    get dets() { return dets; },
    setBallAt, autoFindBall, ballStatus, framing,
    get ball() { return ball; }, set ball(b) { ball = b; },
    clearBall() { ball = null; },
    feedTest: (f) => det.feed(f),
    // a test frame through everything a camera frame goes through (swing, hand controls, the swing hand-off)
    feedFrameTest(f) { if (f.lm) { lastLm = f.lm; lastSeenAt = f.t; } lastT = Math.max(lastT, f.t); det.feed(f); logFrame(f.t, f.lm || null, f.wl || null); stance.feed(f.t, f.lm || null, f.wl || null, det.state); zones.feed(f.t, f.lm || null, f.aspect || 16 / 9, det.state); if (pendingSwing && f.t >= pendingSwing.at) finishSwing(); clipStep(f.t); if (f.draw) draw(f.lm); },
    zones,
    snapshot,
    setZoneLabels(fn) { zoneLabels = fn; },
    // big hand spots and words, readable across a room (Swing Training's Keep and Redo)
    setZoneBig(v) { zoneBig = !!v; },
    // the body points of the last few seconds, no pictures: a replay where no swing clip was cut (a swing turned down,
    // or a moment the player is asked about)
    jointClip(secs = 3, endT) {
      const t1 = endT != null ? endT : lastT, fr = jlog.filter(q => q.t >= t1 - secs && q.t <= t1 + 0.05 && q.p).map(q => ({ t: q.t, lm: q.p.slice(0, KEEP.length) }));
      return fr.length >= 5 ? { frames: fr, mirror: !!settings.mirror, tStart: fr[0].t, tTop: fr[0].t, tImpact: fr[fr.length - 1].t, joints: true } : null;
    },
    setPreview,
    get running() { return running; },
    // the replay of the last swing (pictures and body points), taken once
    takeClip(cb) { if (cb) { if (clipFor) clipWant.push(cb); else { const c = lastClip; lastClip = null; cb(c); } return null; } const c = lastClip; lastClip = null; return c; },
    setHandlers(h) { if (h.onSwing) onSwing = h.onSwing; if (h.onState) onState = h.onState; if (h.onReject) onReject = h.onReject; if (h.onStatus) onStatus = h.onStatus; if ('onZone' in h) onZone = h.onZone; if ('onZoneProgress' in h) onZoneProgress = h.onZoneProgress; }
  };
}

export async function listCameras() {
  try { const d = await navigator.mediaDevices.enumerateDevices(); return d.filter(x => x.kind === 'videoinput'); } catch (e) { return []; }
}

// a plain message for each way the camera can fail to start
export function errText(err) {
  const n = err && err.name;
  if (n === 'NotAllowedError' || n === 'SecurityError') return 'Camera access was blocked. Allow the camera for this site (on iPhone: Settings > Safari > Camera, or the "aA" menu > Website Settings), then tap Restart camera.';
  if (n === 'NotReadableError' || n === 'AbortError') return 'The camera is being used by another app or tab. Close it, then tap Restart camera.';
  if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'No camera was found. Check one is connected, then tap Restart camera.';
  return 'The camera could not start (' + (n || err) + '). Tap Restart camera to try again.';
}
