import { parseArgs } from 'node:util';
import { config } from '../config.js';
import { connectDb, disconnectDb } from '../db.js';
import { findUserByLoginName } from '../lib/findUser.js';
import { hashPassword, passwordPolicyError } from '../lib/password.js';
import { User } from '../models/User.js';
import { fail, readPassword, refusePasswordArg } from './cli.js';

refusePasswordArg('USER_RESET_PASSWORD');

const { values } = parseArgs({ options: { username: { type: 'string' } }, strict: true });
if (!values.username) fail('Usage: npm run user:reset -- --username m');

const password = await readPassword('USER_RESET_PASSWORD');
const problem = passwordPolicyError(password);
if (problem) fail(`Password ${problem}`);

await connectDb(config.MONGODB_URI);
try {
  const user = await findUserByLoginName(values.username);
  if (!user) fail(`No user matches "${values.username}"`);
  // why: bumping tokenVersion signs out every session that used the old password
  await User.updateOne(
    { _id: user._id },
    { $set: { passwordHash: await hashPassword(password) }, $inc: { tokenVersion: 1 } },
  );
  console.log(`reset ${user.username}`);
} finally {
  await disconnectDb();
}
