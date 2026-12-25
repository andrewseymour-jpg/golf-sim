// hand controls: one raised hand held at each spot sets off that spot once (aim keeps stepping while held); a full
// swing, a putt, waggles, standing with the arms down and both hands raised never set anything off
import { createSwingDetector } from '../js/swing.js';
import { createZoneReader } from '../js/zones.js';
import { swingSeq, puttSeq, waggleSeq, handAt, standing, still, play, arc } from './synth.mjs';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
function run(seq, putt = false) {
  const fired = []; let state = 'nobody';
  const det = createSwingDetector(e => { if (e.type === 'state') state = e.state; }, { putt });
  const z = createZoneReader({ onFire: (id, rep) => fired.push(rep ? id + '+' : id) });
  play(seq, f => { det.feed(f); z.feed(f.t, f.lm, f.aspect, state); });
  return { fired, state };
}
for (const [side, spot, want] of [['L', 'out', 'outL'], ['R', 'out', 'outR'], ['L', 'high', 'highL'], ['R', 'high', 'highR'], ['L', 'top', 'top'], ['R', 'top', 'top']]) {
  const r = run([standing(1.5), handAt(side, spot, 1.0), standing(1)]);
  ok(r.fired[0] === want && r.fired.filter(f => !f.endsWith('+')).length === 1, `${side === 'L' ? 'left' : 'right'} hand ${spot}: ${want} once (${r.fired.join(' ') || 'nothing'})`);
}
{ const r = run([standing(1.5), handAt('L', 'out', 2.4), standing(1)]); ok(r.fired[0] === 'outL' && r.fired.filter(f => f === 'outL+').length >= 2, `holding a hand out keeps stepping the aim (${r.fired.join(' ')})`); }
{ const r = run([standing(1.5), handAt('R', 'high', 0.45), standing(1)]); ok(r.fired.length === 0, `a hand that only passes through a spot sets nothing off (${r.fired.join(' ') || 'nothing'})`); }
{ const r = run([standing(1.5), { dur: 1.5, at: () => ({ hands: [0, 0], left: [1.0, 0.1], right: [0.78, 0.1] }) }, standing(1)]); ok(r.fired.length === 0, `both hands up sets nothing off (${r.fired.join(' ') || 'nothing'})`); }
for (const [name, seq, putt] of [['a full swing', swingSeq(), false], ['a fast full swing', swingSeq({ speed: 1.4 }), false], ['a short pitch', swingSeq({ top: -90, back: 0.7 }), false], ['a putt', puttSeq(), true], ['waggles at address', waggleSeq(4), false],
  ['standing still at address for a while', [still(6)], false], ['standing with the arms down', [standing(5)], false], ['swinging straight after standing up', [standing(1.5), ...swingSeq()], false],
  ['a one-handed finish held high', [...swingSeq().slice(0, 4), { dur: 2.0, at: () => ({ hands: [0, 0], left: arc(160 * Math.PI / 180 * 1.05), right: [arc(160 * Math.PI / 180 * 1.05)[0] + 0.12, 0.45] }) }, standing(1)], false]]) {
  let worst = 0;
  for (let k = 0; k < 6; k++) { const r = run(seq, putt); worst = Math.max(worst, r.fired.length); }
  ok(worst === 0, `${name} never sets off a spot (6 runs)`);
}
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
