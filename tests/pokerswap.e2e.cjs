// Golf poker: the card a ball takes is the card in the spot where it first came down, and that same spot is the one
// that lights up and then gets the new card (Andrew, Dec 30: "the card that switches is the one that ball finishes
// on, but the player gets the one the ball first touches. The card that switches should be the one the player got").
// Shots that land on one card and roll on to another, and ones off a wall, on a big screen; no other card changes.
//   node tests/pokerswap.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 900, height: 560 } })).newPage(); p.setDefaultTimeout(120000);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/supabase/, r => r.abort());
  await p.addInitScript(() => localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Ann'], sound: false })));
  await p.goto('http://localhost:8123/?keepq=1&local=1&norender=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf); await p.waitForTimeout(1200);
  await p.evaluate(() => __golf.startRound('table', 'all', 'poker', { seed: 77 }));
  const ready = async () => { for (let k = 0; k < 400; k++) { await p.waitForTimeout(120); const ph = await p.evaluate(() => __golf.G && !__golf.G.anim && __golf.G.phase); if (ph === 'ready' || ph === 'card') return ph; } };
  await ready();
  // [land col, row] -> [stop col, row], and whether it came off a wall first
  const cases = [[[2, 1], [2, 2], false], [[0, 3], [1, 4], false], [[4, 2], [3, 2], false], [[1, 5], [1, 6], true], [[3, 6], [2, 5], true], [[2, 4], [2, 4], false]];
  for (const [[lc, lr], [sc, sr], walled] of cases) {
    const q = await p.evaluate(async ([lc, lr, sc, sr, walled]) => {
      const G = __golf.G, st = G.game.state[0], T = __golf.POKER.tableOf(st.carry9), A = __golf.POKER.cellOf(lc, lr, T), B = __golf.POKER.cellOf(sc, sr, T);
      const before = st.table.slice(), slot = lr * 5 + lc, want = __golf.POKER.cardName(__golf.POKER.cardOf(before[slot]));
      window.__pkLog = []; window.__golfLandAt = { x: A.x, d: A.d }; window.__golfStopAt = { x: B.x, d: B.d }; window.__golfWalled = walled; window.__golfFast = 3;
      __golf.readyAt(); __golf.keyboardSwing(0.6, 0, 'straight');
      return { before, slot, want };
    }, [lc, lr, sc, sr, walled]);
    await p.waitForTimeout(300); await ready();
    const r = await p.evaluate(() => { const st = __golf.G.game.state[0]; return { table: st.table.slice(), got: __golf.POKER.cardName(st.cards[st.cards.length - 1]), log: window.__pkLog.slice(), line: __golf.G.lastShot.gameLine }; });
    const changed = q.before.map((v, i) => v !== r.table[i] ? i : -1).filter(i => i >= 0);
    const lit = r.log.filter(e => e.phase === 'flight'), flip = r.log.filter(e => e.phase !== 'flight');
    ok(r.got === q.want && changed.length === 1 && changed[0] === q.slot && lit.length && lit.every(e => e.hot === q.slot && e.card === q.want) && flip.length && flip.every(e => e.hot === q.slot),
      `lands on ${q.want} (spot ${q.slot})${walled ? ' off a wall' : ''}, stops ${lc === sc && lr === sr ? 'there' : 'on another card'}: given ${r.got}, lit ${lit.map(e => e.card + '@' + e.hot).join(',')} while rolling, swapped spot ${changed.join(',')}, then ${flip.map(e => e.card + '@' + e.hot).join(',')}`);
  }
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})();
