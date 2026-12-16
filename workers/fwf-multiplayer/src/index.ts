import { DurableObject } from 'cloudflare:workers';
import { ROOM_TTL_MS, FORFEIT_MS, RECONNECT_SECONDS, cleanName, cleanCat, cleanBelt, shouldStartMatch, forfeitWinner, blankPlayer, blankState, nextAlarmAt, guestInputActive, snapActivity, snapRefFrom, idleExpired, IncomingRateCap } from './logic';
import type { RoomState, SnapRef } from './logic';

// FWF multiplayer relay — online 1v1 for the Feline Wrestling Federation.
//
// Design (deliberately different from the Double Agent deathmatch relay):
// the relay does NOT simulate the game. FWF is a cannon-es physics game
// (ragdoll cats, grabs, throws, pins) that cannot run in a Worker, so the
// match simulation lives in the HOST player's browser (slot 0). The relay
// is a lobby + message router + referee:
//   - lobby: room codes, player names, picked cats, and each player's BELT
//     (the portable belt JSON from Belt Studio — the player's representation)
//   - router: guest input packets -> host, host snapshots -> guest
//   - referee: ready-up / start, 30-second disconnect forfeit, 2-hour TTL,
//     1-minute idle-match timeout (no input from either player; packet
//     streaming alone does not count — see logic.ts guestInputActive /
//     snapActivity)
// The host is authoritative for falls (pin / KO / count-out) and sends an
// 'end' packet when its local sim ends the match; the relay records it and
// broadcasts the final state. Each client records only its OWN win toward
// belt unlocks (see the arena's beltRecordWin, which gates on isPlayer).
//
// Protocol (the arena implements the client side to this spec):
//   POST /api/rooms/create {name, cat, belt} -> {code, token, slot:0}
//   POST /api/rooms/join   {code, name, cat, belt} -> {code, token, slot:1, host:{name,cat,belt}}
//   WS   /room/<CODE>?token=<token>
//   Server -> client:
//     {type:'welcome', slot, code, reconnectSeconds:30}
//     {type:'state', players:[{slot,name,cat,belt,ready,connected}|null], started, finished, winner, reason, paused}
//     {type:'start'}                              // both ready + both connected
//     {type:'input', ...}                         // guest -> host only (opaque)
//     {type:'snap', ...}                          // host -> guest only (opaque)
//     {type:'end', winner, how}                   // host -> guest; relay marks finished
//   Client -> server:
//     {type:'ready', ready:boolean}
//     {type:'input', seq, move:{x,z,mag}, block, act}   // guest only
//     {type:'snap', tick, cats:[...], pin, msg, falls, events:[...]}  // host only, ~10 Hz
//     {type:'end', winner, how}                   // host only
//   how is one of 'pin' | 'ko' | 'count-out' | 'forfeit'. The relay also
//   sends {type:'end', winner:null, how:'idle'} itself when the idle
//   timeout fires; the client ends the match as a draw, no win credited.
//   Late join is NOT supported: a room whose match started rejects new
//   joins. Reconnect with the same token within 30 s IS supported.

export interface Env { ROOMS: DurableObjectNamespace<FwfRoom> }

// Incoming rate cap (see logic.ts IncomingRateCap): snapshots and guest
// inputs both run 10 Hz; forwarding is capped at 25 Hz per player with
// latest-state-wins coalescing, act/event packets bypass immediately,
// and sustained flooding closes the socket (dropped messages still
// bill 20:1, so closing is the only thing that stops quota burn).

// lastInputAt is tracked in memory on every real input and persisted at
// most this often (persisting per packet would itself burn quota). The
// alarm may therefore fire up to this long before the true idle
// deadline; the alarm handler rechecks against the in-memory value and
// reschedules instead of ending the match early.
const INPUT_PERSIST_GAP_MS = 5000;

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomId = (length: number) => Array.from(crypto.getRandomValues(new Uint8Array(length)), (n) => alphabet[n % alphabet.length]).join('');
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS' } });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS' } });
    const roomMatch = url.pathname.match(/^\/room\/([A-HJ-NP-Z2-9]{6})$/);
    if (roomMatch && request.headers.get('upgrade') === 'websocket') {
      const room = env.ROOMS.get(env.ROOMS.idFromName(roomMatch[1]));
      return room.fetch(new Request('https://room/room' + url.search, { method: 'GET', headers: request.headers }));
    }
    if (request.method !== 'POST') return json({ error: 'Not found' }, 404);
    let body: any;
    try { body = await request.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }
    // Valid JSON that is not an object (null, a string, a number) must
    // not reach body.cat / body.code below — reading a property of null
    // throws, and an uncaught throw is Cloudflare's HTML 500 page, not
    // the JSON error shape the client reads.
    if (!body || typeof body !== 'object') return json({ error: 'Invalid JSON' }, 400);
    if (url.pathname === '/api/rooms/create') {
      const cat = cleanCat(body.cat);
      if (!cat) return json({ error: 'Pick a cat: Moxie, Mabel, or Margo.' }, 400);
      const belt = cleanBelt(body.belt, cat);
      if (!belt) return json({ error: 'That belt is not valid.' }, 400);
      const code = randomId(6), token = randomId(32);
      const room = env.ROOMS.get(env.ROOMS.idFromName(code));
      // A rejected Durable Object call (e.g. daily quota exhausted)
      // must surface as the JSON error, not an uncaught throw.
      let response: Response;
      try {
        response = await room.fetch('https://room/reserve', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, token, name: cleanName(body.name), slot: 0, cat, belt }) });
      } catch { return json({ error: 'Could not create room' }, 500); }
      if (!response.ok) return json({ error: 'Could not create room' }, 500);
      return json({ code, token, slot: 0 });
    }
    if (url.pathname === '/api/rooms/join') {
      const code = String(body.code || '').toUpperCase();
      if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return json({ error: 'Enter a valid six-character room code.' }, 400);
      const cat = cleanCat(body.cat);
      if (!cat) return json({ error: 'Pick a cat: Moxie, Mabel, or Margo.' }, 400);
      const belt = cleanBelt(body.belt, cat);
      if (!belt) return json({ error: 'That belt is not valid.' }, 400);
      const token = randomId(32);
      const room = env.ROOMS.get(env.ROOMS.idFromName(code));
      let response: Response;
      try {
        response = await room.fetch('https://room/reserve', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, token, name: cleanName(body.name), slot: 1, cat, belt }) });
      } catch { return json({ error: 'Room is unavailable.' }, 500); }
      if (!response.ok) return json({ error: (await response.json().catch(() => ({})) as any).error || 'Room is unavailable.' }, response.status);
      const reserved = await response.json().catch(() => ({})) as any;
      return json({ code, token, slot: 1, host: reserved.host || null });
    }
    return json({ error: 'Not found' }, 404);
  }
} satisfies ExportedHandler<Env>;

export class FwfRoom extends DurableObject<Env> {
  private statePromise: Promise<RoomState>;
  private rateCaps = new Map<string, IncomingRateCap>();
  private pendingForward = new Map<string, { toToken: string; message: string }>();
  private flushTimers = new Map<string, ReturnType<typeof setTimeout>>();
  // Idle-timeout tracking (in-memory; lastInputAt also persisted
  // throttled so an evicted instance still has a recent value).
  private lastInputAtMem: number | null = null;
  private lastInputPersistAt = 0;
  private snapRef: SnapRef | null = null;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.statePromise = ctx.blockConcurrencyWhile(async () => {
      let state = await ctx.storage.get<RoomState>('room');
      if (!state) { state = blankState(''); await ctx.storage.put('room', state); }
      return state;
    });
  }
  private async load(): Promise<RoomState> { await this.statePromise; return (await this.ctx.storage.get<RoomState>('room'))!; }
  private async save(state: RoomState) { await this.ctx.storage.put('room', state); }
  private async scheduleAlarm(state: RoomState) {
    // nextAlarmAt never returns a past time — a past alarm refires
    // immediately and loops, burning the DO daily quota (see logic.ts).
    await this.ctx.storage.setAlarm(nextAlarmAt(state, Date.now()));
  }
  private socketsFor(token: string) {
    return this.ctx.getWebSockets().filter((ws) => { try { return (ws.deserializeAttachment() as any).token === token; } catch { return false; } });
  }
  private onlineTokens(exclude?: WebSocket): Set<string> {
    return new Set(this.ctx.getWebSockets().filter((ws) => ws !== exclude).map((ws) => { try { return (ws.deserializeAttachment() as any).token; } catch { return ''; } }));
  }
  private publicState(state: RoomState) {
    const online = this.onlineTokens();
    // connected needs BOTH the stored flag and a live socket: during
    // webSocketClose the closing socket is still listed by
    // getWebSockets(), so the live set alone would report a just-gone
    // player as connected (the stored flag is cleared first in the
    // close handler, so the AND shows the disconnect at once).
    return {
      type: 'state',
      started: state.startedAt !== null && !state.finished,
      finished: state.finished,
      reason: state.finishReason,
      winner: state.winner,
      paused: state.startedAt !== null && !state.finished && state.players.some((p) => !!p?.disconnectedAt),
      players: state.players.map((p) => p ? { slot: p.slot, name: p.name, cat: p.cat, belt: p.belt, ready: p.ready, connected: p.connected && online.has(p.token) } : null),
    };
  }
  private async broadcast(state: RoomState) {
    const message = JSON.stringify(this.publicState(state));
    for (const ws of this.ctx.getWebSockets()) { try { ws.send(message); } catch {} }
  }
  private sendTo(token: string, message: string) {
    for (const ws of this.socketsFor(token)) { try { ws.send(message); } catch {} }
  }
  private capFor(token: string): IncomingRateCap {
    let cap = this.rateCaps.get(token);
    if (!cap) { cap = new IncomingRateCap(); this.rateCaps.set(token, cap); }
    return cap;
  }
  // Forward a position packet under the incoming rate cap. Excess is
  // coalesced latest-state-wins and flushed when the gap expires;
  // urgent packets (guest act, snapshot events) pass immediately.
  private forwardCapped(ws: WebSocket, fromToken: string, toToken: string, message: string, urgent: boolean, now: number) {
    const cap = this.capFor(fromToken);
    if (urgent) {
      cap.force(now);
      this.pendingForward.delete(fromToken);
      this.sendTo(toToken, message);
      return;
    }
    const verdict = cap.check(now);
    if (verdict === 'pass') {
      this.pendingForward.delete(fromToken);
      this.sendTo(toToken, message);
      return;
    }
    if (verdict === 'close') {
      this.pendingForward.delete(fromToken);
      try { ws.close(1008, 'Sending too fast'); } catch {}
      return;
    }
    this.pendingForward.set(fromToken, { toToken, message });
    if (!this.flushTimers.has(fromToken)) {
      const timer = setTimeout(() => {
        this.flushTimers.delete(fromToken);
        const pending = this.pendingForward.get(fromToken);
        if (!pending) return;
        this.pendingForward.delete(fromToken);
        cap.force(Date.now());
        this.sendTo(pending.toToken, pending.message);
      }, cap.flushInMs(now));
      this.flushTimers.set(fromToken, timer);
    }
  }
  private async maybeStart(state: RoomState) {
    if (!shouldStartMatch(state, this.onlineTokens())) return false;
    state.startedAt = Date.now();
    // Idle clock starts at match start: both players just readied up
    // and MP start is instant (no entrances), so 1 minute to first
    // input is the same rule as mid-match.
    state.lastInputAt = state.startedAt;
    this.lastInputAtMem = state.startedAt;
    this.lastInputPersistAt = state.startedAt;
    this.snapRef = null;
    await this.save(state);
    const start = JSON.stringify({ type: 'start', host: 0 });
    for (const ws of this.ctx.getWebSockets()) { try { ws.send(start); } catch {} }
    await this.broadcast(state);
    await this.scheduleAlarm(state);
    return true;
  }
  // Record real player input (guest input content or host snapshot
  // activity — never mere packet streaming). In memory every time;
  // persisted + alarm pushed out at most every INPUT_PERSIST_GAP_MS.
  private async noteInput(now: number) {
    this.lastInputAtMem = now;
    if (now - this.lastInputPersistAt < INPUT_PERSIST_GAP_MS) return;
    this.lastInputPersistAt = now;
    // Reload before writing so a concurrent transition (disconnect,
    // end) saved since this message loaded state is not clobbered.
    const state = await this.load();
    if (state.startedAt === null || state.finished) return;
    state.lastInputAt = now;
    await this.save(state);
    await this.scheduleAlarm(state);
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/reserve' && request.method === 'POST') {
      const input: any = await request.json(), state = await this.load();
      if (state.finished) return json({ error: 'This match has ended.' }, 410);
      const existing = state.players.find((p) => p?.token === input.token);
      if (existing) return json({ slot: existing.slot });
      if (input.slot === 1 && state.players[0] === null) return json({ error: 'Room code was not found.' }, 404);
      if (state.players[input.slot]) return json({ error: 'Room already has two players.' }, 409);
      if (state.startedAt !== null) return json({ error: 'Match already started — late join is not supported.' }, 409);
      const cat = cleanCat(input.cat);
      if (!cat) return json({ error: 'Pick a cat: Moxie, Mabel, or Margo.' }, 400);
      const belt = cleanBelt(input.belt, cat);
      if (!belt) return json({ error: 'That belt is not valid.' }, 400);
      if (input.slot === 0) state.code = String(input.code || state.code);
      state.players[input.slot] = blankPlayer(input.token, cleanName(input.name), cat, belt, input.slot);
      await this.save(state);
      await this.scheduleAlarm(state);
      const host = state.players[0];
      return json({ slot: input.slot, host: host ? { name: host.name, cat: host.cat, belt: host.belt } : null });
    }
    if (url.pathname === '/room' && request.headers.get('upgrade') === 'websocket') {
      const token = url.searchParams.get('token') || '', state = await this.load();
      const player = state.players.find((p) => p?.token === token);
      if (!player) return json({ error: 'Invalid room token.' }, 403);
      // A reconnect replaces the old socket (same token, new connection).
      for (const ws of this.socketsFor(token)) { try { ws.close(4001, 'Reconnected'); } catch {} }
      const pair = new WebSocketPair(), client = pair[0], server = pair[1];
      server.serializeAttachment({ token, slot: player.slot });
      this.ctx.acceptWebSocket(server);
      player.connected = true;
      player.disconnectedAt = null;
      await this.save(state);
      await this.scheduleAlarm(state);
      server.send(JSON.stringify({ type: 'welcome', slot: player.slot, code: state.code, reconnectSeconds: RECONNECT_SECONDS }));
      await this.broadcast(state);
      return new Response(null, { status: 101, webSocket: client });
    }
    return json({ error: 'Not found' }, 404);
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    const attachment: any = ws.deserializeAttachment();
    const state = await this.load();
    const p = state.players[attachment?.slot];
    if (!p || p.token !== attachment.token) return;
    // Match over: nothing a client sends can change anything, and every
    // message still costs a Durable Object request. Close the socket so
    // a forgotten tab streaming snapshots/inputs at 10-20 Hz can't burn
    // the daily quota until the room TTL. The arena client only
    // reconnects from the lobby or mid-fight, never after the finish.
    if (state.finished) { try { ws.close(1000, 'Match ended'); } catch {} return; }
    let packet: any;
    try { packet = JSON.parse(typeof message === 'string' ? message : new TextDecoder().decode(message)); } catch { return; }
    const now = Date.now();
    const other = state.players[1 - p.slot];

    if (packet.type === 'ready' && !state.finished) {
      p.ready = packet.ready === true;
      await this.save(state);
      await this.maybeStart(state);
      await this.broadcast(state);
      return;
    }
    // Guest -> host input. Only the guest (slot 1) may send it, only
    // while the match runs. The relay does not interpret the packet —
    // the host's game code owns the input shape — but it does check the
    // shape is an object with a numeric seq, so garbage can't crash it.
    if (packet.type === 'input' && !state.finished && state.startedAt) {
      if (p.slot !== 1 || !other) return;
      if (typeof packet.seq !== 'number') return;
      // Real guest input resets the idle clock; the 20 Hz idle stream
      // (mag 0, no block, no act) does not. Counted before the rate
      // floor: a dropped-for-rate act is still the player inputting.
      if (guestInputActive(packet)) await this.noteInput(now);
      this.forwardCapped(ws, p.token, other.token, typeof message === 'string' ? message : new TextDecoder().decode(message), !!packet.act, now);
      return;
    }
    // Host -> guest snapshot. Only the host (slot 0) may send it, only
    // while the match runs. Same shape check: an object with a number tick.
    if (packet.type === 'snap' && !state.finished && state.startedAt) {
      if (p.slot !== 0 || !other) return;
      if (typeof packet.tick !== 'number') return;
      // Host input never crosses the relay; activity is read out of the
      // snapshot content (see snapActivity). A static snapshot stream
      // from a forgotten host tab does not reset the idle clock.
      if (snapActivity(this.snapRef, packet)) {
        this.snapRef = snapRefFrom(packet) ?? this.snapRef;
        await this.noteInput(now);
      } else if (!this.snapRef) {
        this.snapRef = snapRefFrom(packet);
      }
      const urgent = Array.isArray(packet.events) && packet.events.length > 0;
      this.forwardCapped(ws, p.token, other.token, typeof message === 'string' ? message : new TextDecoder().decode(message), urgent, now);
      return;
    }
    // Host declares the match over (its sim saw a pin / KO / count-out).
    // The relay records it once and tells everyone.
    if (packet.type === 'end' && !state.finished && state.startedAt) {
      if (p.slot !== 0) return;
      if (packet.winner !== 0 && packet.winner !== 1) return;
      if (!['pin', 'ko', 'count-out'].includes(packet.how)) return;
      state.finished = true;
      state.winner = packet.winner;
      state.finishReason = 'score';
      await this.save(state);
      await this.scheduleAlarm(state);
      const endMsg = JSON.stringify({ type: 'end', winner: packet.winner, how: packet.how });
      for (const target of this.ctx.getWebSockets()) { try { target.send(endMsg); } catch {} }
      await this.broadcast(state);
      return;
    }
    if (packet.type === 'ping') {
      // Pings share the position cap's flood accounting: a ping flood
      // closes the socket the same way, legitimate pings get a pong.
      const verdict = this.capFor(p.token).check(now);
      if (verdict === 'close') { try { ws.close(1008, 'Sending too fast'); } catch {} return; }
      if (verdict === 'pass') { try { ws.send(JSON.stringify({ type: 'pong' })); } catch {} }
    }
  }

  async webSocketClose(ws: WebSocket) {
    const a: any = ws.deserializeAttachment();
    if (!a) return;
    // The closing socket itself is still listed by getWebSockets()
    // inside this handler, so exclude it — otherwise every close looks
    // like a reconnect that is still connected. (Double Agent's
    // webSocketClose excludes the closing socket for the same reason.)
    const stillOpen = this.ctx.getWebSockets().some((s) => {
      if (s === ws) return false;
      try { return (s.deserializeAttachment() as any).token === a.token; } catch { return false; }
    });
    if (stillOpen) return;
    const state = await this.load();
    const p = state.players[a.slot];
    if (!p || p.token !== a.token) return;
    p.connected = false;
    p.disconnectedAt = Date.now();
    await this.save(state);
    await this.scheduleAlarm(state);
    await this.broadcast(state);
  }
  async webSocketError(ws: WebSocket) { await this.webSocketClose(ws); }

  async alarm() {
    const state = await this.load(), now = Date.now();
    if (now >= state.createdAt + ROOM_TTL_MS) {
      state.finished = true;
      state.finishReason = 'expired';
      await this.save(state);
      await this.broadcast(state);
      for (const ws of this.ctx.getWebSockets()) { try { ws.close(1000, 'Room expired'); } catch {} }
      await this.ctx.storage.deleteAll();
      return;
    }
    if (!state.finished) {
      const winner = forfeitWinner(state, now);
      if (winner !== null) {
        state.finished = true;
        state.winner = winner;
        state.finishReason = 'forfeit';
        await this.save(state);
        await this.broadcast(state);
        const endMsg = JSON.stringify({ type: 'end', winner, how: 'forfeit' });
        for (const ws of this.ctx.getWebSockets()) { try { ws.send(endMsg); } catch {} }
      } else if (idleExpired(state, now, this.lastInputAtMem)) {
        // 1 minute with no input from either player (Kyle, Dec 15,
        // 2026): end the match as a draw and close the room so the
        // tabs stop streaming. 'end' with winner null is the client's
        // existing draw path (no belt win credited); it flips the
        // client out of 'fighting' before the socket close arrives,
        // so the close does not trigger its reconnect loop. Room
        // state is kept until the TTL so a stray reconnect sees the
        // finished state instead of an invalid token.
        state.finished = true;
        state.winner = null;
        state.finishReason = 'idle';
        await this.save(state);
        const endMsg = JSON.stringify({ type: 'end', winner: null, how: 'idle' });
        for (const ws of this.ctx.getWebSockets()) { try { ws.send(endMsg); } catch {} }
        await this.broadcast(state);
        for (const ws of this.ctx.getWebSockets()) { try { ws.close(1000, 'Idle timeout'); } catch {} }
        await this.scheduleAlarm(state);
        return;
      } else if (this.lastInputAtMem !== null && (state.lastInputAt ?? 0) < this.lastInputAtMem) {
        // Alarm fired on the throttled persisted value but real input
        // is fresher in memory: correct the persisted value so the
        // reschedule below uses the true idle deadline (and cannot
        // refire in 1 s on a past-due stale deadline).
        state.lastInputAt = this.lastInputAtMem;
      }
    }
    await this.save(state);
    await this.scheduleAlarm(state);
    await this.broadcast(state);
  }
}
