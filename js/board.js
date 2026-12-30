// The global leaderboard: rounds posted under a nickname, per course, with how each was played.
// It talks to two functions made by supabase/golf-setup.sql and needs no sign-in. Everything here is
// optional: if the functions aren't there or the network is down, the game carries on and says so.
import * as PR from './pokerrank.js?v=7a819badc8';
import { CONFIG } from './config.js?v=59d2fa6ed7';

const base = () => (CONFIG.supabaseUrl || '').trim().replace(/\/+$/, '');
export const BADGE = { keys: 'Keyboard', stick: 'Stick', club: 'Club and ball' };
// the level a round was played at, shown small beside the way of playing (supabase/levels.sql)
export const LEVEL = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced', custom: 'Custom' };
export const LEVEL_SHORT = { beginner: 'Beg', intermediate: 'Int', advanced: 'Adv', custom: 'Cust' };
export let boardState = 'unknown';   // 'on', 'missing' (not set up on the server), 'offline'

// one id per browser, so the server can stop one browser posting too often
export function deviceId() {
  let d = null; try { d = localStorage.getItem('homelinks_dev'); } catch (e) { }
  if (!d || d.length < 8) { d = 'd' + Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''); try { localStorage.setItem('homelinks_dev', d); } catch (e) { } }
  return d;
}
// a board for each course and each part of it (front or back nine of an 18) and each generated layout
export function boardKey(c, which) {
  // a course that has been redesigned gets a fresh board (its layout number), so old scores from the old holes
  // stay on the server under the old board and are never compared with the new ones
  const id = c.generated ? `gen${c.seed}-${c.holes.length}` : String(c.id || '').toLowerCase().replace(/[^a-z0-9_-]/g, '') + (c.layout > 1 ? '-v' + c.layout : '');
  return (id + (which && which !== 'all' && c.holes.length >= 18 ? ':' + which : '')).slice(0, 40);
}
// the same rules the server uses, so a nickname is fixed before it's sent
export function cleanNick(s) { return String(s || '').replace(/[^A-Za-z0-9 ._'-]/g, '').replace(/\s+/g, ' ').trim().replace(/^[^A-Za-z0-9]+/, '').slice(0, 16); }

export async function rpc(fn, body) {
  if (!base() || !CONFIG.supabaseKey) { boardState = 'offline'; throw new Error('The leaderboard is not connected'); }
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(`${base()}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: CONFIG.supabaseKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
    const txt = await r.text(); let data = null; try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
    if (!r.ok) {
      const m = (data && (data.message || data.msg || data.error)) || ('HTTP ' + r.status);
      if (r.status === 404 || /could not find the function|schema cache|does not exist/i.test(m)) { boardState = 'missing'; throw new Error('The leaderboard is not set up on the server yet'); }
      boardState = 'on'; throw new Error(m);
    }
    boardState = 'on'; return data;
  } catch (e) {
    if (e.name === 'AbortError' || /fetch|network/i.test(e.message)) { boardState = 'offline'; throw new Error('Could not reach the leaderboard'); }
    throw e;
  } finally { clearTimeout(t); }
}
// post a finished round; resolves to its place on the board
// A round with automatic putting goes on its own way of playing's board with an "automatic putts" note, once the
// server knows about that note (supabase/ghosts-and-auto-putt.sql). Until then it goes with the keyboard rounds,
// since putting for you is like the keyboard's help. Returns { place, board } (the board it went on).
// Each post sends its level too once the server knows about it (supabase/levels.sql); until then, or for a round
// with no level, it posts just as before.
let levelsMissing = false;
async function submit(body, level) {
  if (level && !levelsMissing) {
    try { return await rpc('hl_board_submit', Object.assign({}, body, { p_level: level })); }
    catch (e) { if (boardState !== 'missing') throw e; levelsMissing = true; }
  }
  return rpc('hl_board_submit', body);
}
export async function postRound({ course, courseName, nickname, input, card, pars, seconds, autoPutt, shots, kb, back, level }) {
  if (level && !LEVEL[level]) level = null;
  const body = { p_course: course, p_course_name: String(courseName).slice(0, 60), p_nickname: cleanNick(nickname), p_input: input, p_card: card, p_pars: pars, p_seconds: Math.round(seconds), p_device: deviceId() };
  // shots taken back with "Not a swing", shown with an asterisk like keyboard shots, once the server knows about them
  // (supabase/practice-games.sql); until then the round posts as before, without the note
  if (back > 0 && Array.isArray(shots) && shots.length === card.length) {
    try { const place = await submit(Object.assign({}, body, { p_shots: shots, p_auto_putt: !!autoPutt && input !== 'keys', p_kb_shots: input === 'keys' ? 0 : Math.round(kb || 0), p_taken_back: Math.round(back) }), level); return { place: +place, board: input, noted: !!autoPutt, kb, back }; }
    catch (e) { if (boardState !== 'missing') throw e; }
  }
  // keyboard shots in a camera round, shown on the board with an asterisk, once the server knows about them
  // (supabase/keyboard-shots.sql); until then the round posts just as before
  if (kb > 0 && input !== 'keys' && Array.isArray(shots) && shots.length === card.length) {
    try { const place = await submit(Object.assign({}, body, { p_shots: shots, p_auto_putt: !!autoPutt, p_kb_shots: Math.round(kb) }), level); return { place: +place, board: input, noted: !!autoPutt, kb }; }
    catch (e) { if (boardState !== 'missing') throw e; }
  }
  // where each shot came to rest, for the ghosts, once the server knows about them (supabase/ghosts-and-auto-putt.sql)
  if (Array.isArray(shots) && shots.length === card.length) {
    try { const place = await submit(Object.assign({}, body, { p_shots: shots, p_auto_putt: !!autoPutt && input !== 'keys' }), level); return { place: +place, board: input, noted: !!autoPutt }; }
    catch (e) { if (boardState !== 'missing') throw e; }
  }
  if (autoPutt && input !== 'keys') {
    try { const place = await submit(Object.assign({}, body, { p_auto_putt: true }), level); return { place: +place, board: input, noted: true }; }
    catch (e) { if (boardState !== 'missing') throw e; }
    const place = await submit(Object.assign({}, body, { p_input: 'keys' }), level);
    return { place: +place, board: 'keys', noted: false };
  }
  const place = await submit(body, level);
  return { place: typeof place === 'number' ? place : +place, board: input };
}
// the best rounds on a board: [{ place, nickname, input, strokes, to_par, played }]
export async function topRounds(course, holes, input = null, limit = 20) {
  const rows = await rpc('hl_board_top', { p_course: course, p_holes: holes, p_input: input || null, p_limit: limit });
  return Array.isArray(rows) ? rows : [];
}
export const toPar = v => v === 0 ? 'E' : v > 0 ? '+' + v : String(v);
export const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
// ghosts: the best few players' resting spots on one hole (1 = the first hole): [{ nickname, input, to_par, shots: [[x, d], ...] }]
export async function ghosts(course, holes, hole, limit = 4) {
  const rows = await rpc('hl_board_ghosts', { p_course: course, p_holes: holes, p_hole: hole, p_limit: limit });
  return Array.isArray(rows) ? rows.filter(r => r && Array.isArray(r.shots) && r.shots.length) : [];
}

// ---- the practice games' weekly fields (supabase/practice-games.sql) ----
// p_shots: each ball's points; resolves to the score's place this week
// Golf poker's second version (Dec 30) posts its seven balls and one 0 after them, so its scores can be told from the
// first version's (seven) on the same weekly board, with no change on the server: the board shows only these, ranked
// among themselves.
// Its third version (later on Dec 30) posts nine numbers that carry the hand's five cards and add up to its place in
// poker order (js/pokerrank.js), so the board's own total sorts hands by poker rules and each line can show its cards.
const POKER_V2 = 8;
export async function practicePost({ game, week, nickname, input, shots, seconds, hand }) {
  const sh = shots.map(v => Math.max(0, Math.round(v)));
  if (game === 'poker' && sh.length < POKER_V2) while (sh.length < POKER_V2) sh.push(0);
  const place = await rpc('hl_practice_submit', { p_game: game, p_week: week, p_nickname: nickname, p_input: input, p_shots: sh, p_seconds: Math.round(seconds), p_device: deviceId() });
  if (game !== 'poker') return +place;
  // the place in poker order: hands above this one, from everyone else's best this week (true ties share a place)
  const me = String(nickname).toLowerCase(), mine = hand || PR.rowHand({ shots: sh, score: sh.reduce((a, b) => a + b, 0) });
  const rows = (await practiceTop(game, week, 50)).filter(r => r.nickname.toLowerCase() !== me);
  return 1 + rows.filter(r => mine && PR.cmpKey(r.hand.key, mine.key) > 0).length;
}
export async function practiceTop(game, week, limit = 10) {
  const rows = await rpc('hl_practice_top', { p_game: game, p_week: week, p_limit: game === 'poker' ? 50 : limit });
  if (!Array.isArray(rows)) return [];
  if (game !== 'poker') return rows;
  // the second and third versions' scores, in poker order, each with its hand (the third's points are its class)
  return PR.rankRows(rows.filter(r => Array.isArray(r.shots) && (r.shots.length === POKER_V2 || r.shots.length === PR.POST_LEN)))
    .map(r => ({ ...r, points: r.hand.score })).slice(0, limit);
}
