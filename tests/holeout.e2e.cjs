// By the hole: a ball that stops within 6 inches of the cup's edge pauses, then drops (a real hole-out, no extra
// stroke), from every side and on slopes; just outside 6 inches it stays; within the gimme distance it is a gimme
// (picked up, plus the tap-in stroke, "gimme" said, not "In!"); a hole-out from off the green plays a replay,
// which a key skips, before the score; and the callouts fit the window with no scroll bar.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await p.route(/supabase/, r => r.abort());
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['T'], wind: 'off', sound: false, gimme: 0.9 })));
  await p.goto('http://localhost:8123/?keepq=1'); await p.waitForTimeout(1200);
  const callouts = []; await p.exposeFunction('__seen', t => callouts.push(t));
  await p.evaluate(() => { const el = document.getElementById('hud-callout'); new MutationObserver(() => window.__seen(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true }); });
  // one shot: the ball sits at `from` (offset from the pin, metres), and stops at `to` (offset from the pin)
  async function shot(from, to, hole = 0) {
    callouts.length = 0;
    await p.evaluate(() => { try { __golf.quit(); } catch (e) { } }); await p.waitForTimeout(400);
    await p.evaluate(h => { __golf.startRound(__golf.COURSES[1], 'all'); __golf.goHole(h); }, hole);
    for (let k = 0; k < 120; k++) { await p.waitForTimeout(250); const ph = await p.evaluate(() => __golf.G.phase); if (ph === 'intro') await p.keyboard.press('Space'); if (ph === 'ready') break; }
    await p.waitForTimeout(300);
    return p.evaluate(async ([from, to]) => {
      const G = __golf.G, pin = G.H.pin; window.__golfFast = 3;
      if (G.strokes !== 0 || G.phase !== 'ready') return { phase: 'not ready: ' + G.phase, strokes: G.strokes };
      G.ball = { x: pin.x + from[0], d: pin.d + from[1] }; __golf.refreshPreview && __golf.refreshPreview();
      window.__golfStopAt = { x: pin.x + to[0], d: pin.d + to[1] };
      const s0 = G.strokes; __golf.keyboardSwing(0.3, 0);
      const t0 = performance.now(); let sawReplay = false, sawPause = false;
      while (performance.now() - t0 < 25000) { await new Promise(r => setTimeout(r, 60)); if (G.phase === 'replay' && G.replay) { sawReplay = true; window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x' })); } if (G.phase === 'holed' && !G.replay) break; if (G.phase === 'ready' || G.phase === 'result') break; }
      window.__golfStopAt = null;
      const phase = G.phase, strokes = G.strokes;
      // after a hole-out the score banner comes up (after the replay, if there was one)
      let banner = false; if (phase === 'holed') for (let k = 0; k < 40 && !banner; k++) { await new Promise(r => setTimeout(r, 100)); banner = !!document.querySelector('#hud-banner:not(.hidden)'); }
      const card = G.players[0].scores[G.hole];
      await new Promise(r => setTimeout(r, 4500));   // let the hole finish (its card) before the next one starts
      return { phase, strokes, added: strokes - s0, sawReplay, card, banner };
    }, [from, to]);
  }
  const R6 = 0.054 + 0.02135 + 0.1524;
  // within 6 inches, from every side: it drops, and it counts only the stroke played
  for (const [dx, dd, nm] of [[0.2, 0, 'right'], [-0.2, 0, 'left'], [0, 0.2, 'behind'], [0, -0.2, 'short'], [0.14, 0.14, 'diagonal']]) {
    const r = await shot([dx * 15 + 0.5, dd * 15 - 4], [dx, dd]);
    ok(r.phase === 'holed' && r.added === 1 && callouts.some(c => /drops|In!|Hole in one/.test(c)) && !callouts.some(c => /gimme/.test(c)), `stopped ${Math.round(Math.hypot(dx, dd) * 39.37)} in from the cup, ${nm}: it drops, one stroke (${JSON.stringify(r)}, said ${callouts.join(' / ')})`);
  }
  // just inside and just outside 6 inches of the cup's edge
  let r = await shot([0, -5], [0, -(R6 - 0.01)]);
  ok(r.phase === 'holed' && r.added === 1, `just inside 6 inches: drops (${r.phase}, +${r.added})`);
  r = await shot([0, -5], [0, -(R6 + 0.02)]);
  ok(r.phase === 'holed' && r.added === 2 && callouts.some(c => /gimme/.test(c)) && !callouts.some(c => /^In!|drops/.test(c)), `just outside 6 inches but in gimme range: a gimme, the tap-in counted (+${r.added}, said ${callouts.join(' / ')})`);
  r = await shot([0, -5], [0, -1.4]);
  ok(r.phase !== 'holed' && r.added === 1, `outside the gimme distance: no gimme, the ball stays (${r.phase}, +${r.added})`);
  // a chip from off the green that finishes in gimme range: a gimme, and the replay plays (and is skipped by a key)
  r = await shot([0, -40], [0.5, -0.4]);
  ok(r.sawReplay && r.phase === 'holed' && r.added === 2 && callouts.some(c => /gimme/.test(c)), `chip to gimme range from off the green: a gimme, plus the replay, skipped by a key (${JSON.stringify(r)})`);
  r = await shot([0, -40], [0.1, -0.1]);
  ok(r.sawReplay && r.phase === 'holed' && r.added === 1, `chip that stops on the lip from off the green: drops, replay plays (${JSON.stringify(r)})`);
  ok(r.banner && r.card === 1, `the score banner shows after the replay, and the card has the score (${r.card})`);
  // callouts fit, with no scroll bar, at several window sizes
  for (const [w, h] of [[1280, 720], [900, 600], [390, 844], [844, 390]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(300);
    for (const t of ['On the green', 'Hole in one!', 'Swallowed by quicksand!', 'Good, 3 ft gimme']) {
      const m = await p.evaluate(t => { const el = document.getElementById('hud-callout'); el.textContent = t; el.style.fontSize = ''; window.__golf && null; const ev = new Event('x'); return null; }, t);
      const box = await p.evaluate(t => { __golf.callout ? __golf.callout(t) : null; const el = document.getElementById('hud-callout'); const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return { w: r.width, sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight, ov: cs.overflow, vw: innerWidth }; }, t);
      ok(box.sw <= box.cw + 1 && box.sh <= box.ch + 1 && box.w <= box.vw && box.ov !== 'auto', `${w}x${h}: "${t}" fits (${Math.round(box.w)} of ${box.vw} px wide, no scroll)`);
    }
  }
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
  await b.close(); console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})();
