// Layout check: nothing on screen sits on top of anything else, nothing is cut off, text is readable and
// touch targets are big enough, in every state of the game, at phone, laptop and projector sizes, and after
// resizing or turning the phone with a panel open.
// Run with the game served on :8123 (python3 -m http.server 8123) and Playwright installed:
//   node tests/layout.e2e.cjs            (CHROME=/path/to/chrome to choose the browser)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
const URL = process.env.GAME_URL || 'http://localhost:8123/';
const SIZES = [
  { name: 'iPhone portrait', w: 390, h: 844, touch: true },
  { name: 'iPhone landscape', w: 844, h: 390, touch: true },
  { name: 'small laptop', w: 1280, h: 720 },
  { name: 'large laptop', w: 1536, h: 864 },
  { name: 'projector 1080p', w: 1920, h: 1080 }
];
// what counts as a thing on screen
const PARTS = ['#hud > *:not(#hud-callout):not(#hud-scrim)', '#hud .hud-quick > *', '#hud-touch button', '.pop', '#club-pick', '.overlay.on .panel, .overlay:not(.hidden) > .panel', '.screen.on > .panel', '#toast'];

async function check(page, label, touch) {
  return page.evaluate(([PARTS, label, touch]) => {
    const out = [];
    const st = document.createElement('style'); st.textContent = '* { pointer-events: auto !important; }'; document.head.appendChild(st);
    const vis = el => { if (!el.isConnected) return false; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false; for (let p = el.parentElement; p; p = p.parentElement) { const c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.05) return false; } const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
    const els = [...new Set(PARTS.flatMap(s => [...document.querySelectorAll(s)]))].filter(vis).filter(el => !(el.id === 'hud-callout' || el.classList.contains('hud-br') && !el.querySelector('canvas')));
    const name = el => el.id ? '#' + el.id : (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : el.tagName.toLowerCase()) + (el.textContent ? ` "${el.textContent.trim().slice(0, 18)}"` : '');
    const W = innerWidth, H = innerHeight;
    const modal = [...document.querySelectorAll('.overlay, .screen.on')].filter(vis);
    for (const el of els) {
      const r = el.getBoundingClientRect();
      // cut off by the edge of the screen (a scrolling panel may run past it)
      if ((r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) && !el.closest('.screen.on .panel, .overlay .panel')) out.push(`${label}: ${name(el)} runs off the screen`);
      // covered: sample points inside it and see what is on top
      const pts = []; for (const fx of [0.15, 0.5, 0.85]) for (const fy of [0.2, 0.5, 0.8]) pts.push([r.left + r.width * fx, r.top + r.height * fy]);
      const hits = new Map();
      for (const [x, y] of pts) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const top = document.elementFromPoint(x, y); if (!top || el.contains(top) || top.contains(el)) continue;
        // behind a full-screen panel or a dimmed screen is fine: that panel is on top of everything
        const cover = top.closest('.overlay:not(.hidden), .screen.on, #hud-scrim'); if (cover && !cover.contains(el) && (top === cover || top.closest('.overlay, .screen') === cover || cover.id === 'hud-scrim')) continue;
        const other = els.find(o => o !== el && (o === top || o.contains(top)) && !o.contains(el) && !el.contains(o));
        if (other) hits.set(other, (hits.get(other) || 0) + 1);
      }
      for (const [o, n] of hits) { const key = [name(el), name(o)].sort().join(' and '); out.push(`${label}: ${key} overlap`); }
    }
    // text cut short and text too small; touch targets too small
    for (const el of els) for (const t of [el, ...el.querySelectorAll('*')]) {
      if (!vis(t)) continue;
      const cs = getComputedStyle(t), own = [...t.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (own && parseFloat(cs.fontSize) < 11 && !t.closest('#hud-keys')) out.push(`${label}: text too small in ${name(t)} (${cs.fontSize})`);
      if (own && (cs.overflow === 'hidden' || cs.textOverflow === 'ellipsis' || cs.whiteSpace === 'nowrap') && t.scrollWidth > t.clientWidth + 2 && !/-webkit-box/.test(cs.display) && !t.closest('.how')) out.push(`${label}: text cut short in ${name(t)}`);
      if (touch && (t.tagName === 'BUTTON' || t.tagName === 'SELECT') && !t.closest('.screen:not(.on)')) { const b = t.getBoundingClientRect(); if (b.width < 36 || b.height < 36) out.push(`${label}: small touch target ${name(t)} ${Math.round(b.width)}x${Math.round(b.height)}`); }
    }
    st.remove();
    return [...new Set(out)];
  }, [PARTS, label, touch]);
}

async function toReady(page, course = 0, hole = 0) {
  await page.evaluate(([c, i]) => { __golf.startRound(__golf.COURSES[c], 'all'); __golf.goHole(i); }, [course, hole]);
  for (let k = 0; k < 100; k++) { await page.waitForTimeout(250); const ph = await page.evaluate(() => __golf.G.phase); if (ph === 'intro') await page.keyboard.press('Space'); if (ph === 'ready') break; }
  await page.waitForTimeout(400);
}
const STATES = [
  ['menu', async p => { }],
  ['course list', async p => { await p.click('#btn-play'); }],
  ['practice', async p => { await p.click('#btn-practice'); }],
  ['range games', async p => { await p.click('#btn-practice'); await p.click('#btn-range'); }],
  ['practice games', async p => { await p.click('#btn-practice'); await p.click('#btn-games'); }],
  ['glass field', async p => { await p.evaluate(() => __golf.startRound('practice', 'all', 'glass', { seed: 1000 })); for (let k = 0; k < 100; k++) { await p.waitForTimeout(250); if (await p.evaluate(() => __golf.G.phase) === 'ready') break; } await p.waitForTimeout(400); }],
  ['how will you be playing', async p => { await p.evaluate(() => __golf.playVia(() => { }, 'Eagle Crest · front 9')); }],
  ['who is playing', async p => { await p.evaluate(() => { __golf.S.profiles = { Andrew: {}, Sam: {}, 'Grandpa Joe': {} }; __golf.S.players = ['Andrew', 'Sam']; __golf.playVia(() => { }, 'Eagle Crest'); }); }],
  ['phone link', async p => { await p.evaluate(() => __golf.openPair()); }],
  ['camera check', async p => { await p.evaluate(() => __golf.openCheck()); await p.waitForTimeout(600); }],
  ['player setup', async p => { await p.evaluate(() => __golf.openPlayers()); }],
  ['player edit', async p => { await p.evaluate(() => __golf.openPlayers('Player 1')); }],
  ['settings', async p => { await p.evaluate(() => document.getElementById('btn-settings').click()); }],
  ['ready to hit', async p => { await toReady(p); }],
  ['club list', async p => { await toReady(p); await p.evaluate(() => (document.getElementById(document.getElementById('t-club') && getComputedStyle(document.getElementById('hud-touch')).display !== 'none' && !document.getElementById('hud-touch').classList.contains('hidden') ? 't-club' : 'hud-club')).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); }],
  ['free look', async p => { await toReady(p); await p.evaluate(() => __golf.view.look.start && __golf.view.look.start()); await p.evaluate(() => { const v = document.getElementById('view'); v.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 400, clientY: 300, pointerId: 7 })); v.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 300, clientY: 200, pointerId: 7 })); v.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 300, clientY: 200, pointerId: 7 })); }); }],
  ['free look + club list', async p => { await toReady(p); await p.evaluate(() => { const v = document.getElementById('view'); v.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 400, clientY: 300, pointerId: 7 })); v.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 300, clientY: 200, pointerId: 7 })); v.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 300, clientY: 200, pointerId: 7 })); }); await p.waitForTimeout(300); await p.evaluate(() => document.getElementById('hud-club').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); }],
  ['sound panel', async p => { await toReady(p); await p.evaluate(() => document.getElementById('hud-sound').click()); }],
  ['putting', async p => { await toReady(p, 0, 0); await p.evaluate(() => { const G = __golf.G; G.ball = { x: G.H.pin.x + 3, d: G.H.pin.d - 6 }; G.clubId = 'P'; G.autoClub = false; }); await p.keyboard.press('ArrowLeft'); }],
  ['shot result', async p => { await toReady(p); await p.evaluate(() => { window.__golfFast = 20; __golf.keyboardSwing(1, 0); }); await p.waitForFunction(() => ['result', 'holed'].includes(__golf.G.phase) && !__golf.G.anim, null, { timeout: 60000 }).catch(async e => { throw new Error(e.message + ' (phase ' + await p.evaluate(() => __golf.G.phase + ', paused ' + __golf.G.paused + ', anim ' + !!__golf.G.anim) + ')'); }); }],
  ['real club question', async p => { await toReady(p); await p.evaluate(() => __golf.askClubBall()); }],
  ['scorecard', async p => { await toReady(p); await p.evaluate(() => __golf.showCard(false)); }],
  ['final scorecard', async p => { await toReady(p, 6, 0); await p.evaluate(() => { const G = __golf.G; for (const P of G.players) { P.scores = __golf.G.H ? G.players.map(() => 0) && [] : []; } }); await p.evaluate(() => { const G = __golf.G; const n = __golf.COURSES[6].holes.length; G.players.forEach(P => { P.scores = Array(n).fill(4); P.used = { keys: true }; }); __golf.showCard(true); }); }],
  ['phone dropped out', async p => { await toReady(p); await p.evaluate(() => document.getElementById('link-lost').classList.remove('hidden')); }],
  ['pause', async p => { await toReady(p); await p.keyboard.press('p'); }],
  ['leaderboard', async p => { await p.click('#btn-play'); await p.click('#btn-board'); }]
];

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const only = process.argv[2];
  let problems = [];
  for (const sz of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: sz.w, height: sz.h }, hasTouch: !!sz.touch, isMobile: !!sz.touch });
    await ctx.addInitScript(() => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Andrew', 'Sam'], sound: false, cloud: false })));
    await ctx.route(/supabase\.co/, r => r.abort());
    for (const [name, go] of STATES) {
      if (only && !name.includes(only)) continue;
      const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
      await page.goto(URL + '?norender=1'); await page.waitForTimeout(700);
      try { await go(page); await page.waitForTimeout(500); } catch (e) { problems.push(`${sz.name} / ${name}: could not reach this state (${e.message.split('\n')[0]})`); await page.close(); continue; }
      const found = await check(page, `${sz.name} / ${name}`, sz.touch);
      if (errs.length) found.push(`${sz.name} / ${name}: page error ${errs[0]}`);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${sz.name.replace(/\W+/g, '-')}-${name.replace(/\W+/g, '-')}.png` });
      problems.push(...found);
      await page.close();
    }
    await ctx.close();
  }
  // resizing and turning the phone with a panel open
  if (!only || only === 'resize') {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await ctx.addInitScript(() => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Andrew'], sound: false, cloud: false })));
    await ctx.route(/supabase\.co/, r => r.abort());
    const page = await ctx.newPage();
    await page.goto(URL + '?norender=1'); await page.waitForTimeout(700);
    await toReady(page);
    await page.evaluate(() => document.getElementById('hud-club').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
    for (const [w, h] of [[1280, 720], [844, 390], [390, 844], [1920, 1080], [700, 500]]) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(500);
      problems.push(...await check(page, `resized to ${w}x${h} with the club list open`, false));
    }
    await page.evaluate(() => document.getElementById('hud-sound').click());
    for (const [w, h] of [[844, 390], [390, 844]]) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(500); problems.push(...await check(page, `resized to ${w}x${h} with the sound panel open`, false)); }
    await ctx.close();
  }
  await browser.close();
  problems = [...new Set(problems)];
  for (const p of problems) console.log('FAIL ' + p);
  console.log(problems.length ? `${problems.length} layout problems` : 'layout: no overlaps, nothing cut off');
  process.exit(problems.length ? 1 : 0);
})();
