import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { COOKIE_NAME } from '../src/middleware/auth.js';
import { User } from '../src/models/User.js';
import { TEST_PASSWORD, clearDb, createUser, startDb, stopDb } from './helpers/db.js';
import { JSON_TYPE, clientFor, cookieValue, loginRaw, loginToken } from './helpers/http.js';

// why: behind one socket every login shares the per-IP bucket, so general suites raise its cap
const app = createApp({ loginIpLimit: 100_000 });
const NEW_PASSWORD = 'brand-new-pass-2';

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  await createUser('m', { displayName: 'MR M', color: 'amber' });
  await createUser('t', { displayName: 'MR T', color: 'cyan' });
});

describe('login by display name', () => {
  it('accepts the display name in any casing or separator', async () => {
    for (const name of ['m', 'MR M', 'Mr M', 'mr-m', 'mr_m', '  mr   m ']) {
      const res = await loginRaw(app, name, TEST_PASSWORD);
      expect(res.status, name).toBe(200);
      expect(res.body.user.username, name).toBe('m');
    }
  });

  it('does not let one name log into another account', async () => {
    const res = await loginRaw(app, 'MR T', TEST_PASSWORD);
    expect(res.body.user.username).toBe('t');
  });

  it('still answers 401 for an unknown name and 400 for blank or non-string input', async () => {
    expect((await loginRaw(app, 'MR Z', TEST_PASSWORD)).status).toBe(401);
    expect((await loginRaw(app, '   ', TEST_PASSWORD)).status).toBe(400);
    const operator = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', JSON_TYPE)
      .send({ username: { $ne: null }, password: TEST_PASSWORD });
    expect(operator.status).toBe(400);
  });

  it('counts every spelling of one name against the same per-username limit', async () => {
    const limited = createApp({ loginIpLimit: 100_000 });
    const spellings = ['m', 'MR M', 'mr-m', 'Mr_M'];
    let last = 0;
    for (let i = 0; i < 21; i += 1) {
      last = (await loginRaw(limited, spellings[i % spellings.length] ?? 'm', 'wrong-password-x')).status;
    }
    expect(last).toBe(429);
  });
});

describe('POST /api/auth/password', () => {
  it('changes the password, keeps this session alive and signs other sessions out', async () => {
    const oldToken = await loginToken(app, 'm');
    const other = clientFor(app, await loginToken(app, 'm'));
    const me = clientFor(app, oldToken);

    const res = await me.post('/api/auth/password', { currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe('m');
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|tokenVersion|\$2[aby]\$/);
    const freshCookie = cookieValue(res);
    expect(freshCookie).toBeTruthy();

    expect((await other.get('/api/auth/me')).status).toBe(401);
    expect((await me.get('/api/auth/me')).status).toBe(401);
    const renewed = await request(app).get('/api/auth/me').set('Cookie', `${COOKIE_NAME}=${freshCookie}`);
    expect(renewed.status).toBe(200);

    expect((await loginRaw(app, 'm', TEST_PASSWORD)).status).toBe(401);
    expect((await loginRaw(app, 'MR M', NEW_PASSWORD)).status).toBe(200);
    const stored = await User.findOne({ username: 'm' }).select('+passwordHash').lean();
    expect(await bcrypt.compare(NEW_PASSWORD, stored?.passwordHash ?? '')).toBe(true);
  });

  it('answers 403 WRONG_PASSWORD (not 401) for a wrong current password and changes nothing', async () => {
    const me = clientFor(app, await loginToken(app, 'm'));
    const res = await me.post('/api/auth/password', { currentPassword: 'not-my-password', newPassword: NEW_PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('WRONG_PASSWORD');
    expect((await me.get('/api/auth/me')).status).toBe(200);
    expect((await loginRaw(app, 'm', TEST_PASSWORD)).status).toBe(200);
  });

  it('rejects a weak, identical or unknown-key request', async () => {
    const me = clientFor(app, await loginToken(app, 'm'));
    const weak = await me.post('/api/auth/password', { currentPassword: TEST_PASSWORD, newPassword: 'short' });
    expect(weak.status).toBe(400);
    expect(weak.body.error.code).toBe('VALIDATION');
    const same = await me.post('/api/auth/password', { currentPassword: TEST_PASSWORD, newPassword: TEST_PASSWORD });
    expect(same.status).toBe(400);
    expect(same.body.error.code).toBe('SAME_PASSWORD');
    const extra = await me.post('/api/auth/password', {
      currentPassword: TEST_PASSWORD,
      newPassword: NEW_PASSWORD,
      username: 't',
    });
    expect(extra.status).toBe(400);
  });

  it('requires a session and a JSON content type', async () => {
    const anonymous = await request(app)
      .post('/api/auth/password')
      .set('Content-Type', JSON_TYPE)
      .send({ currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD });
    expect(anonymous.status).toBe(401);
    const token = await loginToken(app, 'm');
    const form = await request(app)
      .post('/api/auth/password')
      .set('Cookie', `${COOKIE_NAME}=${token}`)
      .type('form')
      .send({ currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD });
    expect(form.status).toBe(415);
  });

  it('locks out wrong-current-password guessing after 10 failures', async () => {
    const me = clientFor(app, await loginToken(app, 'm'));
    let last = 0;
    for (let i = 0; i < 11; i += 1) {
      last = (await me.post('/api/auth/password', { currentPassword: `wrong-guess-${i}`, newPassword: NEW_PASSWORD })).status;
    }
    expect(last).toBe(429);
  });
});
