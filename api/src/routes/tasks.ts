import { createHash } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import mongoose from 'mongoose';
import { DONE_VISIBLE_DAYS } from '../lib/constants.js';
import { createTaskSchema, objectId, patchTaskSchema } from '../lib/schemas.js';
import { loadUserMap, toTask, toTaskDetail } from '../lib/serialize.js';
import { sortTasks } from '../lib/sortTasks.js';
import { buildTaskUpdate } from '../lib/taskPatch.js';
import { Task, type TaskLean, type TaskListLean } from '../models/Task.js';
import { User } from '../models/User.js';
import { authUser, requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';

const MAX_PATCH_ATTEMPTS = 3;
const DAY_MS = 24 * 3600 * 1000;

export const tasksRouter = Router();

tasksRouter.use(requireAuth);

const notFound = () => new HttpError(404, 'NOT_FOUND', 'Task not found');

async function assertAssigneeExists(id: string): Promise<void> {
  if (!(await User.exists({ _id: id }))) {
    throw new HttpError(400, 'UNKNOWN_ASSIGNEE', 'Assignee does not exist');
  }
}

async function sendDetail(res: Response, status: number, task: TaskLean): Promise<void> {
  res.status(status).json({ task: toTaskDetail(task, await loadUserMap()) });
}

// why: the tag hashes the exact payload, so any visible change (edit, delete, reassign, rename)
// changes it; 304 is only reachable here, i.e. after requireAuth passed
function sendWithEtag(req: Request, res: Response, body: string): void {
  const etag = `"${createHash('sha256').update(body).digest('base64url').slice(0, 27)}"`;
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'private, no-cache');
  res.vary('Cookie');
  const candidates = (req.get('if-none-match') ?? '').split(',').map((t) => t.trim().replace(/^W\//, ''));
  if (candidates.includes(etag)) {
    res.status(304).end();
    return;
  }
  res.type('application/json').send(body);
}

tasksRouter.get('/', async (req, res) => {
  const cutoff = new Date(Date.now() - DONE_VISIBLE_DAYS * DAY_MS);
  // why: mongoose.trusted() marks these operators as ours so sanitizeFilter does not turn them into $eq
  const filter = {
    $or: [
      { status: mongoose.trusted({ $ne: 'done' as const }) },
      { completedAt: mongoose.trusted({ $gte: cutoff }) },
    ],
  };
  const [tasks, users] = await Promise.all([
    Task.find(filter, '-activity').lean<TaskListLean[]>(),
    loadUserMap(),
  ]);
  const body = JSON.stringify({ tasks: sortTasks(tasks.map((t) => toTask(t, users))) });
  sendWithEtag(req, res, body);
});

tasksRouter.get('/:id', async (req, res) => {
  const id = objectId.parse(req.params.id);
  const task = await Task.findById(id).lean<TaskLean>();
  if (!task) throw notFound();
  res.setHeader('Cache-Control', 'private, no-store');
  await sendDetail(res, 200, task);
});

tasksRouter.post('/', async (req, res) => {
  const input = createTaskSchema.parse(req.body);
  const user = authUser(req);
  await assertAssigneeExists(input.assignee);

  const now = new Date();
  const status = input.status ?? 'todo';
  const created = await Task.create({
    title: input.title,
    ...(input.description ? { description: input.description } : {}),
    assignee: input.assignee,
    creator: user.id,
    priority: input.priority ?? 'medium',
    status,
    ...(input.dueDate ? { dueDate: input.dueDate } : {}),
    ...(status === 'done' ? { completedAt: now } : {}),
    activity: [{ by: user.id, at: now, type: 'created' }],
  });
  const task = await Task.findById(created._id).lean<TaskLean>();
  if (!task) throw notFound();
  await sendDetail(res, 201, task);
});

tasksRouter.patch('/:id', async (req, res) => {
  const id = objectId.parse(req.params.id);
  const input = patchTaskSchema.parse(req.body);
  const user = authUser(req);
  if (input.assignee !== undefined) await assertAssigneeExists(input.assignee);

  // why: read -> diff -> write only if rev is unchanged; a concurrent edit makes the write match
  // nothing, so we re-read and retry instead of overwriting it or recording a stale `from` value
  for (let attempt = 0; attempt < MAX_PATCH_ATTEMPTS; attempt++) {
    const current = await Task.findById(id).lean<TaskLean>();
    if (!current) throw notFound();

    const update = buildTaskUpdate(current, input, user.id, new Date());
    if (!update) {
      await sendDetail(res, 200, current);
      return;
    }
    const updated = await Task.findOneAndUpdate({ _id: id, rev: current.rev }, update, {
      returnDocument: 'after',
      runValidators: true,
    }).lean<TaskLean>();
    if (updated) {
      await sendDetail(res, 200, updated);
      return;
    }
  }
  throw new HttpError(409, 'CONFLICT', 'Task was changed by someone else, please retry');
});

tasksRouter.delete('/:id', async (req, res) => {
  const id = objectId.parse(req.params.id);
  const deleted = await Task.findByIdAndDelete(id).lean<TaskLean>();
  if (!deleted) throw notFound();
  // why: activity lives inside the task and is deleted with it, so the deletion itself is logged here
  console.log(JSON.stringify({ event: 'task.deleted', taskId: id, by: authUser(req).id }));
  res.status(204).end();
});
