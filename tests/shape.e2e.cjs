// Keyboard shot shape from the contact bar (Andrew, Dec 28): after the power is set a line sweeps across a still bar;
// a butter middle is straight (its pale centre the perfect strike), blue sides curl, coral ends mishit. A press left of the
// middle starts the ball left and curls it back right, right of the middle the other way; the curl grows the
// further out (a continuum); the middle is straight; each with the perfect-strike jolt; a press outside them curves more with less
// power and no jolt; the middle keeps its extra distance; no shape is carried over from the old draw and fade
// buttons, which are gone in keyboard play; the zones show and are labelled for the golfer's hand.
//   node tests/shape.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const hand of ['right', 'left']) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(120000);
    const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.route(/supabase/, r => r.abort());
    await p.addInitScript(h => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['T'], wind: 'off', sound: false, hand: h, jolt: true })), hand);
    await p.goto('http://localhost:8123/?keepq=1'); await p.waitForFunction(() => window.__golf);
    await p.evaluate(() => { __golf.startRound(__golf.COURSES.find(c => c.id === 'eaglecrest'), 'all'); window.__golfLucky = 0; });
    const toReady = async () => { for (let k = 0; k < 200; k++) { const ph = await p.evaluate(() => __golf.G.phase); if (ph === 'intro') await p.evaluate(() => __golf.skip()); if (ph === 'ready') return true; await p.waitForTimeout(150); } return false; };
    await toReady();
    // the contact bar shows once the power is set, and its zones are in order
    await p.evaluate(async () => { for (let k = 0; k < 5 && __golf.M.phase !== 'power'; k++) { __golf.meterPress(); await new Promise(r => setTimeout(r, 150)); } await new Promise(r => setTimeout(r, 550)); __golf.meterPress(); });
    await p.waitForFunction(() => __golf.M.phase === 'contact', null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(200);
    const z = { cls0: await p.evaluate(() => document.getElementById('hud-meter').className), cz: await p.evaluate(() => __golf.CZ) };
    z.vis = await p.evaluate(() => getComputedStyle(document.querySelector('#hud-meter .pb-contact')).opacity);
    await p.waitForTimeout(4500); z.still = await p.evaluate(() => __golf.M.phase); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    z.off = await p.evaluate(() => __golf.M.phase); z.cls = await p.evaluate(() => document.getElementById('hud-meter').className);
    ok(/phase-contact/.test(z.cls0) && z.cz.perfect < z.cz.straight && z.cz.straight < z.cz.curl && z.cz.curl < 1, `${hand}: the contact bar shows after the power is set, zones in order (${JSON.stringify(z)})`);
    ok(z.still === 'contact' && z.off === 'off' && !/phase-contact/.test(z.cls), `${hand}: the line keeps sweeping until the press (still ${z.still} after 4.5 s), and Escape backs out`);
    ok(await p.evaluate(() => [...document.querySelectorAll('.t-bend')].every(b => getComputedStyle(b).display === 'none')), `${hand}: no draw and fade buttons in keyboard play`);
    const swing = async (off) => {
      await p.evaluate(() => { __golf.goHole(1); }); await toReady();
      return p.evaluate(async off => {
        const G = __golf.G; G.autoClub = false; G.clubId = '7i'; G.bend = 2; window.__golfFast = 8;   // (a leftover shape from the old buttons must not count)
        let bursts = 0; const vb = __golf.view.burst; __golf.view.burst = (k, ...a) => { if (k === 'perfect') bursts++; return vb(k, ...a); };
        const h = __golf.headingNow(); __golf.meterPress(); await new Promise(r => setTimeout(r, 1040)); __golf.meterPress();
        const M = __golf.M, at = __golf.contactTime(off, 1) * 1000; /* (on the way back, so the ends are as easy to reach as anywhere) */ while (performance.now() < at - 3) await new Promise(r => setTimeout(r, 2));
        __golf.meterPress(at); const grade = M.grade, power = Math.min(1.1, M.power);
        const t0 = performance.now(); while (performance.now() - t0 < 30000 && !(G.lastShot && G.lastRec)) await new Promise(r => setTimeout(r, 50));
        await new Promise(r => setTimeout(r, 300)); __golf.view.burst = vb;
        if (!G.lastRec) return { fail: [G.phase, M.phase] };
        const s = G.lastShot, P = G.lastRec.path, lat = q => (q.x - P[0].x) * Math.cos(h) + (q.z - P[0].z) * Math.sin(h);
        return { grade, power, dir: s.dir, label: s.label, side: s.curlA || 0, carry: s.carry, landLat: lat({ x: s.land.x, z: -s.land.d }), lat: [0.15, 0.4, 0.7].map(f => lat(P[Math.floor((P.length - 1) * f)])), speed: s.ballSpeed / Math.max(0.3, power), bursts, tip: document.getElementById('meter-tip').textContent };
      }, off);
    };
    const R = {}; for (const [k, off] of [['mid', 0], ['straight', 0.2], ['early', 0.55], ['late', -0.55], ['nearEarly', 0.38], ['farEarly', 0.76], ['veryEarly', 0.93], ['veryLate', -0.93]]) R[k] = await swing(off);
    console.log('      ' + JSON.stringify(R));
    ok(R.mid.grade === 'perfect' && Math.abs(R.mid.side) < 150, `${hand}: middle zone is straight (spin side ${Math.round(R.mid.side)}) despite a leftover shape`);
    ok(R.straight.grade === 'straight' && Math.abs(R.straight.side) < 150 && R.straight.bursts > 0 && R.straight.speed < R.mid.speed, `${hand}: the rest of the butter middle is straight with the jolt, without the perfect centre's extra distance`);
    ok(R.early.grade === 'shape' && R.late.grade === 'shape' && Math.sign(R.early.side) === -Math.sign(R.late.side) && Math.abs(R.early.side) > 0.3, `${hand}: right and left zones curve opposite ways (${Math.round(R.early.side)}, ${Math.round(R.late.side)})`);
    ok(Math.abs(R.farEarly.landLat) < 4 && Math.max(...R.farEarly.lat.map(Math.abs)) > 6 && R.farEarly.carry > R.mid.carry * 0.92, `${hand}: the widest curl swings well out and lands back by the line, keeping its carry (the middle has its 5% bonus) (out ${Math.max(...R.farEarly.lat.map(Math.abs)).toFixed(1)} m, lands ${R.farEarly.landLat.toFixed(1)} m off, carry ${R.farEarly.carry.toFixed(0)} vs ${R.mid.carry.toFixed(0)} m)`);
    ok(Math.abs(R.farEarly.side) > Math.abs(R.nearEarly.side) * 1.6 && R.nearEarly.grade === 'shape' && R.farEarly.grade === 'shape', `${hand}: inside a zone the curl grows the further out (${Math.round(R.nearEarly.side)} to ${Math.round(R.farEarly.side)})`);
    // a press left of the middle (late) starts left and curls back right; right of it (early) the other way
    ok(R.late.lat[0] < 0 && R.late.lat[2] > R.late.lat[0] + 1 && R.early.lat[0] > 0 && R.early.lat[2] < R.early.lat[0] - 1, `${hand}: left of the middle starts left and curls back right, right of it the reverse (${R.late.lat.map(v => v.toFixed(1))} / ${R.early.lat.map(v => v.toFixed(1))})`);
    // outside the zones: a slice past the zone that curls the ball the golfer's open way, a shank past the other
    const H = hand === 'right' ? 1 : -1, sl = hand === 'right' ? R.veryLate : R.veryEarly, sh = hand === 'right' ? R.veryEarly : R.veryLate;
    ok(sl.label === 'Slice' && sl.side * H > Math.abs(R.late.side) && sl.lat[2] * H > 6, `${hand}: past the ${hand === 'right' ? 'left' : 'right'} zone a slice, curving away to the ${hand === 'right' ? 'right' : 'left'} (${sl.label}, ${sl.lat.map(v => v.toFixed(1))})`);
    ok(sh.label === 'Shank' && sh.dir * H > 18, `${hand}: past the other zone a shank, shooting off to the ${hand === 'right' ? 'right' : 'left'} (${sh.label}, start ${sh.dir.toFixed(0)} degrees)`);
    ok(R.veryEarly.grade === 'miss' && R.veryEarly.speed < R.early.speed * 0.95 && R.veryLate.speed < R.late.speed * 0.95, `${hand}: outside the zones has less power (ball speed per unit of power set) (${Math.round(R.veryEarly.speed)} vs ${Math.round(R.early.speed)})`);
    ok(R.mid.bursts > 0 && R.early.bursts > 0 && R.late.bursts > 0 && !R.veryEarly.bursts && !R.veryLate.bursts, `${hand}: the jolt on all three zones, none outside`);
    ok(R.mid.speed >= R.early.speed * 0.99, `${hand}: the middle keeps full (or extra) distance (ball speed per unit of power)`);
    ok(!errs.length, `${hand}: no page errors ${errs.slice(0, 2).join(' | ')}`);
    await p.close();
  }
  await b.close();
  console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})();
