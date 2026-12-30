// The calm screen: four moments, each line up at least 2 seconds, "Ready" only after a second at address, quiet on
// the swing, "Didn't catch that one" for a miss and one tip after two misses in a row.
import { createCalm, LINES, TIPS } from '../js/calm.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
let T = 0; const timers = [];
const later = (f, ms) => { const t = { at: T + ms, f }; timers.push(t); return t; };
const cancel = t => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); };
const step = ms => { const end = T + ms; for (;;) { timers.sort((a, b) => a.at - b.at); const t = timers[0]; if (!t || t.at > end) break; timers.shift(); T = t.at; t.f(); } T = end; };
const log = []; let line = '';
const C = createCalm((t, c) => { line = t; log.push({ T, t, c }); }, { now: () => T, later, cancel });
const changes = () => log.length;

C.state('nobody'); ok(line === LINES.nobody, 'nobody in view: "' + line + '"');
step(300); C.state('idle'); ok(line === LINES.nobody, 'stepping in at once does not replace the line before its 2 seconds');
step(1800); ok(line === LINES.set, 'after 2 seconds: "' + line + '"');
C.state('address'); step(500); ok(line === LINES.set, 'half a second at address: still "Stand over the ball"');
step(600); ok(line === LINES.ready && C.ready(), 'a second at address: "Ready"');
// a wobble out of address and back inside the 2 seconds: the line stays "Ready"? It went to idle, so it waits out the hold
const n0 = changes(); C.state('idle'); step(100); C.state('address'); step(300);
ok(changes() === n0, 'a quick wobble out of address does not flicker the line');
C.state('backswing'); ok(line === '', 'the backswing quiets the line at once');
C.state('downswing'); C.state('follow'); C.state('cooldown');
C.miss('slow'); ok(line === LINES.miss, 'a swing that did not count: "' + line + '"');
C.state('idle'); step(1000); ok(line === LINES.miss, 'the miss line holds');
step(1600); ok(line === LINES.set, 'then back to "Stand over the ball"');
C.state('address'); step(1100); C.state('backswing'); C.state('cooldown'); C.miss('blur');
ok(line === TIPS.blur, 'two misses in a row: one tip, "' + line + '"');
C.state('idle'); step(4000); C.state('address'); step(1100); C.state('backswing'); C.miss('slow');
ok(line === LINES.miss, 'the count starts again after the tip');
C.hit(); ok(C.misses === 0, 'a counted swing clears the count');
ok(C.last.reason === 'slow', 'the reason is kept out of sight');
// a game message holds 2 seconds against the camera lines
step(3000); C.say('Practice swing: the ball is still there', 'go'); C.state('address'); step(1200);
ok(line === 'Practice swing: the ball is still there', 'a game message is not replaced by "Ready" within its time');
step(1000); ok(line === LINES.ready, 'then "Ready"');
// a long run with tracking flickering every 150 ms: no line changes faster than every 2 seconds, except quiet and Ready
log.length = 0; let st = 'idle';
for (let k = 0; k < 80; k++) { st = st === 'idle' ? 'address' : 'idle'; C.state(st); step(150); }
let worst = 1e9; for (let i = 1; i < log.length; i++) if (log[i].t !== LINES.ready && log[i].t !== '') worst = Math.min(worst, log[i].T - log[i - 1].T);
ok(worst >= 2000 || log.length <= 1, `tracking that flickers: the line changes ${log.length} times in 12 seconds, at least ${worst === 1e9 ? '-' : worst} ms apart`);
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
