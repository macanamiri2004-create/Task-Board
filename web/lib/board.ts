import { sortTasks } from './sort'
import type { CreateTaskInput, Priority, Status, Task, UpdateTaskInput, UserLite } from './types'

export type Filter = 'all' | 'mine' | 'urgent'
export const FILTERS: readonly Filter[] = ['all', 'mine', 'urgent']

// A lane's workload ring is full at this many open tasks (spec s8.2).
export const WORKLOAD_FULL = 8
// Done tasks older than this leave the board (they stay in the DB).
export const DONE_VISIBLE_DAYS = 14
export const TEMP_ID_PREFIX = 'temp-'

const MS_PER_DAY = 86_400_000

export function matchesFilter(task: Task, filter: Filter, meId: string): boolean {
  if (filter === 'mine') return task.creator.id === meId
  if (filter === 'urgent') return task.priority === 'urgent'
  return true
}

// The current user's lane comes first (rightmost in RTL); the others keep the API order.
export function orderLanes<T extends { id: string }>(users: readonly T[], meId: string): T[] {
  return [...users.filter((u) => u.id === meId), ...users.filter((u) => u.id !== meId)]
}

export function isDoneVisible(task: Pick<Task, 'completedAt'>, now: Date = new Date()): boolean {
  if (!task.completedAt) return true
  return now.getTime() - Date.parse(task.completedAt) <= DONE_VISIBLE_DAYS * MS_PER_DAY
}

export type LaneTasks = { open: Task[]; done: Task[] }

// Re-derived from the cache on every render, so every optimistic change re-sorts the lane.
export function laneTasks(tasks: readonly Task[], userId: string, filter: Filter, meId: string, now: Date = new Date()): LaneTasks {
  const mine = tasks.filter((t) => t.assignee.id === userId && matchesFilter(t, filter, meId))
  const open = sortTasks(mine.filter((t) => t.status !== 'done'))
  const done = mine
    .filter((t) => t.status === 'done' && isDoneVisible(t, now))
    .sort((a, b) => Date.parse(b.completedAt ?? b.updatedAt) - Date.parse(a.completedAt ?? a.updatedAt))
  return { open, done }
}

export function openCount(tasks: readonly Task[], userId: string): number {
  return tasks.filter((t) => t.assignee.id === userId && t.status !== 'done').length
}

export function workloadFraction(open: number): number {
  return Math.min(open / WORKLOAD_FULL, 1)
}

// Mirrors what the API does to a task, so the UI can show the change before the server answers.
export function applyPatch(task: Task, patch: UpdateTaskInput, users: readonly UserLite[], now: Date = new Date()): Task {
  const next: Task = { ...task }
  if (patch.title !== undefined) next.title = patch.title
  if (patch.description !== undefined) {
    if (patch.description === null) delete next.description
    else next.description = patch.description
  }
  if (patch.dueDate !== undefined) {
    if (patch.dueDate === null) delete next.dueDate
    else next.dueDate = patch.dueDate
  }
  if (patch.priority !== undefined) next.priority = patch.priority
  if (patch.assignee !== undefined) {
    next.assignee = users.find((u) => u.id === patch.assignee) ?? task.assignee
  }
  if (patch.status !== undefined && patch.status !== task.status) {
    next.status = patch.status
    if (patch.status === 'done') next.completedAt = now.toISOString()
    else delete next.completedAt
  }
  return next
}

export function buildOptimisticTask(
  input: CreateTaskInput,
  id: string,
  creator: UserLite,
  assignee: UserLite,
  now: Date = new Date(),
): Task {
  const iso = now.toISOString()
  const task: Task = {
    id,
    title: input.title,
    assignee,
    creator,
    priority: input.priority ?? 'medium',
    status: input.status ?? 'todo',
    rev: 0,
    createdAt: iso,
    updatedAt: iso,
  }
  if (input.description) task.description = input.description
  if (input.dueDate) task.dueDate = input.dueDate
  if (task.status === 'done') task.completedAt = iso
  return task
}

export type TaskDraft = {
  title: string
  description: string
  assignee: string
  priority: Priority
  status: Status
  dueDate: string | null
}

// Only fields the user actually changed go into a PATCH (the API rejects unknown keys such as `rev`).
export function diffTask(task: Task, draft: TaskDraft): UpdateTaskInput {
  const patch: UpdateTaskInput = {}
  if (draft.title !== task.title) patch.title = draft.title
  if (draft.description !== (task.description ?? '')) patch.description = draft.description === '' ? null : draft.description
  if (draft.assignee !== task.assignee.id) patch.assignee = draft.assignee
  if (draft.priority !== task.priority) patch.priority = draft.priority
  if (draft.status !== task.status) patch.status = draft.status
  if (draft.dueDate !== (task.dueDate ?? null)) patch.dueDate = draft.dueDate
  return patch
}
