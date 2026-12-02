import { Types } from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Task } from '../src/models/Task.js';
import { User } from '../src/models/User.js';
import { clearDb, startDb, stopDb } from './helpers/db.js';

beforeAll(startDb);
afterAll(stopDb);
beforeEach(clearDb);

const validUser = { username: 'zed', displayName: 'Zed', passwordHash: '$2b$04$fakehashfakehashfakehashfakehashfakehashfakehashfake', color: 'rose' } as const;

describe('User model', () => {
  it('keeps passwordHash out of every query unless explicitly selected', async () => {
    await User.create(validUser);
    const plain = await User.findOne({ username: 'zed' }).lean();
    expect(plain).not.toHaveProperty('passwordHash');
    const selected = await User.findOne({ username: 'zed' }).select('+passwordHash').lean();
    expect(selected).toHaveProperty('passwordHash');
  });

  it('toJSON exposes id and drops _id, __v, passwordHash and tokenVersion', async () => {
    const doc = await User.create(validUser);
    const json = doc.toJSON() as unknown as Record<string, unknown>;
    expect(Object.keys(json).sort()).toEqual(['color', 'createdAt', 'displayName', 'id', 'updatedAt', 'username']);
    expect(json.id).toBe(String(doc._id));
  });

  it('enforces a unique username (index exists and duplicates are rejected)', async () => {
    await User.create(validUser);
    await expect(User.create(validUser)).rejects.toMatchObject({ code: 11000 });
  });

  it('lowercases usernames and rejects invalid ones and colours outside the enum', async () => {
    const created = await User.create({ ...validUser, username: 'ZED2' });
    expect(created.username).toBe('zed2');
    await expect(User.create({ ...validUser, username: 'bad name' })).rejects.toThrow();
    await expect(User.create({ ...validUser, username: 'zed3', color: 'red' as never })).rejects.toThrow();
    await expect(User.create({ ...validUser, username: 'zed4', displayName: 'x'.repeat(41) })).rejects.toThrow();
  });

  it('starts tokenVersion at 0', async () => {
    expect((await User.create(validUser)).tokenVersion).toBe(0);
  });
});

describe('Task model', () => {
  const ids = { assignee: new Types.ObjectId(), creator: new Types.ObjectId() };

  it('has the designed indexes', async () => {
    const indexes = (await Task.collection.indexes()).map((i) => JSON.stringify(i.key));
    expect(indexes).toContain(JSON.stringify({ assignee: 1, status: 1 }));
    expect(indexes).toContain(JSON.stringify({ updatedAt: -1 }));
  });

  it('applies defaults: medium priority, todo status, rev 0, empty activity', async () => {
    const task = await Task.create({ title: 't', ...ids });
    expect(task).toMatchObject({ priority: 'medium', status: 'todo', rev: 0 });
    expect(task.activity).toHaveLength(0);
  });

  it('makes creator immutable at the schema level', async () => {
    const task = await Task.create({ title: 't', ...ids });
    await Task.updateOne({ _id: task._id }, { $set: { creator: new Types.ObjectId() } });
    expect(String((await Task.findById(task._id).lean())?.creator)).toBe(String(ids.creator));
  });

  it('rejects out-of-range values', async () => {
    await expect(Task.create({ title: '', ...ids })).rejects.toThrow();
    await expect(Task.create({ title: 'x'.repeat(141), ...ids })).rejects.toThrow();
    await expect(Task.create({ title: 't', description: 'x'.repeat(2001), ...ids })).rejects.toThrow();
    await expect(Task.create({ title: 't', priority: 'p0' as never, ...ids })).rejects.toThrow();
    await expect(Task.create({ title: 't', status: 'archived' as never, ...ids })).rejects.toThrow();
  });
});
