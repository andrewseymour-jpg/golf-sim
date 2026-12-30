// The camera test page: three layers, each with its own counters, to tell in one try where a camera problem is.
import { BUILD } from './js/build.js?v=27f3dca8b0';
const $ = id => document.getElementById(id);
$('build').textContent = BUILD; $('ua').textContent = (navigator.userAgent.match(/(iPhone|iPad|Android|Mac OS X|Windows)[^;)]*/) || ['?'])[0];
const v = $('v'), c = $('c'), g = c.getContext('2d', { willReadFrequently: true }), c3 = $('c3'), g3 = c3.getContext('2d');
let stream = null, facing = 'user', rvfc = 0, tu = 0, copies = 0, changed = 0, lastHash = 0, t0 = 0, err = '';
let lm = null, dets = 0, found = 0, detMs = 0, detErr = '', engine = '', lastPts = null, tracking = false;
async function start() {
  if (stream) stream.getTracks().forEach(t => t.stop());
  err = ''; rvfc = tu = copies = changed = 0; t0 = performance.now();
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } } }); }
  catch (e) { err = (e && e.name) + ': ' + (e && e.message); $('cam').innerHTML = '<span class="bad">' + err + '</span>'; return; }
  v.srcObject = stream; v.muted = true; v.setAttribute('playsinline', '');
  try { await v.play(); } catch (e) { err = 'play: ' + (e && e.name); }
  const tr = stream.getVideoTracks()[0], st = tr.getSettings ? tr.getSettings() : {};
  $('cam').textContent = `${tr.label || 'camera'} · ${st.width || '?'}x${st.height || '?'} at ${st.frameRate ? Math.round(st.frameRate) : '?'} fps · facing ${st.facingMode || facing}${err ? ' · ' + err : ''}`;
  tr.onended = () => { err = 'track ended'; }; tr.onmute = () => { err = 'track muted'; }; tr.onunmute = () => { err = ''; };
  if (v.requestVideoFrameCallback) { const cb = () => { rvfc++; v.requestVideoFrameCallback(cb); }; v.requestVideoFrameCallback(cb); }
}
v.addEventListener('timeupdate', () => tu++);
$('go').onclick = start;
$('flip').onclick = () => { facing = facing === 'user' ? 'environment' : 'user'; start(); };
// step 2: copy the video onto a canvas every screen refresh, and count how often the copied picture really changes
function frame() {
  if (v.videoWidth) {
    const w = 320, h = Math.round(w * v.videoHeight / v.videoWidth);
    if (c.width !== w) { c.width = w; c.height = h; c3.width = w; c3.height = h; }
    g.drawImage(v, 0, 0, w, h); copies++;
    const d = g.getImageData(0, 0, w, h).data; let hs = 0; for (let i = 0; i < d.length; i += 199) hs = (hs * 31 + d[i]) | 0;
    if (hs !== lastHash) { changed++; lastHash = hs; }
    // step 3 draws on its own canvas: the picture, then the body points
    g3.drawImage(c, 0, 0);
    if (lastPts) { g3.fillStyle = '#7dff9a'; for (const p of lastPts) { g3.beginPath(); g3.arc(p.x * w, p.y * h, 3, 0, 7); g3.fill(); } }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// step 3: body tracking, at most 10 times a second
async function startTracking(delegate) {
  if (tracking) return; tracking = true; detErr = ''; engine = delegate + ' (loading)';
  try {
    const vision = await import('./vendor/mediapipe/vision_bundle.mjs');
    const fs = await vision.FilesetResolver.forVisionTasks(new URL('./vendor/mediapipe/wasm', location.href).href);
    lm = await vision.PoseLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: new URL('./vendor/models/pose_landmarker_lite.task', location.href).href, delegate }, runningMode: 'VIDEO', numPoses: 1 });
    engine = delegate;
  } catch (e) { detErr = 'load: ' + (e && e.message || e); engine = delegate + ' (failed)'; tracking = false; return; }
  let ts = 0;
  setInterval(() => {
    if (!lm || !v.videoWidth) return;
    const a = performance.now();
    try { const r = lm.detectForVideo(v, ts = Math.max(ts + 1, Math.round(a))); dets++; const p = r.landmarks && r.landmarks[0]; if (p) { found++; lastPts = p; } else lastPts = null; }
    catch (e) { detErr = e && e.message || String(e); }
    detMs = detMs * 0.7 + (performance.now() - a) * 0.3;
  }, 100);
}
$('tg').onclick = () => startTracking('GPU'); $('tc').onclick = () => startTracking('CPU');
setInterval(() => {
  const s = Math.max(1, (performance.now() - t0) / 1000);
  $('n1').innerHTML = stream ? `${v.paused ? '<span class="bad">paused</span>' : '<span class="good">playing</span>'} · ready ${v.readyState} · ${v.videoWidth}x${v.videoHeight} · time ${v.currentTime.toFixed(1)} s · frame callbacks ${rvfc} (${(rvfc / s).toFixed(0)}/s) · time updates ${tu}${err ? ' · <span class="bad">' + err + '</span>' : ''}` : 'not started';
  $('n2').innerHTML = stream ? `copies ${copies} (${(copies / s).toFixed(0)}/s) · <b>${changed}</b> different pictures (${(changed / s).toFixed(0)}/s)${changed < 3 && s > 3 ? ' · <span class="bad">the copied picture is not changing</span>' : ''}` : 'not started';
  $('n3').innerHTML = engine ? `${engine} · ${dets} detections · body found in ${found} · ${detMs.toFixed(0)} ms each${detErr ? ' · <span class="bad">' + detErr + '</span>' : ''}` : 'not started';
}, 500);
