// The level a score counts as: the easiest level found among the settings (js/levels.js; Andrew, Dec 31)
import { levelOf, levelOfValue, LEVELS, keysFor } from '../js/levels.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
for (const L of ['beginner', 'intermediate', 'advanced']) ok(levelOf(LEVELS[L]) === L, `all ${L} settings count as ${L}`);
ok(levelOf({ ...LEVELS.intermediate, wind: 'off' }) === 'beginner', 'all Intermediate with no wind counts as Beginner');
ok(levelOf({ ...LEVELS.advanced, greens: 'medium' }) === 'intermediate', 'Advanced with medium greens counts as Intermediate');
ok(levelOfValue('wind', 'breezy') === 'intermediate', 'breezy, between Intermediate and Advanced, counts as Intermediate');
ok(levelOfValue('gimme', 0.6) === 'intermediate' && levelOfValue('gimme', 1.5) === 'beginner' && levelOfValue('gimme', 0) === 'advanced', 'gimmes: 2 ft counts as Intermediate');
ok(levelOfValue('aimGuide', 'full') === 'intermediate', 'the full guide is Intermediate, so an all-Intermediate round stays Intermediate');
ok(levelOf({ ...LEVELS.advanced, putting: 'auto' }, keysFor('course', false)) === 'advanced', 'on the keyboard, automatic putting does not count (every putt is your own)');
ok(levelOf({ ...LEVELS.advanced, putting: 'auto' }, keysFor('course', true)) === 'intermediate', 'with the camera, automatic putting counts as Intermediate');
ok(levelOf({ assist: 'high', wind: 'windy' }, keysFor('game')) === 'beginner' && levelOf({ assist: 'low', wind: 'off' }, keysFor('game')) === 'advanced', 'the practice games count shot help only');
// the locked challenge: light wind, normal fairways, medium greens, 3 ft gimmes, medium help, you putt, full guide
const LOCK = { aimGuide: 'full', wind: 'light', firm: 'normal', greens: 'medium', gimme: 0.9, putting: 'swing', assist: 'medium', nearGreen: true };
ok(levelOf(LOCK, keysFor('course', true)) === 'intermediate' && levelOf(LOCK, keysFor('course', false)) === 'intermediate', 'the locked challenge counts as Intermediate');
console.log(fails ? 'FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
