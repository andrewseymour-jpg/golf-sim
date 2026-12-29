// "Not a swing" and "Missed my swing" teach the swing reader (habits.js): Not a swing drops exactly the swing it took
// back (never a real earlier one), and Missed my swing turns a near miss turned down just before into a real swing.
import { newHabits, learnAccepted, learnRejected, learnNotSwing, learnMissed, limitsFor } from '../js/habits.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const sw = (t, o = {}) => ({ backswing: 0.9, downswing: 0.3, tempo: 3, rise: 1.6, follow: 1.0, settle: 1, waggles: 0, shape: 2.0, legs: 2.8, ...o });
const P = () => ({ habits: newHabits() });
{ const p = P(); for (let i = 0; i < 8; i++) learnAccepted(p, sw(), i * 10);
  const n0 = p.habits.recent.length;
  learnNotSwing(p, 85, 84);   // the taken-back read was never kept (no entry at 84): nothing real is dropped
  ok(p.habits.recent.length === n0 && p.habits.notSwing === 1, `a taken-back read that was never kept drops nothing real (${n0} to ${p.habits.recent.length})`);
  learnAccepted(p, sw(), 90); learnNotSwing(p, 95, 90);
  ok(p.habits.recent.length === n0 && !p.habits.recent.some(s => s.t === 90), 'the taken-back swing itself is the one dropped'); }
{ const p = P(); for (let i = 0; i < 8; i++) learnAccepted(p, sw(), i * 10);
  const before = limitsFor(p).maxDown;
  learnRejected(p, { reason: 'slow', backswing: 0.9, downswing: 1.4, rise: 1.5, follow: 1.0 }, 100, limitsFor(p));
  const pend = p.habits.pending.length;
  const got = learnMissed(p, 104);
  ok(pend === 1 && got && p.habits.near.length === 1 && p.habits.pending.length === 0, `Missed my swing after a near miss: learned from it (pending ${pend}, near ${p.habits.near.length})`);
  ok(!learnMissed(p, 110), 'nothing else to learn from: only kept');
  ok(limitsFor(p).maxDown >= before, `the limits open toward it, never past the hard bound (${before} to ${limitsFor(p).maxDown})`); }
{ const p = P(); ok(!learnMissed(p, 5), 'with no near miss turned down, it learns nothing'); }
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
