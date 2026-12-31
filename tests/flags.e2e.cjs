// Flag stealing: same room (claim, steal, the closest keeps it, most flags wins) and online between two tabs (the
// same flags; a friend's claim lands when you've watched their shot; both screens agree on who holds each flag).
//   node tests/flags.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
  const ctx = await b.newContext({ viewport: { width: 900, height: 560 } });
  const errs = [];
  const open = async (nick, players) => {
    const p = await ctx.newPage(); p.setDefaultTimeout(120000); p.on('pageerror', e => errs.push(nick + ': ' + e.message));
    await p.route(/supabase/, r => r.abort());
    await p.addInitScript(([n, pl]) => { localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: pl, sound: false, nick: n })); }, [nick, players]);
    await p.goto('http://localhost:8123/?keepq=1&local=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf, null, { timeout: 60000 }); await p.waitForTimeout(1300);   // (a tab saves its settings up to a second after it loads; two tabs share them)
    return p;
  };
  const ready = async p => { for (let k = 0; k < 400; k++) { await p.waitForTimeout(120); const ph = await p.evaluate(() => __golf.G && __golf.G.phase); if (ph === 'ready' || ph === 'card') return ph; } return null; };
  const shootAt = async (p, f, off) => {
    await p.bringToFront();
    await p.evaluate(([f, off]) => { const G = __golf.G, fl = G.game.flags[f]; window.__golfStopAt = off == null ? null : { x: fl.x + off, d: fl.d }; window.__golfFast = 4; G.clubId = 'PW'; __golf.readyAt(); __golf.keyboardSwing(0.5, 0, 'straight'); }, [f, off]);
    for (let k = 0; k < 400; k++) { await p.waitForTimeout(100); if (await p.evaluate(() => !__golf.G.anim && __golf.G.phase !== 'flight')) break; }
    const line = await p.evaluate(() => __golf.G.lastShot.gameLine); await ready(p); return line;
  };
  // ---- same room
  const S = await open('Ann', ['Ann', 'Bo']);
  await S.evaluate(() => __golf.startRound('field', 'all', 'flags', { seed: 1000 })); await ready(S);
  const n = await S.evaluate(() => __golf.G.game.flags.length);
  ok(n === 8, `eight flags (${n})`);
  ok(await S.evaluate(() => !__golf.G.preview), 'the aim shows direction only');
  const l1 = await shootAt(S, 3, 3), l2 = await shootAt(S, 3, 1), l3 = await shootAt(S, 3, 2), l4 = await shootAt(S, 5, 1);
  ok(/Claimed/.test(l1) && /Stole/.test(l2) && /closer/.test(l3), `claim, steal, and a farther ball doesn't take it back (${l1} / ${l2} / ${l3})`);
  const st = await S.evaluate(() => { const g = __golf.G.game; const h = []; for (const c of g.claims) h.push(c.who + c.f); return { hud: document.getElementById('hud-sub').textContent, claims: h }; });
  ok(/Bo: 2 flags/.test(st.hud) && /Ann: 0 flags/.test(st.hud), `the standings: ${st.hud}`);
  // the rest of the balls, missing everything, then the card
  for (let k = 0; k < 10; k++) { if ((await S.evaluate(() => __golf.G.phase)) === 'card' || await S.evaluate(() => !document.getElementById('scorecard').classList.contains('hidden'))) break; await shootAt(S, 0, 40); }
  const card = await S.evaluate(() => document.getElementById('sc-body').textContent);
  ok(/Flag stealing: results/i.test(card) && /Bo wins/.test(card), 'the results card: Bo wins on flags');
  await S.close();
  // ---- online
  const A = await open('Ann', ['Player 1']), B = await open('Bo', ['Player 1']);
  const code = 'FLAGS';
  for (const p of [A, B]) { await p.bringToFront(); await p.evaluate(c => __golf.startRound('field', 'all', 'flags', { online: { code: c, nick: __golf.S.nick }, seed: __golf.pgSeed(c) }), code); await ready(p); }
  ok(await A.evaluate(() => JSON.stringify(__golf.G.game.flags)) === await B.evaluate(() => JSON.stringify(__golf.G.game.flags)), 'both get the same flags from the code');
  await shootAt(A, 2, 3);
  await B.bringToFront(); await B.evaluate(() => { window.__golfFast = 4; });
  let ph = null; for (let k = 0; k < 80; k++) { await B.waitForTimeout(150); ph = await B.evaluate(() => __golf.G.phase); if (ph === 'watch') break; }
  const mid = await B.evaluate(() => JSON.stringify(__golf.pgState()));
  for (let k = 0; k < 120; k++) { await B.waitForTimeout(150); if (await B.evaluate(() => __golf.G.phase === 'ready')) break; }
  const afterB = await B.evaluate(() => document.getElementById('hud-sub').textContent);
  ok(ph === 'watch' && /Ann: 1 flag/.test(afterB), `Bo watches Ann's shot, then sees her flag (${afterB})`);
  const lb = await shootAt(B, 2, 1);
  ok(/Stole the .* from Ann/.test(lb), `Bo steals it: ${lb}`);
  await A.bringToFront(); await A.evaluate(() => { window.__golfFast = 4; });
  for (let k = 0; k < 200; k++) { await A.waitForTimeout(150); const s = await A.evaluate(() => ({ ph: __golf.G.phase, w: __golf.pgState().watching })); if (s.ph === 'ready' && !s.w && k > 10) break; }
  const ha = await A.evaluate(() => { const g = __golf.G.game; return g.claims.map(c => c.who + ':' + c.f + ':' + c.d).sort().join(','); }), hb = await B.evaluate(() => { const g = __golf.G.game; return g.claims.map(c => c.who + ':' + c.f + ':' + c.d).sort().join(','); });
  const hudA = await A.evaluate(() => document.getElementById('hud-sub').textContent);
  ok(ha === hb && /Bo: 1 flag/.test(hudA), `after watching, Ann's screen agrees: Bo holds it (${hudA})`);
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
