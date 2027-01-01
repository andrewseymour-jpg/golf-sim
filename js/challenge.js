// The challenge: one featured round for family and friends, wherever they are. Everyone plays it under the same
// locked conditions (wind and its gusts from its own seed, ground, green speed, gimmes, shot help, putting), any
// number of times, and their best round counts on its own leaderboard, grouped by how it was played (keyboard, stick,
// club and ball). It uses the normal leaderboard (one board each), so it needs nothing new on the server.
// December 2026 was a month on Holly Hills. From January 1, 2027 it's weekly (Andrew, Dec 31: "make the round of
// golf 9 holes and make it weekly too instead of monthly"): always nine holes, a new course or nine each week,
// changing at midnight on Monday in Halifax with Golf Poker and the Glass Field (week.js). The first week is short:
// Friday, January 1 to Sunday, January 3.
import { COURSES } from './courses.js?v=62d7adb5ff';
import { halifaxDate, weekNo, weekDaysLeft } from './week.js?v=ebb5fb7fd5';

const TZ = 'America/Halifax';
// what everyone plays with; the player's own calibration and hand still apply
export const LOCK = { wind: 'light', firm: 'normal', greens: 'medium', gimme: 0.9, putting: 'swing', assist: 'medium' };
export const LOCK_LINE = 'Locked for everyone: the same light and the same light wind on each hole, normal fairways, medium greens, 3 ft gimmes, medium shot help, you make every putt, no mulligans.';
// December 2026's month: the Christmas course (kept exactly as it was, so the month plays the same to its last day;
// tests/challenge.test.mjs checks that nothing changes a challenge once it is recorded)
const PLAN = [
  ['holly', 'all', { time: 'golden', sky: 'clear' }],
];
// the weekly nines in turn from January 1, 2027, each with its light and sky set here before its week starts, never
// rain or fog (and no tides in any challenge); round again from the top with new wind
const WEEKS = [
  ['margaree', 'back', { time: 'morning', sky: 'clear' }],   // January 1 to 3: the cliff-top back nine
  ['hiddencove', 'all', { time: 'golden', sky: 'hazy' }],
  ['eaglecrest', 'front', { time: 'morning', sky: 'clear' }],
  ['twister', 'all', { time: 'midday', sky: 'clear' }],
  ['pebble', 'back', { time: 'golden', sky: 'clear' }],
  ['lavapoint', 'all', { time: 'sunset', sky: 'clear' }],
  ['kenwo', 'front', { time: 'midday', sky: 'overcast' }],
  ['fossil', 'all', { time: 'morning', sky: 'hazy' }],
  ['oldcourse', 'back', { time: 'midday', sky: 'clear' }],
  ['corallagoon', 'all', { time: 'midday', sky: 'clear' }],
  ['valley', 'front', { time: 'golden', sky: 'clear' }],
  ['skull', 'all', { time: 'golden', sky: 'clear' }],
  ['margaree', 'front', { time: 'midday', sky: 'clear' }],
  ['mars', 'all', { time: 'midday', sky: 'clear' }],
  ['eaglecrest', 'back', { time: 'golden', sky: 'clear' }],
  ['hollow', 'all', { time: 'midday', sky: 'clear' }],
  ['kenwo', 'back', { time: 'morning', sky: 'clear' }],
  ['pebble', 'front', { time: 'midday', sky: 'hazy' }],
  ['holly', 'all', { time: 'golden', sky: 'clear' }],
  ['oldcourse', 'front', { time: 'morning', sky: 'clear' }],
  ['valley', 'back', { time: 'midday', sky: 'clear' }],
];
const WEEK1 = 1000;   // the week of January 1, 2027 (week.js)
const FIRST = { y: 2026, m: 12 };

// the year and month (1 to 12) in Halifax, and the day of the month
export const halifaxNow = now => halifaxDate(now);
const ymKey = (y, m) => `${y}-${String(m).padStart(2, '0')}`;
// Holly Hills is December's challenge course, so it keeps its old ponds until the month is over: the new pond
// shapes reach it on January 1 (Halifax), and everyone plays December on the same water to the end.
export const NEW_WATER_FROM = { holly: '2027-01' };
export function keepsOldWater(courseId, now = new Date()) { const f = NEW_WATER_FROM[courseId]; if (!f) return false; const t = halifaxNow(now); return ymKey(t.y, t.m) < f; }
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const partOf = which => which === 'front' ? ', front 9' : which === 'back' ? ', back 9' : '';
// a course's name as it was in a given month (Holly Hills was renamed Snow Globe Hills once December's challenge on it ended)
export const nameIn = (c, ym) => c.was && ym < c.was.until ? c.was.name : c.name;
// a month's challenge (only December 2026 now); null outside the plan
function monthly(y, m, t) {
  const idx = (y - FIRST.y) * 12 + (m - FIRST.m); if (idx < 0 || idx >= PLAN.length) return null;
  const [id, which, cond] = PLAN[idx], c = COURSES.find(x => x.id === id); if (!c) return null;
  const ym = ymKey(y, m), daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate(), on = t && t.y === y && t.m === m;
  return {
    ym, y, m, month: MONTHS[m - 1], title: MONTHS[m - 1] + ' Challenge', lastTitle: MONTHS[m - 1] + ' winners', mid: `${ym}-15T16:00:00Z`,
    course: c, which, name: nameIn(c, ym) + partOf(which), key: 'mc-' + ym, holes: which === 'all' ? c.holes.length : 9,
    setup: { ...LOCK, seed: y * 100 + m, code: 'mc' + ym }, cond: { ...cond },
    daysLeft: on ? daysIn - t.d + 1 : 0, weekly: false,
  };
}
// a week's challenge, by its number (week.js)
function weekly(w, now) {
  if (w < WEEK1) return null;
  const [id, which, cond] = WEEKS[(w - WEEK1) % WEEKS.length], c = COURSES.find(x => x.id === id); if (!c) return null;
  const start = new Date(Date.UTC(2026, 11, 28 + (w - 1000) * 7, 16)), mid = new Date(start.getTime() + 3 * 864e5);
  const ym = 'w' + w;
  return {
    ym, week: w, month: 'This week\'s', title: 'Weekly Challenge', lastTitle: 'Last week\'s winners', mid: (w === WEEK1 ? new Date(Date.UTC(2027, 0, 2, 16)) : mid).toISOString(),
    course: c, which, name: c.name + partOf(which), key: 'wc-' + w, holes: 9,
    setup: { ...LOCK, seed: 700000 + w, code: 'wc' + w }, cond: { ...cond },
    daysLeft: weekNo(now) === w ? weekDaysLeft(now) : 0, weekly: true,
  };
}
// the challenge now (offset 0), or the one before it (-1), or the next (1): December's month, then the weeks
export function challenge(offset = 0, now = new Date()) {
  const t = halifaxNow(now);
  const inDec = t.y < 2027;
  // where "now" sits: December (as period -1) or a week from 1000 on
  const cur = inDec ? WEEK1 - 1 : weekNo(now), want = cur + offset;
  if (want === WEEK1 - 1) return monthly(2026, 12, t);
  if (want < WEEK1 - 1) return null;
  return weekly(want, now);
}
// a challenge's leaderboard key: December's month (mc-2026-12) or a week's (wc-1000); their standings are grouped by
// how each round was played
export const isChallengeKey = k => /^(mc|wc)-/.test(String(k || ''));
// every challenge so far, newest first: this week's, last week's ... back to December's month
export function pastChallenges(now = new Date(), most = 200) {
  const out = []; for (let k = 0; k > -most; k--) { const c = challenge(k, now); if (!c) break; out.push(c); } return out;
}
// a round in progress still belongs to the challenge it started in, even after midnight
export const sameMonth = (ch, now = new Date()) => { const c = challenge(0, now); return !!c && c.key === ch.key; };
export const samePeriod = sameMonth;
