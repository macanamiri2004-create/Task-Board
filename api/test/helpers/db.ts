import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { config } from '../../src/config.js';
import { connectDb, disconnectDb } from '../../src/db.js';
import type { Color } from '../../src/lib/constants.js';
import { Task } from '../../src/models/Task.js';
import { User } from '../../src/models/User.js';

// why: throwaway value that only exists in the test database; low cost keeps the suite fast
export const TEST_PASSWORD = 'test-only-password-1';
const TEST_BCRYPT_COST = 4;

export async function startDb(): Promise<void> {
  await connectDb(config.MONGODB_URI);
  assertTestDb();
  await Promise.all([User.init(), Task.init()]);
}

export async function stopDb(): Promise<void> {
  await disconnectDb();
}

export function assertTestDb(): void {
  const name = mongoose.connection.name;
  if (!name.endsWith('_test')) throw new Error(`Refusing to touch database "${name}"`);
}

export async function clearDb(): Promise<void> {
  assertTestDb();
  await Promise.all([User.deleteMany({}), Task.deleteMany({})]);
}

export type TestUser = { id: string; username: string; displayName: string; color: Color };

export async function createUser(
  username: string,
  over: { displayName?: string; color?: Color; password?: string } = {},
): Promise<TestUser> {
  const displayName = over.displayName ?? `MR ${username.toUpperCase()}`;
  const color = over.color ?? 'cyan';
  const doc = await User.create({
    username,
    displayName,
    color,
    passwordHash: await bcrypt.hash(over.password ?? TEST_PASSWORD, TEST_BCRYPT_COST),
  });
  return { id: String(doc._id), username, displayName, color };
}
