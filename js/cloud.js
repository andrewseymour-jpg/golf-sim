// Cloud saves, round history and course records on the Supabase project (tables made by supabase/home-links.sql).
// Everything here is optional: if the tables aren't there, sign-ins are off or the network is down,
// the game carries on with what's saved in this browser and says so in Settings.
import { CONFIG } from './config.js?v=59d2fa6ed7';

const SESS = 'homelinks_cloud';
const base = () => (CONFIG.supabaseUrl || '').trim().replace(/\/+$/, '');
let sess = null, state = 'off', lastError = '';
try { sess = JSON.parse(localStorage.getItem(SESS) || 'null'); } catch (e) { sess = null; }
const keep = () => { try { localStorage.setItem(SESS, JSON.stringify(sess)); } catch (e) { } };

export function cloudState() { return { state, email: sess && sess.user && sess.user.email || '', anon: !!(sess && sess.user && sess.user.is_anonymous), error: lastError }; }

async function req(path, opts = {}, auth = true) {
  if (!base() || !CONFIG.supabaseKey) throw new Error('no server');
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), opts.timeout || 7000);
  const h = Object.assign({ apikey: CONFIG.supabaseKey, 'Content-Type': 'application/json' }, opts.headers || {});
  if (auth && sess && sess.access_token) h.Authorization = 'Bearer ' + sess.access_token;
  try {
    const r = await fetch(base() + path, { method: opts.method || 'GET', headers: h, body: opts.body ? JSON.stringify(opts.body) : undefined, signal: ctl.signal });
    const txt = await r.text(); let data = null; try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
    if (!r.ok) { const m = (data && (data.msg || data.message || data.error_description || data.error)) || ('HTTP ' + r.status); const err = new Error(m); err.status = r.status; throw err; }
    return data;
  } finally { clearTimeout(t); }
}
function setSession(d) {
  if (!d || !d.access_token) return false;
  sess = { access_token: d.access_token, refresh_token: d.refresh_token, expires_at: Date.now() / 1000 + (d.expires_in || 3600), user: d.user || (sess && sess.user) };
  keep(); return true;
}
// a sign-in for this browser: the saved one, refreshed if needed, or a new anonymous one
let lastFail = 0;
export async function ensureSession(force) {
  if (!force && state === 'off' && Date.now() - lastFail < 60000) return false;
  try {
    if (sess && sess.refresh_token && Date.now() / 1000 > (sess.expires_at || 0) - 60) {
      setSession(await req('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: sess.refresh_token } }, false));
    }
    if (!sess || !sess.access_token) setSession(await req('/auth/v1/signup', { method: 'POST', body: { data: {} } }, false));
    state = 'on'; lastError = '';
    return true;
  } catch (e) {
    state = 'off'; lastFail = Date.now(); lastError = /anonymous/i.test(e.message) ? 'Anonymous sign-ins are off on the server' : tableHint(e);
    if (e.status === 400 || e.status === 401) { sess = null; keep(); }
    return false;
  }
}
// sign in with an emailed code, so the same player shows up on every device
export async function sendCode(email) { await req('/auth/v1/otp', { method: 'POST', body: { email, create_user: true } }, false); }
export async function verifyCode(email, code) {
  const d = await req('/auth/v1/verify', { method: 'POST', body: { type: 'email', email, token: String(code).trim() } }, false);
  setSession(d); state = 'on'; return true;
}
export function signOut() { sess = null; keep(); state = 'off'; }

// profiles: one row of JSON per sign-in
export async function loadProfile() {
  if (!(await ensureSession(true))) return null;
  try { const rows = await req('/rest/v1/hl_profiles?select=data,updated_at&limit=1'); return rows && rows[0] ? rows[0] : null; }
  catch (e) { lastError = tableHint(e); return null; }
}
let saveTimer = null, pending = null;
export function saveProfile(data) {
  pending = data; clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    if (!(await ensureSession())) return;
    try { await req('/rest/v1/hl_profiles', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { user_id: sess.user && sess.user.id, data: pending, updated_at: new Date().toISOString() } }); lastError = ''; }
    catch (e) { lastError = tableHint(e); }
  }, 1500);
}
export async function saveRound(r) {
  if (!(await ensureSession())) return false;
  try { await req('/rest/v1/hl_rounds', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: r }); return true; } catch (e) { lastError = tableHint(e); return false; }
}
export async function addRecord(r) {
  if (!(await ensureSession())) return false;
  try { await req('/rest/v1/hl_records', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: r }); return true; } catch (e) { lastError = tableHint(e); return false; }
}
// the best few on a course: lowest rounds, longest drives, closest shots
export async function topRecords(course, kind, holes, n = 5) {
  try {
    const order = kind === 'drive' ? 'value.desc' : 'value.asc';
    return await req(`/rest/v1/hl_records?select=player,value,created_at&course=eq.${encodeURIComponent(course)}&kind=eq.${kind}&holes=eq.${holes}&order=${order}&limit=${n}`, {}, false);
  } catch (e) { lastError = tableHint(e); return []; }
}
function tableHint(e) { return /relation|does not exist|schema cache/i.test(e.message) ? 'The Cozy Links tables are not set up on the server yet' : /fetch|network|abort/i.test(e.message) || e.name === 'AbortError' ? 'Could not reach the server' : e.message; }
