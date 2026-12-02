import { parseArgs } from 'node:util';
import { z } from 'zod';
import { config } from '../config.js';
import { connectDb, disconnectDb } from '../db.js';
import { colorSchema, displayNameSchema, usernameSchema } from '../lib/schemas.js';
import { hashPassword, passwordPolicyError } from '../lib/password.js';
import { User } from '../models/User.js';
import { fail, readPassword, refusePasswordArg } from './cli.js';

refusePasswordArg('USER_ADD_PASSWORD');

const { values } = parseArgs({
  options: {
    username: { type: 'string' },
    name: { type: 'string' },
    color: { type: 'string' },
  },
  strict: true,
});

const parsed = z
  .object({ username: usernameSchema, name: displayNameSchema, color: colorSchema })
  .safeParse(values);
if (!parsed.success) {
  fail(
    `Usage: npm run user:add -- --username x --name "MR X" --color rose\n` +
      parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n'),
  );
}

const password = await readPassword('USER_ADD_PASSWORD');
const problem = passwordPolicyError(password);
if (problem) fail(`Password ${problem}`);

await connectDb(config.MONGODB_URI);
try {
  await User.init();
  if (await User.exists({ username: parsed.data.username })) fail(`User ${parsed.data.username} already exists`);
  await User.create({
    username: parsed.data.username,
    displayName: parsed.data.name,
    color: parsed.data.color,
    passwordHash: await hashPassword(password),
  });
  console.log(`created ${parsed.data.username}`);
} finally {
  await disconnectDb();
}
