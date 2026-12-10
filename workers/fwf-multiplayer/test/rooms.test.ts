import { describe, it, expect } from 'vitest';
import { cleanName, cleanCat, cleanBelt, shouldStartMatch, forfeitWinner } from '../src/logic.js';
import type { RoomState } from '../src/logic.js';

const belt = { v: 1, cat: 'Moxie', strap: 'crimson', plate: 'classic', finish: 'bronze', gem: 'ruby' } as const;

function state(over: Partial<RoomState> = {}): RoomState {
  return {
    code: 'ABC123', createdAt: 1000,
    players: [null, null], startedAt: null, finished: false, winner: null, finishReason: null,
    ...over,
  };
}
const player = (slot: number, ready: boolean, token: string) => ({
  token, name: 'P' + slot, cat: 'Moxie' as const,
  belt: { ...belt }, slot, ready, connected: true, disconnectedAt: null,
});

describe('cleanName', () => {
  it('strips tags and caps at 18 chars', () => {
    expect(cleanName('<b>Kyle</b>')).toBe('bKyle/b');
    expect(cleanName('a'.repeat(30)).length).toBe(18);
    expect(cleanName('')).toBe('Player');
  });
});

describe('cleanCat', () => {
  it('accepts only the three roster cats', () => {
    expect(cleanCat('Moxie')).toBe('Moxie');
    expect(cleanCat('Mabel')).toBe('Mabel');
    expect(cleanCat('Margo')).toBe('Margo');
    expect(cleanCat('Whiskers')).toBeNull();
    expect(cleanCat('../moxie.glb')).toBeNull();
  });
});

describe('cleanBelt', () => {
  it('accepts a well-formed belt whose cat matches', () => {
    expect(cleanBelt({ ...belt }, 'Moxie')).toEqual({ ...belt });
  });
  it('rejects version, cat mismatch, bad ids', () => {
    expect(cleanBelt({ ...belt, v: 2 }, 'Moxie')).toBeNull();
    expect(cleanBelt({ ...belt, cat: 'Mabel' }, 'Moxie')).toBeNull();
    expect(cleanBelt({ ...belt, strap: 'CRIMSON' }, 'Moxie')).toBeNull();
    expect(cleanBelt({ ...belt, strap: 'a'.repeat(30) }, 'Moxie')).toBeNull();
    expect(cleanBelt({ ...belt, gem: 5 }, 'Moxie')).toBeNull();
    expect(cleanBelt(null, 'Moxie')).toBeNull();
  });
});

describe('shouldStartMatch', () => {
  it('needs both players ready and online', () => {
    const s = state({ players: [player(0, true, 't0'), player(1, true, 't1')] });
    expect(shouldStartMatch(s, new Set(['t0', 't1']))).toBe(true);
    expect(shouldStartMatch(s, new Set(['t0']))).toBe(false);
    const notReady = state({ players: [player(0, true, 't0'), player(1, false, 't1')] });
    expect(shouldStartMatch(notReady, new Set(['t0', 't1']))).toBe(false);
    const started = state({ players: [player(0, true, 't0'), player(1, true, 't1')], startedAt: 2000 });
    expect(shouldStartMatch(started, new Set(['t0', 't1']))).toBe(false);
  });
});

describe('forfeitWinner', () => {
  it('gives the win to the other slot after 30 s away, mid-match only', () => {
    const gone = player(1, true, 't1'); gone.disconnectedAt = 1000;
    const s = state({ players: [player(0, true, 't0'), gone], startedAt: 500 });
    expect(forfeitWinner(s, 1000 + 29_999)).toBeNull();
    expect(forfeitWinner(s, 1000 + 30_000)).toBe(0);
    const lobby = state({ players: [player(0, true, 't0'), gone] });
    expect(forfeitWinner(lobby, 1000 + 60_000)).toBeNull();
    const done = state({ players: [player(0, true, 't0'), gone], startedAt: 500, finished: true, winner: 0 });
    expect(forfeitWinner(done, 1000 + 60_000)).toBeNull();
  });
});
