// Every ball in the picture is one size (Andrew, Dec 30, the third time: "golf balls are STILL weird and different
// sizes ... With 2 balls on the green, one is massive, the other tiny"). Four players taking turns in the room, with
// ghosts on the hole too: every frame from the tee shots through the approaches and the putts, on a big screen and a
// phone, the others' balls are drawn at exactly the player's ball size, the putting size whenever a putt is set up,
// and the finder glow never shows near the green.
//   node tests/balls.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [w, h, name] of process.env.ONE ? [[1920, 1080, 'big screen']] : [[1920, 1080, 'big screen'], [390, 844, 'phone']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(() => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Ann', 'Bob', 'Cy', 'Dee'], wind: 'off', sound: false, autoPutt: false, playStyle: 'turns' })));
    const p = await ctx.newPage(); p.setDefaultTimeout(180000); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/supabase/, r => r.abort());
    await p.goto('http://localhost:8123/?local=1&keepq=1&norender=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf); await p.waitForTimeout(1200);
    // the course and turn based play, as a player picks them
    await p.click('#btn-play'); await p.selectOption('#sel-holes', 'front');
    const ei = await p.evaluate(() => [...document.querySelectorAll('#course-list .course b')].findIndex(e => /Owl's Perch Pines/.test(e.textContent)));
    await p.click(`#course-list .course >> nth=${ei}`);
    await p.evaluate(() => document.querySelector('[data-how="keys"]').click()); await p.waitForTimeout(1500);
    await p.evaluate(() => { if (document.getElementById('scr-check').classList.contains('on')) document.getElementById('check-start').click(); }); await p.waitForTimeout(600);
    await p.keyboard.press('1');
    const st = () => p.evaluate(() => { const G = __golf.G; return { ph: G.phase, turn: G.turn, style: G.style, hole: G.hole, ball: { ...G.ball }, pin: { x: G.H.pin.x, d: G.H.pin.d }, club: G.clubId }; });
    const ready = async () => { for (let k = 0; k < 300; k++) { const s = await st(); if (s.ph === 'ready' || s.ph === 'card') return s; await p.waitForTimeout(150); } return st(); };
    let s = await ready();
    ok(s.style === 'turns', `four players taking turns (${s.style})`);
    // ghosts on the hole too: two on the green, one short of it
    await p.evaluate(([x, d]) => __golf.view.setGhosts([{ x: x + 2, d: d - 1, name: 'Gus', n: 3, color: '#e8b83a' }, { x: x - 1.5, d: d + 1, name: 'Fay', n: 2, color: '#7b3fa0' }, { x: x + 4, d: d - 40, name: 'Eli', n: 2, color: '#2f8a5a' }]), [s.pin.x, s.pin.d]);
    // every frame: the player's ball, the others, the glow and where the camera is
    await p.evaluate(() => { window.__bf = []; const tick = () => { const G = __golf.G; if (G) { const i = __golf.ballInfo(); __bf.push({ t: performance.now(), r: i.r, world: i.world, minPx: i.minPx, othersPx: i.othersPx, px: i.px, others: i.others, glow: i.glow, pinD: i.pinD, ph: G.phase, club: G.clubId, tag: window.__tag || '' }); } requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    const shot = async (tag, stop, pw) => {
      await p.evaluate(([tag, stop]) => { window.__tag = tag; window.__golfStopAt = stop; window.__golfFast = 1; }, [tag, stop]);
      await p.waitForTimeout(1800);
      await p.evaluate(([tag, pw]) => { window.__tag = tag + ':shot'; __golf.readyAt(); __golf.keyboardSwing(pw, 0, 'straight'); }, [tag, pw]);
      await p.waitForTimeout(400); s = await ready();
    };
    const P = s.pin;
    // tee shots: Ann short of the green, Bob and Cy on it, Dee well back
    await shot('tee Ann', { x: P.x + 3, d: P.d - 30 }, 0.95);
    await shot('tee Bob', { x: P.x - 2, d: P.d - 4 }, 0.95);
    await shot('tee Cy', { x: P.x + 1, d: P.d + 3 }, 0.95);
    await shot('tee Dee', { x: P.x - 6, d: P.d - 90 }, 0.8);
    // then the farthest plays: Dee's approach, Ann's chip, then putts
    for (let k = 0; k < 6; k++) {
      s = await st(); if (s.ph === 'card' || s.hole !== 0) break;
      const d = Math.hypot(s.ball.x - P.x, s.ball.d - P.d);
      if (d > 20) await shot('approach ' + k, { x: P.x + 0.8 * (k % 2 ? 1 : -1), d: P.d - 5 }, 0.8);
      else if (s.club === 'P') await shot('putt ' + k, { x: P.x + 0.3, d: P.d - 0.8 }, 0.5);
      else await shot('chip ' + k, { x: P.x - 0.5, d: P.d - 2.5 }, 0.5);
    }
    const L = await p.evaluate(() => __bf.slice());
    const withOthers = L.filter(q => q.others && q.others.length >= 2);
    // (Dec 30: one world size for every ball; a far ball, the player's or another's, is only held at about 5.5 px across)
    const same = (r, px, q) => Math.abs(r / q.world - 1) < 1e-6 || px < q.minPx + 0.1;
    const bad = withOthers.filter(q => q.others.some((r, i) => !same(r, q.othersPx[i], q)) || !same(q.r, q.px, q));
    ok(withOthers.length > 100 && !bad.length, `${name}: every frame, every ball is the one world size (${withOthers.length} frames with 2 to ${Math.max(...withOthers.map(q => q.others.length))} others; ${bad.length} off${bad[0] ? ', e.g. ' + bad[0].tag + ' ' + bad[0].r.toFixed(3) + ' vs ' + bad[0].others.map(r => r.toFixed(3)).join(' ') : ''})`);
    const putts = L.filter(q => q.club === 'P' && /putt/.test(q.tag) && q.others && q.others.length);
    const small = putts.length ? Math.min(...putts.map(q => q.r)) : 0;
    ok(putts.length > 20 && small > 0.025 && small < 0.0285 && putts.slice(Math.floor(putts.length / 2)).every(q => q.others.every((r, i) => Math.abs(r - small) < 1e-4 || q.othersPx[i] < q.minPx + 0.1)), `${name}: on a putt every ball on the green is the putting size, ${(small * 1000).toFixed(1)} mm (1.25 times real)`);
    const glowNear = L.filter(q => q.pinD != null && q.pinD < 40 && q.glow > 0.05);
    ok(!glowNear.length, `${name}: no finder glow on or near the green (${glowNear.length} frames)`);
    ok(!errs.length, `${name}: no page errors ${errs.slice(0, 2).join(' | ')}`);
    await ctx.close();
  }
  await b.close(); console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})();
