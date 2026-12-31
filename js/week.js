// The week everyone shares, by the calendar in Halifax: a week starts at midnight on Monday there, for the golf
// challenge, Golf Poker and the Glass Field alike, so all three change at the same moment (Andrew, Dec 31: weekly
// poker, glass and a nine-hole golf round on the main screen). Week 1000 is the week of Monday, December 28, 2026.
const TZ = 'America/Halifax';
export function halifaxDate(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now instanceof Date ? now : new Date(now)).map(x => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day };
}
// the day's number (days since 1970) of a Halifax calendar date
export const dayNo = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 864e5);
const DAY0 = dayNo(2026, 12, 28);   // a Monday
export function halifaxDay(now = new Date()) { const t = halifaxDate(now); return dayNo(t.y, t.m, t.d); }
export function weekNo(now = new Date()) { return 1000 + Math.floor((halifaxDay(now) - DAY0) / 7); }
// days left in the week, today included (Monday 7, Sunday 1)
export function weekDaysLeft(now = new Date()) { return 7 - (((halifaxDay(now) - DAY0) % 7) + 7) % 7; }
