// Mirrors the API contract (2026-12-02-tem-board-contract.md). Ids are `id`, dates are ISO-8601 UTC strings.

export const COLORS = ['cyan', 'violet', 'amber', 'rose', 'emerald', 'sky'] as const
export const PRIORITIES = ['urgent', 'high', 'medium', 'low'] as const
export const STATUSES = ['todo', 'doing', 'blocked', 'done'] as const

export type Color = (typeof COLORS)[number]
export type Priority = (typeof PRIORITIES)[number]
export type Status = (typeof STATUSES)[number]

export type UserLite = { id: string; displayName: string; color: Color }
export type User = UserLite & { username: string }

export type Task = {
  id: string
  title: string
  description?: string
  assignee: UserLite
  creator: UserLite
  priority: Priority
  status: Status
  dueDate?: string
  completedAt?: string
  rev: number
  createdAt: string
  updatedAt: string
}

export type ActivityEntry = {
  by: UserLite
  at: string
  type: 'created' | 'status' | 'priority' | 'reassigned'
  // status/priority values, or user ids for `reassigned`
  from?: string
  to?: string
  // `reassigned` only: names resolved by the API ('' if the user is gone)
  fromName?: string
  toName?: string
}

export type TaskDetail = Task & { activity: ActivityEntry[] }

export type ApiErrorBody = {
  error: { code: string; message: string; issues?: { path: string; message: string }[] }
}

export type LoginInput = { username: string; password: string }

export type CreateTaskInput = {
  title: string
  description?: string
  assignee: string
  priority?: Priority
  status?: Status
  dueDate?: string | null
}

export type UpdateTaskInput = Partial<{
  title: string
  description: string | null
  assignee: string
  priority: Priority
  status: Status
  dueDate: string | null
}>
