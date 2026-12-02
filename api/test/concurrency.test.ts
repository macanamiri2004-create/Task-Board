import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { Task } from '../src/models/Task.js';
import { clearDb, createUser, startDb, stopDb, type TestUser } from './helpers/db.js';
import { clientFor, loginToken, type Client } from './helpers/http.js';

// why: behind one socket every login shares the per-IP bucket, so general suites raise its cap
const app = createApp({ loginIpLimit: 100_000 });
let alice: TestUser;
let bob: TestUser;
let a: Client;
let b: Client;
let taskId: string;

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  alice = await createUser('alice');
  bob = await createUser('bob');
  a = clientFor(app, await loginToken(app, 'alice'));
  b = clientFor(app, await loginToken(app, 'bob'));
  taskId = (await a.post('/api/tasks', { title: 'race me', assignee: alice.id })).body.task.id;
});
afterEach(() => vi.restoreAllMocks());

type FakeQuery = { lean: () => Promise<unknown> };

describe('PATCH optimistic concurrency (rev)', () => {
  it('retries after a conflicting write and records the from value that is true at write time', async () => {
    const original = Task.findOneAndUpdate.bind(Task);
    let calls = 0;
    vi.spyOn(Task, 'findOneAndUpdate').mockImplementation(((...args: Parameters<typeof original>) => {
      calls += 1;
      if (calls > 1) return original(...args);
      // another writer sneaks in between this request's read and its write
      const query: FakeQuery = {
        lean: async () => {
          await Task.updateOne({ _id: taskId }, { $set: { priority: 'low' }, $inc: { rev: 1 } });
          return original(...args).lean();
        },
      };
      return query;
    }) as never);

    const res = await b.patch(`/api/tasks/${taskId}`, { priority: 'urgent' });
    expect(res.status).toBe(200);
    expect(calls).toBe(2);
    expect(res.body.task.rev).toBe(2);
    expect(res.body.task.priority).toBe('urgent');
    // from must be the interleaved write's value ('low'), not the stale value this request first read ('medium')
    expect(res.body.task.activity.at(-1)).toMatchObject({ type: 'priority', from: 'low', to: 'urgent' });
  });

  it('answers 409 CONFLICT after 3 failed attempts and changes nothing', async () => {
    const lost: FakeQuery = { lean: async () => null };
    const spy = vi.spyOn(Task, 'findOneAndUpdate').mockImplementation((() => lost) as never);

    const res = await b.patch(`/api/tasks/${taskId}`, { status: 'doing' });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: { code: 'CONFLICT', message: 'Task was changed by someone else, please retry' },
    });
    expect(spy).toHaveBeenCalledTimes(3);
    spy.mockRestore();
    const stored = await Task.findById(taskId).lean();
    expect(stored?.status).toBe('todo');
    expect(stored?.rev).toBe(0);
  });

  it('writes with the rev it read as a filter, never an unconditional update', async () => {
    const spy = vi.spyOn(Task, 'findOneAndUpdate');
    await a.patch(`/api/tasks/${taskId}`, { status: 'doing' });
    expect(spy).toHaveBeenCalledTimes(1);
    const filter = spy.mock.calls[0]?.[0] as unknown as { _id: string; rev: number };
    expect(filter).toMatchObject({ _id: taskId, rev: 0 });
  });

  it('does not lose updates when three different edits race: all land, all are logged, rev counts them', async () => {
    // why: with 3 attempts, 3 concurrent writers always succeed (a writer only loses a round when
    // another writer wins it, and there are only two others), so any non-200 here is a real bug
    const results = await Promise.all([
      a.patch(`/api/tasks/${taskId}`, { priority: 'urgent' }),
      b.patch(`/api/tasks/${taskId}`, { status: 'doing' }),
      a.patch(`/api/tasks/${taskId}`, { title: 'renamed by race' }),
    ]);
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);

    const stored = await Task.findById(taskId).lean();
    expect(stored).toMatchObject({ priority: 'urgent', status: 'doing', title: 'renamed by race', rev: 3 });
    expect(stored?.activity.map((e) => e.type).sort()).toEqual(['created', 'priority', 'status']);
  });

  it('keeps from/to chains consistent when three writers change the same field', async () => {
    const results = await Promise.all([
      a.patch(`/api/tasks/${taskId}`, { priority: 'urgent' }),
      b.patch(`/api/tasks/${taskId}`, { priority: 'high' }),
      a.patch(`/api/tasks/${taskId}`, { priority: 'low' }),
    ]);
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);

    const stored = await Task.findById(taskId).lean();
    const changes = stored?.activity.filter((e) => e.type === 'priority') ?? [];
    expect(changes).toHaveLength(3);
    // each entry's `from` is the previous entry's `to`, starting from the default 'medium'
    let expected = 'medium';
    for (const entry of changes) {
      expect(entry.from).toBe(expected);
      expected = String(entry.to);
    }
    expect(stored?.priority).toBe(expected);
    expect(stored?.rev).toBe(3);
  });

  it('serialises concurrent reassignments so the log never records a stale previous assignee', async () => {
    const results = await Promise.all([
      a.patch(`/api/tasks/${taskId}`, { assignee: bob.id }),
      b.patch(`/api/tasks/${taskId}`, { assignee: alice.id, status: 'blocked' }),
    ]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    const stored = await Task.findById(taskId).lean();
    const moves = stored?.activity.filter((e) => e.type === 'reassigned') ?? [];
    for (const move of moves) expect(move.from).not.toBe(move.to);
    const last = moves.at(-1);
    if (last) expect(String(stored?.assignee)).toBe(last.to);
  });
});
