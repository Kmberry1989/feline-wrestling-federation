// Pure room logic for the FWF relay — no Worker imports, so it is
// unit-testable in plain vitest and keeps the entry module exporting
// only `default` + the Durable Object class (workerd rejects other
// named value exports from the entry module).
export type CatId = 'Moxie' | 'Mabel' | 'Margo';
export const ROSTER_CATS: CatId[] = ['Moxie', 'Mabel', 'Margo'];
export type Belt = { v: 1; cat: string; strap: string; plate: string; finish: string; gem: string };
export type Player = { token: string; name: string; cat: CatId; belt: Belt; slot: number; ready: boolean; connected: boolean; disconnectedAt: number | null };
export type FinishReason = 'score' | 'forfeit' | 'expired' | 'idle' | null;
export type RoomState = {
  code: string;
  createdAt: number;
  players: (Player | null)[];
  startedAt: number | null;
  // Last time either player actually input something (guest input
  // packet with real move/block/act, or host activity visible in a
  // snapshot). Snapshot/input packet streaming alone does not count.
  // Persisted throttled (see index.ts); null before match start.
  lastInputAt: number | null;
  finished: boolean;
  winner: number | null;
  finishReason: FinishReason;
};

export const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
export const FORFEIT_MS = 30_000;
// Kyle's pick, Dec 15, 2026: a started match with no input from either
// player for 1 minute ends and the room closes. Bounds a forgotten
// two-tab match to ~1 min x ~30 msg/s ≈ 1,800 DO requests instead of
// streaming until the 2-hour TTL (~216,000 — over the free daily quota).
export const IDLE_MS = 60_000;
export const RECONNECT_SECONDS = 30;

export function cleanName(value: unknown): string {
  return String(value || 'Player').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 18) || 'Player';
}

export function cleanCat(value: unknown): CatId | null {
  return typeof value === 'string' && (ROSTER_CATS as readonly string[]).includes(value) ? (value as CatId) : null;
}

// A belt is validated by SHAPE only — the relay does not know unlocks.
// Each layer id must be a short lowercase id (the arena's BELT_* tables
// use ids like 'crimson', 'classic', 'bronze', 'ruby'). The arena
// validates the ids against its own tables before rendering a remote
// belt, so an unknown id can never break the other client. v must be 1
// and cat must be the owning cat's name (it must match the player's cat).
const BELT_ID = /^[a-z0-9][a-z0-9-]{0,23}$/;
export function cleanBelt(value: unknown, cat: string): Belt | null {
  if (!value || typeof value !== 'object') return null;
  const b = value as Record<string, unknown>;
  if (b.v !== 1 || b.cat !== cat) return null;
  for (const key of ['strap', 'plate', 'finish', 'gem'] as const) {
    if (typeof b[key] !== 'string' || !BELT_ID.test(b[key] as string)) return null;
  }
  return { v: 1, cat, strap: b.strap as string, plate: b.plate as string, finish: b.finish as string, gem: b.gem as string };
}

// A match may start only when both reserved slots are live on sockets
// AND both players have readied up. (Double Agent's PvP rule was
// both-online; FWF adds the ready flag so a player still picking their
// cat in the lobby can't be thrown into the ring.)
export function shouldStartMatch(state: RoomState, online: Set<string>): boolean {
  if (state.startedAt !== null || state.finished) return false;
  return state.players.every((p) => !!p && p.ready && online.has(p.token));
}

// Which slot wins by forfeit when `slot` has been gone for >= 30 s
// mid-match, or null when no forfeit applies yet.
export function forfeitWinner(state: RoomState, now: number): number | null {
  if (!state.startedAt || state.finished) return null;
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (p && p.disconnectedAt && now - p.disconnectedAt >= FORFEIT_MS) return 1 - i;
  }
  return null;
}

export function blankPlayer(token: string, name: string, cat: CatId, belt: Belt, slot: number): Player {
  return { token, name, cat, belt, slot, ready: false, connected: false, disconnectedAt: null };
}
export function blankState(code: string): RoomState {
  return { code, createdAt: Date.now(), players: [null, null], startedAt: null, lastInputAt: null, finished: false, winner: null, finishReason: null };
}

// --- Idle-match timeout --------------------------------------------------
// The guest's input packets stream at 20 Hz whether or not the guest is
// touching anything (move.mag 0, block false, act null when idle), so
// packet arrival is not input — the packet CONTENT is. Thresholds match
// the arena client: the host applies a move only when mag > 0.05.
export function guestInputActive(packet: any): boolean {
  if (!packet || typeof packet !== 'object') return false;
  if (packet.act) return true;
  if (packet.block === true) return true;
  const mag = packet.move?.mag;
  return typeof mag === 'number' && mag > 0.05;
}

// The host's own input never crosses the relay (it simulates locally);
// all the relay sees is its 10 Hz snapshots. Host activity is therefore
// read out of the snapshot: fight events, an active pin, the host cat
// blocking/grabbing/moving/turning, or either cat's hp/state changing.
// A reference snapshot is kept and only replaced when activity is seen,
// so slow drift (creeping at low joystick mag) accumulates against the
// reference instead of hiding under a per-snapshot epsilon, while idle
// physics jitter around a resting spot never accumulates anywhere.
// Timers (downTimer/outTimer), tick, and message text are excluded:
// they change with no input at all. The guest cat's motion is excluded
// too — guest input packets already report the guest exactly, and a
// thrown guest cat sliding to a stop is not new input.
export type SnapRef = {
  hostX: number; hostZ: number; hostQ: number[];
  hp: (number | null)[]; catState: (string | null)[]; falls: number | null;
};
export function snapRefFrom(packet: any): SnapRef | null {
  const cats = Array.isArray(packet?.cats) ? packet.cats : [];
  const host = cats.find((c: any) => c?.slot === 0);
  if (!host || typeof host.x !== 'number' || typeof host.z !== 'number') return null;
  const bySlot = (slot: number) => cats.find((c: any) => c?.slot === slot);
  return {
    hostX: host.x, hostZ: host.z,
    hostQ: Array.isArray(host.q) ? host.q : [],
    hp: [0, 1].map((s) => { const c = bySlot(s); return typeof c?.hp === 'number' ? c.hp : null; }),
    catState: [0, 1].map((s) => { const c = bySlot(s); return typeof c?.state === 'string' ? c.state : null; }),
    falls: typeof packet.falls === 'number' ? packet.falls : null,
  };
}
export function snapActivity(ref: SnapRef | null, packet: any): boolean {
  if (!packet || typeof packet !== 'object') return false;
  if (Array.isArray(packet.events) && packet.events.length > 0) return true;
  if (packet.pin) return true;
  const cats = Array.isArray(packet.cats) ? packet.cats : [];
  const host = cats.find((c: any) => c?.slot === 0);
  if (!host) return false;
  if (host.blocking === true || (host.grabbing !== null && host.grabbing !== undefined)) return true;
  const vx = typeof host.vx === 'number' ? host.vx : 0;
  const vz = typeof host.vz === 'number' ? host.vz : 0;
  const vy = typeof host.vy === 'number' ? host.vy : 0;
  // Walk speed is ~3 units/s; resting-contact jitter is far under 0.4.
  // Rising (vy) is a jump/pounce; falling alone is not new input.
  if (Math.hypot(vx, vz) > 0.4 || vy > 0.5) return true;
  if (!ref) return false;
  if (typeof host.x === 'number' && typeof host.z === 'number' &&
      Math.hypot(host.x - ref.hostX, host.z - ref.hostZ) > 0.15) return true;
  if (Array.isArray(host.q) && host.q.length === 4 && ref.hostQ.length === 4) {
    const dot = Math.abs(host.q[0] * ref.hostQ[0] + host.q[1] * ref.hostQ[1] + host.q[2] * ref.hostQ[2] + host.q[3] * ref.hostQ[3]);
    if (dot < 0.991) return true; // turned > ~15 degrees from the reference
  }
  const next = snapRefFrom(packet);
  if (!next) return false;
  for (let s = 0; s < 2; s++) {
    if (next.hp[s] !== null && ref.hp[s] !== null && next.hp[s] !== ref.hp[s]) return true;
    if (next.catState[s] !== null && ref.catState[s] !== null && next.catState[s] !== ref.catState[s]) return true;
  }
  if (next.falls !== null && ref.falls !== null && next.falls !== ref.falls) return true;
  return false;
}

// Effective last-input time: the persisted value may lag the in-memory
// one by the persist throttle, so callers pass the fresher of the two.
// Falls back to match start (players just readied up; MP start is
// instant, no entrances) and tolerates pre-idle-timeout stored rooms
// that have no lastInputAt field.
export function idleDeadline(state: RoomState): number | null {
  if (state.startedAt === null || state.finished) return null;
  return (state.lastInputAt ?? state.startedAt) + IDLE_MS;
}
export function idleExpired(state: RoomState, now: number, lastInputAt?: number | null): boolean {
  if (state.startedAt === null || state.finished) return false;
  const last = Math.max(state.lastInputAt ?? state.startedAt, lastInputAt ?? 0);
  return now - last >= IDLE_MS;
}

// Next alarm time for a room. NEVER in the past: setAlarm(past) refires
// immediately, and an alarm that reschedules itself in the past is a
// tight loop that burns the account's whole Durable Objects daily quota
// (Dec 15, 2026: a lobby disconnect before match start left
// disconnectedAt + FORFEIT_MS in the past with no forfeit to apply —
// forfeitWinner needs a started match — and the room fired ~87,000
// alarms in two hours). The forfeit and idle deadlines only exist once
// a match has started; before that, a disconnected lobby player just
// waits for the room TTL. A deadline that is already past due (forfeit,
// idle, or TTL) fires in 1 s so the alarm invocation applies it —
// returning the TTL instead would silently skip a past-due idle/forfeit
// finish. The alarm handler always applies past-due work before
// rescheduling, so the 1 s refire cannot loop.
export function nextAlarmAt(state: RoomState, now: number): number {
  const times: number[] = [state.createdAt + ROOM_TTL_MS];
  if (state.startedAt !== null && !state.finished) {
    for (const p of state.players) {
      if (p?.disconnectedAt) times.push(p.disconnectedAt + FORFEIT_MS);
    }
    const idle = idleDeadline(state);
    if (idle !== null) times.push(idle);
  }
  if (times.some((t) => t <= now)) return now + 1000;
  return Math.min(...times);
}

// --- Incoming rate cap (quota guard, Kyle Dec 15, 2026) -----------------
// Legitimate rates: host snapshots 10 Hz, guest inputs 10 Hz (trimmed
// from 20 Hz Dec 15), guest acts immediate but human-paced. The cap
// forwards at most one position packet per FORWARD_GAP_MS per player
// (25 Hz = 2.5x legitimate), coalescing excess latest-state-wins
// instead of queueing or dropping the newest state. Act/event packets
// bypass via force() so a pounce or pin event is never delayed.
// Incoming WebSocket messages bill 20:1 whether forwarded or not, so
// dropping alone cannot stop a runaway tab burning quota — sustained
// flooding past the cap (EXCESS_LIMIT excess packets inside
// EXCESS_WINDOW_MS, ~60/s over the cap for 5 s; no legitimate client
// comes close) closes the socket, which is what actually stops the
// billing. The arena client reconnects from the lobby/mid-fight, so a
// closed flooder can rejoin at a sane rate.
export const FORWARD_GAP_MS = 40;
export const EXCESS_LIMIT = 300;
export const EXCESS_WINDOW_MS = 5000;

export type RateVerdict = 'pass' | 'coalesce' | 'close';

export class IncomingRateCap {
  private lastPassAt = -Infinity;
  private excess = 0;
  private windowStart = 0;
  constructor(private gapMs: number = FORWARD_GAP_MS) {}
  // Milliseconds until a coalesced packet may be flushed.
  flushInMs(now: number): number {
    return Math.max(0, this.lastPassAt + this.gapMs - now);
  }
  check(now: number): RateVerdict {
    if (now - this.lastPassAt >= this.gapMs) {
      this.lastPassAt = now;
      return 'pass';
    }
    if (now - this.windowStart >= EXCESS_WINDOW_MS) {
      this.windowStart = now;
      this.excess = 0;
    }
    this.excess++;
    return this.excess > EXCESS_LIMIT ? 'close' : 'coalesce';
  }
  // Immediate pass for act/event packets; resets the gap clock so the
  // next position packet is measured from this one.
  force(now: number): void {
    this.lastPassAt = now;
  }
}
