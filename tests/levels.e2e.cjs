// Run: node tests/levels.e2e.cjs (needs the game at http://localhost:8123/)
// Beginner, Intermediate and Advanced (Andrew, Dec 30): nothing changes until a level is tapped, a level sets only the
// difficulty settings (every player's shot help too), a change by hand reads as Custom, the monthly challenge keeps
// its locked settings, and the row fits on a phone, a laptop and the projector, in Settings and before a course round.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const KEYS = ['aimGuide', 'wind', 'gimme', 'greens', 'firm', 'putting', 'puttingSet', 'nearGreen', 'sound', 'quality', 'stanceSens', 'view', 'weather', 'units'];
const SIZES = [['phone', 390, 664, true], ['laptop', 1366, 768, false], ['projector', 1920, 1080, false]];
(async () => {
  const b = await chromium.launch({ executablePath: '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const fresh = { device: 'solo', input: 'stick', quality: 0, flyover: false, players: ['Ann', 'Sam'], sound: false, profiles: { Ann: { name: 'Ann', assist: 'medium' }, Sam: { name: 'Sam', assist: 'medium' } } };
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const p = await ctx.newPage(); await p.route(/supabase/, r => r.abort());
  await p.addInitScript(s => { if (!localStorage.getItem('lv_once')) { localStorage.setItem('homelinks_v1', JSON.stringify(s)); localStorage.setItem('lv_once', '1'); } }, fresh);
  await p.goto('http://localhost:8123/?keepq=1'); await p.waitForFunction(() => window.__golf); await p.waitForTimeout(600);
  const snap = () => p.evaluate(K => { const S = __golf.S; const o = {}; for (const k of K) o[k] = S[k]; o.assist = Object.fromEntries(Object.entries(S.profiles).map(([n, q]) => [n, q.assist])); return o; }, KEYS);
  const s0 = await snap();
  ok(await p.evaluate(() => __golf.levelNow()) === 'intermediate', `a device on the defaults reads as Intermediate (${await p.evaluate(() => __golf.levelNow())})`);
  await p.evaluate(() => __golf.openSettings('play')); await p.waitForTimeout(300);
  ok(JSON.stringify(await snap()) === JSON.stringify(s0), 'opening Settings changes nothing');
  ok(await p.evaluate(() => { const b = document.querySelector('#set-level [data-level="intermediate"]'); return !!b && b.classList.contains('on'); }), 'the Intermediate button shows as on');
  const L = await p.evaluate(() => __golf.LEVELS);
  for (const lv of ['beginner', 'advanced', 'intermediate']) {
    await p.click(`#set-level [data-level="${lv}"]`); await p.waitForTimeout(200);
    const s = await snap();
    const want = L[lv], wrong = Object.entries(want).filter(([k, v]) => k === 'assist' ? !Object.values(s.assist).every(a => a === v) : k === 'putting' ? s.putting !== v || !s.puttingSet : String(s[k]) !== String(v));
    ok(!wrong.length, `${lv}: sets ${Object.keys(want).join(', ')} for both players${wrong.length ? ' (wrong: ' + wrong.map(w => w[0]).join(', ') + ')' : ''}`);
    const kept = ['sound', 'quality', 'stanceSens', 'view', 'weather', 'units'].filter(k => s[k] !== s0[k]);
    ok(!kept.length, `${lv}: leaves sound, graphics, stance, view, weather and units alone${kept.length ? ' (changed ' + kept + ')' : ''}`);
    const r = await p.evaluate(() => ({ now: __golf.levelNow(), says: document.querySelector('#set-level .level-chips').getAttribute('aria-label') }));
    ok(r.now === lv && r.says.startsWith(lv[0].toUpperCase()), `${lv}: reads as ${r.now}, line "${r.says.slice(0, 70)}…"`);
  }
  // a change by hand: Custom
  await p.evaluate(() => __golf.openSettings('course')); await p.waitForTimeout(200);
  await p.click('[data-k="wind"][data-v="breezy"]'); await p.waitForTimeout(200);
  let r = await p.evaluate(() => ({ now: __golf.levelNow(), on: !!document.querySelector('#set-level .custom.on'), says: document.querySelector('#set-level .level-chips').getAttribute('aria-label') }));
  ok(r.now === 'custom' && r.on && /Custom/.test(r.says), `changing the wind by hand reads as Custom ("${r.says.slice(0, 60)}")`);
  // one player's own shot help changed: Custom too
  await p.click('#set-level [data-level="beginner"]'); await p.evaluate(() => { __golf.S.profiles.Sam.assist = 'low'; });
  ok(await p.evaluate(() => __golf.levelNow()) === 'custom', 'one player on different shot help reads as Custom');
  await p.click('#set-level [data-level="beginner"]');
  // the monthly challenge keeps its own settings on Beginner
  await p.evaluate(() => { document.getElementById('settings-pop') && null; __golf.challengeNow && __golf.challengeNow(); }); await p.waitForTimeout(1500);
  await p.evaluate(() => { const h = document.querySelector('[data-how="keys"]'); if (h && document.getElementById('scr-how').classList.contains('on')) h.click(); }); await p.waitForTimeout(2500);
  r = await p.evaluate(() => ({ ch: !!(__golf.G && __golf.G.challenge), wind: __golf.settingFor('wind'), greens: __golf.settingFor('greens'), firm: __golf.settingFor('firm'), gimme: __golf.settingFor('gimme'), howLevel: document.getElementById('how-level').innerHTML.length }));
  ok(r.ch && r.wind === 'light' && r.greens === 'medium' && r.firm === 'normal' && r.gimme === 0.9, `the monthly challenge on Beginner still plays light wind, medium greens, normal fairways, 3 ft gimmes (${JSON.stringify(r)})`);
  ok(r.howLevel === 0, 'the challenge start shows no level choice');
  await ctx.close();
  // the rows fit: Settings and the course start screen, phone, laptop, projector
  for (const [name, w, h, phone] of SIZES) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1 });
    const q = await c.newPage(); await q.route(/supabase/, r => r.abort());
    await q.addInitScript(s => localStorage.setItem('homelinks_v1', JSON.stringify(s)), fresh);
    await q.goto('http://localhost:8123/?keepq=1'); await q.waitForFunction(() => window.__golf); await q.waitForTimeout(600);
    const fit = sel => q.evaluate(sel => {
      const row = document.querySelector(sel); if (!row || !row.offsetParent) return { missing: true };
      const rr = row.getBoundingClientRect(), bs = [...row.querySelectorAll('button')].map(e => e.getBoundingClientRect()).filter(a => a.width > 0);
      const over = bs.some((a, i) => bs.some((c, j) => j > i && a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1));
      const out = bs.some(a => a.right > innerWidth + 1 || a.left < -1) || rr.right > innerWidth + 1;
      const cut = bs.some(a => { const e = document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2); return a.top >= 0 && a.bottom <= innerHeight && e && !e.closest(sel); });
      return { over, out, cut, h: Math.round(rr.height) };
    }, sel);
    await q.evaluate(() => __golf.openSettings('play')); await q.waitForTimeout(400);
    let f = await fit('#set-level');
    ok(!f.missing && !f.over && !f.out && !f.cut, `${name}: the level row in Settings fits (${JSON.stringify(f)})`);
    await q.screenshot({ path: `/tmp/gl/lv/settings-${name}.png` });
    await q.evaluate(() => { document.querySelector('#scr-settings .back, .screen.on .back') && document.querySelector('.screen.on .back').click(); }); await q.waitForTimeout(300);
    await q.evaluate(() => __golf.show ? __golf.show('scr-menu') : null);
    await q.click('#btn-play'); await q.waitForTimeout(600);
    await q.evaluate(() => document.querySelector('#course-list .course').click()); await q.waitForTimeout(600);
    f = await fit('#how-lv');
    ok(!f.missing && !f.over && !f.out && !f.cut, `${name}: the level row before a course round fits (${JSON.stringify(f)})`);
    await q.screenshot({ path: `/tmp/gl/lv/how-${name}.png` });
    // tapping a level there sets it and redraws
    await q.click('#how-lv [data-level="advanced"]'); await q.waitForTimeout(200);
    ok(await q.evaluate(() => __golf.levelNow() === 'advanced' && !!document.querySelector('#how-lv [data-level="advanced"].on')), `${name}: tapping Advanced there sets it`);
    await q.screenshot({ path: `/tmp/gl/lv/how-adv-${name}.png` });
    await c.close();
  }
  await b.close(); console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})();
