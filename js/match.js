// Online matches: play with people in other places, live or in your own time.
// Everyone in a match plays the same course, holes, wind and conditions on their own device, by keyboard, stick or
// club, under a nickname (no accounts, no sign-ins).
//  - Live: shots and scores go to everyone over Supabase Realtime (a room of its own, apart from the phone camera's).
//  - In your own time: each card is kept by the functions in supabase/golf-setup.sql, so the match shows whose score
//    is in and the result once all are done. Until that script is run, live play still works and the rest says so.
import { rpc, deviceId, cleanNick } from './board.js?v=938d8e9ded';
import { openRoom, online } from './net.js?v=a340f4b2b0';

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const newMatchCode = () => Array.from({ length: 5 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);

// a small seeded random source, so every device in a match gets the same wind
export function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// the match's settings travel in its link too, so a link works even before the setup script is run
export function encodeSetup(m) { return btoa(unescape(encodeURIComponent(JSON.stringify(m)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
export function decodeSetup(s) { try { const j = JSON.parse(decodeURIComponent(escape(atob(String(s).replace(/-/g, '+').replace(/_/g, '/'))))); return checkSetup(j); } catch (e) { return null; } }
// only the fields a match uses, each checked
export function checkSetup(j) {
  if (!j || typeof j !== 'object') return null;
  const code = cleanCode(j.code); if (code.length !== 5) return null;
  const out = { code, id: typeof j.id === 'string' ? j.id.slice(0, 40) : null, gen: null, which: ['all', 'front', 'back', 't1', 't2', 't3', 't4', 't5', 't6'].includes(j.which) ? j.which : 'all',
    name: String(j.name || '').slice(0, 60), wind: String(j.wind || 'off').slice(0, 12), seed: Number.isInteger(j.seed) ? j.seed : 1,
    firm: String(j.firm || '').slice(0, 12), greens: String(j.greens || '').slice(0, 12), holes: Number.isInteger(j.holes) ? j.holes : 0 };
  if (j.gen && Number.isInteger(j.gen.seed) && Number.isInteger(j.gen.n)) out.gen = { seed: j.gen.seed, n: j.gen.n };
  if (!out.id && !out.gen) return null;
  return out;
}
export const matchLink = m => location.origin + location.pathname + '?match=' + m.code + '&m=' + encodeSetup(m);

// ---- kept matches (needs supabase/golf-setup.sql) ----
export let storeState = 'unknown';   // 'on', 'missing', 'offline'
async function call(fn, body) {
  try { const r = await rpc(fn, body); storeState = 'on'; return r; }
  catch (e) { storeState = /not set up/.test(e.message) ? 'missing' : /reach|not connected/.test(e.message) ? 'offline' : 'on'; throw e; }
}
export async function createMatch(m, courseKey, pars) {
  for (let k = 0; k < 4; k++) {
    try { await call('hl_match_create', { p_code: m.code, p_course: courseKey, p_course_name: m.name, p_pars: pars, p_setup: m, p_device: deviceId() }); return m.code; }
    catch (e) { if (/code is taken/.test(e.message)) { m.code = newMatchCode(); continue; } throw e; }
  }
  throw new Error('Could not find a free match code');
}
export async function getMatch(code) { const r = await call('hl_match_get', { p_code: cleanCode(code) }); return r && r.code ? r : null; }
// kb: keyboard shots in a camera round, shown with an asterisk (supabase/keyboard-shots.sql); until that script is
// run, the card is kept without it
export async function postCard(code, nick, input, card, done, kb = 0) {
  const body = { p_code: code, p_device: deviceId(), p_nickname: cleanNick(nick), p_input: input, p_card: card, p_done: !!done };
  if (kb > 0) { try { return await call('hl_match_play', { ...body, p_kb_shots: kb }); } catch (e) { if (storeState !== 'missing') throw e; } }
  return call('hl_match_play', body);
}

// ---- this device's matches, newest first ----
const MKEY = 'homelinks_matches_v1';
export function myMatches() { try { const a = JSON.parse(localStorage.getItem(MKEY) || '[]'); return Array.isArray(a) ? a.map(checkSetup).filter(Boolean).slice(0, 12) : []; } catch (e) { return []; } }
export function rememberMatch(m) { const a = myMatches().filter(x => x.code !== m.code); a.unshift(m); try { localStorage.setItem(MKEY, JSON.stringify(a.slice(0, 12))); } catch (e) { } }

// ---- live ----
// One room per match. Messages: 'hello' (who's here and how they stand), 'shot', 'hole', 'done', 'ask' (asking
// for the match's settings) and 'setup' (the answer). Each carries the sender's nickname and card so far.
export function liveRoom(code, onMsg, onStatus) { return openRoom(code, onMsg, onStatus, 'hlm-'); }
// live play works whenever a room can open (over Realtime, or between tabs of one browser for testing);
// kept matches need the server
export const liveOn = () => true;
export const storeOn = () => online();

// standings: total against par for the holes played, lowest first; a finished card ahead of an unfinished one on ties
export function standings(players, pars, holes) {
  return players.map(p => {
    const card = (p.card || []).filter(v => Number.isFinite(v));
    const strokes = card.reduce((a, v) => a + v, 0), par = card.reduce((a, v, i) => a + (pars[i] || 0), 0);
    return { ...p, thru: card.length, strokes, toPar: strokes - par, done: !!p.done || card.length >= holes };
  }).sort((a, b) => a.toPar - b.toPar || b.thru - a.thru || a.nickname.localeCompare(b.nickname));
}
