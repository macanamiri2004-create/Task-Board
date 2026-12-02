import { randomBytes } from 'node:crypto';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // why: asserts the database name ends with _test and drops it before and after the run
    globalSetup: ['test/globalSetup.ts'],
    // why: all test files share one database, so they must not run concurrently
    fileParallelism: false,
    // why: tests always use their own database and a throwaway secret, never the dev DB or api/.env
    env: {
      NODE_ENV: 'test',
      HOST: '127.0.0.1',
      PORT: '4000',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/tem_board_test',
      JWT_SECRET: randomBytes(48).toString('base64url'),
      WEB_ORIGIN: 'http://localhost:3100',
    },
  },
});
