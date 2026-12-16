import { describe, it, expect } from 'vitest';
import { cleanName, cleanCat, cleanBelt, shouldStartMatch, forfeitWinner, nextAlarmAt, guestInputActive, snapActivity, snapRefFrom, idleExpired, IncomingRateCap, FORWARD_GAP_MS, EXCESS_LIMIT, ROOM_TTL_MS, IDLE_MS } from '../src/logic.js';
import type { RoomState } from '../src/logic.js';

const belt = { v: 1, cat: 'Moxie', strap: 'crimson', plate: 'classic', finish: 'bronze', gem: 'ruby' } as const;

function state(over: Partial<RoomState> = {}): RoomState {
  return {
    code: 'ABC123', createdAt: 1000,
    players: [null, null], startedAt: null, lastInputAt: null, finished: false, winner: null, finishReason: null,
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

describe('nextAlarmAt', () => {
  it('never schedules in the past: lobby disconnect waits for TTL, not a past forfeit time', () => {
    // Regression, Dec 15 2026: host disconnects in the lobby before the
    // match starts. disconnectedAt + 30 s goes past with no forfeit to
    // apply, and the old scheduleAlarm refired immediately ~87,000 times.
    const gone = player(0, false, 't0'); gone.disconnectedAt = 2000;
    const lobby = state({ players: [gone, null] });
    expect(nextAlarmAt(lobby, 2000 + 60_000)).toBe(1000 + ROOM_TTL_MS);
  });
  it('schedules the forfeit deadline mid-match', () => {
    const gone = player(1, true, 't1'); gone.disconnectedAt = 5000;
    const s = state({ players: [player(0, true, 't0'), gone], startedAt: 4000 });
    expect(nextAlarmAt(s, 6000)).toBe(5000 + 30_000);
  });
  it('fires in 1 s when everything is past due so expiry runs', () => {
    const s = state();
    expect(nextAlarmAt(s, 1000 + ROOM_TTL_MS + 5000)).toBe(1000 + ROOM_TTL_MS + 6000);
  });
  it('schedules the idle deadline mid-match, and input pushes it out', () => {
    const s = state({ players: [player(0, true, 't0'), player(1, true, 't1')], startedAt: 4000, lastInputAt: 4000 });
    expect(nextAlarmAt(s, 5000)).toBe(4000 + IDLE_MS);
    const reset = state({ players: [player(0, true, 't0'), player(1, true, 't1')], startedAt: 4000, lastInputAt: 50_000 });
    expect(nextAlarmAt(reset, 51_000)).toBe(50_000 + IDLE_MS);
  });
  it('fires in 1 s when the idle deadline is past due, even though the TTL is not', () => {
    // Returning the TTL here would silently skip the idle finish and
    // let a forgotten match stream for the full 2 hours.
    const s = state({ players: [player(0, true, 't0'), player(1, true, 't1')], startedAt: 4000, lastInputAt: 4000 });
    expect(nextAlarmAt(s, 4000 + IDLE_MS + 1)).toBe(4000 + IDLE_MS + 1001);
  });
  it('has no idle deadline in the lobby or after the finish', () => {
    const lobby = state({ players: [player(0, true, 't0'), player(1, true, 't1')] });
    expect(nextAlarmAt(lobby, 5000)).toBe(1000 + ROOM_TTL_MS);
    const done = state({ players: [player(0, true, 't0'), player(1, true, 't1')], startedAt: 4000, lastInputAt: 4000, finished: true, finishReason: 'idle' });
    expect(nextAlarmAt(done, 4000 + IDLE_MS + 1)).toBe(1000 + ROOM_TTL_MS);
  });
  it('forfeit deadline still wins when it is sooner than the idle deadline', () => {
    const gone = player(1, true, 't1'); gone.disconnectedAt = 5000;
    const s = state({ players: [player(0, true, 't0'), gone], startedAt: 4000, lastInputAt: 4000 });
    expect(nextAlarmAt(s, 6000)).toBe(5000 + 30_000);
  });
});

describe('idleExpired', () => {
  it('expires at 1 minute with no input, not before', () => {
    const s = state({ startedAt: 4000, lastInputAt: 10_000 });
    expect(IDLE_MS).toBe(60_000);
    expect(idleExpired(s, 10_000 + IDLE_MS - 1)).toBe(false);
    expect(idleExpired(s, 10_000 + IDLE_MS)).toBe(true);
  });
  it('input resets the clock (fresher in-memory value wins over persisted)', () => {
    const s = state({ startedAt: 4000, lastInputAt: 10_000 });
    expect(idleExpired(s, 10_000 + IDLE_MS, 60_000)).toBe(false);
    expect(idleExpired(s, 60_000 + IDLE_MS, 60_000)).toBe(true);
  });
  it('falls back to match start when no input was ever recorded', () => {
    const s = state({ startedAt: 4000, lastInputAt: null });
    expect(idleExpired(s, 4000 + IDLE_MS - 1)).toBe(false);
    expect(idleExpired(s, 4000 + IDLE_MS)).toBe(true);
  });
  it('never expires in the lobby or after the finish', () => {
    expect(idleExpired(state(), 10_000_000)).toBe(false);
    const done = state({ startedAt: 4000, lastInputAt: 4000, finished: true });
    expect(idleExpired(done, 4000 + IDLE_MS * 10)).toBe(false);
  });
});

describe('guestInputActive', () => {
  it('idle stream packets are not input', () => {
    // The guest client sends this exact shape at 20 Hz while touching
    // nothing; it must not reset the idle clock.
    expect(guestInputActive({ type: 'input', seq: 5, move: { x: 0, z: 0, mag: 0 }, block: false, act: null })).toBe(false);
    expect(guestInputActive({ type: 'input', seq: 6, move: { x: 0.1, z: 0, mag: 0.05 }, block: false, act: null })).toBe(false);
  });
  it('move, block, and acts are input', () => {
    expect(guestInputActive({ move: { x: 1, z: 0, mag: 1 }, block: false, act: null })).toBe(true);
    expect(guestInputActive({ move: { x: 0, z: 0, mag: 0 }, block: true, act: null })).toBe(true);
    expect(guestInputActive({ move: { x: 0, z: 0, mag: 0 }, block: false, act: { kind: 'pounce', dx: 0, dz: 0, power: 1 } })).toBe(true);
  });
  it('garbage is not input', () => {
    expect(guestInputActive(null)).toBe(false);
    expect(guestInputActive({})).toBe(false);
    expect(guestInputActive({ move: { mag: '1' } })).toBe(false);
  });
});

describe('snapActivity', () => {
  const cat = (slot: number, over: Record<string, unknown> = {}) => ({
    slot, x: slot * 2, y: 0.5, z: 0, q: [0, 0, 0, 1], vx: 0, vy: 0, vz: 0,
    hp: 250, state: 'in', blocking: false, grabbing: null, grabbedBy: null,
    down: false, downTimer: 0, outTimer: 0, ...over,
  });
  const snap = (over: Record<string, unknown> = {}) => ({
    type: 'snap', tick: 1, cats: [cat(0), cat(1)], pin: null, msg: 'Fight!', falls: 0, events: [], ...over,
  });
  it('a static snapshot stream is not activity, however long it runs', () => {
    const ref = snapRefFrom(snap());
    for (let tick = 2; tick < 700; tick++) {
      expect(snapActivity(ref, snap({ tick }))).toBe(false);
    }
    // Timers and message text ticking over are not input either.
    expect(snapActivity(ref, snap({ tick: 700, msg: '...', cats: [cat(0, { down: true, downTimer: 3.5 }), cat(1, { outTimer: 2 })] }))).toBe(false);
  });
  it('events and pins are activity', () => {
    const ref = snapRefFrom(snap());
    expect(snapActivity(ref, snap({ events: [{ seq: 1, kind: 'pounce', slot: 0 }] }))).toBe(true);
    expect(snapActivity(ref, snap({ pin: { target: 1, by: 0, t: 0.5 } }))).toBe(true);
  });
  it('host blocking, grabbing, moving, jumping, turning, or drifting is activity', () => {
    const ref = snapRefFrom(snap());
    expect(snapActivity(ref, snap({ cats: [cat(0, { blocking: true }), cat(1)] }))).toBe(true);
    expect(snapActivity(ref, snap({ cats: [cat(0, { grabbing: 1 }), cat(1)] }))).toBe(true);
    expect(snapActivity(ref, snap({ cats: [cat(0, { vx: 3 }), cat(1)] }))).toBe(true);
    expect(snapActivity(ref, snap({ cats: [cat(0, { vy: 2 }), cat(1)] }))).toBe(true);
    expect(snapActivity(ref, snap({ cats: [cat(0, { q: [0, 0.26, 0, 0.966] }), cat(1)] }))).toBe(true); // ~30° turn
    // Slow creep: each step is tiny, but drift against the reference adds up.
    expect(snapActivity(ref, snap({ cats: [cat(0, { x: 0.05 }), cat(1)] }))).toBe(false);
    expect(snapActivity(ref, snap({ cats: [cat(0, { x: 0.2 }), cat(1)] }))).toBe(true);
  });
  it('hp, state, and falls changes are activity; guest-cat motion alone is not', () => {
    const ref = snapRefFrom(snap());
    expect(snapActivity(ref, snap({ cats: [cat(0), cat(1, { hp: 240 })] }))).toBe(true);
    expect(snapActivity(ref, snap({ cats: [cat(0, { state: 'ko' }), cat(1)] }))).toBe(true);
    expect(snapActivity(ref, snap({ falls: 1 }))).toBe(true);
    // A thrown guest cat sliding to a stop: guest input packets report
    // the guest exactly, so this alone must not reset the clock.
    expect(snapActivity(ref, snap({ cats: [cat(0), cat(1, { x: 5, vx: 4 })] }))).toBe(false);
  });
  it('garbage snapshots are not activity', () => {
    expect(snapActivity(null, null)).toBe(false);
    expect(snapActivity(null, {})).toBe(false);
    expect(snapRefFrom({})).toBeNull();
  });
});


describe('IncomingRateCap (quota guard)', () => {
  it('passes legitimate 10 Hz snapshots/inputs untouched', () => {
    const cap = new IncomingRateCap();
    for (let t = 0; t < 10000; t += 100) expect(cap.check(t)).toBe('pass');
  });
  it('caps forwarding at 25 Hz and coalesces excess', () => {
    const cap = new IncomingRateCap();
    expect(cap.check(0)).toBe('pass');
    expect(cap.check(10)).toBe('coalesce');
    expect(cap.check(39)).toBe('coalesce');
    expect(cap.flushInMs(10)).toBe(FORWARD_GAP_MS - 10);
    expect(cap.check(FORWARD_GAP_MS)).toBe('pass');
  });
  it('act/event bypass via force() resets the gap clock', () => {
    const cap = new IncomingRateCap();
    expect(cap.check(0)).toBe('pass');
    cap.force(10); // act packet forwarded immediately at t=10
    expect(cap.check(30)).toBe('coalesce'); // measured from the act
    expect(cap.check(50)).toBe('pass');
  });
  it('closes only on sustained flooding, not a brief burst', () => {
    const cap = new IncomingRateCap();
    expect(cap.check(0)).toBe('pass');
    for (let i = 0; i < EXCESS_LIMIT; i++) expect(cap.check(1)).toBe('coalesce');
    expect(cap.check(1)).toBe('close');
    // A fresh window resets the excess count.
    const cap2 = new IncomingRateCap();
    cap2.check(0);
    for (let i = 0; i < EXCESS_LIMIT; i++) cap2.check(1);
    expect(cap2.check(6000)).toBe('pass');
    expect(cap2.check(6001)).toBe('coalesce');
  });
});
