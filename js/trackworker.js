// Body tracking in the background: the same pose model as tracker.js, run here so the game's drawing never waits
// for it. The page sends each camera picture with the time the camera took it; the answer carries that time back.
// (MediaPipe loads its engine with importScripts, which a module worker can't use: a small stand-in fetches the script
// and runs it at the top level, as importScripts would.)
{
  // (a module worker has importScripts, but it only throws)
  self.importScripts = (...urls) => { for (const u of urls) { const x = new XMLHttpRequest(); x.open('GET', u, false); x.send(); if (x.status && x.status >= 400) throw new Error('could not load ' + u); (0, eval)(x.responseText + '\n//# sourceURL=' + u); } };
}
let vision = null, lm = null, cov = null, covCtx = null;
self.onmessage = async e => {
  const m = e.data;
  if (m.type === 'load') {
    try {
      vision = vision || await import(m.bundle);
      const fileset = await vision.FilesetResolver.forVisionTasks(m.wasm);
      const make = d => vision.PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: m.model, delegate: d },
        runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5
      });
      let del = m.delegate, made;
      if (del === 'GPU') { try { made = await make('GPU'); } catch (err) { del = 'CPU'; made = await make('CPU'); } } else made = await make('CPU');
      if (lm) try { lm.close(); } catch (err) { }
      lm = made;
      self.postMessage({ type: 'loaded', delegate: del, gen: m.gen });
    } catch (err) { self.postMessage({ type: 'loadError', error: String(err && err.message || err), gen: m.gen }); }
  } else if (m.type === 'detect') {
    const t0 = performance.now();
    try {
      if (!lm) throw new Error('not loaded');
      // covers over bodies that aren't the player (a bed taken for someone lying down: js/pose.js) are painted on a copy
      let src = m.bmp;
      if (m.covers && m.covers.length) {
        const w = Math.min(960, m.bmp.width), h = Math.round(w * m.bmp.height / m.bmp.width);
        if (!cov || cov.width !== w || cov.height !== h) { cov = new OffscreenCanvas(w, h); covCtx = cov.getContext('2d'); }
        covCtx.drawImage(m.bmp, 0, 0, w, h);
        for (const c of m.covers) { covCtx.fillStyle = '#7f7f7f'; covCtx.beginPath(); covCtx.arc(c.x * w, c.y * h, c.r * w, 0, Math.PI * 2); covCtx.fill(); }
        src = cov;
      }
      const r = lm.detectForVideo(src, m.ts);
      const pts = a => a.map(p => ({ x: p.x, y: p.y, z: p.z, visibility: p.visibility }));
      const list = (r.landmarks || []).map((l, k) => ({ lm: pts(l), wl: r.worldLandmarks && r.worldLandmarks[k] ? pts(r.worldLandmarks[k]) : null }));
      self.postMessage({ type: 'result', t: m.t, n: m.n, list, ms: performance.now() - t0 });
    } catch (err) { self.postMessage({ type: 'error', t: m.t, n: m.n, error: String(err && err.message || err) }); }
    try { m.bmp.close(); } catch (err) { }
  } else if (m.type === 'close') { try { if (lm) lm.close(); } catch (err) { } lm = null; }
};
