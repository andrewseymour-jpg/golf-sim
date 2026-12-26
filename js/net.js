// Links the phone (camera) and the projector (game) with a short room code.
// Uses Supabase Realtime broadcast (the same project and pattern as Shop Defense co-op).
// With no server settings it falls back to BroadcastChannel, which links two tabs of one browser (handy for testing).
import { CONFIG } from './config.js?v=1226.0706';

export function online() { return !!(CONFIG.supabaseUrl && CONFIG.supabaseKey) && !/[?&]local=1/.test(location.search); }

// prefix: 'golf-' for the phone camera's room, 'hlm-' for an online match (kept apart, so a player can use their
// phone as the camera while they're in a match)
export function openRoom(code, onMsg, onStatus, prefix = 'golf-') {
  const name = prefix + code.toUpperCase();
  const me = Math.random().toString(36).slice(2, 10);
  let ch;
  const wrapped = (ev, m) => { if (!m || m.from === me) return; onMsg(ev, m.d, m.from); };
  if (!online()) {
    const bc = new BroadcastChannel(name);
    bc.onmessage = e => wrapped(e.data.ev, e.data.p);
    setTimeout(() => onStatus && onStatus('open'), 0);
    ch = { send: (ev, p) => bc.postMessage({ ev, p }), close: () => bc.close() };
  } else ch = realtime(name, wrapped, onStatus);
  return { me, send: (ev, d) => ch.send(ev, { from: me, d }), close: () => ch.close() };
}

// Supabase Realtime speaks the Phoenix channel protocol over a WebSocket
function realtime(name, onMsg, onStatus) {
  const C = CONFIG;
  const base = C.supabaseUrl.trim().replace(/\/+$/, '');
  const url = base.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(C.supabaseKey) + '&vsn=1.0.0';
  const topic = 'realtime:' + name;
  let ws, ref = 0, joined = false, hb = null, closed = false, retry = 0, refused = false;
  const queue = [];
  function connect() {
    onStatus && onStatus('connecting');
    ws = new WebSocket(url);
    ws.onopen = () => {
      ws.send(JSON.stringify({ topic, event: 'phx_join', ref: String(++ref), join_ref: '1',
        payload: Object.assign({ config: { broadcast: { self: false, ack: false }, presence: { key: '' }, private: false } }, /^eyJ/.test(C.supabaseKey) ? { access_token: C.supabaseKey } : {}) }));
      hb = setInterval(() => { if (ws.readyState === 1) ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++ref) })); }, 25000);
    };
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.topic !== topic) return;
      if (m.event === 'phx_reply' && m.payload && m.payload.status === 'ok' && !joined) { joined = true; retry = 0; onStatus && onStatus('open'); queue.splice(0).forEach(x => ws.send(x)); }
      // the server answered but turned the room down: Realtime is set to private channels only
      else if (m.event === 'phx_reply' && m.payload && m.payload.status === 'error') { refused = true; onStatus && onStatus('refused'); }
      else if (m.event === 'broadcast' && m.payload) onMsg(m.payload.event, m.payload.payload);
    };
    ws.onerror = () => onStatus && onStatus(refused ? 'refused' : 'error');
    ws.onclose = () => { clearInterval(hb); joined = false; if (!closed) { onStatus && onStatus(refused ? 'refused' : 'reconnecting'); setTimeout(connect, Math.min(8000, 1000 * ++retry)); } };
  }
  connect();
  return {
    send(ev, p) {
      const x = JSON.stringify({ topic, event: 'broadcast', ref: String(++ref), join_ref: '1', payload: { type: 'broadcast', event: ev, payload: p } });
      if (joined && ws.readyState === 1) ws.send(x); else if (queue.length < 50) queue.push(x);
    },
    close() { closed = true; try { ws.close(); } catch (e) { } }
  };
}

export function newCode() { return Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random() * 23)]).join(''); }
