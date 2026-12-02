import type { Priority, Task } from './types'

// Same comparator as api/src/lib/sortTasks.ts (contract: ordering rule).
type Sortable = Pick<Task, 'id' | 'priority' | 'dueDate' | 'createdAt'>

const PRIORITY_RANK: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 }

export function compareTasks(a: Sortable, b: Sortable): number {
  const byPriority = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
  if (byPriority !== 0) return byPriority

  // why: tasks without a due date sort after every dated task
  if (a.dueDate && b.dueDate) {
    const byDue = Date.parse(a.dueDate) - Date.parse(b.dueDate)
    if (byDue !== 0) return byDue
  } else if (a.dueDate) {
    return -1
  } else if (b.dueDate) {
    return 1
  }

  const byCreated = Date.parse(a.createdAt) - Date.parse(b.createdAt)
  if (byCreated !== 0) return byCreated

  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

export function sortTasks<T extends Sortable>(tasks: readonly T[]): T[] {
  return [...tasks].sort(compareTasks)
}
