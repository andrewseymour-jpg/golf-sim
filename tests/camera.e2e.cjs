// The camera on the setup screen, with a fake camera: the picture keeps moving (not one still), also when
// - the browser's frame callback gives the same time every frame (as an iPhone's camera can)
// - frame callbacks stop altogether (it falls back to the screen refresh)
// - the camera is closed and opened again, or switched
// - body tracking throws on every frame, or is very slow
// - the page goes to the background and comes back, or the camera is stopped from outside
// It also checks the Restart camera button, the line of camera details, and the message when the camera is refused.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const CHROME = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  async function page(opts = {}) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, permissions: opts.deny ? [] : ['camera'] });
    await ctx.addInitScript(o => {
      localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'camera', model: 'lite', quality: 0, flyover: false, players: ['T'], sound: false }));
      // an iPhone-like frame callback: the same media time on every frame
      if (o.stuck) { const orig = HTMLVideoElement.prototype.requestVideoFrameCallback; HTMLVideoElement.prototype.requestVideoFrameCallback = function (cb) { return orig.call(this, (now, meta) => cb(now, { ...meta, mediaTime: 0 })); }; }
      // frame callbacks that never come
      if (o.deadRvfc) HTMLVideoElement.prototype.requestVideoFrameCallback = function () { return 0; };
      if (o.deny) navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('denied'), { name: 'NotAllowedError' }));
      window.__trackerTest = {};
    }, opts);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.route(/supabase/, r => r.abort());
    await p.goto('http://localhost:8123/?local=1&cpu=1'); await p.waitForTimeout(1200);
    return p;
  }
  // a hash of the preview's pixels; it changes while the picture moves (the fake camera's picture moves)
  // the picture is the camera's own video, shown in the setup box: take its current frame and hash it
  const snap = p => p.evaluate(() => { const v = document.getElementById('video'); if (!v.videoWidth || !v.closest('.cam-wrap') || v.paused) return null; const c = document.createElement('canvas'); c.width = 160; c.height = 90; const g = c.getContext('2d'); g.drawImage(v, 0, 0, 160, 90); const d = g.getImageData(0, 0, 160, 90).data; let h = 0; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) | 0; return h; });
  const moving = async (p, what, ms = 2500) => { const seen = new Set(); for (let i = 0; i < 6; i++) { seen.add(await snap(p)); await p.waitForTimeout(ms / 6); } seen.delete(null); const d = await p.evaluate(() => __golf.tracker() && __golf.tracker().diag()); ok(seen.size >= 4, `${what}: the picture keeps moving (${seen.size} different pictures in ${ms / 1000} s; ${d ? d.fps + ' fps, ' + d.loop + ', ' + d.engine : 'no camera'})`); return d; };
  const shown = p => p.evaluate(() => { const v = document.getElementById('video'), r = v.getBoundingClientRect(), c = document.getElementById('setup-cam').getBoundingClientRect(); return !!v.closest('.cam-wrap') && getComputedStyle(v).opacity === '1' && Math.abs(r.width - c.width) < 2 && Math.abs(r.height - c.height) < 2; });
  const openSetup = async p => { await p.evaluate(() => { document.getElementById('btn-setup') ? document.getElementById('btn-setup').click() : null; }); await p.waitForFunction(() => document.getElementById('setup-cam').width > 0, null, { timeout: 30000 }).catch(() => {}); };

  let p = await page();
  await openSetup(p);
  await p.waitForTimeout(800); await moving(p, 'first start, before body tracking has loaded', 1800);
  ok(await shown(p), 'the camera video itself is the picture, filling the setup box under the body lines');
  await p.waitForFunction(() => __golf.tracker().diag().engine !== 'loading', null, { timeout: 90000 });
  let d = await moving(p, 'first start, with body tracking');
  ok(/fps/.test(await p.textContent('#setup-diag')), `the camera details line shows: "${(await p.textContent('#setup-diag')).slice(0, 90)}"`);
  // close and open again (the old frame clock used to skip every frame after this)
  await p.evaluate(async () => { const t = __golf.tracker(); t.stop(); await t.start(null); });
  await moving(p, 'closed and opened again');
  await p.click('#btn-cam-restart'); await p.waitForTimeout(800);
  await moving(p, 'Restart camera button');
  // switching camera (the fake device list has one; switching to it by id goes through the same path)
  await p.evaluate(async () => { const cams = (await navigator.mediaDevices.enumerateDevices()).filter(x => x.kind === 'videoinput'); const t = __golf.tracker(); await t.start(cams[0] && cams[0].deviceId); });
  await moving(p, 'camera switched');
  // tracking that throws every frame: the picture must keep going and the problem shows in the line
  await p.evaluate(() => { window.__trackerTest.detect = () => { throw new Error('test failure'); }; });
  await moving(p, 'body tracking throwing on every frame');
  ok(/test failure|Tracking/.test(await p.evaluate(() => __golf.tracker().diag().error)), 'the tracking problem is noted in the camera details');
  // very slow tracking (half a second a frame)
  await p.evaluate(() => { window.__trackerTest.detect = (lm, v, ts) => { const t0 = performance.now(); while (performance.now() - t0 < 500) { } return lm.detectForVideo(v, ts); }; });
  d = await moving(p, 'very slow body tracking', 4000);
  await p.evaluate(() => { window.__trackerTest.detect = null; });
  // the camera stopped from outside (another app took it), then the page hidden and shown again
  await p.evaluate(() => { document.getElementById('video').srcObject.getVideoTracks()[0].stop(); document.getElementById('video').srcObject.getVideoTracks()[0].dispatchEvent(new Event('ended')); });
  await p.waitForTimeout(2000);
  await moving(p, 'camera stopped from outside, then got back');
  await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { document.getElementById('video').pause(); Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(1200);
  await moving(p, 'page sent to the background and back');
  // a page that stalls for a second and a half (a slow first tracking frame on a phone): the video keeps playing on its own
  const vt0 = await p.evaluate(() => { const v = document.getElementById('video'), a = v.currentTime; const t = performance.now(); while (performance.now() - t < 1500) { } return [a, v.currentTime]; });
  await p.waitForTimeout(300);
  const vt1 = await p.evaluate(() => document.getElementById('video').currentTime);
  ok(vt1 > vt0[0] + 1, `the video keeps playing through a stalled page (${vt0[0].toFixed(1)} s to ${vt1.toFixed(1)} s)`);
  ok(/build \d{4}\.\d{4}|build dev/.test(await p.textContent('#setup-diag')), 'the details line starts with the build number');
  ok(!/Old files/.test(await p.textContent('#build-no')), 'the page and its scripts are from the same build');
  ok(!p.errs.length, 'no page errors' + (p.errs.length ? ': ' + p.errs.slice(0, 3).join(' | ') : ''));
  await p.context().close();

  p = await page({ stuck: true }); await openSetup(p);
  await p.waitForTimeout(1500); await moving(p, 'iPhone-like frame callback (same time every frame)');
  await p.waitForFunction(() => __golf.tracker().diag().engine !== 'loading', null, { timeout: 90000 });
  d = await moving(p, 'iPhone-like frame callback, with body tracking');
  ok(d.fps >= 1 && d.detMs > 0 && !d.error, `body tracking runs with the iPhone-like frame callback (${d.fps} fps, ${d.detMs} ms a frame on this slow test machine)`);
  await p.context().close();

  p = await page({ deadRvfc: true }); await openSetup(p);
  await p.waitForTimeout(2000); d = await moving(p, 'frame callbacks never come');
  ok(d.loop === 'screen refresh', `it fell back to the screen refresh (${d.loop})`);
  await p.context().close();

  p = await page({ deny: true }); await openSetup(p); await p.waitForTimeout(1500);
  const msg = await p.textContent('#setup-msg');
  ok(/blocked/i.test(msg) && /Restart camera/.test(msg), `camera refused: a plain message ("${msg.slice(0, 80)}...")`);
  ok(await p.isVisible('#btn-cam-restart'), 'the Restart camera button is there');
  await p.context().close();
  await b.close();
  console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})();
