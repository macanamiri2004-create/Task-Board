import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { COOKIE_NAME } from '../src/middleware/auth.js';
import { User } from '../src/models/User.js';
import { TEST_PASSWORD, clearDb, createUser, startDb, stopDb, type TestUser } from './helpers/db.js';
import {
  JSON_TYPE,
  b64url,
  clientFor,
  cookieValue,
  loginRaw,
  loginToken,
  setCookieLine,
  signToken,
} from './helpers/http.js';

// why: behind one socket every login shares the per-IP bucket, so general suites raise its cap
const app = createApp({ loginIpLimit: 100_000 });
let alice: TestUser;

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  alice = await createUser('alice', { displayName: 'Alice A', color: 'violet' });
});
afterEach(() => vi.restoreAllMocks());

describe('POST /api/auth/login', () => {
  it('logs in and returns the public user, never the hash or token version', async () => {
    const res = await loginRaw(app, 'alice', TEST_PASSWORD);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      user: { id: alice.id, username: 'alice', displayName: 'Alice A', color: 'violet' },
    });
    const text = JSON.stringify(res.body);
    expect(text).not.toMatch(/passwordHash|tokenVersion|\$2[aby]\$|__v|_id/);
    expect(text).not.toContain(cookieValue(res) ?? 'no-cookie');
  });

  it('treats the username case-insensitively and trims it', async () => {
    const res = await loginRaw(app, '  ALICE ', TEST_PASSWORD);
    expect(res.status).toBe(200);
  });

  it('returns the same status and body for a wrong password and an unknown user', async () => {
    const wrongPassword = await loginRaw(app, 'alice', 'not-the-password');
    const unknownUser = await loginRaw(app, 'nobody', TEST_PASSWORD);
    expect(wrongPassword.status).toBe(401);
    expect(unknownUser.status).toBe(401);
    expect(wrongPassword.body).toEqual({
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid username or password' },
    });
    expect(unknownUser.body).toEqual(wrongPassword.body);
    expect(unknownUser.headers['set-cookie']).toBeUndefined();
    expect(wrongPassword.headers['set-cookie']).toBeUndefined();
  });

  it('still runs a bcrypt comparison (against the dummy hash) when the user is unknown', async () => {
    const compare = vi.spyOn(bcrypt, 'compare');
    await loginRaw(app, 'nobody', TEST_PASSWORD);
    expect(compare).toHaveBeenCalledTimes(1);
    // why: the dummy hash must have the production cost (12) or unknown users would answer faster
    expect(String(compare.mock.calls[0]?.[1])).toMatch(/^\$2[aby]\$12\$/);
  });

  it('sets the session cookie with httpOnly, SameSite=Lax, Path=/, 7 days and no Domain', async () => {
    const line = setCookieLine(await loginRaw(app, 'alice', TEST_PASSWORD));
    expect(line).toMatch(/^tem_session=[\w-]+\.[\w-]+\.[\w-]+;/);
    expect(line).toMatch(/;\s*HttpOnly/i);
    expect(line).toMatch(/;\s*SameSite=Lax/i);
    expect(line).toMatch(/;\s*Path=\/(;|$)/);
    expect(line).toMatch(/;\s*Max-Age=604800/);
    expect(line).not.toMatch(/Domain=/i);
    // why: Secure is only set in production; the test environment runs over plain HTTP
    expect(line).not.toMatch(/;\s*Secure/i);
    expect(config.NODE_ENV).toBe('test');
  });

  it('puts only sub, tv, iss, aud, iat, exp in the token (no username or display name)', async () => {
    const token = cookieValue(await loginRaw(app, 'alice', TEST_PASSWORD)) ?? '';
    const payload = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString()) as Record<string, unknown>;
    expect(Object.keys(payload).sort()).toEqual(['aud', 'exp', 'iat', 'iss', 'sub', 'tv']);
    expect(payload.sub).toBe(alice.id);
    expect(payload.tv).toBe(0);
    const header = JSON.parse(Buffer.from(token.split('.')[0] ?? '', 'base64url').toString()) as Record<string, unknown>;
    expect(header.alg).toBe('HS256');
    expect((payload.exp as number) - (payload.iat as number)).toBe(7 * 24 * 3600);
  });

  it.each([
    ['empty body', {}],
    ['missing password', { username: 'alice' }],
    ['empty password', { username: 'alice', password: '' }],
    ['password over 128 chars', { username: 'alice', password: 'x'.repeat(129) }],
    ['blank username', { username: '   ', password: TEST_PASSWORD }],
    ['username over 64 chars', { username: 'a'.repeat(65), password: TEST_PASSWORD }],
    ['unknown extra key', { username: 'alice', password: TEST_PASSWORD, admin: true }],
    ['$ne operator object as username', { username: { $ne: null }, password: TEST_PASSWORD }],
    ['$ne operator object as password', { username: 'alice', password: { $ne: null } }],
    ['array as username', { username: ['alice'], password: TEST_PASSWORD }],
  ])('rejects %s with 400 VALIDATION and issues without echoing input', async (_name, body) => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', JSON_TYPE)
      .send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
    expect(Array.isArray(res.body.error.issues)).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain(TEST_PASSWORD);
  });

  it('rejects malformed JSON with 400 BAD_JSON', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', JSON_TYPE)
      .send('{"username": "alice",');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { code: 'BAD_JSON', message: 'Malformed JSON' } });
  });
});

describe('GET /api/auth/me', () => {
  it('returns the current user from the cookie', async () => {
    const client = clientFor(app, await loginToken(app, 'alice'));
    const res = await client.get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      user: { id: alice.id, username: 'alice', displayName: 'Alice A', color: 'violet' },
    });
  });

  it('answers 401 UNAUTHENTICATED without a cookie', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: { code: 'UNAUTHENTICATED', message: 'Authentication required' } });
  });

  it('ignores an Authorization: Bearer header even when the token is valid', async () => {
    const token = await loginToken(app, 'alice');
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
  });
});

describe('POST /api/auth/logout', () => {
  it('answers 204, clears the cookie with matching attributes, and revokes the old token', async () => {
    const token = await loginToken(app, 'alice');
    const client = clientFor(app, token);
    const res = await client.post('/api/auth/logout', {});
    expect(res.status).toBe(204);
    const line = setCookieLine(res);
    expect(line).toMatch(/^tem_session=;/);
    expect(line).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect(line).toMatch(/;\s*HttpOnly/i);
    expect(line).toMatch(/;\s*SameSite=Lax/i);
    expect(line).toMatch(/;\s*Path=\/(;|$)/);

    const stored = await User.findById(alice.id).lean();
    expect(stored?.tokenVersion).toBe(1);

    const replay = await client.get('/api/auth/me');
    expect(replay.status).toBe(401);
  });

  it('revokes every session of that user, and a fresh login works again', async () => {
    const first = await loginToken(app, 'alice');
    const second = await loginToken(app, 'alice');
    await clientFor(app, first).post('/api/auth/logout', {});
    expect((await clientFor(app, second).get('/api/auth/me')).status).toBe(401);

    const third = clientFor(app, await loginToken(app, 'alice'));
    expect((await third.get('/api/auth/me')).status).toBe(200);
  });

  it('does not log out other users', async () => {
    await createUser('bob');
    const bob = clientFor(app, await loginToken(app, 'bob'));
    await clientFor(app, await loginToken(app, 'alice')).post('/api/auth/logout', {});
    expect((await bob.get('/api/auth/me')).status).toBe(200);
  });

  it('requires authentication', async () => {
    const res = await request(app).post('/api/auth/logout').set('Content-Type', JSON_TYPE).send({});
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });
});

describe('session token verification', () => {
  const me = (token: string) => request(app).get('/api/auth/me').set('Cookie', `${COOKIE_NAME}=${token}`);

  it('accepts a correctly signed token (control)', async () => {
    expect((await me(signToken({ sub: alice.id, tv: 0 }))).status).toBe(200);
  });

  it('rejects alg none', async () => {
    const now = Math.floor(Date.now() / 1000);
    const token = `${b64url({ alg: 'none', typ: 'JWT' })}.${b64url({
      sub: alice.id,
      tv: 0,
      iss: 'tem-board-api',
      aud: 'tem-board-web',
      iat: now,
      exp: now + 3600,
    })}.`;
    expect((await me(token)).status).toBe(401);
  });

  it('rejects a token signed with a different secret', async () => {
    expect((await me(signToken({ sub: alice.id, tv: 0 }, { secret: 'x'.repeat(48) }))).status).toBe(401);
  });

  it('rejects HS512 even when signed with the right secret (algorithm is pinned)', async () => {
    expect((await me(signToken({ sub: alice.id, tv: 0 }, { algorithm: 'HS512' }))).status).toBe(401);
  });

  it('rejects an expired token', async () => {
    expect((await me(signToken({ sub: alice.id, tv: 0 }, { expiresIn: -10 }))).status).toBe(401);
  });

  it('rejects the wrong audience and the wrong issuer', async () => {
    expect((await me(signToken({ sub: alice.id, tv: 0, aud: 'someone-else' }))).status).toBe(401);
    expect((await me(signToken({ sub: alice.id, tv: 0, iss: 'someone-else' }))).status).toBe(401);
  });

  it('rejects a tampered payload (signature no longer matches)', async () => {
    const token = signToken({ sub: alice.id, tv: 0 });
    const [h, , s] = token.split('.');
    const forgedPayload = b64url({ sub: alice.id, tv: 0, iss: 'tem-board-api', aud: 'tem-board-web', exp: 9999999999 });
    expect((await me(`${h}.${forgedPayload}.${s}`)).status).toBe(401);
  });

  it('rejects a token whose tokenVersion is stale, missing, or not a number', async () => {
    await User.updateOne({ _id: alice.id }, { $inc: { tokenVersion: 1 } });
    expect((await me(signToken({ sub: alice.id, tv: 0 }))).status).toBe(401);
    expect((await me(signToken({ sub: alice.id, tv: 1 }))).status).toBe(200);
    expect((await me(signToken({ sub: alice.id }))).status).toBe(401);
    expect((await me(signToken({ sub: alice.id, tv: '1' }))).status).toBe(401);
  });

  it('rejects a token for a user that no longer exists or a subject that is not an ObjectId', async () => {
    expect((await me(signToken({ sub: 'a'.repeat(24), tv: 0 }))).status).toBe(401);
    expect((await me(signToken({ sub: 'not-an-object-id', tv: 0 }))).status).toBe(401);
    expect((await me(signToken({ tv: 0 }))).status).toBe(401);
  });

  it('rejects garbage and empty cookie values with the same body', async () => {
    const garbage = await me('garbage');
    const empty = await request(app).get('/api/auth/me').set('Cookie', `${COOKIE_NAME}=`);
    expect(garbage.status).toBe(401);
    expect(empty.status).toBe(401);
    expect(garbage.body).toEqual(empty.body);
  });
});

describe('route surface', () => {
  it('has no register route (404 even with a JSON content type)', async () => {
    for (const path of ['/api/auth/register', '/api/register', '/api/users']) {
      const res = await request(app).post(path).set('Content-Type', JSON_TYPE).send({ username: 'evil', password: 'x'.repeat(14) });
      expect([401, 404]).toContain(res.status);
      expect(res.status).not.toBe(201);
      expect(res.status).not.toBe(200);
    }
    const register = await request(app).post('/api/auth/register').set('Content-Type', JSON_TYPE).send({});
    expect(register.status).toBe(404);
    expect(register.body.error.code).toBe('NOT_FOUND');
    expect(await User.countDocuments()).toBe(1);
  });
});

// why: every createApp() builds its own limiter stores, so exhausting them here cannot leak into
// other tests. Behind Next every request comes from one socket and X-Forwarded-For is ignored
// (trust proxy is off), so the per-IP limiter is a single global bucket
describe('login rate limiting', () => {
  it('caps login attempts at 10 per minute, then answers 429 RATE_LIMITED', async () => {
    const limited = createApp();
    for (let i = 0; i < 10; i++) {
      expect((await loginRaw(limited, 'alice', 'wrong-password')).status).toBe(401);
    }
    const blocked = await loginRaw(limited, 'alice', TEST_PASSWORD);
    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({ error: { code: 'RATE_LIMITED', message: 'Too many attempts, try again later' } });
    expect(blocked.headers['set-cookie']).toBeUndefined();
    // standardHeaders draft-7, no legacy X-RateLimit-* headers
    expect(blocked.headers['ratelimit']).toBeDefined();
    expect(blocked.headers['x-ratelimit-limit']).toBeUndefined();
  });

  it('ignores X-Forwarded-For: forged values all share the same bucket', async () => {
    const limited = createApp();
    for (let i = 0; i < 10; i++) {
      const res = await loginRaw(limited, 'alice', 'wrong-password', `203.0.113.${i + 1}, 198.51.100.${i + 1}`);
      expect(res.status).toBe(401);
    }
    const forged = await loginRaw(limited, 'alice', TEST_PASSWORD, '192.0.2.77');
    expect(forged.status).toBe(429);
    expect(forged.body.error.code).toBe('RATE_LIMITED');
  });

  it('starts every app instance with empty counters', async () => {
    const first = createApp();
    for (let i = 0; i < 11; i++) await loginRaw(first, 'alice', 'wrong-password');
    expect((await loginRaw(first, 'alice', TEST_PASSWORD)).status).toBe(429);
    expect((await loginRaw(createApp(), 'alice', TEST_PASSWORD)).status).toBe(200);
  });

  it('limits failed attempts per username across IPs and case, and successes do not count', async () => {
    // why: the per-IP cap is raised so only the per-username limiter can trigger here
    const limited = createApp({ loginIpLimit: 100_000 });
    for (let i = 0; i < 25; i++) {
      expect((await loginRaw(limited, 'alice', TEST_PASSWORD)).status).toBe(200);
    }
    for (let i = 0; i < 20; i++) {
      const name = i % 2 === 0 ? 'alice' : ' ALICE ';
      expect((await loginRaw(limited, name, 'wrong-password')).status).toBe(401);
    }
    const blocked = await loginRaw(limited, 'Alice', TEST_PASSWORD);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
    // other usernames are not locked out
    await createUser('carol');
    expect((await loginRaw(limited, 'carol', TEST_PASSWORD)).status).toBe(200);
  });
});
