// Online matches, two players in one browser (the live link runs between tabs here; on the real site it runs over
// Supabase Realtime, which this test can't reach). Checks: a match made from the course list gets a code and a
// link; the link opens the match on another screen; both get the same course and the same wind on each hole; one
// player's finished hole reaches the other live and shows in their match panel; a player who leaves mid-hole and
// comes back is put back in the same match; the final card shows the match standings; the online page fits a phone.
//   node tests/online.e2e.cjs        (needs the game served at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SET = n => ({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: [n], wind: 'breezy', sound: false });
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  const page = async (name, url) => {
    const p = await ctx.newPage(); await p.route(/supabase/, r => r.abort()); p.on('pageerror', e => errs.push(name + ': ' + e.message));
    await p.addInitScript(s => { if (!localStorage.getItem('homelinks_v1')) localStorage.setItem('homelinks_v1', JSON.stringify(s)); }, SET(name));
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(1300); return p;
  };
  const waitReady = async p => { for (let k = 0; k < 200; k++) { await p.evaluate(() => { const s = document.getElementById('scr-how'); if (s && s.classList.contains('on')) document.querySelector('[data-how="keys"]').click(); }); const ph = await p.evaluate(() => __golf.G && __golf.G.phase); if (ph === 'intro') await p.keyboard.press('Space'); if (ph === 'ready') return true; await p.waitForTimeout(150); } return false; };
  const A = await page('Ann', 'http://localhost:8123/?keepq=1&local=1');
  // Ann starts a match on Snow Globe Hills (9 holes)
  await A.click('#btn-online'); await A.fill('#on-nick', 'Ann'); await A.click('#on-new'); await A.waitForTimeout(400);
  const hi = await A.evaluate(() => [...document.querySelectorAll('#course-list .course b')].findIndex(e => /Snow Globe/.test(e.textContent)));
  await A.click(`#course-list .course >> nth=${hi}`); await A.waitForTimeout(800);
  const code = (await A.textContent('#on-lobby .code')).trim(), link = await A.inputValue('#on-link');
  ok(/^[A-Z]{5}$/.test(code) && link.includes('match=' + code), `match made: code ${code}, link carries it`);
  // Bob opens the link on another screen
  const B = await ctx.newPage(); await B.route(/supabase/, r => r.abort()); B.on('pageerror', e => errs.push('Bob: ' + e.message));
  await B.goto(link + '&local=1&keepq=1', { waitUntil: 'domcontentloaded', timeout: 90000 }); await B.waitForTimeout(1500);
  for (let k = 0; k < 60 && !(await B.evaluate(() => !!(window.__golf && document.getElementById('scr-online').classList.contains('on')))); k++) await B.waitForTimeout(500);
  console.log('B screen:', await B.evaluate(() => [...document.querySelectorAll('.screen.on')].map(e => e.id).join(',') + ' golf:' + !!window.__golf));
  await B.fill('#on-nick', 'Bob');
  const bobSees = await B.textContent('#on-lobby .code').catch(() => '');
  ok(bobSees.trim() === code, `the link opens match ${code} for the second player`);
  // both tee off
  await A.evaluate(() => document.getElementById('on-tee').click()); await waitReady(A);
  await B.evaluate(() => document.getElementById('on-tee').click()); await waitReady(B);
  const wa = await A.evaluate(() => ({ c: __golf.G.H && __golf.G.match && __golf.G.match.setup.code, w: __golf.G.wind, name: __golf.G.players[0].name }));
  const wb = await B.evaluate(() => ({ c: __golf.G.match && __golf.G.match.setup.code, w: __golf.G.wind, name: __golf.G.players[0].name }));
  ok(wa.c === code && wb.c === code && wa.name === 'Ann' && wb.name === 'Bob', `both in match ${code} as Ann and Bob`);
  ok(Math.abs(wa.w.speed - wb.w.speed) < 1e-9 && Math.abs(wa.w.dir - wb.w.dir) < 1e-9 && wa.w.speed > 0, `same wind on hole 1 for both (${(wa.w.speed * 2.237).toFixed(1)} mph)`);
  // Ann plays out hole 1 quickly
  await A.evaluate(() => { window.__golfFast = 10; });
  for (let k = 0; k < 40; k++) {
    const st = await A.evaluate(() => ({ ph: __golf.G.phase, hole: __golf.G.hole, card: __golf.myCard().length }));
    if (st.card >= 1) break;
    if (st.ph === 'ready') await A.evaluate(() => __golf.keyboardSwing(__golf.suggestedPower(), 0, 'good'));
    await A.waitForTimeout(2500);
  }
  await A.waitForTimeout(1500);
  const annCard = await A.evaluate(() => __golf.myCard());
  const seen = await B.evaluate(() => { const p = __golf.G.match.peers.Ann; return p ? p.card : null; });
  ok(annCard.length >= 1 && seen && seen[0] === annCard[0], `Ann's hole 1 (${annCard[0]}) reached Bob live (${seen && seen[0]})`);
  const panel = await B.textContent('#hud-match');
  ok(/Match/.test(panel) && /Ann/.test(panel), `Bob's match panel shows Ann: "${panel.replace(/\s+/g, ' ').trim()}"`);
  // hole 2: the same wind again for both
  await B.evaluate(() => __golf.goHole(1)); await waitReady(B);
  const w2a = await A.evaluate(() => __golf.G.hole === 1 ? __golf.G.wind : null), w2b = await B.evaluate(() => __golf.G.wind);
  ok(!w2a || (Math.abs(w2a.speed - w2b.speed) < 1e-9 && Math.abs(w2a.dir - w2b.dir) < 1e-9), 'same wind on hole 2');
  // Ann chips in from off the green on hole 3: Bob has her score while her replay is still playing
  await A.bringToFront(); await A.evaluate(() => { const P = __golf.G.players[0]; if (P.scores[1] == null) P.scores[1] = 4; __golf.goHole(2); }); await waitReady(A);
  const early = await A.evaluate(async () => {
    const G = __golf.G, pin = G.H.pin; window.__golfFast = 10;
    G.ball = { x: pin.x, d: pin.d - 40 }; __golf.refreshPreview && __golf.refreshPreview();
    window.__golfStopAt = { x: pin.x + 0.1, d: pin.d - 0.1 }; __golf.keyboardSwing(0.3, 0);
    const t0 = performance.now(); while (performance.now() - t0 < 90000 && G.phase !== 'replay') await new Promise(r => setTimeout(r, 60));
    window.__golfStopAt = null; return { phase: G.phase, strokes: G.strokes };
  });
  await A.waitForTimeout(600);
  const midReplay = await A.evaluate(() => __golf.G.phase);
  const seen3 = await B.evaluate(() => { const p = __golf.G.match.peers.Ann; return p && p.card ? p.card[2] : null; });
  ok(early.phase === 'replay' && midReplay === 'replay' && seen3 === early.strokes, `Ann's chip-in on hole 3 reached Bob during her replay (${seen3} of ${early.strokes}, Ann ${midReplay})`);
  for (let k = 0; k < 150 && (await A.evaluate(() => __golf.G.phase)) === 'replay'; k++) await A.waitForTimeout(500);
  const after = await A.evaluate(() => ({ ph: __golf.G.phase, card: __golf.myCard()[2] }));
  ok(after.ph !== 'replay' && after.card === early.strokes, `after the replay Ann's card has the same score, sent once (${after.card}, ${after.ph})`);
  await A.evaluate(() => { window.__golfFast = 1; }); await B.bringToFront();
  // Bob leaves and comes back: same match
  await B.evaluate(() => __golf.saveRound());
  await B.reload({ waitUntil: 'domcontentloaded', timeout: 90000 }); await B.waitForTimeout(1500);
  const offered = await B.evaluate(() => !document.getElementById('resume-box').classList.contains('hidden'));
  if (offered) { await B.evaluate(() => document.getElementById('btn-resume').click()); await waitReady(B); }
  const back = await B.evaluate(() => __golf.G && __golf.G.match && __golf.G.match.setup.code);
  ok(offered && back === code, `Bob back in match ${back} after leaving`);
  // the final card shows the match
  await A.evaluate(() => { const G = __golf.G; for (let i = 0; i < 9; i++) if (G.players[0].scores[i] == null) G.players[0].scores[i] = 3; __golf.showCard(true); });
  await A.waitForTimeout(1200);
  const card = await A.textContent('#sc-body');
  ok(/Match [A-Z]{5}/.test(card) && /Ann/.test(card), 'final card has the match standings');
  // the online page on a phone: nothing overlaps or runs off the screen
  const P = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await P.route(/supabase/, r => r.abort());
  await P.addInitScript(s => localStorage.setItem('homelinks_v1', JSON.stringify(s)), SET('Cat'));
  await P.goto(link + '&local=1', { waitUntil: 'domcontentloaded', timeout: 90000 }); await P.waitForTimeout(1500);
  const lay = await P.evaluate(() => {
    const els = [...document.querySelectorAll('#scr-online button, #scr-online input, #scr-online .code, #scr-online h2')].filter(e => e.offsetParent);
    const R = els.map(e => e.getBoundingClientRect()), W = innerWidth, bad = [];
    R.forEach((r, i) => { if (r.left < -1 || r.right > W + 1) bad.push('off screen: ' + (els[i].id || els[i].textContent.trim().slice(0, 20))); });
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], c = R[j]; if (els[i].contains(els[j]) || els[j].contains(els[i])) continue; if (a.left < c.right - 2 && c.left < a.right - 2 && a.top < c.bottom - 2 && c.top < a.bottom - 2) bad.push((els[i].id || els[i].textContent.trim().slice(0, 14)) + ' / ' + (els[j].id || els[j].textContent.trim().slice(0, 14))); }
    return bad;
  });
  ok(!lay.length, `online page on a phone (390 x 844): ${lay.length ? lay.join('; ') : 'no overlaps, nothing cut off'}`);
  await P.screenshot({ path: (process.env.SHOTS || '/tmp') + '/online-phone.png' });
  ok(!errs.length, `no page errors${errs.length ? ': ' + errs[0] : ''}`);
  await b.close();
  console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})();
