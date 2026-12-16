import { describe, it, expect } from 'vitest';
import worker from '../src/index.js';

// Room create/join must answer with the JSON error shape, never throw:
// an uncaught exception surfaces as Cloudflare's HTML 500 page, which
// the arena client cannot read (Dec 15, 2026: create returned HTTP 500
// HTML / scriptThrewException instead of a JSON error).
const belt = { v: 1, cat: 'Moxie', strap: 'crimson', plate: 'classic', finish: 'bronze', gem: 'ruby' };
const post = (path: string, body: string) => new Request('https://relay' + path, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body,
});
// Env whose Durable Object call rejects, as it does when the account's
// daily Durable Objects quota is exhausted.
const quotaEnv: any = {
  ROOMS: {
    idFromName: (name: string) => name,
    get: () => ({ fetch: async () => { throw new Error('quota exceeded'); } }),
  },
};

describe('room create/join error handling', () => {
  it('null JSON body is a 400, not a throw', async () => {
    const res = await worker.fetch(post('/api/rooms/create', 'null'), quotaEnv);
    expect(res.status).toBe(400);
    expect((await res.json() as any).error).toBeTruthy();
  });
  it('non-object JSON body is a 400, not a throw', async () => {
    const res = await worker.fetch(post('/api/rooms/join', '"ABC123"'), quotaEnv);
    expect(res.status).toBe(400);
  });
  it('Durable Object rejection on create is a JSON 500, not a throw', async () => {
    const res = await worker.fetch(
      post('/api/rooms/create', JSON.stringify({ name: 'Diag', cat: 'Moxie', belt })), quotaEnv);
    expect(res.status).toBe(500);
    expect((await res.json() as any).error).toBe('Could not create room');
  });
  it('Durable Object rejection on join is a JSON 500, not a throw', async () => {
    const res = await worker.fetch(
      post('/api/rooms/join', JSON.stringify({ code: 'ABC234', name: 'Diag', cat: 'Moxie', belt })), quotaEnv);
    expect(res.status).toBe(500);
    expect((await res.json() as any).error).toBeTruthy();
  });
});
