import { Task, type ActivityAttrs, type TaskAttrs } from '../../src/models/Task.js';

export const ISO_RE = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
export const DAY_MS = 24 * 3600 * 1000;

export const TASK_KEYS = ['assignee', 'createdAt', 'creator', 'id', 'priority', 'rev', 'status', 'title', 'updatedAt'];
export const DETAIL_KEYS = [...TASK_KEYS, 'activity'].sort();

type Insert = Partial<Omit<TaskAttrs, 'activity' | 'assignee' | 'creator'>> & {
  assignee: string;
  creator: string;
  _id?: string;
  createdAt?: Date;
  activity?: ActivityAttrs[];
};

/** Inserts a task straight into MongoDB, bypassing the API, so tests control ids and timestamps. */
export async function insertTask(over: Insert): Promise<string> {
  const doc = await Task.create({ title: 'task', ...over });
  return String(doc._id);
}
