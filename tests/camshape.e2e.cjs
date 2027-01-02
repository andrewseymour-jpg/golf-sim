// A shape picked for a camera swing (draw or fade, by hand spot, key or button) now bends the shot: the same made-up
// swing at Fade 100%, straight and Draw 100% lands in three different places, the ball starting out one side and
// curling back toward the line, for a right- and a left-handed golfer; spin picked takes effect too. The aim ribbon
// bends with the shape. December's challenge plays without them.
//   node tests/shape.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  for (const hand of ['right', 'left']) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
    await ctx.addInitScript(h => {
      localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'camera', model: 'lite', quality: 0, flyover: false, players: ['Ann'], wind: 'off', sound: false, replay: false, putting: 'swing', readBall: false, stanceAim: false, hand: h }));
      window.__trackerTest = { hold: true };
    }, hand);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/supabase/, r => r.abort());
    await p.goto('http://localhost:8123/?local=1&cpu=1&keepq=1&norender=1', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(1500);
    await p.evaluate(async () => { window.__S = await import('/tests/synth.mjs'); });
    const feed = expr => p.evaluate(e => { const S = window.__S, tr = __golf.tracker(); window.__tt = S.play(eval(e), f => tr.feedFrameTest(f), { t0: window.__tt || 100 }); }, expr);
    const ph = () => p.evaluate(() => __golf.G.phase);
    await p.click('#btn-play'); await p.selectOption('#sel-holes', 'front');
    const ei = await p.evaluate(() => [...document.querySelectorAll('#course-list .course b')].findIndex(e => /Owl's Perch Pines/.test(e.textContent)));
    await p.click(`#course-list .course >> nth=${ei}`);
    await p.evaluate(() => document.querySelector('[data-how="webcam"]').click()); await p.waitForTimeout(2500);
    await p.evaluate(() => { if (document.getElementById('scr-check').classList.contains('on')) document.getElementById('check-start').click(); }); await p.waitForTimeout(1500);
    // on the range, so no tree or slope gets in the way of comparing the shots; the player's scale fixed (no
    // learning from these swings), so each made-up swing hits the same
    await p.evaluate(() => { __golf.startRound('range', 'all'); const P = __golf.S.profiles.Ann; P.autoCal = false; });
    await feed('[S.standing(3)]');
    for (let k = 0; k < 120 && (await ph()) !== 'ready'; k++) await p.waitForTimeout(500);
    await p.evaluate(() => { window.__golfFast = 8; });
    // one shot from the tee with this shape: where it lands across the line (+ = right of the aim, on screen) and how
    // far out it went the other way first
    const shotWith = async (bend, spin = 0) => {
      for (let k = 0; k < 40; k++) { if (await ph() === 'ready') break; await p.waitForTimeout(300); }
      await p.evaluate(({ bend, spin }) => { const G = __golf.G; G.ball = { x: 0, d: 0 }; G.strokes = 0; G.clubId = '7i'; G.autoClub = false; G.aim = 0; G.bend = bend; G.spin = spin; G.lastLand = null; G.lastFlight = null; __golf.readyAt(); __golf.G.bend = bend; __golf.G.spin = spin; __golf.readyAt(); }, { bend, spin });
      const pre = await p.evaluate(() => ({ h: __golf.headingNow() }));
      await feed('[S.standing(0.6)].concat(S.swingSeq({ speed: 1.0 }))');
      for (let k = 0; k < 120; k++) { if (await p.evaluate(() => !!__golf.G.lastLand)) break; await p.waitForTimeout(400); }
      for (let k = 0; k < 40; k++) { if (await ph() === 'ready') break; await p.waitForTimeout(300); }
      return p.evaluate(h => { const L = __golf.lastLand, sh = __golf.G.lastShot || {}; if (!L) return null; const fx = Math.sin(h), fz = Math.cos(h);
        const R0 = __golf.G.lastRec, E = R0 && R0.path && R0.path[R0.path.length - 1], rest = E ? E.x * fx + (-E.z) * fz : null;
        const along = L.x * fx + (-L.z) * fz, across = L.x * fz - (-L.z) * fx; return { along, across, rest, label: sh.label, back: sh.back }; }, pre.h);
    };
    const fade = await shotWith(1), straight = await shotWith(0), draw = await shotWith(-1);
    const yd = v => (v / 0.9144).toFixed(1);
    ok(fade && straight && draw, `${hand}: three shots landed`);
    if (fade && straight && draw) {
      // + bend starts it left and curls it back right on screen
      const sep = (fade.across - draw.across) / 0.9144;
      // (the made-up swing itself curves a good deal, so the picked shapes are measured against it)
      const dF = (fade.across - straight.across) / 0.9144, dD = (draw.across - straight.across) / 0.9144;
      ok(Math.abs(dF) > 3 && Math.abs(dD) > 3 && Math.sign(dF) !== Math.sign(dD), `${hand}: fade and draw each move the shot, opposite ways (fade ${dF.toFixed(1)}, draw ${dD.toFixed(1)} yards from the same swing straight)`);
    }
    // the curl itself, from the flight: the tracer of the last shot
    const curlOf = async bend => { await shotWith(bend); return p.evaluate(() => { const pts = __golf.lastPath || []; if (pts.length < 30) return null; const a = pts[0], q = pts[24], L = pts[pts.length - 1];
      const hx = q.x - a.x, hz = q.z - a.z, n = Math.hypot(hx, hz); const ux = hx / n, uz = hz / n; let mx = 0; for (const t of pts) { const c = (t.x - a.x) * uz - (t.z - a.z) * ux; if (Math.abs(c) > Math.abs(mx)) mx = c; } return mx; }); };
    const cF = await curlOf(1), c0 = await curlOf(0), cD = await curlOf(-1);
    ok(cF != null && cD != null && Math.abs(cF) > 8 * 0.9144 && Math.abs(cD) > 8 * 0.9144 && Math.abs(c0) < 3, `${hand}: a full 7 iron bends away from its start line (fade ${cF != null ? yd(Math.abs(cF)) : '?'}, draw ${cD != null ? yd(Math.abs(cD)) : '?'}, straight ${c0 != null ? yd(Math.abs(c0)) : '?'} yards)`);
    ok(cF != null && cD != null && Math.sign(cF) !== Math.sign(cD), `${hand}: fade and draw bend opposite ways`);
    // spin picked: back spin stops it sooner than none
    if (hand === 'right') {
      const s0 = await p.evaluate(() => 0);
      const noSpin = await shotWith(0, 0), back = await shotWith(0, 1);
      ok(noSpin && back && back.rest < noSpin.rest - 0.5, `back spin picked stops the ball sooner (${noSpin ? yd(noSpin.rest) : '?'} to ${back ? yd(back.rest) : '?'} yards)`);
      // the white arch's ground line bends with the shape (the blue line is a short one for direction since Jan 1)
      const rb = await p.evaluate(() => { const G = __golf.G; G.ball = { x: 0, d: 0 }; G.clubId = '7i'; G.bend = 0.5; __golf.placeForShot(); const a = __golf.fullPts(); G.bend = 0; __golf.placeForShot(); const s = __golf.fullPts(); return { a, s }; });
      const mid = rb.a.length >> 1;
      ok(rb.a.length > 10 && Math.hypot(rb.a[mid].x - rb.s[mid].x, rb.a[mid].z - rb.s[mid].z) > 1, `the shot's line bends at Fade 50% (${rb.a.length ? Math.hypot(rb.a[mid].x - rb.s[mid].x, rb.a[mid].z - rb.s[mid].z).toFixed(1) : '?'} m at its middle)`);
      ok(rb.a[mid].x < rb.s[mid].x === (await p.evaluate(() => Math.cos(__golf.headingNow()) > 0)), 'a fade starts out to the left on screen');
    }
    ok(!errs.length, `${hand}: no page errors` + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
    await ctx.close();
  }
  await b.close(); console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})();
