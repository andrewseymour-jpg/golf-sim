// The monthly challenge: one featured course a month for family and friends, wherever they are. Everyone plays it
// under the same locked conditions (wind and its gusts from the month's own seed, ground, green speed, gimmes, shot
// help, putting), any number of times, and their best round counts on that month's leaderboard, grouped by how it
// was played (keyboard, stick, club and ball). The month runs by Halifax time, so everyone switches on the 1st together.
// It uses the normal leaderboard (one board a month), so it needs nothing new on the server.
import { COURSES } from './courses.js?v=b4a62c262c';

const TZ = 'America/Halifax';
// what everyone plays with; the player's own calibration and hand still apply
export const LOCK = { wind: 'light', firm: 'normal', greens: 'medium', gimme: 0.9, putting: 'swing', assist: 'medium' };
export const LOCK_LINE = 'Locked for everyone: the same light and the same light wind on each hole, normal fairways, medium greens, 3 ft gimmes, medium shot help, you make every putt, no mulligans.';
// the courses in turn, from December 2026; each year it goes round again with new wind
// each month's light and sky are set here, before the month starts, and never rain, so the course plays the same
// from the first day to the last (tests/challenge.test.mjs checks that nothing changes a month once it is recorded)
const PLAN = [
  ['holly', 'all', { time: 'golden', sky: 'clear' }],        // December: the Christmas course
  ['margaree', 'back', { time: 'morning', sky: 'clear' }],   // January: the cliff-top back nine
  ['hiddencove', 'all', { time: 'golden', sky: 'hazy' }],
  ['twister', 'all', { time: 'midday', sky: 'clear' }],
  ['lavapoint', 'all', { time: 'sunset', sky: 'clear' }],
  ['fossil', 'all', { time: 'morning', sky: 'hazy' }],
  ['corallagoon', 'all', { time: 'midday', sky: 'clear' }],
  ['skull', 'all', { time: 'golden', sky: 'clear' }],
  ['mars', 'all', { time: 'midday', sky: 'clear' }],
  ['eaglecrest', 'front', { time: 'morning', sky: 'clear' }],
  ['hollow', 'all', { time: 'midday', sky: 'clear' }],
  ['kenwo', 'front', { time: 'midday', sky: 'overcast' }],
];
const FIRST = { y: 2026, m: 12 };

// the year and month (1 to 12) in Halifax, and the day of the month
export function halifaxNow(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now).map(x => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day };
}
const ymKey = (y, m) => `${y}-${String(m).padStart(2, '0')}`;
// Holly Hills is December's challenge course, so it keeps its old ponds until the month is over: the new pond
// shapes reach it on January 1 (Halifax), and everyone plays December on the same water to the end.
export const NEW_WATER_FROM = { holly: '2027-01' };
export function keepsOldWater(courseId, now = new Date()) { const f = NEW_WATER_FROM[courseId]; if (!f) return false; const t = halifaxNow(now); return ymKey(t.y, t.m) < f; }
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// the challenge for a month (offset 0 = this month, -1 = last month); null before the first one
export function challenge(offset = 0, now = new Date()) {
  const t = halifaxNow(now); let y = t.y, m = t.m + offset;
  while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; }
  const idx = (y - FIRST.y) * 12 + (m - FIRST.m); if (idx < 0) return null;
  const [id, which, cond] = PLAN[idx % PLAN.length], c = COURSES.find(x => x.id === id); if (!c) return null;
  const part = which === 'front' ? ', front 9' : which === 'back' ? ', back 9' : '';
  const ym = ymKey(y, m), daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    ym, y, m, month: MONTHS[m - 1], course: c, which, name: c.name + part, key: 'mc-' + ym, holes: which === 'all' ? c.holes.length : 9,
    setup: { ...LOCK, seed: y * 100 + m, code: 'mc' + ym }, cond: { ...cond },
    daysLeft: offset === 0 ? daysIn - t.d + 1 : 0,
  };
}
// a round in progress still belongs to the month it started in, even after midnight on the 1st
export const sameMonth = (ch, now = new Date()) => { const c = challenge(0, now); return !!c && c.key === ch.key; };
