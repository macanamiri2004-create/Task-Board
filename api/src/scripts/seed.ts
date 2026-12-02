import { config } from '../config.js';
import { connectDb, disconnectDb } from '../db.js';
import type { Color, Priority, Status } from '../lib/constants.js';
import { hashPassword, passwordPolicyError } from '../lib/password.js';
import { Task, type ActivityAttrs } from '../models/Task.js';
import { User, type UserLean } from '../models/User.js';

const SEED_USERS: { username: string; displayName: string; color: Color; env: string }[] = [
  { username: 't', displayName: 'MR T', color: 'cyan', env: 'SEED_PASSWORD_T' },
  { username: 'e', displayName: 'MR E', color: 'violet', env: 'SEED_PASSWORD_E' },
  { username: 'm', displayName: 'MR M', color: 'amber', env: 'SEED_PASSWORD_M' },
];

const DAY_MS = 24 * 3600 * 1000;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function readPasswords(): Map<string, string> {
  const passwords = new Map<string, string>();
  for (const { env } of SEED_USERS) {
    const value = process.env[env];
    if (!value) fail(`Missing ${env}`);
    const problem = passwordPolicyError(value);
    if (problem) fail(`${env} ${problem}`);
    passwords.set(env, value);
  }
  return passwords;
}

async function seedUsers(passwords: Map<string, string>, resetPasswords: boolean): Promise<void> {
  for (const { username, displayName, color, env } of SEED_USERS) {
    const password = passwords.get(env) ?? '';
    const existing = await User.exists({ username });
    if (!existing) {
      await User.create({ username, displayName, color, passwordHash: await hashPassword(password) });
      console.log(`created ${username}`);
    } else if (resetPasswords) {
      // why: bumping tokenVersion also invalidates sessions issued with the old password
      await User.updateOne(
        { username },
        { $set: { passwordHash: await hashPassword(password) }, $inc: { tokenVersion: 1 } },
      );
      console.log(`reset ${username}`);
    } else {
      console.log(`exists ${username}`);
    }
  }
}

type DemoTask = {
  title: string;
  description?: string;
  from: string;
  to: string;
  priority: Priority;
  status: Status;
  dueInDays?: number;
  doneDaysAgo?: number;
};

const DEMO_TASKS: DemoTask[] = [
  { title: 'Fix login redirect on expired session', from: 'm', to: 't', priority: 'urgent', status: 'doing', dueInDays: -2 },
  { title: 'Prepare Sunday sync agenda', description: 'Collect open questions from everyone before the call.', from: 't', to: 't', priority: 'medium', status: 'todo', dueInDays: 3 },
  { title: 'Review vendor contract draft', from: 'e', to: 'm', priority: 'high', status: 'todo', dueInDays: 1 },
  { title: 'Update onboarding checklist', from: 't', to: 'e', priority: 'low', status: 'todo' },
  { title: 'Migrate reports to the new template', description: 'Waiting for the final template from design.', from: 'm', to: 'e', priority: 'high', status: 'blocked', dueInDays: 5 },
  { title: 'Order team lunch for Thursday', from: 'e', to: 'e', priority: 'low', status: 'doing', dueInDays: 2 },
  { title: 'Collect Q4 numbers', from: 't', to: 'm', priority: 'urgent', status: 'todo', dueInDays: 0 },
  { title: 'Archive last month tickets', from: 'e', to: 't', priority: 'medium', status: 'done', doneDaysAgo: 2 },
];

async function seedDemoTasks(): Promise<void> {
  if (config.NODE_ENV === 'production') fail('--demo is refused when NODE_ENV=production');
  if ((await Task.countDocuments()) > 0) {
    console.log('demo tasks skipped: tasks already exist');
    return;
  }
  const users = await User.find().lean<UserLean[]>();
  const idOf = (username: string) => {
    const user = users.find((u) => u.username === username);
    return user ? user._id : fail(`Demo seed needs user ${username}`);
  };

  const now = Date.now();
  await Task.insertMany(
    DEMO_TASKS.map((d, i) => {
      const createdAt = new Date(now - (DEMO_TASKS.length - i) * DAY_MS);
      const activity: ActivityAttrs[] = [{ by: idOf(d.from), at: createdAt, type: 'created' }];
      const completedAt = d.doneDaysAgo === undefined ? undefined : new Date(now - d.doneDaysAgo * DAY_MS);
      if (completedAt) {
        activity.push({ by: idOf(d.to), at: completedAt, type: 'status', from: 'todo', to: 'done' });
      }
      return {
        title: d.title,
        ...(d.description ? { description: d.description } : {}),
        assignee: idOf(d.to),
        creator: idOf(d.from),
        priority: d.priority,
        status: d.status,
        ...(d.dueInDays === undefined ? {} : { dueDate: new Date(now + d.dueInDays * DAY_MS) }),
        ...(completedAt ? { completedAt } : {}),
        activity,
        createdAt,
      };
    }),
  );
  console.log(`created ${DEMO_TASKS.length} demo tasks`);
}

const args = new Set(process.argv.slice(2));
const passwords = readPasswords();
await connectDb(config.MONGODB_URI);
try {
  await seedUsers(passwords, args.has('--reset-passwords'));
  if (args.has('--demo')) await seedDemoTasks();
} finally {
  await disconnectDb();
}
