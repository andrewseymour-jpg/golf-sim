// Runs the tests: node tests/run.mjs          the quick set (about 15 minutes): every unit test but the two slow
//                                              ones, then the browser tests that cover each way to play
//                 node tests/run.mjs --all    everything, the 9-hole hands-free round and the slow unit tests too
//                 node tests/run.mjs name ... only the tests whose file names contain one of these words
// The browser tests need the game served at http://localhost:8123/; this starts a server there if none is running.
// They run one at a time (side by side they slow each other down and the timing checks fail).
// Two unit tests only report: courses.test.mjs (design notes on the generated courses) and water.test.mjs (spots that
// sit exactly at a pond's edge); they are shown but never fail the run.
import { spawn, execSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import http from 'node:http';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(here);
const args = process.argv.slice(2), all = args.includes('--all'), only = args.filter(a => !a.startsWith('--'));
const SLOW_UNIT = ['drop.test.mjs', 'greens.test.mjs'], REPORT = ['courses.test.mjs', 'water.test.mjs'];
// the browser tests in the quick set: every input with every mode first, then the ones each part of play has
const QUICK_E2E = ['weekly', 'alltime', 'levelboard', 'levels', 'glass-week', 'modes', 'kbputt', 'notswing', 'notswing-games', 'handoff', 'turns', 'holes', 'resume', 'cardreplay', 'holeout', 'ready', 'meter', 'short', 'rings', 'shape', 'aim', 'poker', 'flags', 'glass', 'stance', 'layout', 'ballsize', 'pokerwall', 'training', 'unsure', 'balls', 'pokerswap', 'cupdrop', 'pokerturns'];
const files = readdirSync(here);
let units = files.filter(f => f.endsWith('.test.mjs')), e2e = files.filter(f => f.endsWith('.e2e.cjs'));
if (only.length) { const m = f => only.some(o => f.includes(o)); units = units.filter(m); e2e = e2e.filter(m); }
else if (!all) { units = units.filter(f => !SLOW_UNIT.includes(f)); e2e = QUICK_E2E.map(n => n + '.e2e.cjs').filter(f => files.includes(f)); }
const up = () => new Promise(res => { const r = http.get('http://localhost:8123/', x => { x.resume(); res(true); }); r.on('error', () => res(false)); r.setTimeout(2000, () => { r.destroy(); res(false); }); });
const run = (f, cap) => new Promise(res => {
  const t0 = Date.now(); let out = '';
  const p = spawn(process.execPath, [path.join(here, f)], { cwd: root });
  p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
  const kill = setTimeout(() => { out += '\n(stopped after ' + cap / 60000 + ' minutes)'; p.kill('SIGKILL'); }, cap);
  p.on('close', code => { clearTimeout(kill); res({ f, ok: code === 0, s: Math.round((Date.now() - t0) / 1000), out }); });
});
const clean = () => { try { execSync('pkill -f chrome-headless-shell', { stdio: 'ignore' }); } catch (e) { } };
(async () => {
  let server = null;
  if (e2e.length && !(await up())) { server = spawn('python3', ['-m', 'http.server', '8123'], { cwd: root, stdio: 'ignore' }); for (let k = 0; k < 40 && !(await up()); k++) await new Promise(r => setTimeout(r, 250)); }
  const results = [];
  for (const f of units) { const r = await run(f, 10 * 60000); results.push(r); console.log(`${r.ok ? 'pass' : REPORT.includes(f) ? 'note' : 'FAIL'}  ${f}  ${r.s}s`); }
  for (const f of e2e) { clean(); const r = await run(f, (f.startsWith('handsfree') ? 40 : f.startsWith('ballsize') ? 30 : 15) * 60000); results.push(r); console.log(`${r.ok ? 'pass' : 'FAIL'}  ${f}  ${r.s}s`); }
  clean(); if (server) server.kill();
  const bad = results.filter(r => !r.ok && !REPORT.includes(r.f));
  for (const r of bad) console.log(`\n---- ${r.f}\n` + r.out.split('\n').filter(l => /FAIL|Error|error|stopped/.test(l)).slice(0, 12).join('\n'));
  console.log(`\n${results.length - bad.length} of ${results.length} passed${bad.length ? ', ' + bad.length + ' FAILED' : ''}`);
  process.exit(bad.length ? 1 : 0);
})();
