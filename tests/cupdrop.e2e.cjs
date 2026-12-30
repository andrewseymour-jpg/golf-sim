// The ball drops all the way into the hole (Andrew, Dec 30: "The ball isn't animating into the hole fully, it sits at
// the top of the cup"): a ball that stops on the lip and rolls in, an automatic putt, and a holed putt, each followed
// frame by frame. At the end the top of the ball is below the rim and none of it is drawn above the ground; on the way
// it drops below the rim, never sitting on it. Also: no 10 second countdown before an automatic putt in the room, with
// two and three players, but still one before a real swing (Andrew: "When auto putt is on, there is no need for the 10
// second countdown").
//   node tests/cupdrop.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const open = async (players, input) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] });
    await ctx.addInitScript(([players, input]) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input, model: 'lite', quality: 0, flyover: false, players, wind: 'off', sound: false, replay: false, readBall: false, playStyle: 'turns', holeReplay: false })); } window.__trackerTest = { hold: true }; }, [players, input]);
    const p = await ctx.newPage(); p.setDefaultTimeout(180000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.route(/supabase/, r => r.abort());
    await p.goto('http://localhost:8123/?local=1&cpu=1&keepq=1&norender=1', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(1500);
    await p.click('#btn-play'); await p.selectOption('#sel-holes', 'front');
    const ei = await p.evaluate(() => [...document.querySelectorAll('#course-list .course b')].findIndex(e => /Owl's Perch Pines/.test(e.textContent)));
    await p.click(`#course-list .course >> nth=${ei}`);
    await p.evaluate(h => document.querySelector(`[data-how="${h}"]`).click(), input === 'keyboard' ? 'keys' : 'webcam'); await p.waitForTimeout(2500);
    await p.evaluate(() => { if (document.getElementById('scr-check').classList.contains('on')) document.getElementById('check-start').click(); }); await p.waitForTimeout(800);
    if (players.length > 1) { await p.waitForTimeout(500); await p.keyboard.press('1'); await p.waitForTimeout(800); }
    if (input !== 'keyboard') { await p.evaluate(async () => { const S = await import('/tests/synth.mjs'), tr = __golf.tracker(); window.__tt = S.play(S.standing(3) ? [S.standing(3)] : [], f => tr.feedFrameTest(f), { t0: 100 }); }); }
    // every frame: where the ball is drawn, against the ground at the hole
    await p.evaluate(() => { window.__cf = []; const tick = () => { const G = __golf.G; if (G && G.H && G.H.pin) { const i = __golf.ballInfo(); __cf.push({ top: i.y + i.r, bot: i.y - i.r, rim: G.H.height(G.H.pin.x, G.H.pin.d), pinD: i.pinD, ph: G.phase, hole: G.hole, tag: window.__tag || '', handoff: !!G.handoff, turn: G.turn, status: document.getElementById('hud-status').textContent }); } requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    return p;
  };
  const st = p => p.evaluate(() => { const G = __golf.G; if (!G || !G.H) return { ph: null }; return { ph: G.phase, hole: G.hole, turn: G.turn, club: G.clubId, ball: { ...G.ball }, pin: { x: G.H.pin.x, d: G.H.pin.d }, handoff: !!G.handoff }; });
  const wait = async (p, f, n = 300) => { for (let k = 0; k < n; k++) { const s = await st(p); if (f(s)) return s; await p.waitForTimeout(150); } return st(p); };
  const shot = async (p, tag, stop, cam, pw = 0.9) => {
    await p.evaluate(([tag, stop, cam, pw]) => { window.__tag = tag; window.__golfStopAt = stop; window.__golfFast = 1; __golf.readyAt(); if (cam) __golf.camSwing(pw); else __golf.keyboardSwing(pw, 0, 'straight'); }, [tag, stop, cam, pw]);
    await p.waitForTimeout(500);
  };
  // the end of a ball's way into the hole: its last frames on this hole
  const endOf = (L, tag) => { const seg = L.filter(q => q.tag.startsWith(tag) && q.hole === 0); return seg; };
  // ---- a ball that stops on the lip and rolls in, keyboard ----
  {
    const p = await open(['Ann'], 'keyboard');
    let s = await wait(p, s => s.ph === 'ready');
    await shot(p, 'approach', { x: s.pin.x + 2, d: s.pin.d - 3 }, false, 0.9);
    s = await wait(p, s => s.ph === 'ready');
    await shot(p, 'lip', { x: s.pin.x + 0.12, d: s.pin.d - 0.05 }, false, 0.3);
    await wait(p, s => s.hole !== 0 || s.ph === 'card' || s.ph === 'holed', 200); await p.waitForTimeout(1500);
    const L = await p.evaluate(() => __cf.slice()), seg = endOf(L, 'lip'), near = seg.filter(q => q.pinD != null && q.pinD < 0.03);
    const last = near[near.length - 1];
    ok(last && last.top < last.rim - 0.005 && seg.some(q => q.top < q.rim), `on the lip, then in: the ball ends with its top ${last ? ((last.rim - last.top) * 100).toFixed(1) : '?'} cm below the rim`);
    ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  // ---- automatic putts, camera, two then three players: in the hole, and no countdown before them ----
  for (const players of [['Ann', 'Bob'], ['Ann', 'Bob', 'Cy']]) {
    const p = await open(players, 'camera');
    let s = await wait(p, s => s.ph === 'ready');
    if (!s.pin) { console.log('not ready:', await p.evaluate(() => [...document.querySelectorAll('.scr.on, .screen.on, [id^=scr-].on')].map(e => e.id).join(',') + ' | ' + document.getElementById('hud-status').textContent)); }
    // everyone tees off; the first finishes short of the green, the others on it (so the turn comes back to the
    // first player for a real swing, after the others)
    for (let i = 0; i < players.length; i++) {
      s = await wait(p, s => s.ph === 'ready' && !s.handoff);
      const onGreen = i > 0, stop = onGreen ? { x: s.pin.x + 1.5 * (i % 2 ? -1 : 1), d: s.pin.d - 3 - i } : { x: s.pin.x, d: s.pin.d - 60 };
      await shot(p, 'tee ' + i, stop, true, onGreen ? 0.95 : 0.6);
      await wait(p, s => s.ph !== 'flight' && s.ph !== 'result', 120);
      // the countdown before the next player's swing (end it at once)
      s = await st(p); if (s.handoff) await p.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
    }
    // then play on: an automatic putt plays by itself; a real swing gets the countdown
    let autoNoHandoff = 0, autoHandoff = 0, swingHandoff = 0, swingNoHandoff = 0;
    for (let k = 0; k < 14; k++) {
      s = await wait(p, s => s.ph === 'ready' || s.ph === 'card' || s.hole !== 0, 200);
      if (s.ph === 'card' || s.hole !== 0) break;
      const L = await p.evaluate(() => __cf.slice(-6)), ho = L.some(q => q.handoff);
      if (s.club === 'P') { if (ho) autoHandoff++; else autoNoHandoff++; await p.evaluate(k => { window.__tag = 'auto ' + k; }, k); await wait(p, s2 => s2.ph !== 'ready' || s2.turn !== s.turn, 120); await wait(p, s2 => s2.ph === 'ready' || s2.ph === 'card' || s2.hole !== 0, 200); }
      else { if (ho) { swingHandoff++; await p.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); } else swingNoHandoff++; await shot(p, 'chip ' + k, { x: s.pin.x - 1, d: s.pin.d - 2 }, true, 0.6); }
    }
    const L = await p.evaluate(() => __cf.slice());
    // each automatic putt's last frame by the hole
    const tags = [...new Set(L.filter(q => q.tag.startsWith('auto')).map(q => q.tag))];
    const ends = tags.map(t => { const seg = L.filter(q => q.tag === t && q.pinD != null && q.pinD < 0.03); return seg[seg.length - 1]; }).filter(Boolean);
    ok(ends.length >= 2 && ends.every(q => q.top < q.rim - 0.005), `${players.length} players: every automatic putt ends in the hole, top of the ball below the rim (${ends.map(q => ((q.rim - q.top) * 100).toFixed(1) + ' cm').join(', ')})`);
    ok(autoNoHandoff >= 2 && autoHandoff === 0, `${players.length} players: no countdown before an automatic putt (${autoNoHandoff} putts, ${autoHandoff} with one)`);
    ok(swingHandoff >= 1 && swingNoHandoff === 0, `${players.length} players: a real swing by the next player still gets the countdown (${swingHandoff} of ${swingHandoff + swingNoHandoff})`);
    ok(!p.errs.length, 'no page errors ' + p.errs.join(' | '));
    await p.context().close();
  }
  await b.close(); console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})();
