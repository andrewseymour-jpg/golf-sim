// The online link while it is down: only the latest of each running state, stale swings dropped, shots and scores kept
// in order, and a room the server turned down not tried again.   node tests/net.test.mjs
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
globalThis.location = { search: '' };
const socks = [];
globalThis.WebSocket = class { constructor(u) { this.readyState = 0; this.sent = []; socks.push(this); } send(x) { this.sent.push(JSON.parse(x)); } close() { this.readyState = 3; this.onclose && this.onclose(); } };
const realSetTimeout = setTimeout; let clock = 1e12; Date.now = () => clock;
const { openRoom } = await import('../js/net.js');
const st = []; const room = openRoom('ABCD', () => { }, s => st.push(s));
const ws = socks[0];
ok(!!ws, 'online, it opens a socket');
// written while not joined yet
room.send('state', { n: 1 }); room.send('stance', { a: 1 }); room.send('hole', { h: 1 }); room.send('state', { n: 2 }); room.send('swing', { s: 'old' });
clock += 3000; room.send('swing', { s: 'new' }); room.send('hole', { h: 2 }); room.send('state', { n: 3 });
ws.readyState = 1; ws.onopen(); ws.onmessage({ data: JSON.stringify({ topic: 'realtime:golf-ABCD', event: 'phx_reply', payload: { status: 'ok' } }) });
const out = ws.sent.filter(m => m.event === 'broadcast').map(m => m.payload.event + ':' + JSON.stringify(m.payload.payload.d));
ok(out.join(' ') === 'stance:{"a":1} hole:{"h":1} swing:{"s":"new"} hole:{"h":2} state:{"n":3}', `after the drop: the latest state, the fresh swing, both scores in order (${out.join(' ')})`);
// a refused room: said once, not tried again
const r2 = openRoom('EFGH', () => { }, s => st.push('r2:' + s)); const w2 = socks[socks.length - 1];
w2.readyState = 1; w2.onopen(); w2.onmessage({ data: JSON.stringify({ topic: 'realtime:golf-EFGH', event: 'phx_reply', payload: { status: 'error' } }) });
const n = socks.length; w2.close(); await new Promise(r => realSetTimeout(r, 1300));
ok(socks.length === n && st.filter(s => s === 'r2:refused').length >= 1 && !st.includes('r2:reconnecting'), `a refused room isn't tried again (${st.filter(s => s.startsWith('r2')).join(', ')})`);
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
