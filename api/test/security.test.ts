import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { Task } from '../src/models/Task.js';
import { clearDb, createUser, startDb, stopDb, type TestUser } from './helpers/db.js';
import { JSON_TYPE, clientFor, loginToken, type Client } from './helpers/http.js';

// why: behind one socket every login shares the per-IP bucket, so general suites raise its cap
const app = createApp({ loginIpLimit: 100_000 });
let alice: TestUser;
let client: Client;
let taskId: string;

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  alice = await createUser('alice');
  client = clientFor(app, await loginToken(app, 'alice'));
  const created = await client.post('/api/tasks', { title: 'seed task', assignee: alice.id });
  taskId = created.body.task.id;
});
afterEach(() => vi.restoreAllMocks());

const cookieOf = () => `tem_session=${client.token}`;
type Verb = 'post' | 'patch' | 'delete';

describe('CSRF: JSON content type is mandatory on state-changing requests', () => {
  const cases: [Verb, string, () => string][] = [
    ['post', '/api/auth/login', () => '/api/auth/login'],
    ['post', '/api/auth/logout', () => '/api/auth/logout'],
    ['post', '/api/tasks', () => '/api/tasks'],
    ['patch', '/api/tasks/:id', () => `/api/tasks/${taskId}`],
    ['delete', '/api/tasks/:id', () => `/api/tasks/${taskId}`],
  ];

  it.each(cases)('%s %s without a content type -> 415', async (method, _label, path) => {
    const res = await request(app)[method](path()).set('Cookie', cookieOf());
    expect(res.status).toBe(415);
    expect(res.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
  });

  it.each(cases)('%s %s with form or text content types -> 415', async (method, _label, path) => {
    for (const type of ['application/x-www-form-urlencoded', 'text/plain', 'multipart/form-data; boundary=x']) {
      const res = await request(app)[method](path()).set('Cookie', cookieOf()).set('Content-Type', type).send('title=x&assignee=y');
      expect(res.status).toBe(415);
      expect(res.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
    }
  });

  it('does not reach the handler: a form POST must not create a task or log anyone out', async () => {
    await request(app)
      .post('/api/tasks')
      .set('Cookie', cookieOf())
      .set('Content-Type', 'application/x-www-form-urlencoded')
      .send(`title=csrf&assignee=${alice.id}`);
    await request(app).delete(`/api/tasks/${taskId}`).set('Cookie', cookieOf()).set('Content-Type', 'text/plain').send('x');
    await request(app).post('/api/auth/logout').set('Cookie', cookieOf()).set('Content-Type', 'text/plain').send('x');
    expect(await Task.countDocuments()).toBe(1);
    expect((await client.get('/api/auth/me')).status).toBe(200);
  });

  it('accepts application/json with a charset parameter', async () => {
    const res = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Cookie', cookieOf())
      .set('Content-Type', 'application/json; charset=utf-8')
      .send({ priority: 'high' });
    expect(res.status).toBe(200);
  });

  it('never needs a content type on GET', async () => {
    expect((await request(app).get('/api/tasks').set('Cookie', cookieOf())).status).toBe(200);
  });
});

describe('CSRF: Origin check', () => {
  const foreign = ['http://evil.example', `${config.WEB_ORIGIN}.evil.example`, 'http://localhost:3101', 'null', `${config.WEB_ORIGIN}/`];

  it.each(foreign)('rejects Origin %s with 403 BAD_ORIGIN on every state-changing route', async (origin) => {
    const send = (r: request.Test) => r.set('Cookie', cookieOf()).set('Origin', origin).set('Content-Type', JSON_TYPE);
    const responses = [
      await send(request(app).post('/api/auth/login')).send({ username: 'alice', password: 'x' }),
      await send(request(app).post('/api/auth/logout')).send({}),
      await send(request(app).post('/api/tasks')).send({ title: 't', assignee: alice.id }),
      await send(request(app).patch(`/api/tasks/${taskId}`)).send({ priority: 'low' }),
      await send(request(app).delete(`/api/tasks/${taskId}`)).send({}),
    ];
    for (const res of responses) {
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('BAD_ORIGIN');
    }
    expect(await Task.countDocuments()).toBe(1);
    expect((await client.get('/api/auth/me')).status).toBe(200);
  });

  it('accepts the configured web origin and a missing Origin', async () => {
    const withOrigin = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Cookie', cookieOf())
      .set('Origin', config.WEB_ORIGIN)
      .set('Content-Type', JSON_TYPE)
      .send({ priority: 'low' });
    expect(withOrigin.status).toBe(200);
    expect((await client.patch(`/api/tasks/${taskId}`, { priority: 'high' })).status).toBe(200);
  });

  it('runs the content-type check before the Origin check', async () => {
    const res = await request(app).post('/api/tasks').set('Origin', 'http://evil.example').set('Content-Type', 'text/plain').send('x');
    expect(res.status).toBe(415);
  });
});

describe('headers', () => {
  it('sends helmet defaults and hides x-powered-by', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
    expect(res.headers['strict-transport-security']).toBeDefined();
    expect(res.headers['content-security-policy']).toBeDefined();
    expect(res.headers['referrer-policy']).toBeDefined();
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('never sends CORS headers, even for a cross-origin GET or a preflight', async () => {
    const get = await request(app).get('/api/tasks').set('Cookie', cookieOf()).set('Origin', 'http://evil.example');
    const preflight = await request(app)
      .options('/api/tasks')
      .set('Origin', 'http://evil.example')
      .set('Access-Control-Request-Method', 'POST');
    for (const res of [get, preflight]) {
      expect(Object.keys(res.headers).filter((h) => h.startsWith('access-control-'))).toEqual([]);
    }
  });
});

describe('error handling', () => {
  it('answers unknown routes with a JSON 404', async () => {
    for (const path of ['/api/nope', '/nope', '/api/auth/nope']) {
      const res = await request(app).get(path);
      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Not found' } });
    }
  });

  it('answers an oversized body with 413 PAYLOAD_TOO_LARGE', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .set('Cookie', cookieOf())
      .set('Content-Type', JSON_TYPE)
      .send({ title: 'x', assignee: alice.id, description: 'y'.repeat(20_000) });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('rejects non-object JSON bodies (strict mode) without a stack trace', async () => {
    for (const body of ['"just a string"', '42', 'null']) {
      const res = await request(app).post('/api/tasks').set('Cookie', cookieOf()).set('Content-Type', JSON_TYPE).send(body);
      expect(res.status).toBe(400);
      expect(JSON.stringify(res.body)).not.toMatch(/\bat\s.+\(.+:\d+:\d+\)|node_modules|stack/i);
    }
  });

  it('answers an unsupported charset with a 4xx JSON error, not a 500', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .set('Cookie', cookieOf())
      .set('Content-Type', 'application/json; charset=utf-16')
      .send('{}');
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
    expect(res.body.error.code).toBeTypeOf('string');
  });

  it('returns a generic 500 with no message, stack or path, and logs the real error with the request id', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(Task, 'find').mockImplementation(() => {
      throw new Error('connection to mongodb://user:hunter2@db.internal exploded');
    });
    const res = await client.get('/api/tasks');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: { code: 'INTERNAL', message: 'Internal server error' } });
    const text = JSON.stringify(res.body) + JSON.stringify(res.headers);
    expect(text).not.toMatch(/hunter2|mongodb:|exploded|\.ts|stack/i);

    expect(logged).toHaveBeenCalledTimes(1);
    const entry = JSON.parse(String(logged.mock.calls[0]?.[0])) as Record<string, string>;
    expect(entry.requestId).toBe(res.headers['x-request-id']);
    expect(entry.error).toContain('exploded');
  });

  it('turns a throw inside a task handler into the same generic 500', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(Task, 'findById').mockImplementation(() => {
      throw new Error('boom');
    });
    const res = await client.get(`/api/tasks/${taskId}`);
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL');
  });
});

describe('auth guard: every protected route answers 401 before validating or touching data', () => {
  const missing = 'a'.repeat(24);
  const routes: [Verb | 'get', string, object][] = [
    ['get', '/api/auth/me', {}],
    ['post', '/api/auth/logout', {}],
    ['get', '/api/users', {}],
    ['get', '/api/tasks', {}],
    ['get', '/api/tasks/not-an-id', {}],
    ['get', `/api/tasks/${missing}`, {}],
    ['post', '/api/tasks', { bad: 'body' }],
    ['patch', `/api/tasks/${missing}`, { bad: 'body' }],
    ['patch', '/api/tasks/not-an-id', {}],
    ['delete', `/api/tasks/${missing}`, {}],
    ['get', '/api/tasks/anything/else', {}],
  ];

  it.each(routes)('%s %s -> 401 UNAUTHENTICATED', async (method, path, body) => {
    const req = request(app)[method](path);
    const res = await (method === 'get' ? req : req.set('Content-Type', JSON_TYPE).send(body));
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: { code: 'UNAUTHENTICATED', message: 'Authentication required' } });
  });

  it('does not delete the task when unauthenticated', async () => {
    await request(app).delete(`/api/tasks/${taskId}`).set('Content-Type', JSON_TYPE).send({});
    expect(await Task.countDocuments()).toBe(1);
  });
});

describe('response bodies never leak secrets or storage internals', () => {
  it('has no passwordHash, tokenVersion, bcrypt hash, _id or __v anywhere', async () => {
    await createUser('bob');
    const bodies = [
      (await client.get('/api/users')).text,
      (await client.get('/api/tasks')).text,
      (await client.get('/api/auth/me')).text,
      (await client.get(`/api/tasks/${taskId}`)).text,
      (await client.patch(`/api/tasks/${taskId}`, { status: 'doing' })).text,
    ];
    for (const text of bodies) {
      expect(text).not.toMatch(/passwordHash|tokenVersion|\$2[aby]\$|"_id"|"__v"/);
    }
  });
});
