// Manual smoke test for the FWF relay against a local `wrangler dev`.
// Run:  npx wrangler dev --port 8787   (in another shell)
// Then: node test/smoke-local.mjs [base]
// Covers: create/join validation, WS lobby, ready -> start, input/snap
// forwarding, host end, disconnect -> paused -> 30 s forfeit.
const BASE = process.argv[2] || 'http://127.0.0.1:8787';
const WS_BASE = BASE.replace(/^http/, 'ws');
const belt = (cat) => ({ v: 1, cat, strap: 'crimson', plate: 'classic', finish: 'bronze', gem: 'ruby' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
function check(name, ok, extra = '') {
  if (ok) { pass++; console.log(`  ok  ${name}`); }
  else { fail++; console.log(`  FAIL ${name} ${extra}`); }
}
async function post(path, body) {
  const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
function connect(code, token) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${WS_BASE}/room/${code}?token=${token}`);
    const seen = [];
    ws.onmessage = (ev) => { try { seen.push(JSON.parse(ev.data)); } catch {} };
    ws.onerror = () => reject(new Error('ws error'));
    ws.onopen = () => resolve({ ws, seen });
  });
}
const waitFor = async (seen, pred, ms = 5000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const hit = seen.find(pred); if (hit) return hit; await sleep(50); }
  return null;
};

console.log('== validation ==');
let r = await post('/api/rooms/create', { name: 'Host', cat: 'Whiskers', belt: belt('Whiskers') });
check('bad cat -> 400', r.status === 400, JSON.stringify(r.body));
r = await post('/api/rooms/create', { name: 'Host', cat: 'Moxie', belt: { v: 2, cat: 'Moxie', strap: 'crimson', plate: 'classic', finish: 'bronze', gem: 'ruby' } });
check('bad belt version -> 400', r.status === 400);
r = await post('/api/rooms/join', { code: 'BAD', name: 'G', cat: 'Mabel', belt: belt('Mabel') });
check('bad code format -> 400', r.status === 400);
r = await post('/api/rooms/join', { code: 'ABCDEF', name: 'G', cat: 'Mabel', belt: belt('Mabel') });
check('join missing room -> 404', r.status === 404, JSON.stringify(r.body));

console.log('== lobby + match ==');
r = await post('/api/rooms/create', { name: 'Kyle', cat: 'Moxie', belt: belt('Moxie') });
check('create -> 200 + code', r.status === 200 && /^[A-HJ-NP-Z2-9]{6}$/.test(r.body.code), JSON.stringify(r.body));
const { code, token: hostToken } = r.body;
r = await post('/api/rooms/join', { code, name: 'Guest', cat: 'Mabel', belt: belt('Mabel') });
check('join -> 200 + host info', r.status === 200 && r.body.host?.cat === 'Moxie', JSON.stringify(r.body));
const guestToken = r.body.token;
r = await post('/api/rooms/join', { code, name: 'Third', cat: 'Margo', belt: belt('Margo') });
check('third join -> 409', r.status === 409, JSON.stringify(r.body));

const host = await connect(code, hostToken);
const guest = await connect(code, guestToken);
check('welcome slot 0', await waitFor(host.seen, (m) => m.type === 'welcome' && m.slot === 0));
check('welcome slot 1', await waitFor(guest.seen, (m) => m.type === 'welcome' && m.slot === 1));
const lobbyState = await waitFor(host.seen, (m) => m.type === 'state' && m.players[1]?.name === 'Guest');
check('state shows guest + belt', !!lobbyState && lobbyState.players[1].belt.strap === 'crimson', JSON.stringify(lobbyState?.players));
host.ws.send(JSON.stringify({ type: 'ready', ready: true }));
await sleep(300);
check('no start with only host ready', !host.seen.some((m) => m.type === 'start'));
guest.ws.send(JSON.stringify({ type: 'ready', ready: true }));
check('start on both ready', !!(await waitFor(host.seen, (m) => m.type === 'start')) && !!(await waitFor(guest.seen, (m) => m.type === 'start')));

console.log('== forwarding ==');
guest.ws.send(JSON.stringify({ type: 'input', seq: 1, move: { x: 0.5, z: 0, mag: 1 }, block: false, act: { kind: 'pounce', target: 0 } }));
const fwdInput = await waitFor(host.seen, (m) => m.type === 'input' && m.seq === 1);
check('guest input reaches host', !!fwdInput && fwdInput.act.kind === 'pounce');
host.ws.send(JSON.stringify({ type: 'snap', tick: 7, cats: [{ slot: 0, x: 1, y: 0, z: 2, q: [0, 0, 0, 1], vx: 0, vy: 0, vz: 0, hp: 250, state: 'in', blocking: false, grabbing: null, grabbedBy: null, down: false, downTimer: 0, outTimer: 0 }], pin: null, msg: '', falls: 0, events: [] }));
const fwdSnap = await waitFor(guest.seen, (m) => m.type === 'snap' && m.tick === 7);
check('host snap reaches guest', !!fwdSnap && fwdSnap.cats[0].hp === 250);
// Wrong-direction packets must NOT be forwarded.
host.ws.send(JSON.stringify({ type: 'input', seq: 99, move: { x: 0, z: 0, mag: 0 }, block: false, act: null }));
await sleep(300);
check('host input not forwarded to guest', !guest.seen.some((m) => m.type === 'input' && m.seq === 99));
guest.ws.send(JSON.stringify({ type: 'snap', tick: 99, cats: [], pin: null, msg: '', falls: 0, events: [] }));
await sleep(300);
check('guest snap not forwarded to host', !host.seen.some((m) => m.type === 'snap' && m.tick === 99));

console.log('== end + forfeit ==');
host.ws.send(JSON.stringify({ type: 'end', winner: 0, how: 'pin' }));
const endMsg = await waitFor(guest.seen, (m) => m.type === 'end' && m.winner === 0 && m.how === 'pin');
check('host end reaches guest', !!endMsg);
const endState = await waitFor(host.seen, (m) => m.type === 'state' && m.finished === true && m.winner === 0);
check('state finished, winner 0', !!endState);

// Second room: disconnect mid-match -> resume -> disconnect again -> forfeit after ~30 s.
r = await post('/api/rooms/create', { name: 'Host2', cat: 'Margo', belt: belt('Margo') });
const c2 = r.body.code, hostToken2 = r.body.token;
r = await post('/api/rooms/join', { code: c2, name: 'Guest2', cat: 'Moxie', belt: belt('Moxie') });
const guestToken2 = r.body.token;
const h2 = await connect(c2, hostToken2);
const g2 = await connect(c2, guestToken2);
h2.ws.send(JSON.stringify({ type: 'ready', ready: true }));
g2.ws.send(JSON.stringify({ type: 'ready', ready: true }));
check('room2 started', !!(await waitFor(h2.seen, (m) => m.type === 'start')));
g2.ws.close();
const paused = await waitFor(h2.seen, (m) => m.type === 'state' && m.paused === true && m.players[1]?.connected === false, 5000);
check('host sees guest disconnected + paused', !!paused, JSON.stringify(paused));
// Reuse the guest token during the grace period. Only inspect new host events.
const resumeOffset = h2.seen.length;
const resumed = await connect(c2, guestToken2);
check('reconnect restores guest slot', !!await waitFor(resumed.seen, m => m.type === 'welcome' && m.slot === 1));
const active = await waitFor(h2.seen, (m, i) => i >= resumeOffset && m.type === 'state' &&
  m.players[1]?.connected && !m.paused && !m.finished);
check('host sees match resume', !!active);
resumed.ws.send(JSON.stringify({ type: 'input', seq: 2, move: { x: 1, z: 0, mag: 1 }, block: false, act: null }));
check('input flows after reconnect', !!await waitFor(h2.seen, m => m.type === 'input' && m.seq === 2));
const closeOffset = h2.seen.length;
resumed.ws.close();
check('second disconnect pauses again', !!await waitFor(h2.seen, (m, i) =>
  i >= closeOffset && m.type === 'state' && m.paused && !m.players[1]?.connected));
console.log('  waiting ~33 s for the forfeit alarm...');
const forfeit = await waitFor(h2.seen, (m) => m.type === 'end' && m.how === 'forfeit' && m.winner === 0, 40000);
check('forfeit end after 30 s, winner = host', !!forfeit, JSON.stringify(forfeit));
const forfeitState = await waitFor(h2.seen, (m) => m.type === 'state' && m.finished === true && m.reason === 'forfeit');
check('forfeit state finished/reason', !!forfeitState);
h2.ws.close();

host.ws.close(); guest.ws.close();

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
