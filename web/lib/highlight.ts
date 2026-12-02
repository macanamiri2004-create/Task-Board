import { TEMP_ID_PREFIX } from './board'
import type { Task } from './types'

const HIGHLIGHT_MS = 1600
const MAX_OWN = 200

type Signatures = ReadonlyMap<string, string>

const signature = (task: Pick<Task, 'rev' | 'updatedAt'>) => `${task.rev}:${task.updatedAt}`
const ownKey = (task: Pick<Task, 'id' | 'rev'>) => `${task.id}:${task.rev}`

export function snapshotOf(tasks: readonly Task[]): Signatures {
  return new Map(tasks.map((t) => [t.id, signature(t)]))
}

// Ids that are new or changed since `previous`, minus changes this client made itself.
export function changedIds(previous: Signatures, tasks: readonly Task[], isOwn: (task: Task) => boolean): string[] {
  return tasks
    .filter((t) => !t.id.startsWith(TEMP_ID_PREFIX) && previous.get(t.id) !== signature(t) && !isOwn(t))
    .map((t) => t.id)
}

// why: module state, not React state. Detection runs where polled data arrives (the query function),
// so optimistic cache writes never look like someone else's change, and no effect has to set state.
const EMPTY: ReadonlySet<string> = new Set()
let previous: Signatures | null = null
let flagged: ReadonlySet<string> = EMPTY
const own = new Set<string>()
const listeners = new Set<() => void>()

function emit(next: ReadonlySet<string>) {
  flagged = next
  listeners.forEach((listener) => listener())
}

// Remember the (id, rev) the server gave back for our own write, so the next poll does not pulse it.
export function markOwnChange(task: Pick<Task, 'id' | 'rev'>): void {
  if (own.size >= MAX_OWN) own.clear()
  own.add(ownKey(task))
}

// Called with every fresh /tasks response. The first call only records a baseline (no pulse on first load).
export function trackPolledTasks(tasks: readonly Task[]): void {
  const baseline = previous
  previous = snapshotOf(tasks)
  if (!baseline) return
  const ids = changedIds(baseline, tasks, (t) => own.has(ownKey(t)))
  if (ids.length === 0) return
  emit(new Set([...flagged, ...ids]))
  setTimeout(() => emit(new Set([...flagged].filter((id) => !ids.includes(id)))), HIGHLIGHT_MS)
}

export function resetHighlights(): void {
  previous = null
  own.clear()
  emit(EMPTY)
}

export const highlightStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  getSnapshot: () => flagged,
  getServerSnapshot: () => EMPTY,
}
