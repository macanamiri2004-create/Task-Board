import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { clearDb, createUser, startDb, stopDb } from './helpers/db.js';
import { clientFor, loginRaw, loginToken } from './helpers/http.js';

// Regression tests for defects found by Probus (D1-D3) and fixed by Faber.

// why: behind one socket every login shares the per-IP bucket, so general suites raise its cap
const app = createApp({ loginIpLimit: 100_000 });
beforeAll(startDb);
afterAll(stopDb);
beforeEach(clearDb);

describe('Regressions (fixed defects)', () => {
  // D1: `new: true` is deprecated in Mongoose 9 and printed a warning on every PATCH.
  it('D1: PATCH does not trigger a Mongoose deprecation warning', async () => {
    const warnings: string[] = [];
    const onWarning = (w: Error) => warnings.push(w.message);
    process.on('warning', onWarning);
    try {
      const alice = await createUser('alice');
      const client = clientFor(app, await loginToken(app, 'alice'));
      const task = (await client.post('/api/tasks', { title: 't', assignee: alice.id })).body.task;
      await client.patch(`/api/tasks/${task.id}`, { status: 'doing' });
      await new Promise((resolve) => setImmediate(resolve));
      expect(warnings.filter((m) => /returnDocument|deprecated/i.test(m))).toEqual([]);
    } finally {
      process.off('warning', onWarning);
    }
  });

  // D2: bcrypt only reads 72 bytes, so a suffix after a 72-byte password must not log in (plain 401).
  it('D2: a password with extra characters after the 72-byte bcrypt limit does not log in', async () => {
    const real = 'p'.repeat(72);
    await createUser('longpw', { password: real });
    expect((await loginRaw(app, 'longpw', real)).status).toBe(200);
    expect((await loginRaw(app, 'longpw', `${real}-appended-garbage`)).status).toBe(401);
  });

  // D3: HOST is a loopback allowlist, so every spelling of "all interfaces" is refused.
  it.each(['::0', '0:0:0:0:0:0:0:0', '[::]', '0'])('D3: HOST=%s is refused at boot', async (host) => {
    vi.resetModules();
    vi.stubEnv('HOST', host);
    vi.stubEnv('JWT_SECRET', 'S'.repeat(48));
    const exit = vi.spyOn(process, 'exit').mockImplementation((() => {
      throw new Error('process.exit');
    }) as never);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      await expect(import('../src/config.js')).rejects.toThrow('process.exit');
      expect(exit).toHaveBeenCalledWith(1);
    } finally {
      vi.unstubAllEnvs();
      vi.restoreAllMocks();
      vi.resetModules();
    }
  });

  // L1: bidi override/isolate marks are stripped from text, Persian joiners are kept byte-for-byte.
  it('L1: strips U+202E from titles but preserves a Persian title with ZWNJ', async () => {
    const alice = await createUser('alice');
    const client = clientFor(app, await loginToken(app, 'alice'));
    const spoofed = await client.post('/api/tasks', {
      title: 'invoice‮txt.exe⁦⁩',
      description: 'a‪b‭c',
      assignee: alice.id,
    });
    expect(spoofed.status).toBe(201);
    expect(spoofed.body.task.title).toBe('invoicetxt.exe');
    expect(spoofed.body.task.description).toBe('abc');

    const persian = 'می‌خواهم ‍‎‏';
    const kept = await client.post('/api/tasks', { title: persian.trim(), assignee: alice.id });
    expect(kept.status).toBe(201);
    expect(kept.body.task.title).toBe(persian.trim());
    const fetched = await client.get(`/api/tasks/${kept.body.task.id}`);
    expect(fetched.body.task.title).toBe(persian.trim());
  });

  // D4: authenticated per-user responses must never be stored by caches.
  it('D4: /auth/me, /users and /tasks/:id are Cache-Control private, no-store', async () => {
    const alice = await createUser('alice');
    const client = clientFor(app, await loginToken(app, 'alice'));
    const task = (await client.post('/api/tasks', { title: 't', assignee: alice.id })).body.task;
    for (const path of ['/api/auth/me', '/api/users', `/api/tasks/${task.id}`]) {
      const res = await client.get(path);
      expect(res.status).toBe(200);
      expect(res.headers['cache-control']).toBe('private, no-store');
    }
  });
});
