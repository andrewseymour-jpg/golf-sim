// Swing Training's plan: each tier asks for its swings (7, 14 or 22 full; half as many half swings and chips, half
// of those short chips), three full swings first, the 30 second blocks between swings and never first; the sums and
// the line at the end.
import { TIERS, plan, swingsIn, sums, endLine } from '../js/training.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
for (const t of [15, 30, 50]) {
  const P = plan(t, 3), T = TIERS[t], n = k => P.filter(s => s.kind === k).length, b = k => P.filter(s => s.block === k).length;
  ok(swingsIn(P) === t && n('full') === T.full && n('half') === T.half && n('chip') + n('pitch') === T.chip && Math.abs(n('chip') - n('pitch')) <= 1,
    `${t}: ${n('full')} full, ${n('half')} half, ${n('chip')} short chips and ${n('pitch')} little chips`);
  ok(P.slice(0, 3).every(s => s.kind === 'full'), `${t}: three full swings first`);
  ok(b('not') + b('mix') === T.blocks && !P[0].block && !P[P.length - 1].block && P.every((s, i) => !s.block || !P[i - 1].block), `${t}: ${b('not')} not-a-swing and ${b('mix')} mix-it-up blocks, between swings`);
  ok(JSON.stringify(plan(t, 3)) === JSON.stringify(P), `${t}: the same order each time for one seed`);
}
const S = sums([{ kind: 'full', speed: 9, rise: 2.4, tempo: 3, counted: true }, { kind: 'full', speed: 10, rise: 2.6, tempo: 3.2, counted: false }, { kind: 'chip', speed: 2, rise: 0.4, counted: true }], 0, 0);
ok(S.swings === 3 && S.caught === 2 && S.fullSpeeds.length === 2 && S.chipRise === 0.4 && S.fullRise === 2.6, 'the sums: ' + JSON.stringify(S));
ok(/2 of your 3 swings/.test(endLine(S)) && /none of your other moves/.test(endLine(S)), endLine(S));
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
