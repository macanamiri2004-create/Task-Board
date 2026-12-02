import type { TestProject } from 'vitest/node';
import mongoose from 'mongoose';

// why: the suite empties collections between tests, so it must never be pointed at a real database
function testDbName(uri: string): string {
  const name = new URL(uri).pathname.replace(/^\//, '');
  if (!name.endsWith('_test')) {
    throw new Error(`Refusing to run tests: MONGODB_URI database must end with _test (got "${name}")`);
  }
  return name;
}

async function dropTestDb(uri: string): Promise<void> {
  testDbName(uri);
  const conn = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 5000 }).asPromise();
  try {
    await conn.dropDatabase();
  } finally {
    await conn.close();
  }
}

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const uri = project.config.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set in vitest.config.ts test.env');
  await dropTestDb(uri);
  return () => dropTestDb(uri);
}
