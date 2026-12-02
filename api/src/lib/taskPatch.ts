import { Types, type UpdateQuery } from 'mongoose';
import { ACTIVITY_CAP } from './constants.js';
import type { PatchTaskInput } from './schemas.js';
import type { ActivityAttrs, TaskAttrs, TaskLean } from '../models/Task.js';

/**
 * Diffs a validated patch against the current task and builds one atomic update.
 * Returns null when nothing would change. Pure (no I/O), so it is unit-testable.
 */
export function buildTaskUpdate(
  cur: TaskLean,
  input: PatchTaskInput,
  byUserId: string,
  now: Date,
): UpdateQuery<TaskAttrs> | null {
  const $set: Record<string, unknown> = {};
  const $unset: Record<string, ''> = {};
  const entries: ActivityAttrs[] = [];
  const by = new Types.ObjectId(byUserId);

  if (input.title !== undefined && input.title !== cur.title) $set.title = input.title;

  if (input.description !== undefined) {
    const next = input.description ?? '';
    if (next === '') {
      if (cur.description) $unset.description = '';
    } else if (next !== cur.description) {
      $set.description = next;
    }
  }

  if (input.priority !== undefined && input.priority !== cur.priority) {
    $set.priority = input.priority;
    entries.push({ by, at: now, type: 'priority', from: cur.priority, to: input.priority });
  }

  if (input.status !== undefined && input.status !== cur.status) {
    $set.status = input.status;
    entries.push({ by, at: now, type: 'status', from: cur.status, to: input.status });
    // why: completedAt is server-owned: set on entering done, cleared on leaving it, untouched otherwise
    if (input.status === 'done') $set.completedAt = now;
    else if (cur.status === 'done') $unset.completedAt = '';
  }

  if (input.assignee !== undefined && input.assignee !== String(cur.assignee)) {
    $set.assignee = input.assignee;
    entries.push({ by, at: now, type: 'reassigned', from: String(cur.assignee), to: input.assignee });
  }

  if (input.dueDate !== undefined) {
    if (input.dueDate === null) {
      if (cur.dueDate) $unset.dueDate = '';
    } else if (!cur.dueDate || cur.dueDate.getTime() !== input.dueDate.getTime()) {
      $set.dueDate = input.dueDate;
    }
  }

  const hasSet = Object.keys($set).length > 0;
  const hasUnset = Object.keys($unset).length > 0;
  if (!hasSet && !hasUnset) return null;

  return {
    ...(hasSet ? { $set } : {}),
    ...(hasUnset ? { $unset } : {}),
    $inc: { rev: 1 },
    // why: $slice keeps only the newest ACTIVITY_CAP entries so the document cannot grow without bound
    ...(entries.length > 0 ? { $push: { activity: { $each: entries, $slice: -ACTIVITY_CAP } } } : {}),
  };
}
