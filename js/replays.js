// The shared replay bank: a shot's replay saved under a title and a nickname, for everyone who plays to watch.
// A saved replay is the ball's own recorded path (squeezed: points that lie on the line between their neighbours are
// left out, the rest kept to the centimetre and millisecond), its bounces and sounds, and the hole's light, weather,
// wind and tide. No camera picture or swing clip is ever part of it. It talks to the functions made by
// supabase/ghosts-and-replays.sql, with the leaderboard's own connection, and needs no sign-in.
import { rpc, deviceId, cleanNick, boardState } from './board.js?v=38517382a9';
export { boardState };

const MINE = 'homelinks_myreplays';
export const myReplays = () => { try { const l = JSON.parse(localStorage.getItem(MINE) || '[]'); return new Set(Array.isArray(l) ? l.filter(Number.isFinite) : []); } catch (e) { return new Set(); } };
const remember = (id, on) => { const s = myReplays(); if (on) s.add(id); else s.delete(id); try { localStorage.setItem(MINE, JSON.stringify([...s].slice(-300))); } catch (e) { } };

// a short fingerprint of a hole's design, so a replay can tell when the hole has been changed since
export function holePrint(spec) {
  const s = JSON.stringify(spec, (k, v) => k === 'name' || k === '_no' ? undefined : v) || '';
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(36);
}

// drop points that a straight line between their neighbours already gives to within 2 cm (bounces and the cup keep
// every point that matters, as those bend the path)
function simplify(P, tol = 0.02) {
  if (P.length < 3) return P.slice();
  const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1;
  const stack = [[0, P.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(), A = P[a], B = P[b], dt = (B.t - A.t) || 1e-9;
    let worst = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const q = P[i], k = (q.t - A.t) / dt;
      const e = Math.hypot(q.x - (A.x + (B.x - A.x) * k), q.y - (A.y + (B.y - A.y) * k), q.z - (A.z + (B.z - A.z) * k));
      if (e > worst) { worst = e; at = i; }
    }
    if (worst > tol && at > 0) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return P.filter((_, i) => keep[i]);
}
const KINDS = new Set(['bounce', 'tree', 'rock', 'moose', 'splash', 'skip', 'drop', 'rim', 'pin', 'pad', 'lava']);
const r2 = v => Math.round(v * 100) / 100;

// a shot's record (G.lastRec) as the bank keeps it
export function encodeRec(rec) {
  const pts = simplify(rec.path || []).slice(0, 2000), p = [];
  let px = 0, py = 0, pz = 0, pt = 0;
  for (const q of pts) {
    const x = Math.round(q.x * 100), y = Math.round(q.y * 100), z = Math.round(q.z * 100), t = Math.round(q.t * 1000);
    p.push(x - px, y - py, z - pz, t - pt); px = x; py = y; pz = z; pt = t;
  }
  const e = (rec.evs || []).filter(v => KINDS.has(v.kind)).slice(0, 200).map(v => [Math.round((v.at || 0) * 1000), v.kind, String(v.surf || '').slice(0, 12), Math.round((v.speed || 0) * 100), String(v.pad || '').slice(0, 12)]);
  const pt3 = q => q ? [r2(q.x), r2(q.y), r2(q.z)] : null;
  return { v: 1, p, e, tf: r2(rec.tFly || 0), end: r2(rec.end || 0), s: pt3(rec.start), l: pt3(rec.land), auto: !!rec.auto };
}
// and back, checking every value, since anyone could have saved it
export function decodeRec(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.p) || d.p.length < 8 || d.p.length % 4) return null;
  const path = []; let x = 0, y = 0, z = 0, t = 0;
  for (let i = 0; i < d.p.length; i += 4) {
    const a = d.p.slice(i, i + 4); if (!a.every(Number.isFinite)) return null;
    x += a[0]; y += a[1]; z += a[2]; t += a[3];
    if (Math.abs(x) > 300000 || Math.abs(z) > 300000 || Math.abs(y) > 100000 || t < 0 || t > 120000) return null;
    path.push({ x: x / 100, y: y / 100, z: z / 100, t: t / 1000 });
  }
  const evs = (Array.isArray(d.e) ? d.e : []).filter(v => Array.isArray(v) && Number.isFinite(v[0]) && KINDS.has(v[1]))
    .map(v => ({ at: v[0] / 1000, kind: v[1], surf: String(v[2] || '').replace(/[^a-z]/g, '').slice(0, 12), speed: Number.isFinite(v[3]) ? v[3] / 100 : 0, pad: String(v[4] || '').replace(/[^a-z]/g, '').slice(0, 12), done: false }));
  const pt3 = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite) ? { x: a[0], y: a[1], z: a[2] } : null;
  const last = path[path.length - 1], num = (v, dflt) => Number.isFinite(v) ? Math.max(0, Math.min(120, v)) : dflt;
  return { path, evs, tFly: num(d.tf, 0), end: num(d.end, last.t), start: pt3(d.s) || { ...path[0] }, land: pt3(d.l) || { ...path[0] }, auto: !!d.auto };
}
// only the light, weather, wind and tide that the picture uses
export function cleanCond(c) {
  if (!c || typeof c !== 'object') return null;
  const out = {};
  for (const k of ['time', 'sky', 'rain', 'fog', 'tide', 'season', 'wx']) if (c[k] != null && (typeof c[k] === 'string' ? c[k].length < 24 : typeof c[k] === 'number' || typeof c[k] === 'boolean')) out[k] = c[k];
  if (Array.isArray(c.fogHoles)) out.fogHoles = c.fogHoles.filter(Number.isFinite).slice(0, 18);
  if (c.wind && typeof c.wind === 'object' && Number.isFinite(c.wind.speed) && Number.isFinite(c.wind.dir)) out.wind = { speed: Math.max(0, Math.min(40, c.wind.speed)), dir: c.wind.dir };
  if (c.cid != null) out.cid = String(c.cid).replace(/[^a-z0-9_-]/gi, '').slice(0, 40);
  if (c.which != null) out.which = ['all', 'front', 'back', 't1', 't2', 't3', 't4', 't5', 't6'].includes(c.which) ? c.which : 'all';
  if (c.gen && Number.isFinite(c.gen.seed) && Number.isFinite(c.gen.n)) out.gen = { seed: c.gen.seed, n: c.gen.n };
  if (c.ym != null) out.ym = String(c.ym).replace(/[^0-9w-]/g, '').slice(0, 8);
  if (Number.isFinite(c.idx)) out.idx = Math.max(0, Math.min(17, Math.round(c.idx)));
  return out;
}

export async function save({ course, courseName, hole, holeNo, par, title, nickname, input, sig, build, cond, rec }) {
  const id = await rpc('hl_replay_save', {
    p_course: course, p_course_name: String(courseName).slice(0, 60), p_hole: hole, p_hole_no: holeNo, p_par: par,
    p_title: String(title).replace(/\s+/g, ' ').trim().slice(0, 40), p_nickname: cleanNick(nickname), p_input: input,
    p_device: deviceId(), p_sig: sig || null, p_build: build || null, p_cond: cleanCond(cond), p_data: encodeRec(rec)
  });
  const n = +id; if (Number.isFinite(n)) remember(n, true);
  return n;
}
export async function list({ sort = 'date', course = null, nickname = null, limit = 40, offset = 0 } = {}) {
  const rows = await rpc('hl_replay_list', { p_sort: sort, p_course: course, p_nickname: nickname, p_limit: limit, p_offset: offset });
  return Array.isArray(rows) ? rows : [];
}
export async function get(id) {
  const rows = await rpc('hl_replay_get', { p_id: id });
  const r = Array.isArray(rows) ? rows[0] : rows;
  if (!r) throw new Error('That replay has been deleted');
  const rec = decodeRec(r.data); if (!rec) throw new Error('That replay can\u2019t be read');
  return { ...r, cond: cleanCond(r.cond), rec };
}
export async function remove(id) {
  const ok = await rpc('hl_replay_delete', { p_id: id, p_device: deviceId() });
  if (ok) remember(id, false);
  return !!ok;
}
// a title is 2 to 40 letters, numbers, spaces and a little punctuation (the server checks the same)
export const cleanTitle = s => String(s || '').replace(/[^\p{L}\p{N} .,'!?&():#/+-]/gu, '').replace(/\s+/g, ' ').trim().replace(/^[^\p{L}\p{N}]+/u, '').slice(0, 40);
