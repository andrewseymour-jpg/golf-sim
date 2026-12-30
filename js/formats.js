// Scoring formats (moved out of main.js, Dec 30): Stableford points, match play and skins, worked out from the
// players' scores and the holes. main.js keeps small wrappers with the old names.
// Stableford: 2 points for par, one more for each stroke under, none for double bogey or worse
export const stbl = (s, par, picked) => picked ? 0 : Math.max(0, 2 + par - s);
export function holeWinner(players, i) {
  const sc = players.map(p => p.scores[i]);
  if (sc.some(v => v == null)) return undefined;
  const lo = Math.min(...sc);
  return sc.filter(v => v === lo).length === 1 ? sc.indexOf(lo) : -1;
}
export function matchState(players, holeSpecs) {
  let lead = 0, played = 0; const after = [];
  for (let i = 0; i < holeSpecs.length; i++) {
    const w = holeWinner(players, i); if (w === undefined) break;
    played++; if (w === 0) lead++; else if (w === 1) lead--;
    after[i] = lead;
    if (Math.abs(lead) > holeSpecs.length - played) break;
  }
  const left = holeSpecs.length - played, nm = players.map(p => p.name);
  const decided = Math.abs(lead) > left || left === 0;
  let text;
  if (decided) text = lead === 0 ? 'Match halved' : `${nm[lead > 0 ? 0 : 1]} wins ${Math.abs(lead)}${left ? ' & ' + left : ' up'}`;
  else text = lead === 0 ? 'All square' : `${nm[lead > 0 ? 0 : 1]} ${Math.abs(lead)} up${Math.abs(lead) === left ? ' (dormie)' : ''}`;
  return { lead, played, left, decided, text, after };
}
export function skinsState(players, holeSpecs) {
  const won = players.map(() => 0), perHole = [], value = [];
  let carry = 1;
  for (let i = 0; i < holeSpecs.length; i++) {
    const w = holeWinner(players, i); if (w === undefined) break;
    perHole[i] = w; value[i] = carry;
    if (w >= 0) { won[w] += carry; carry = 1; } else carry++;
  }
  return { won, perHole, value, carry };
}
export function holeSummary(G, holeSpecs) {
  if (G.format === 'match') { const w = holeWinner(G.players, G.hole); const m = matchState(G.players, holeSpecs); return (w >= 0 ? `${G.players[w].name} wins the hole. ` : 'Hole halved. ') + m.text; }
  if (G.format === 'skins') { const k = skinsState(G.players, holeSpecs), w = k.perHole[G.hole]; return w >= 0 ? `${G.players[w].name} wins ${k.value[G.hole] > 1 ? k.value[G.hole] + ' skins' : 'the skin'}` : `Tied: the skin carries over (${k.carry} on the next hole)`; }
  return '';
}
export function formatStanding(G, holeSpecs, P, tp, par) {
  const i = G.players.indexOf(P);
  if (G.format === 'stableford') return holeSpecs.reduce((a, h, k) => a + (P.scores[k] != null ? stbl(P.scores[k], h.par, P.picked && P.picked[k]) : 0), 0) + ' pts';
  if (G.format === 'match') return matchState(G.players, holeSpecs).text;
  if (G.format === 'skins') { const k = skinsState(G.players, holeSpecs); return `${k.won[i]} skin${k.won[i] === 1 ? '' : 's'}${k.carry > 1 ? ` · ${k.carry} on this hole` : ''}`; }
  return par ? (tp > 0 ? '+' + tp : tp === 0 ? 'Even' : tp) : 'Even';
}
