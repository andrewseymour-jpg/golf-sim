// The ball's drawn size (Dec 30, Andrew: "It's huge, then it's small. When putting, it started huge and shrunk as it
// approached the cup ... it needs to be uniform, visible and done right"). Follows the ball every frame through a
// drive, an approach, a long putt, a short putt and a tap-in, on a big screen and a phone, and fails on any sudden
// change in its size on screen (away from a camera cut) or any change in its size while a putt is set up or rolling.
// Also: the hole is drawn at the size that catches the ball, in a round and in December's challenge.
//   node tests/ballsize.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  for (const [w, h, name] of (process.env.PXONLY ? [[1920, 1080, 'big screen']] : process.env.PHONE ? [[390, 844, 'phone']] : process.env.ONE ? [[1920, 1080, 'big screen']] : [[1920, 1080, 'big screen'], [390, 844, 'phone']])) {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(); p.setDefaultTimeout(180000); p.on('pageerror', e => errs.push(e.message));
    await p.route(/supabase/, r => r.abort());
    await p.addInitScript(() => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Ann'], sound: false, nick: 'Ann', autoPutt: false })));
    await p.goto('http://localhost:8123/?keepq=1&local=1&norender=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf);
    await p.evaluate(() => __golf.startRound(0, 'all'));
    const ready = async () => { for (let k = 0; k < 600; k++) { await p.waitForTimeout(100); if (await p.evaluate(() => __golf.G && __golf.G.phase === 'ready' && !__golf.G.anim)) return true; } return false; };
    await ready();
    // every frame: the drawn size, where the camera is, and what the game is doing
    await p.evaluate(() => { window.__bl = []; const tick = () => { const G = __golf.G; if (G) { const i = __golf.ballInfo(); __bl.push({ t: performance.now(), ...i, phase: G.phase, club: G.clubId, anim: !!G.anim, putt: !!(G.anim && G.anim.shot && G.anim.shot.putt), hole: G.hole, tag: window.__tag || '' }); } requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    const shot = async (tag, stop, putter) => {
      await p.evaluate(([tag, stop]) => { window.__tag = tag; window.__golfStopAt = stop; window.__golfFast = 1; }, [tag, stop]);
      await p.waitForTimeout(2700);   // the view settles (and a putt's set up stays still)
      await p.evaluate(([tag, putter]) => { window.__tag = tag + ':shot'; __golf.readyAt(); __golf.keyboardSwing(putter ? 0.5 : 0.95, 0, 'straight'); }, [tag, putter]);
      await p.waitForTimeout(400); await ready(); await p.evaluate(tag => { window.__tag = tag + ':after'; }, tag);
    };
    const pin = await p.evaluate(() => ({ x: __golf.G.H.pin.x, d: __golf.G.H.pin.d }));
    if (!process.env.PXONLY) {
    await shot('drive', { x: pin.x * 0.6, d: pin.d - 120 });
    await shot('approach', { x: pin.x + 1.5, d: pin.d - 7 });
    await shot('long putt', { x: pin.x + 0.3, d: pin.d - 1.4 }, true);
    await shot('short putt', { x: pin.x + 0.05, d: pin.d - 0.2 }, true);   // 0.2 m: it rolls in (a tap-in)
    for (let k = 0; k < 80; k++) { await p.waitForTimeout(100); if (await p.evaluate(() => __golf.G.hole > 0 || __golf.G.phase === 'holed')) break; }
    await p.waitForTimeout(1200);
    const L = await p.evaluate(() => __bl.slice());
    if (process.env.DUMP) require('fs').writeFileSync(process.env.DUMP + '-' + w + '.json', JSON.stringify(L));
    // on screen: the ball's height as a share of the picture's
    const scr = q => q.r / Math.max(1e-6, q.dist * q.tanH);
    let worst = { k: 0 }, cuts = 0;
    for (let i = 1; i < L.length; i++) {
      const a = L[i - 1], c = L[i];
      if (c.hole !== a.hole) continue;
      const moved = Math.hypot(c.cam.x - a.cam.x, c.cam.y - a.cam.y, c.cam.z - a.cam.z);
      if (moved > 2.5) { cuts++; continue; }   // the camera cut to another view
      // a sudden change in the ball's size on screen, beyond what the camera's distance and zoom explain: a ball
      // flying away or coming closer, or a view zooming in or out, changes it on screen as it should; a jump in the
      // size it is drawn at is a pop (per 1/30 s: a slow test browser draws fewer frames, so each one moves further)
      const ks = Math.abs(scr(c) / scr(a) - 1), kd = Math.abs(c.dist / a.dist - 1), kz = Math.abs(c.tanH / a.tanH - 1);
      const sudden = Math.max(0, ks - kd - kz - 0.005) / Math.max(1, (c.t - a.t) / 33);
      if (sudden > worst.k) worst = { k: sudden, at: c.tag, phase: c.phase, r0: a.r, r1: c.r };
    }
    ok(worst.k < 0.06, `${name}: no sudden change in the ball's size (largest ${(worst.k * 100).toFixed(1)}% in one frame${worst.at ? ', ' + worst.at : ''}; ${L.length} frames, ${cuts} camera cuts)`);
    // putting: one size from the set-up (after the view settles) to the drop
    for (const tag of ['long putt', 'short putt']) {
      const t0 = L.find(z => z.tag === tag).t, hole = L.find(z => z.tag === tag).hole, seg = [];
      for (const q of L) { if (q.hole !== hole || q.t < t0 + 2300 || !(q.tag === tag || q.tag === tag + ':shot')) continue; if (q.phase !== 'ready' && !q.anim) break; seg.push(q); }
      const rs = seg.map(q => q.r), lo = Math.min(...rs), hi = Math.max(...rs);
      ok(seg.length > 20 && hi / lo - 1 < 0.005, `${name}, ${tag}: the ball keeps one size from set-up to the end (${(lo * 1000).toFixed(1)} to ${(hi * 1000).toFixed(1)} mm, ${seg.length} frames)`);
    }
    const last = L[L.length - 1];
    ok(Math.abs(last.cups[0] - last.cupK) < 1e-6 && last.cupK === 1.25, `${name}: the hole is drawn at the size that catches the ball (${last.cupK} times a real hole)`);
    const drive = L.filter(q => q.tag === 'drive:shot');
    // (Dec 30: one world size, so a far ball is small, held at about 5.5 px across at least; the blue tracer shows the flight)
    const hpx = name === 'phone' ? 844 : 1080, minPx = Math.min(...drive.map(q => scr(q) * hpx));
    ok(drive.length && minPx > 4.5, `${name}: the ball stays visible in flight (at least ${minPx.toFixed(1)} px across)`);
    }   // (PXONLY: the putts below only)
    // putts of 6, 18 and 40 feet: the ball's width on screen, in pixels, from the strike to the drop
    for (const ft of [6, 18, 40]) {
      // a hole and a line to the pin that are all green for this length
      let spot = null;
      for (let hi = 0; hi < 18 && !spot; hi++) {
        await p.evaluate(hi => { __golf.G.strokes = 0; __golf.goHole(hi); }, hi); await ready();
        spot = await p.evaluate(ft => { const H = __golf.G.H, pin = H.pin, L = ft * 0.3048;
          for (let k = 0; k < 24; k++) { const a = Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 12, x = pin.x + Math.sin(a) * L, d = pin.d + Math.cos(a) * L;
            let all = true; for (let j = 0; j <= 20; j++) { const u = j / 20; if (H.surface(pin.x + (x - pin.x) * u, pin.d + (d - pin.d) * u) !== 'green') { all = false; break; } }
            if (all) return { x, d }; } return null; }, ft);
      }
      await p.evaluate(sp => { const G = __golf.G; G.ball = { x: sp.x, d: sp.d }; __golf.readyAt(); __golf.view.snapCamera(); }, spot);
      await p.waitForTimeout(2000);
      await p.evaluate(() => { const pin = __golf.G.H.pin; window.__tag = 'px'; const b = __golf.G.ball, L = Math.hypot(b.x - pin.x, b.d - pin.d); window.__golfStopAt = { x: pin.x + (b.x - pin.x) * 0.15 / L, d: pin.d + (b.d - pin.d) * 0.15 / L, real: true }; window.__golfFast = 1; __bl.length = 0; __golf.readyAt(); __golf.keyboardSwing(0.5, 0, 'straight'); });
      await p.waitForTimeout(400); await ready();
      const F = await p.evaluate(() => __bl.filter(q => q.putt && q.anim && q.pinD > 0.12));
      const px = F.map(q => 2 * q.r / (2 * q.dist * q.tanH) * h);
      const lo = Math.min(...px), hi = Math.max(...px), minPx = h >= 1000 ? 12 : 9;
      ok(F.length > 10 && hi / lo <= 1.25 && lo >= minPx, `${name}, ${ft} ft putt: the ball is ${lo.toFixed(1)} to ${hi.toFixed(1)} pixels wide from the strike to the hole (at most 25% apart, at least ${minPx}; ${F.length} frames)`);
    }
    await p.close();
  }
  // December's challenge: a real hole, and the ball at its real size for putts
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); p.setDefaultTimeout(120000);
  await p.route(/supabase/, r => r.abort());
  await p.addInitScript(() => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Ann'], sound: false, nick: 'Ann' })));
  await p.goto('http://localhost:8123/?keepq=1&local=1&norender=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf);
  await p.evaluate(() => __golf.challengeNow());
  for (let k = 0; k < 300; k++) { await p.waitForTimeout(200); if (await p.evaluate(() => __golf.G && __golf.G.phase === 'ready')) break; }
  const ch = await p.evaluate(() => ({ env: __golf.G.env.cupScale, view: __golf.ballInfo().cupK }));
  ok(ch.env === 1 && ch.view === 1, `December's challenge keeps a real hole (${JSON.stringify(ch)})`);
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
