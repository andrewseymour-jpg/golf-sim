// Golf poker turns in one room (Andrew, Dec 30: "turn based so there is pressure on final shots"): three players, a
// ball each in turn for six balls, then the seventh weakest hand first and the leader last; the hand panel shows
// whoever is up, best five first; the top line marks the hand to beat and gives the chase line on a last ball.
//   node tests/pokerturns.e2e.cjs   (needs the game at http://localhost:8123/)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const EXE = process.env.CHROME || '/home/user/chrome-dl/chrome-headless-shell-linux64/chrome-headless-shell';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch({ executablePath: EXE, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
  const p = await (await b.newContext({ viewport: { width: 900, height: 560 } })).newPage(); p.setDefaultTimeout(120000);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/supabase/, r => r.abort());
  await p.addInitScript(() => { localStorage.setItem('homelinks_v1', JSON.stringify({ device: 'solo', input: 'keyboard', quality: 0, flyover: false, players: ['Ann', 'Bo', 'Cy'], sound: false })); });
  await p.goto('http://localhost:8123/?keepq=1&local=1&norender=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__golf, null, { timeout: 60000 }); await p.waitForTimeout(1300);
  const ready = async () => { for (let k = 0; k < 400; k++) { await p.waitForTimeout(120); const ph = await p.evaluate(() => __golf.G && __golf.G.phase); if (ph === 'ready' || ph === 'card') return ph; } return null; };
  const hit = async (col, row) => {
    await p.evaluate(([col, row]) => {
      const G = __golf.G, st = G.game.state[G.turn], T = __golf.POKER.tableOf(st.carry9), c = __golf.POKER.cellOf(col, row, T);
      window.__golfLandAt = { x: c.x, d: c.d }; window.__golfStopAt = { x: c.x, d: c.d + 2 }; window.__golfFast = 4; window.__golfWalled = false;
      __golf.readyAt(); __golf.keyboardSwing(0.5, 0, 'straight');
    }, [col, row]);
    for (let k = 0; k < 400; k++) { await p.waitForTimeout(100); if (await p.evaluate(() => !__golf.G.anim && __golf.G.phase !== 'flight')) break; }
    await ready();
  };
  await p.evaluate(() => __golf.startRound('table', 'all', 'poker', { seed: 4242 })); await ready();
  const order = [];
  const look = () => p.evaluate(() => {
    const G = __golf.G, st = G.game.state[G.turn], h = __golf.POKER.bestHand(st.cards);
    const pk = [...document.querySelectorAll('#hud-club .pk:not(.empty)')].map(e => ({ t: e.textContent, best: e.classList.contains('best') }));
    return { turn: G.turn, n: st.shots.length, scores: G.game.state.map(s => __golf.POKER.bestHand(s.cards).score), panel: pk, empty: document.querySelectorAll('#hud-club .pk.empty').length,
      name: (document.querySelector('#hud-club .pk-hand-name') || {}).textContent, handName: st.cards.length ? __golf.POKER.handName(h) : '', bestNames: st.cards.length ? h.cards.map(c => __golf.POKER.cardName(c)) : [],
      top: document.getElementById('hud-sub').innerHTML, club: document.getElementById('hud-club').textContent };
  });
  let panelOk = true, panelMsg = '';
  for (let k = 0; k < 21; k++) {
    const s = await look(); order.push(s);
    if (s.panel.length !== s.n || s.empty !== 7 - s.n) { panelOk = false; panelMsg = `ball ${k}: ${s.panel.length} cards, ${s.empty} empty, ${s.n} balls`; }
    if (s.n && s.panel.slice(0, Math.min(5, s.n)).map(x => x.t).join() !== s.bestNames.join()) { panelOk = false; panelMsg = `ball ${k}: panel ${s.panel.map(x => x.t)} vs best ${s.bestNames}`; }
    if (s.n && s.name !== s.handName) { panelOk = false; panelMsg = `ball ${k}: name ${s.name} vs ${s.handName}`; }
    if (/9 iron/i.test(s.club)) { panelOk = false; panelMsg = 'the 9 iron label is still there'; }
    await hit((k * 2) % 5, (k * 3 + 1) % 7);
  }
  const turns = order.map(s => s.turn);
  ok(turns.slice(0, 18).join('') === '012'.repeat(6), `six balls each in turn (${turns.slice(0, 18).join('')})`);
  const last = order.slice(18), before = order[18].scores;
  ok(last[0].scores[last[0].turn] === Math.min(...before), `the seventh ball goes to the weakest hand first (${turns.slice(18).join('')}, hands ${before})`);
  ok(new Set(turns.slice(18)).size === 3, 'everyone gets a seventh ball');
  // each seventh ball goes to the weakest hand among those still to play it, so the last one is the best of them
  let weakest = true;
  for (let j = 0; j < 3; j++) { const s = last[j], left = [0, 1, 2].filter(i => !turns.slice(18, 18 + j).includes(i)); if (s.scores[s.turn] !== Math.min(...left.map(i => s.scores[i]))) weakest = false; }
  ok(weakest, `each seventh ball goes to the weakest hand still to play, the leader last (${turns.slice(18).join('')}, hands ${last.map(s => s.scores.join('/')).join(' then ')})`);
  ok(panelOk, `the hand panel shows whoever is up, best five first, an empty spot per ball left, the hand's name, no 9 iron label ${panelMsg}`);
  const chase = last.map(s => (s.top.match(/pk-chase">([^<]+)/) || [])[1]).filter(Boolean);
  ok(chase.length >= 1 && /^Beat .+ to (take the lead|win outright)$/.test(chase[0]), `a chase line on a last ball (${chase.join(' | ')})`);
  ok(order.some(s => /to beat/.test(s.top)), 'the hand to beat is marked');
  const card = await p.evaluate(() => document.getElementById('sc-body').textContent);
  ok(/Golf poker: results/i.test(card), 'the results card comes up');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})();
