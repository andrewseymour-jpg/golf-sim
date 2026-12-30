// Swing-reader recordings (Andrew, Dec 29: "Is there a way to troubleshoot mis-hit shots the game interprets? ... It
// would be great to help you train"). "Not a swing" and "Missed my swing" each keep the last 10 seconds of what the
// camera's swing reader saw: the positions of the body's joints, the reader's state frame by frame, what it decided,
// its limits and how fast it was reading. Never a picture or video. The last 20 are kept on this device, in the
// browser's own storage, and can be saved as one file from Settings.
const DB = 'homelinks_reads', STORE = 'reads', KEEP = 20;
let dbp = null;
function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') { rej(new Error('no storage')); return; }
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }).catch(e => { dbp = null; throw e; });
  return dbp;
}
const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction(STORE, mode), st = t.objectStore(STORE); let out; const q = fn(st); if (q) q.onsuccess = () => { out = q.result; }; t.oncomplete = () => res(out); t.onerror = () => rej(t.error); }); };

// the list, newest first, without the joint frames (for Settings)
export async function listReads() {
  try { const all = await tx('readonly', st => st.getAll()); return (all || []).sort((a, b) => b.at - a.at).map(r => ({ id: r.id, at: r.at, kind: r.kind, where: r.where, said: r.said, frames: r.data && r.data.frames ? r.data.frames.length : 0 })); }
  catch (e) { return []; }
}
// keep one, and drop the oldest past 20
export async function addRead(rec) {
  const r = { id: rec.at + '-' + Math.random().toString(36).slice(2, 7), ...rec };
  try {
    await tx('readwrite', st => st.put(r));
    const all = await tx('readonly', st => st.getAllKeys());
    const old = (all || []).slice().sort().reverse().slice(KEEP);   // ids start with the time, so they sort by it
    if (old.length) await tx('readwrite', st => { old.forEach(k => st.delete(k)); return null; });
    return r.id;
  } catch (e) { return null; }
}
export async function clearReads() { try { await tx('readwrite', st => st.clear()); return true; } catch (e) { return false; } }
// all of them as one file's text
export async function readsFile(about) {
  let all = [];
  try { all = (await tx('readonly', st => st.getAll())) || []; } catch (e) { }
  all.sort((a, b) => a.at - b.at);
  return JSON.stringify({ what: about, made: new Date().toISOString(), count: all.length, recordings: all });
}

// Swing Training's kept swings (Dec 30): each one with what was asked, whether the reader counted it on its own, and
// its joint positions only, never a picture. Kept on this device, in a store of their own (the newest 400), so the
// reader can later be checked against everything a player has trained.
const TDB = 'homelinks_training', TSTORE = 'swings', TKEEP = 400;
let tdbp = null;
function topen() {
  if (tdbp) return tdbp;
  tdbp = new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') { rej(new Error('no storage')); return; }
    const r = indexedDB.open(TDB, 1);
    r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains(TSTORE)) db.createObjectStore(TSTORE, { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }).catch(e => { tdbp = null; throw e; });
  return tdbp;
}
const ttx = async (mode, fn) => { const db = await topen(); return new Promise((res, rej) => { const t = db.transaction(TSTORE, mode), st = t.objectStore(TSTORE); let out; const q = fn(st); if (q) q.onsuccess = () => { out = q.result; }; t.oncomplete = () => res(out); t.onerror = () => rej(t.error); }); };
export async function addTrainSwing(rec) {
  const r = { id: rec.at + '-' + Math.random().toString(36).slice(2, 7), ...rec };
  try {
    await ttx('readwrite', st => st.put(r));
    const all = await ttx('readonly', st => st.getAllKeys());
    const old = (all || []).slice().sort().reverse().slice(TKEEP);
    if (old.length) await ttx('readwrite', st => { old.forEach(k => st.delete(k)); return null; });
    return r.id;
  } catch (e) { return null; }
}
export async function trainSwings(player) {
  try { const all = (await ttx('readonly', st => st.getAll())) || []; return all.filter(r => !player || r.player === player).sort((a, b) => a.at - b.at); } catch (e) { return []; }
}
