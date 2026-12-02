import { Types } from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { Task, type ActivityAttrs } from '../src/models/Task.js';
import { User } from '../src/models/User.js';
import { clearDb, createUser, startDb, stopDb, type TestUser } from './helpers/db.js';
import { JSON_TYPE, clientFor, loginToken, type Client } from './helpers/http.js';
import { DAY_MS, DETAIL_KEYS, ISO_RE, TASK_KEYS, insertTask } from './helpers/tasks.js';

// why: behind one socket every login shares the per-IP bucket, so general suites raise its cap
const app = createApp({ loginIpLimit: 100_000 });
let alice: TestUser;
let bob: TestUser;
let a: Client;
let b: Client;

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  alice = await createUser('alice', { displayName: 'Alice A', color: 'violet' });
  bob = await createUser('bob', { displayName: 'Bob B', color: 'amber' });
  a = clientFor(app, await loginToken(app, 'alice'));
  b = clientFor(app, await loginToken(app, 'bob'));
});
afterEach(() => vi.restoreAllMocks());

const keys = (o: object) => Object.keys(o).sort();
const create = async (body: object = {}, client: Client = a) => {
  const res = await client.post('/api/tasks', { title: 'Write tests', assignee: alice.id, ...body });
  expect(res.status).toBe(201);
  return res.body.task as Record<string, any>;
};

describe('POST /api/tasks', () => {
  it('creates a task whose creator comes from the cookie, and returns the contract TaskDetail shape', async () => {
    const task = await create({ title: 'Ship it', assignee: bob.id, priority: 'urgent' }, a);
    expect(keys(task)).toEqual(DETAIL_KEYS);
    expect(task).toMatchObject({
      title: 'Ship it',
      assignee: { id: bob.id, displayName: 'Bob B', color: 'amber' },
      creator: { id: alice.id, displayName: 'Alice A', color: 'violet' },
      priority: 'urgent',
      status: 'todo',
      rev: 0,
    });
    expect(keys(task.assignee)).toEqual(['color', 'displayName', 'id']);
    expect(task.createdAt).toMatch(ISO_RE);
    expect(task.updatedAt).toMatch(ISO_RE);
    expect(task.activity).toHaveLength(1);
    expect(task.activity[0]).toMatchObject({ type: 'created', by: { id: alice.id } });
    expect(keys(task.activity[0])).toEqual(['at', 'by', 'type']);

    const stored = await Task.findById(task.id).lean();
    expect(String(stored?.creator)).toBe(alice.id);
  });

  it('uses the logged-in user as creator for every user', async () => {
    const task = await create({}, b);
    expect(task.creator.id).toBe(bob.id);
    expect(task.activity[0].by.id).toBe(bob.id);
  });

  it('applies defaults (medium, todo) and omits unset optional fields', async () => {
    const task = await create();
    expect(task.priority).toBe('medium');
    expect(task.status).toBe('todo');
    for (const key of ['description', 'dueDate', 'completedAt', '_id', '__v']) expect(task).not.toHaveProperty(key);
  });

  it.each([
    ['creator', { creator: 'a'.repeat(24) }],
    ['completedAt', { completedAt: new Date().toISOString() }],
    ['activity', { activity: [] }],
    ['rev', { rev: 99 }],
    ['_id', { _id: 'a'.repeat(24) }],
    ['id', { id: 'a'.repeat(24) }],
    ['createdAt', { createdAt: new Date().toISOString() }],
    ['an unknown key', { foo: 'bar' }],
  ])('rejects %s in the body with 400 VALIDATION and creates nothing', async (_name, extra) => {
    const res = await a.post('/api/tasks', { title: 't', assignee: alice.id, ...extra });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
    expect(await Task.countDocuments()).toBe(0);
  });

  it.each([
    ['$ne object as assignee', { assignee: { $ne: null } }],
    ['$gt object as assignee', { assignee: { $gt: '' } }],
    ['array as assignee', { assignee: ['a'.repeat(24)] }],
    ['short ObjectId', { assignee: 'abc123' }],
    ['non-hex 24 chars', { assignee: 'g'.repeat(24) }],
    ['25-char hex', { assignee: 'a'.repeat(25) }],
    ['$ne object as title', { title: { $ne: 'x' } }],
    ['array as title', { title: ['x'] }],
    ['numeric title', { title: 5 }],
    ['empty title', { title: '' }],
    ['whitespace-only title', { title: '   \t ' }],
    ['control-character-only title', { title: '\u0000\u0001' }],
    ['141-char title', { title: 'x'.repeat(141) }],
    ['2001-char description', { description: 'x'.repeat(2001) }],
    ['invalid priority', { priority: 'critical' }],
    ['invalid status', { status: 'archived' }],
    ['$ne object as priority', { priority: { $ne: 'low' } }],
    ['date without time', { dueDate: '2026-12-25' }],
    ['non-date string', { dueDate: 'tomorrow' }],
    ['numeric date', { dueDate: 1_800_000_000_000 }],
    ['impossible calendar date', { dueDate: '2026-02-30T00:00:00Z' }],
    ['date before 2000', { dueDate: '1999-12-31T23:59:59Z' }],
    ['date after 2100', { dueDate: '2101-01-01T00:00:00Z' }],
  ])('rejects %s with 400 VALIDATION', async (_name, patch) => {
    const res = await a.post('/api/tasks', { title: 't', assignee: alice.id, ...patch });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
    expect(await Task.countDocuments()).toBe(0);
  });

  it('never echoes submitted values back in validation issues', async () => {
    const res = await a.post('/api/tasks', { title: { $ne: 'SUBMITTED-VALUE' }, assignee: 'SUBMITTED-VALUE', priority: 'SUBMITTED-VALUE', dueDate: 'SUBMITTED-VALUE' });
    expect(res.status).toBe(400);
    expect(res.body.error.issues.length).toBeGreaterThanOrEqual(4);
    expect(JSON.stringify(res.body)).not.toContain('SUBMITTED-VALUE');
  });

  it('answers 400 UNKNOWN_ASSIGNEE for a well-formed id that is not a user', async () => {
    const res = await a.post('/api/tasks', { title: 't', assignee: 'a'.repeat(24) });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('UNKNOWN_ASSIGNEE');
    expect(await Task.countDocuments()).toBe(0);
  });

  it('trims the title, strips control characters, and keeps newlines in the description', async () => {
    const task = await create({ title: '  Fix\u0000 the\u0007 bug  ', description: ' line1\nline2\u0000 ' });
    expect(task.title).toBe('Fix the bug');
    expect(task.description).toBe('line1\nline2');
  });

  it('accepts exactly 140 title chars and 2000 description chars; drops an empty description', async () => {
    const task = await create({ title: 'x'.repeat(140), description: 'y'.repeat(2000) });
    expect(task.title).toHaveLength(140);
    expect(task.description).toHaveLength(2000);
    expect(await create({ description: '' })).not.toHaveProperty('description');
  });

  it('stores dueDate as the same instant and returns it as a UTC ISO string', async () => {
    const task = await create({ dueDate: '2026-12-25T03:30:00+03:30' });
    expect(task.dueDate).toBe('2026-12-25T00:00:00.000Z');
    expect(await create({ dueDate: null })).not.toHaveProperty('dueDate');
  });

  it('sets completedAt when created already done', async () => {
    const task = await create({ status: 'done' });
    expect(task.completedAt).toMatch(ISO_RE);
    expect(task.activity).toHaveLength(1);
  });

  it('does not let the title be rendered as a mongo operator or script-sensitive value', async () => {
    const task = await create({ title: '$where: <img src=x onerror=alert(1)>' });
    expect(task.title).toBe('$where: <img src=x onerror=alert(1)>');
    expect((await a.get('/api/tasks')).status).toBe(200);
  });
});

describe('GET /api/tasks', () => {
  it('returns { tasks } with the contract shape, no activity, populated users, ISO dates', async () => {
    const created = await create({ description: 'd', dueDate: '2027-01-01T00:00:00Z', assignee: bob.id });
    await a.patch(`/api/tasks/${created.id}`, { status: 'done' });
    const res = await a.get('/api/tasks');
    expect(res.status).toBe(200);
    expect(keys(res.body)).toEqual(['tasks']);
    const [task] = res.body.tasks;
    expect(keys(task)).toEqual([...TASK_KEYS, 'completedAt', 'description', 'dueDate'].sort());
    expect(task).not.toHaveProperty('activity');
    expect(task.assignee).toEqual({ id: bob.id, displayName: 'Bob B', color: 'amber' });
    expect(task.creator).toEqual({ id: alice.id, displayName: 'Alice A', color: 'violet' });
    for (const key of ['createdAt', 'updatedAt', 'dueDate', 'completedAt']) expect(task[key]).toMatch(ISO_RE);
    expect(typeof task.rev).toBe('number');
  });

  it('excludes activity even when the stored document has entries', async () => {
    await insertTask({
      assignee: alice.id,
      creator: alice.id,
      activity: [{ by: new Types.ObjectId(alice.id), at: new Date(), type: 'created' }],
    });
    const res = await a.get('/api/tasks');
    expect(res.body.tasks).toHaveLength(1);
    expect(res.body.tasks[0]).not.toHaveProperty('activity');
  });

  it('returns open tasks of any age, recent done tasks, and hides done tasks completed over 30 days ago', async () => {
    const base = { assignee: alice.id, creator: alice.id };
    const old = new Date(Date.now() - 400 * DAY_MS);
    await insertTask({ ...base, title: 'old open', status: 'doing', createdAt: old });
    await insertTask({ ...base, title: 'done 29d', status: 'done', completedAt: new Date(Date.now() - 29 * DAY_MS) });
    await insertTask({ ...base, title: 'done 31d', status: 'done', completedAt: new Date(Date.now() - 31 * DAY_MS) });
    await insertTask({ ...base, title: 'done yesterday', status: 'done', completedAt: new Date(Date.now() - DAY_MS) });
    const titles = (await a.get('/api/tasks')).body.tasks.map((t: { title: string }) => t.title).sort();
    expect(titles).toEqual(['done 29d', 'done yesterday', 'old open']);
  });

  it('is sorted by priority, then dueDate (none last), then createdAt, then id', async () => {
    const base = { assignee: alice.id, creator: alice.id };
    const day = (n: number) => new Date(Date.UTC(2026, 0, n));
    const due = (n: number) => ({ dueDate: new Date(Date.UTC(2027, 0, n)) });
    const ids = {
      lowNoDue: await insertTask({ ...base, priority: 'low', createdAt: day(1) }),
      highDue1: await insertTask({ ...base, priority: 'high', ...due(1), createdAt: day(5) }),
      urgentDue2: await insertTask({ ...base, priority: 'urgent', ...due(2), createdAt: day(2) }),
      urgentNoDueOld: await insertTask({ ...base, priority: 'urgent', createdAt: day(1) }),
      urgentNoDueNew: await insertTask({ ...base, priority: 'urgent', createdAt: day(9) }),
      urgentDue1B: await insertTask({ ...base, _id: 'b'.repeat(24), priority: 'urgent', ...due(1), createdAt: day(3) }),
      urgentDue1A: await insertTask({ ...base, _id: 'a'.repeat(24), priority: 'urgent', ...due(1), createdAt: day(3) }),
      urgentDue1Early: await insertTask({ ...base, priority: 'urgent', ...due(1), createdAt: day(2) }),
      mediumNoDue: await insertTask({ ...base, priority: 'medium', createdAt: day(1) }),
    };
    const order = (await a.get('/api/tasks')).body.tasks.map((t: { id: string }) => t.id);
    expect(order).toEqual([
      ids.urgentDue1Early,
      ids.urgentDue1A,
      ids.urgentDue1B,
      ids.urgentDue2,
      ids.urgentNoDueOld,
      ids.urgentNoDueNew,
      ids.highDue1,
      ids.mediumNoDue,
      ids.lowNoDue,
    ]);
  });

  it('ignores query parameters entirely (no operator injection, same payload and ETag)', async () => {
    await create();
    const plain = await a.get('/api/tasks');
    const probes = [
      '/api/tasks?status=done',
      '/api/tasks?assignee[$ne]=x',
      '/api/tasks?$where=1',
      '/api/tasks?creator=' + bob.id,
      '/api/tasks?limit=0&sort=-title',
    ];
    for (const url of probes) {
      const res = await a.get(url);
      expect(res.status).toBe(200);
      expect(res.body).toEqual(plain.body);
      expect(res.headers.etag).toBe(plain.headers.etag);
    }
  });

  it('does not crash when a referenced user no longer exists', async () => {
    await insertTask({ assignee: 'c'.repeat(24), creator: alice.id });
    const res = await a.get('/api/tasks');
    expect(res.status).toBe(200);
    expect(res.body.tasks[0].assignee).toMatchObject({ id: 'c'.repeat(24), displayName: '' });
  });
});

describe('GET /api/tasks ETag', () => {
  const etagOf = async () => (await a.get('/api/tasks')).headers.etag as string;

  it('sends a strong ETag with Cache-Control private,no-cache and Vary: Cookie', async () => {
    await create();
    const res = await a.get('/api/tasks');
    expect(res.headers.etag).toMatch(/^"[A-Za-z0-9_-]{27}"$/);
    expect(res.headers['cache-control']).toBe('private, no-cache');
    expect(res.headers.vary).toMatch(/\bCookie\b/i);
    expect(res.headers['content-type']).toMatch(/application\/json/);
  });

  it('answers 304 with no body when If-None-Match matches, 200 otherwise', async () => {
    await create();
    const first = await a.get('/api/tasks');
    const etag = first.headers.etag as string;

    const hit = await a.get('/api/tasks', { 'If-None-Match': etag });
    expect(hit.status).toBe(304);
    expect(hit.text).toBe('');
    expect(hit.headers.etag).toBe(etag);
    expect(hit.headers['cache-control']).toBe('private, no-cache');
    expect(hit.headers.vary).toMatch(/\bCookie\b/i);

    expect((await a.get('/api/tasks', { 'If-None-Match': `W/${etag}` })).status).toBe(304);
    expect((await a.get('/api/tasks', { 'If-None-Match': `"nope", ${etag}` })).status).toBe(304);
    expect((await a.get('/api/tasks', { 'If-None-Match': '"nope"' })).status).toBe(200);
    expect((await a.get('/api/tasks', { 'If-None-Match': '' })).status).toBe(200);
  });

  it('is stable while nothing changes and identical for different users', async () => {
    await create();
    expect(await etagOf()).toBe(await etagOf());
    expect((await b.get('/api/tasks')).headers.etag).toBe(await etagOf());
  });

  it('changes after create, PATCH, reassign, user rename and DELETE', async () => {
    // why: DELETE returns the list to an earlier state, so each step is compared with the one before it
    let previous = await etagOf();
    const expectNew = async (label: string) => {
      const tag = await etagOf();
      expect(tag, `ETag did not change after ${label}`).not.toBe(previous);
      previous = tag;
    };

    await create({ title: 'keeper' });
    await expectNew('first create');
    const task = await create();
    await expectNew('create');
    await a.patch(`/api/tasks/${task.id}`, { title: 'renamed' });
    await expectNew('title PATCH');
    await a.patch(`/api/tasks/${task.id}`, { assignee: bob.id });
    await expectNew('reassign');
    await User.updateOne({ _id: bob.id }, { $set: { displayName: 'Bobby' } });
    await expectNew('user rename');
    expect((await a.del(`/api/tasks/${task.id}`)).status).toBe(204);
    await expectNew('DELETE');
  });

  it('can never answer 304 without authentication, even with a valid ETag', async () => {
    await create();
    const etag = (await a.get('/api/tasks')).headers.etag as string;
    const anon = await request(app).get('/api/tasks').set('If-None-Match', etag);
    expect(anon.status).toBe(401);

    await a.post('/api/auth/logout', {});
    const revoked = await a.get('/api/tasks', { 'If-None-Match': etag });
    expect(revoked.status).toBe(401);
  });

  it('does not add ETag headers to other endpoints (handled by hand, express etag is off)', async () => {
    const task = await create();
    for (const path of ['/api/users', `/api/tasks/${task.id}`, '/api/auth/me']) {
      expect((await a.get(path)).headers.etag).toBeUndefined();
    }
  });
});

describe('GET /api/tasks/:id', () => {
  it('returns the detail with activity, by populated, reassignment names resolved, oldest first', async () => {
    const task = await create();
    await b.patch(`/api/tasks/${task.id}`, { assignee: bob.id });
    await b.patch(`/api/tasks/${task.id}`, { status: 'doing' });
    const res = await a.get(`/api/tasks/${task.id}`);
    expect(res.status).toBe(200);
    expect(keys(res.body)).toEqual(['task']);
    const detail = res.body.task;
    expect(keys(detail)).toEqual(DETAIL_KEYS);
    expect(detail.activity.map((e: { type: string }) => e.type)).toEqual(['created', 'reassigned', 'status']);
    expect(detail.activity[1]).toMatchObject({
      by: { id: bob.id, displayName: 'Bob B', color: 'amber' },
      from: alice.id,
      to: bob.id,
      fromName: 'Alice A',
      toName: 'Bob B',
    });
    expect(keys(detail.activity[1])).toEqual(['at', 'by', 'fromName', 'from', 'toName', 'to', 'type'].sort());
    expect(detail.activity[2]).toMatchObject({ type: 'status', from: 'todo', to: 'doing' });
    expect(detail.activity[2]).not.toHaveProperty('fromName');
    expect(detail.activity[2].at).toMatch(ISO_RE);
  });

  it('answers fromName/toName as empty strings once a user is gone', async () => {
    const task = await create();
    await a.patch(`/api/tasks/${task.id}`, { assignee: bob.id });
    await User.deleteOne({ _id: alice.id });
    const res = await b.get(`/api/tasks/${task.id}`);
    expect(res.status).toBe(200);
    expect(res.body.task.activity[1]).toMatchObject({ fromName: '', toName: 'Bob B' });
  });

  it('answers 404 NOT_FOUND for a missing task and 400 VALIDATION for a malformed id', async () => {
    const missing = await a.get(`/api/tasks/${'a'.repeat(24)}`);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');
    for (const id of ['abc', '%7B%22%24ne%22%3Anull%7D', 'g'.repeat(24)]) {
      const res = await a.get(`/api/tasks/${id}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
    }
  });

  it('lets any authenticated user read any task (trust model)', async () => {
    const task = await create({}, a);
    expect((await b.get(`/api/tasks/${task.id}`)).status).toBe(200);
  });
});

describe('PATCH /api/tasks/:id', () => {
  it('logs status changes with correct from/to and manages completedAt', async () => {
    const task = await create();
    const doing = (await b.patch(`/api/tasks/${task.id}`, { status: 'doing' })).body.task;
    expect(doing).not.toHaveProperty('completedAt');
    expect(doing.activity.at(-1)).toMatchObject({ type: 'status', from: 'todo', to: 'doing', by: { id: bob.id } });

    const done = (await b.patch(`/api/tasks/${task.id}`, { status: 'done' })).body.task;
    expect(done.completedAt).toMatch(ISO_RE);
    expect(done.activity.at(-1)).toMatchObject({ type: 'status', from: 'doing', to: 'done' });

    const reopened = (await b.patch(`/api/tasks/${task.id}`, { status: 'blocked' })).body.task;
    expect(reopened).not.toHaveProperty('completedAt');
    expect(reopened.activity.at(-1)).toMatchObject({ type: 'status', from: 'done', to: 'blocked' });
    const stored = await Task.findById(task.id).lean();
    expect(stored).not.toHaveProperty('completedAt');
    expect(reopened.activity.map((e: { type: string }) => e.type)).toEqual(['created', 'status', 'status', 'status']);
  });

  it('leaves completedAt untouched on done -> done and on edits while done', async () => {
    const task = await create();
    const done = (await a.patch(`/api/tasks/${task.id}`, { status: 'done' })).body.task;
    const again = (await a.patch(`/api/tasks/${task.id}`, { status: 'done' })).body.task;
    expect(again.completedAt).toBe(done.completedAt);
    expect(again.rev).toBe(done.rev);
    const edited = (await a.patch(`/api/tasks/${task.id}`, { title: 'edited while done' })).body.task;
    expect(edited.completedAt).toBe(done.completedAt);
    expect(edited.activity).toHaveLength(done.activity.length);
  });

  it('logs priority changes and reassignments with the right from/to values', async () => {
    const task = await create({ priority: 'low' });
    const prio = (await a.patch(`/api/tasks/${task.id}`, { priority: 'urgent' })).body.task;
    expect(prio.activity.at(-1)).toMatchObject({ type: 'priority', from: 'low', to: 'urgent', by: { id: alice.id } });

    const moved = (await b.patch(`/api/tasks/${task.id}`, { assignee: bob.id })).body.task;
    expect(moved.assignee.id).toBe(bob.id);
    expect(moved.creator.id).toBe(alice.id);
    expect(moved.activity.at(-1)).toMatchObject({ type: 'reassigned', from: alice.id, to: bob.id, by: { id: bob.id } });
  });

  it('writes one entry per changed field and bumps rev once for a multi-field patch', async () => {
    const task = await create();
    const res = (await a.patch(`/api/tasks/${task.id}`, { status: 'doing', priority: 'high', assignee: bob.id, title: 'new' })).body.task;
    expect(res.rev).toBe(1);
    expect(res.activity.map((e: { type: string }) => e.type).sort()).toEqual(['created', 'priority', 'reassigned', 'status']);
  });

  it('writes no activity, no rev bump and no updatedAt change for a no-op patch', async () => {
    const task = await create({ priority: 'high', description: 'same', dueDate: '2027-01-01T00:00:00Z' });
    const res = await a.patch(`/api/tasks/${task.id}`, {
      title: task.title,
      description: 'same',
      priority: 'high',
      status: 'todo',
      assignee: alice.id,
      // same instant written with a different offset
      dueDate: '2027-01-01T03:30:00+03:30',
    });
    expect(res.status).toBe(200);
    expect(res.body.task.rev).toBe(0);
    expect(res.body.task.activity).toHaveLength(1);
    expect(res.body.task.updatedAt).toBe(task.updatedAt);
  });

  it('bumps rev on every real change, including ones that log no activity (title, description, dueDate)', async () => {
    const task = await create();
    expect((await a.patch(`/api/tasks/${task.id}`, { title: 'one' })).body.task.rev).toBe(1);
    expect((await a.patch(`/api/tasks/${task.id}`, { description: 'text' })).body.task.rev).toBe(2);
    const dated = (await a.patch(`/api/tasks/${task.id}`, { dueDate: '2027-05-05T00:00:00Z' })).body.task;
    expect(dated.rev).toBe(3);
    expect(dated.activity).toHaveLength(1);
    expect(dated.updatedAt >= task.updatedAt).toBe(true);
  });

  it('clears description and dueDate with null (and an empty description)', async () => {
    const task = await create({ description: 'text', dueDate: '2027-05-05T00:00:00Z' });
    const cleared = (await a.patch(`/api/tasks/${task.id}`, { description: null, dueDate: null })).body.task;
    expect(cleared).not.toHaveProperty('description');
    expect(cleared).not.toHaveProperty('dueDate');
    const again = await create({ description: 'text' });
    const viaEmpty = (await a.patch(`/api/tasks/${again.id}`, { description: '' })).body.task;
    expect(viaEmpty).not.toHaveProperty('description');
    expect((await Task.findById(task.id).lean())).not.toHaveProperty('dueDate');
  });

  it('keeps only the newest 100 activity entries ($slice cap)', async () => {
    const by = new Types.ObjectId(alice.id);
    const activity: ActivityAttrs[] = Array.from({ length: 100 }, (_, i) => ({
      by,
      at: new Date(Date.UTC(2026, 0, 1, 0, 0, i)),
      type: 'priority',
      from: `old-${i}`,
      to: `old-${i + 1}`,
    }));
    const id = await insertTask({ assignee: alice.id, creator: alice.id, activity });
    const res = (await a.patch(`/api/tasks/${id}`, { status: 'doing', priority: 'urgent' })).body.task;
    expect(res.activity).toHaveLength(100);
    expect(res.activity[0].from).toBe('old-2');
    expect(res.activity.slice(-2).map((e: { type: string }) => e.type).sort()).toEqual(['priority', 'status']);
    const stored = await Task.findById(id).lean();
    expect(stored?.activity).toHaveLength(100);
  });

  it('never changes the creator, and rejects attempts to', async () => {
    const task = await create({}, a);
    for (const extra of [{ creator: bob.id }, { completedAt: new Date().toISOString() }, { activity: [] }, { rev: 5 }, { _id: bob.id }]) {
      const res = await b.patch(`/api/tasks/${task.id}`, extra);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
    }
    const stored = await Task.findById(task.id).lean();
    expect(String(stored?.creator)).toBe(alice.id);
    expect(stored?.rev).toBe(0);
  });

  it.each([
    ['empty object', {}],
    ['unknown key', { foo: 1 }],
    ['$ne as status', { status: { $ne: 'done' } }],
    ['$set smuggled in', { $set: { creator: 'a'.repeat(24) } }],
    ['dotted key', { 'activity.0.type': 'x' }],
    ['null title', { title: null }],
    ['null priority', { priority: null }],
    ['null assignee', { assignee: null }],
    ['bad priority', { priority: 'p0' }],
    ['bad dueDate', { dueDate: 'soon' }],
    ['object as assignee', { assignee: { $ne: null } }],
  ])('rejects %s with 400 VALIDATION and leaves the task untouched', async (_name, body) => {
    const task = await create();
    const res = await a.patch(`/api/tasks/${task.id}`, body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
    const stored = await Task.findById(task.id).lean();
    expect(stored?.rev).toBe(0);
    expect(stored?.activity).toHaveLength(1);
  });

  it('rejects a body that is not an object', async () => {
    const task = await create();
    const res = await request(app)
      .patch(`/api/tasks/${task.id}`)
      .set('Cookie', `tem_session=${a.token}`)
      .set('Content-Type', JSON_TYPE)
      .send('[{"priority":"low"}]');
    expect(res.status).toBe(400);
  });

  it('answers 400 UNKNOWN_ASSIGNEE, 404 NOT_FOUND and 400 VALIDATION for a bad id', async () => {
    const task = await create();
    const unknown = await a.patch(`/api/tasks/${task.id}`, { assignee: 'a'.repeat(24) });
    expect(unknown.status).toBe(400);
    expect(unknown.body.error.code).toBe('UNKNOWN_ASSIGNEE');

    const missing = await a.patch(`/api/tasks/${'a'.repeat(24)}`, { priority: 'low' });
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');

    expect((await a.patch('/api/tasks/not-an-id', { priority: 'low' })).status).toBe(400);
  });

  it('returns a TaskDetail with the contract shape', async () => {
    const task = await create();
    const res = await a.patch(`/api/tasks/${task.id}`, { priority: 'low' });
    expect(res.status).toBe(200);
    expect(keys(res.body)).toEqual(['task']);
    expect(keys(res.body.task)).toEqual(DETAIL_KEYS);
  });
});

describe('DELETE /api/tasks/:id', () => {
  it('answers 204 with no body, then 404, and the task is gone', async () => {
    const task = await create();
    const logged = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const res = await a.del(`/api/tasks/${task.id}`);
    expect(res.status).toBe(204);
    expect(res.text).toBe('');
    expect(await Task.countDocuments()).toBe(0);

    expect(logged).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(logged.mock.calls[0]?.[0]))).toEqual({ event: 'task.deleted', taskId: task.id, by: alice.id });

    const again = await a.del(`/api/tasks/${task.id}`);
    expect(again.status).toBe(404);
    expect(again.body.error.code).toBe('NOT_FOUND');
    expect((await a.get(`/api/tasks/${task.id}`)).status).toBe(404);
    expect((await a.get('/api/tasks')).body.tasks).toEqual([]);
  });

  it('answers 400 VALIDATION for a malformed id and does not touch other tasks', async () => {
    const task = await create();
    for (const id of ['abc', 'g'.repeat(24)]) {
      expect((await a.del(`/api/tasks/${id}`)).status).toBe(400);
    }
    expect(await Task.countDocuments()).toBe(1);
    expect((await a.get(`/api/tasks/${task.id}`)).status).toBe(200);
  });
});

describe('GET /api/users', () => {
  it('returns users sorted by username with the contract shape and no secrets', async () => {
    await createUser('aaron', { color: 'rose' });
    const res = await a.get('/api/users');
    expect(res.status).toBe(200);
    expect(keys(res.body)).toEqual(['users']);
    expect(res.body.users.map((u: { username: string }) => u.username)).toEqual(['aaron', 'alice', 'bob']);
    for (const user of res.body.users) expect(keys(user)).toEqual(['color', 'displayName', 'id', 'username']);
    expect(res.body.users[1]).toEqual({ id: alice.id, username: 'alice', displayName: 'Alice A', color: 'violet' });
  });
});
