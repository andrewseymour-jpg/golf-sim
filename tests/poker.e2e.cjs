// Golf poker (second version, Dec 30): the 9 iron on the card table, the card under the ball taken and its spot
// refilled from the deck, the same deal for everyone, do-overs, a short ball after a wall, Not a swing giving the card
// back, the results card, the weekly post, and online between two tabs (the same table from the code, watching a
// friend's shot).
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
  // a ball that comes down in the middle of a spot (col 0 to 4 from the left, row 0 to 6 from the front) of the
  // current player's table; short: 10 m out; walled: as if it hit a wall first
  const hit = async (p, col, row, cam, how) => {
    await p.bringToFront();
    await p.evaluate(([col, row, cam, how]) => {
      const G = __golf.G, st = G.game.state[G.turn], T = __golf.POKER.tableOf(st.carry9), c = __golf.POKER.cellOf(col, row, T);
      const L = how === 'short' || how === 'shortwall' ? { x: 0, d: 10 } : { x: c.x, d: c.d };
      window.__golfLandAt = L; window.__golfStopAt = { x: L.x, d: L.d + 2 }; window.__golfFast = 4; window.__golfWalled = how === 'shortwall';
      __golf.readyAt(); if (cam) __golf.camSwing(0.9); else __golf.keyboardSwing(0.5, 0, 'straight');
    }, [col, row, cam, how || '']);
    for (let k = 0; k < 400; k++) { await p.waitForTimeout(100); if (await p.evaluate(() => !__golf.G.anim && __golf.G.phase !== 'flight')) break; }
    const line = await p.evaluate(() => __golf.G.lastShot.gameLine); await ready(p); return line;
  };
  const cardAt = (p, col, row) => p.evaluate(([col, row]) => { const st = __golf.G.game.state[__golf.G.turn]; return __golf.POKER.cardName(__golf.POKER.cardOf(st.table[row * 5 + col])); }, [col, row]);
  // ---- same room
  const S = await open('Ann', ['Ann', 'Bo']);
  await S.evaluate(() => __golf.startRound('table', 'all', 'poker', { seed: 1000 })); await ready(S);
  const f = await S.evaluate(() => ({ c9: __golf.G.game.state[0].carry9, club: __golf.G.clubId, guide: !__golf.G.preview, n: __golf.G.game.state[0].table.length, marks: __golf.view.marksInfo ? __golf.view.marksInfo() : null }));
  ok(f.c9 > 90 && f.c9 < 140 && f.club === '9i', `the table is set from Ann's 9 iron (${f.c9} m), 9 iron in hand`);
  ok(f.n === 35, 'a table of 35 cards');
  await S.keyboard.press('ArrowUp'); await S.waitForTimeout(200);
  ok(await S.evaluate(() => __golf.G.clubId) === '9i', 'the club can\'t be changed');
  const want = await cardAt(S, 2, 3), annSame = want;
  const a1 = await hit(S, 2, 3);
  ok(a1.startsWith(want), `the ball takes the card it comes down on (${a1}, aimed at ${want})`);
  const bWant = await cardAt(S, 2, 3);
  ok(bWant === annSame, `Bo's table is the same deal as Ann's (${bWant})`);
  const b1 = await hit(S, 2, 3);
  ok(b1.startsWith(bWant), `Bo takes the same card from his own table (${b1})`);
  // Ann's spot now has the next card from the deck
  const next = await cardAt(S, 2, 3);
  ok(next !== want, `a taken card's spot gets the next card (${want} to ${next})`);
  // a short ball: a do-over, Ann again, no ball used
  const before = await S.evaluate(() => __golf.G.game.state[0].shots.length);
  const sh = await hit(S, 0, 0, false, 'short');
  const afterShort = await S.evaluate(() => ({ n: __golf.G.game.state[0].shots.length, turn: __golf.G.turn }));
  ok(/Short of the cards/.test(sh) && afterShort.n === before && afterShort.turn === 0, `short of the cards is a do-over for Ann (${sh}, balls ${before} to ${afterShort.n}, turn ${afterShort.turn})`);
  // short after a wall: the nearest front card, and the turn passes
  const front = await cardAt(S, 2, 0);
  const sw = await hit(S, 2, 0, false, 'shortwall');
  ok(sw.startsWith(front), `short after a wall takes the nearest front card (${sw}, front middle ${front})`);
  // Bo's turn: a camera swing, then Not a swing gives it back
  const bBefore = await S.evaluate(() => __golf.G.game.state[1].cards.length);
  await hit(S, 1, 1, true);
  await S.keyboard.press('u'); await S.waitForTimeout(900); await ready(S);
  const bAfter = await S.evaluate(() => ({ n: __golf.G.game.state[1].cards.length, turn: __golf.G.turn }));
  ok(bAfter.n === bBefore && bAfter.turn === 1, `Not a swing gives the card back and the ball to Bo (${bBefore} kept, turn ${bAfter.turn})`);
  for (let k = 0; k < 20; k++) { if (await S.evaluate(() => !document.getElementById('scorecard').classList.contains('hidden'))) break; await hit(S, k % 5, (k * 3) % 7); }
  const card = await S.evaluate(() => document.getElementById('sc-body').textContent);
  ok(/Golf poker: results/i.test(card), `the results card: ${card.replace(/\s+/g, ' ').slice(0, 160)}`);
  const sum = await S.evaluate(() => __golf.G.game.state.map(st => [st.shots.reduce((a, b) => a + b, 0), __golf.POKER.bestHand(st.cards).score, st.cards.length]));
  ok(sum.every(([a, b, n]) => a === b && n === 7), `seven cards each, and the balls add up to the hand (${JSON.stringify(sum)})`);
  await S.close();
  // ---- this week's table: the post box
  const W = await open('Ann', ['Ann']);
  await W.evaluate(() => __golf.startRound('table', 'all', 'poker', { week: true, seed: __golf.GLASS.weekSeed() })); await ready(W);
  for (let k = 0; k < 7; k++) await hit(W, k % 5, 6 - (k % 7));
  const wk = await W.evaluate(() => ({ post: !!document.querySelector('[data-pgp]'), shots: __golf.POKER.postShots(__golf.G.game.state[0].cards) }));
  ok(wk.post && wk.shots && wk.shots.length === 9 && wk.shots.every(v => Number.isInteger(v) && v >= 0 && v <= 1000), `this week's table offers the post, nine numbers the server takes, carrying the hand (${wk.shots})`);
  await W.close();
  // ---- online
  const A = await open('Ann', ['Player 1']), B = await open('Bo', ['Player 1']);
  const code = 'POKER';
  for (const p of [A, B]) { await p.bringToFront(); await p.evaluate(c => __golf.startRound('table', 'all', 'poker', { online: { code: c, nick: __golf.S.nick }, seed: __golf.pgSeed(c) }), code); await ready(p); }
  ok(await A.evaluate(() => __golf.G.game.seed) === await B.evaluate(() => __golf.G.game.seed), 'both get the same table and winds from the code');
  await hit(A, 2, 6);
  await B.bringToFront(); await B.evaluate(() => { window.__golfFast = 4; });
  let ph = null; for (let k = 0; k < 120; k++) { await B.waitForTimeout(100); const q = await B.evaluate(() => ({ ph: __golf.G.phase, w: __golf.pgState().watchedAt })); if (q.ph === 'watch' || q.w === 0) { ph = 'watch'; break; } }
  for (let k = 0; k < 120; k++) { await B.waitForTimeout(150); if (await B.evaluate(() => __golf.G.phase === 'ready' && !__golf.pgState().watching)) break; }
  const hb = await B.evaluate(() => document.getElementById('hud-sub').textContent);
  ok(ph === 'watch' && /Ann: \d+/.test(hb), `Bo watches Ann's shot, then sees her score (${hb.replace(/\s+/g, ' ').slice(0, 100)})`);
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
