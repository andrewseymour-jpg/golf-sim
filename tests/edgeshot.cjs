// close pictures of surface edges on a hole: fairway edge, green and fringe, a bunker lip, the dogleg corner from above
// usage: node edgeshot.cjs C I prefix [port]
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const [C, I, pre, port] = [+process.argv[2], +process.argv[3], process.argv[4] || 'e', process.argv[5] || '8123'];
  const b = await chromium.launch({ executablePath: '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }); await p.route(/supabase/, r => r.abort());
  await p.addInitScript(() => { localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 1, flyover: false, players: ['A'], wind: 'off', sound: false })); });
  await p.goto(`http://localhost:${port}/?keepq=1`); await p.waitForTimeout(1200);
  await p.evaluate(([C, I]) => { __golf.startRound(__golf.COURSES[C], 'all'); __golf.goHole(I); }, [C, I]);
  for (let k = 0; k < 200; k++) { await p.waitForTimeout(400); const ph = await p.evaluate(() => __golf.G.phase); if (ph === 'intro') await p.keyboard.press('Space'); if (ph === 'ready') break; }
  await p.evaluate(() => { const hud = document.querySelectorAll('.hud, #hud, .hud-tl, .hud-tr, .hud-br, .hud-bl, #hud-touch, .minimap'); hud.forEach(e => e.style.visibility = 'hidden'); });
  const cams = await p.evaluate(() => {
    const H = __golf.G.H, L = H.line, out = [];
    const at = s => { let acc = 0; for (let i = 0; i < L.length - 1; i++) { const [ax, ad] = L[i], [bx, bd] = L[i + 1], l = Math.hypot(bx - ax, bd - ad); if (acc + l >= s || i === L.length - 2) { const u = Math.min(1, (s - acc) / l); return { x: ax + (bx - ax) * u, d: ad + (bd - ad) * u, hx: (bx - ax) / l, hd: (bd - ad) / l }; } acc += l; } };
    const y = (x, d) => H.height(x, d);
    // fairway edge at 45% of the hole, right side
    { const a = at(H.total * 0.45); let off = 0; for (; off < 60; off += 0.25) { if (H.surface(a.x + a.hd * off, a.d - a.hx * off) !== 'fairway') break; }
      const ex = a.x + a.hd * off, ed = a.d - a.hx * off;
      out.push([ex + a.hd * 7 - a.hx * 6, ed - a.hx * 7 - a.hd * 6, 2.2, ex + a.hx * 10, ed + a.hd * 10, 0, 'fairway']); }
    // green and fringe
    if (H.green) { const g = H.green, r = Math.max(g.rx, g.rd); out.push([g.x + r + 9, g.d - 6, 2.4, g.x + r * 0.4, g.d + 2, 0, 'green']); }
    // a bunker lip
    const bk = (H.bunkers || [])[0]; if (bk) { const bx = bk.x, bd = bk.d, r = Math.max(bk.rx || 4, bk.rd || 4); out.push([bx + r + 6, bd - r - 4, 1.8, bx, bd, 0, 'bunker']); }
    const pd = (H.ponds || []).find(w => !w.quick && !w.ice); if (pd) out.push([pd.x + pd.rx + 7, pd.d - pd.rd * 0.5 - 5, 2.5, pd.x + pd.rx * 0.6, pd.d, 0, 'pond']);
    // the sharpest turn, from above
    let best = null; for (let i = 1; i < L.length - 1; i++) { const a1 = Math.atan2(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]), a2 = Math.atan2(L[i + 1][0] - L[i][0], L[i + 1][1] - L[i][1]); const t = Math.abs(a2 - a1); if (!best || t > best.t) best = { t, x: L[i][0], d: L[i][1] }; }
    if (best) out.push([best.x - 18, best.d - 30, 38, best.x, best.d, 0, 'dogleg']);
    // keep heights relative to tee ground as camshot does
    const g0 = y(0, 0); return out.map(c => [c[0], c[1], y(c[0], c[1]) - g0 + c[2], c[3], c[4], y(c[3], c[4]) - g0 + c[5], c[6]]);
  });
  for (const [x, d, up, tx, td, tup, nm] of cams) {
    await p.evaluate(([x, d, up, tx, td, tup]) => { const H = __golf.G.H, g = H.height(0, 0); window.__camOverride = { x, y: g + up, z: -d, tx, ty: g + tup, tz: -td }; }, [x, d, up, tx, td, tup]);
    await p.waitForTimeout(700); await p.screenshot({ path: `/home/user/tests/gallery/${pre}-${nm}.png`, timeout: 180000 });
  }
  console.log(JSON.stringify(cams.map(c => c[6])));
  await b.close();
})();
