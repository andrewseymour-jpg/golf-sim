// Golf poker: the cards painted on the field, a card for every ball (the next lower one if it's already held), the
// hand and its points, turns in the room, Not a swing giving the card back, the results card, the weekly post, and
// online between two tabs (the same field from the code, watching a friend's shot).
//   node tests/poker.e2e.cjs   (needs the game at http://localhost:8123/)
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
    await p.goto('http://localhost:8123/?keepq=1&local=1&norender=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf, null, { timeout: 60000 }); await p.waitForTimeout(1300);   // (a tab saves its settings up to a second after it loads; two tabs share them)
    return p;
  };
  const ready = async p => { for (let k = 0; k < 400; k++) { await p.waitForTimeout(120); const ph = await p.evaluate(() => __golf.G && __golf.G.phase); if (ph === 'ready' || ph === 'card') return ph; } return null; };
  // a ball that comes down in the middle of a card (lane 0 to 3, row 0 = 2 to 12 = ace) of the current player's field
  const hit = async (p, lane, row, cam) => {
    await p.bringToFront();
    await p.evaluate(([lane, row, cam]) => {
      const G = __golf.G, st = G.game.state[G.turn], c = __golf.POKER.cellOf(lane, row, st.drv), a = (c.a0 + c.a1) / 2 * Math.PI / 180, r = (c.r0 + c.r1) / 2;
      window.__golfLandAt = { x: Math.sin(a) * r, d: Math.cos(a) * r }; window.__golfStopAt = { x: Math.sin(a) * r, d: Math.cos(a) * r + 3 }; window.__golfFast = 4;
      __golf.readyAt(); if (cam) __golf.camSwing(0.9); else __golf.keyboardSwing(0.5, 0, 'straight');
    }, [lane, row, cam]);
    for (let k = 0; k < 400; k++) { await p.waitForTimeout(100); if (await p.evaluate(() => !__golf.G.anim && __golf.G.phase !== 'flight')) break; }
    const line = await p.evaluate(() => __golf.G.lastShot.gameLine); await ready(p); return line;
  };
  // ---- same room
  const S = await open('Ann', ['Ann', 'Bo']);
  await S.evaluate(() => __golf.startRound('field', 'all', 'poker', { seed: 1000 })); await ready(S);
  const f = await S.evaluate(() => ({ drv: __golf.G.game.state[0].drv, club: __golf.G.clubId, guide: !__golf.G.preview }));
  ok(f.drv > 150 && f.drv < 260 && f.club === 'D', `the field is set from Ann's driver carry (${f.drv} m), driver in hand`);
  ok(f.guide, 'the aim shows direction only');
  const a1 = await hit(S, 1, 11);            // Ann: K hearts
  const b1 = await hit(S, 1, 11);            // Bo: K hearts too (his own deck)
  const a2 = await hit(S, 2, 11);            // Ann: K diamonds: a pair
  ok(/^K♥/.test(a1) && /^K♥/.test(b1), `each player takes from their own deck (${a1} / ${b1})`);
  ok(/^K♦ · Pair of kings/.test(a2), `the second king makes a pair: ${a2}`);
  const pts = await S.evaluate(() => __golf.G.game.state[0].shots.slice());
  ok(pts.length === 2 && pts[0] + pts[1] === 177 && pts[1] > pts[0], `each ball scores what it adds to the hand (${pts})`);
  const b2 = await hit(S, 1, 11);            // Bo lands on the K hearts he holds: the queen
  ok(/^Q♥ \(you had the K♥\)/.test(b2), `landing on a card he holds gives the next lower one: ${b2}`);
  const hud = await S.evaluate(() => document.getElementById('hud-sub').textContent);
  ok(/Ann: Pair of kings · 177/.test(hud) && /Bo: King high/.test(hud), `the panel shows each hand: ${hud.replace(/\s+/g, ' ').slice(0, 120)}`);
  // not a swing: Ann's next ball (a camera swing, a 2 off the tee) taken back
  await hit(S, 0, 0, true);
  const before = await S.evaluate(() => __golf.G.game.state[0].cards.length);
  await S.keyboard.press('u'); await S.waitForTimeout(900); await ready(S);
  const after = await S.evaluate(() => ({ n: __golf.G.game.state[0].cards.length, turn: __golf.G.turn }));
  ok(before === 3 && after.n === 2 && after.turn === 0, `Not a swing gives the card back and the ball to Ann (${before} to ${after.n}, turn ${after.turn})`);
  // the rest: Ann goes for three kings and more, Bo scatters
  for (const [l, r] of [[3, 11], [0, 4], [1, 4], [2, 4], [3, 4]]) { await hit(S, l, r); if ((await S.evaluate(() => __golf.G.phase)) === 'card') break; await hit(S, (r + l) % 4, (l * 3 + r) % 13); }
  for (let k = 0; k < 12; k++) { if (await S.evaluate(() => !document.getElementById('scorecard').classList.contains('hidden'))) break; await hit(S, k % 4, (k * 5) % 13); }
  const card = await S.evaluate(() => document.getElementById('sc-body').textContent);
  ok(/Golf poker: results/.test(card) && /Ann wins with four 6s/.test(card), `the results card: ${card.replace(/\s+/g, ' ').slice(0, 160)}`);
  const sum = await S.evaluate(() => __golf.G.game.state.map(st => [st.shots.reduce((a, b) => a + b, 0), __golf.POKER.bestHand(st.cards).score, st.cards.length]));
  ok(sum.every(([a, b, n]) => a === b && n === 7), `seven cards each, and the balls add up to the hand (${JSON.stringify(sum)})`);
  await S.close();
  // ---- this week's field: the post box
  const W = await open('Ann', ['Ann']);
  await W.evaluate(() => __golf.startRound('field', 'all', 'poker', { week: true, seed: __golf.GLASS.weekSeed() })); await ready(W);
  for (let k = 0; k < 7; k++) await hit(W, k % 4, 12 - k);
  const wk = await W.evaluate(() => ({ post: !!document.querySelector('[data-pgp]'), shots: __golf.G.game.state[0].shots.slice() }));
  ok(wk.post && wk.shots.length === 7 && wk.shots.every(v => v >= 0 && v <= 1000), `this week's field offers the post, seven scores the server takes (${wk.shots})`);
  await W.close();
  // ---- online
  const A = await open('Ann', ['Player 1']), B = await open('Bo', ['Player 1']);
  const code = 'POKER';
  for (const p of [A, B]) { await p.bringToFront(); await p.evaluate(c => __golf.startRound('field', 'all', 'poker', { online: { code: c, nick: __golf.S.nick }, seed: __golf.pgSeed(c) }), code); await ready(p); }
  ok(await A.evaluate(() => __golf.G.game.seed) === await B.evaluate(() => __golf.G.game.seed), 'both get the same field and winds from the code');
  await hit(A, 2, 12);
  await B.bringToFront(); await B.evaluate(() => { window.__golfFast = 4; });
  let ph = null; for (let k = 0; k < 120; k++) { await B.waitForTimeout(100); const q = await B.evaluate(() => ({ ph: __golf.G.phase, w: __golf.pgState().watchedAt })); if (q.ph === 'watch' || q.w === 0) { ph = 'watch'; break; } }
  for (let k = 0; k < 120; k++) { await B.waitForTimeout(150); if (await B.evaluate(() => __golf.G.phase === 'ready' && !__golf.pgState().watching)) break; }
  const hb = await B.evaluate(() => document.getElementById('hud-sub').textContent);
  ok(ph === 'watch' && /Ann: \d+/.test(hb), `Bo watches Ann's shot, then sees her score (${hb.replace(/\s+/g, ' ').slice(0, 100)})`);
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
