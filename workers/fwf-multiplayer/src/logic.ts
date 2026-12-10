// Pure room logic for the FWF relay — no Worker imports, so it is
// unit-testable in plain vitest and keeps the entry module exporting
// only `default` + the Durable Object class (workerd rejects other
// named value exports from the entry module).
export type CatId = 'Moxie' | 'Mabel' | 'Margo';
export const ROSTER_CATS: CatId[] = ['Moxie', 'Mabel', 'Margo'];
export type Belt = { v: 1; cat: string; strap: string; plate: string; finish: string; gem: string };
export type Player = { token: string; name: string; cat: CatId; belt: Belt; slot: number; ready: boolean; connected: boolean; disconnectedAt: number | null };
export type FinishReason = 'score' | 'forfeit' | 'expired' | null;
export type RoomState = {
  code: string;
  createdAt: number;
  players: (Player | null)[];
  startedAt: number | null;
  finished: boolean;
  winner: number | null;
  finishReason: FinishReason;
};

export const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
export const FORFEIT_MS = 30_000;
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
  return { code, createdAt: Date.now(), players: [null, null], startedAt: null, finished: false, winner: null, finishReason: null };
}
