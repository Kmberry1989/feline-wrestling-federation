import { DurableObject } from 'cloudflare:workers';
import { ROOM_TTL_MS, FORFEIT_MS, RECONNECT_SECONDS, cleanName, cleanCat, cleanBelt, shouldStartMatch, forfeitWinner, blankPlayer, blankState, nextAlarmAt } from './logic';
import type { RoomState } from './logic';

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
//   - referee: ready-up / start, 30-second disconnect forfeit, 2-hour TTL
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
//   how is one of 'pin' | 'ko' | 'count-out' | 'forfeit'.
//   Late join is NOT supported: a room whose match started rejects new
//   joins. Reconnect with the same token within 30 s IS supported.

export interface Env { ROOMS: DurableObjectNamespace<FwfRoom> }

// Forwarding rate floor: snapshots run ~10 Hz, inputs ~15-60 Hz. Anything
// faster than this is dropped, never queued — stale input is useless.
const MIN_FORWARD_GAP_MS = 8;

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
    if (url.pathname === '/api/rooms/create') {
      const cat = cleanCat(body.cat);
      if (!cat) return json({ error: 'Pick a cat: Moxie, Mabel, or Margo.' }, 400);
      const belt = cleanBelt(body.belt, cat);
      if (!belt) return json({ error: 'That belt is not valid.' }, 400);
      const code = randomId(6), token = randomId(32);
      const room = env.ROOMS.get(env.ROOMS.idFromName(code));
      const response = await room.fetch('https://room/reserve', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, token, name: cleanName(body.name), slot: 0, cat, belt }) });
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
      const response = await room.fetch('https://room/reserve', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, token, name: cleanName(body.name), slot: 1, cat, belt }) });
      if (!response.ok) return json({ error: (await response.json() as any).error || 'Room is unavailable.' }, response.status);
      const reserved = await response.json() as any;
      return json({ code, token, slot: 1, host: reserved.host || null });
    }
    return json({ error: 'Not found' }, 404);
  }
} satisfies ExportedHandler<Env>;

export class FwfRoom extends DurableObject<Env> {
  private statePromise: Promise<RoomState>;
  private lastForwardAt = new Map<string, number>();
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
  private async maybeStart(state: RoomState) {
    if (!shouldStartMatch(state, this.onlineTokens())) return false;
    state.startedAt = Date.now();
    await this.save(state);
    const start = JSON.stringify({ type: 'start', host: 0 });
    for (const ws of this.ctx.getWebSockets()) { try { ws.send(start); } catch {} }
    await this.broadcast(state);
    return true;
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
      const last = this.lastForwardAt.get(p.token) || 0;
      if (now - last < MIN_FORWARD_GAP_MS) return;
      this.lastForwardAt.set(p.token, now);
      this.sendTo(other.token, typeof message === 'string' ? message : new TextDecoder().decode(message));
      return;
    }
    // Host -> guest snapshot. Only the host (slot 0) may send it, only
    // while the match runs. Same shape check: an object with a number tick.
    if (packet.type === 'snap' && !state.finished && state.startedAt) {
      if (p.slot !== 0 || !other) return;
      if (typeof packet.tick !== 'number') return;
      const last = this.lastForwardAt.get(p.token) || 0;
      if (now - last < MIN_FORWARD_GAP_MS) return;
      this.lastForwardAt.set(p.token, now);
      this.sendTo(other.token, typeof message === 'string' ? message : new TextDecoder().decode(message));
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
    if (packet.type === 'ping') { try { ws.send(JSON.stringify({ type: 'pong' })); } catch {} }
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
      }
    }
    await this.save(state);
    await this.scheduleAlarm(state);
    await this.broadcast(state);
  }
}
