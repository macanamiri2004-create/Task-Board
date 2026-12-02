import type { Priority } from './constants.js';

export interface Sortable {
  id: string;
  priority: Priority;
  dueDate?: string;
  createdAt: string;
}

const PRIORITY_RANK: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

// why: ISO-8601 UTC strings from toISOString() have a fixed width, so plain string comparison is chronological
function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** priority (urgent first) -> dueDate ascending, missing last -> createdAt ascending -> id. */
export function compareTasks(a: Sortable, b: Sortable): number {
  const byPriority = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (byPriority !== 0) return byPriority;
  if (a.dueDate !== b.dueDate) {
    if (a.dueDate === undefined) return 1;
    if (b.dueDate === undefined) return -1;
    const byDue = compareText(a.dueDate, b.dueDate);
    if (byDue !== 0) return byDue;
  }
  return compareText(a.createdAt, b.createdAt) || compareText(a.id, b.id);
}

export function sortTasks<T extends Sortable>(tasks: readonly T[]): T[] {
  return [...tasks].sort(compareTasks);
}
