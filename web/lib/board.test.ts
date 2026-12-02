import { describe, expect, it } from 'vitest'
import { applyPatch, buildOptimisticTask, diffTask, isDoneVisible, laneTasks, matchesFilter, openCount, orderLanes, workloadFraction } from './board'
import type { Task, UserLite } from './types'

const T: UserLite = { id: 'u-t', displayName: 'MR T', color: 'cyan' }
const E: UserLite = { id: 'u-e', displayName: 'MR E', color: 'violet' }
const M: UserLite = { id: 'u-m', displayName: 'MR M', color: 'amber' }
const NOW = new Date('2026-12-02T10:00:00Z')
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString()

function task(overrides: Partial<Task> & { id: string }): Task {
  return {
    title: overrides.id,
    assignee: T,
    creator: T,
    priority: 'medium',
    status: 'todo',
    rev: 1,
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
    ...overrides,
  }
}

describe('matchesFilter', () => {
  const mine = task({ id: 'a', creator: E, priority: 'low' })
  const urgent = task({ id: 'b', creator: T, priority: 'urgent' })

  it('all matches everything', () => {
    expect(matchesFilter(mine, 'all', 'u-t')).toBe(true)
  })

  it('mine keeps tasks created by me, whoever they are assigned to', () => {
    expect(matchesFilter(mine, 'mine', 'u-e')).toBe(true)
    expect(matchesFilter(mine, 'mine', 'u-t')).toBe(false)
  })

  it('urgent keeps only urgent tasks', () => {
    expect(matchesFilter(urgent, 'urgent', 'u-t')).toBe(true)
    expect(matchesFilter(mine, 'urgent', 'u-t')).toBe(false)
  })
})

describe('orderLanes', () => {
  it('puts the current user first and keeps the rest in API order', () => {
    expect(orderLanes([E, M, T], 'u-t').map((u) => u.id)).toEqual(['u-t', 'u-e', 'u-m'])
    expect(orderLanes([E, M, T], 'u-m').map((u) => u.id)).toEqual(['u-m', 'u-e', 'u-t'])
  })

  it('does not mutate its input', () => {
    const users = [E, M, T]
    orderLanes(users, 'u-t')
    expect(users.map((u) => u.id)).toEqual(['u-e', 'u-m', 'u-t'])
  })
})

describe('isDoneVisible', () => {
  it('shows tasks completed within 14 days and hides older ones', () => {
    expect(isDoneVisible({ completedAt: daysAgo(14) }, NOW)).toBe(true)
    expect(isDoneVisible({ completedAt: daysAgo(15) }, NOW)).toBe(false)
  })

  it('shows a done task that has no completion date', () => {
    expect(isDoneVisible({}, NOW)).toBe(true)
  })
})

describe('laneTasks', () => {
  const tasks = [
    task({ id: 'low', priority: 'low' }),
    task({ id: 'urgent', priority: 'urgent' }),
    task({ id: 'other-lane', assignee: E, priority: 'urgent' }),
    task({ id: 'done-new', status: 'done', completedAt: daysAgo(1) }),
    task({ id: 'done-newer', status: 'done', completedAt: daysAgo(0) }),
    task({ id: 'done-old', status: 'done', completedAt: daysAgo(20) }),
  ]

  it('splits a lane into sorted open tasks and recent done tasks, newest completion first', () => {
    const lane = laneTasks(tasks, 'u-t', 'all', 'u-t', NOW)
    expect(lane.open.map((t) => t.id)).toEqual(['urgent', 'low'])
    expect(lane.done.map((t) => t.id)).toEqual(['done-newer', 'done-new'])
  })

  it('applies the filter to both lists', () => {
    const lane = laneTasks(tasks, 'u-t', 'urgent', 'u-t', NOW)
    expect(lane.open.map((t) => t.id)).toEqual(['urgent'])
    expect(lane.done).toEqual([])
  })

  it('re-sorts when a priority changes optimistically', () => {
    const bumped = tasks.map((t) => (t.id === 'low' ? applyPatch(t, { priority: 'urgent' }, [T, E], NOW) : t))
    expect(laneTasks(bumped, 'u-t', 'all', 'u-t', NOW).open.map((t) => t.id)).toEqual(['low', 'urgent'])
  })
})

describe('openCount / workloadFraction', () => {
  it('counts every non-done task of the user, ignoring filters', () => {
    const tasks = [task({ id: 'a' }), task({ id: 'b', status: 'doing' }), task({ id: 'c', status: 'done' }), task({ id: 'd', assignee: E })]
    expect(openCount(tasks, 'u-t')).toBe(2)
  })

  it('is full at 8 open tasks and never above', () => {
    expect(workloadFraction(0)).toBe(0)
    expect(workloadFraction(4)).toBe(0.5)
    expect(workloadFraction(8)).toBe(1)
    expect(workloadFraction(12)).toBe(1)
  })
})

describe('applyPatch', () => {
  const base = task({ id: 'a', description: 'text', dueDate: '2026-12-10T12:00:00Z' })

  it('changes fields and clears description / due date on null', () => {
    const next = applyPatch(base, { title: 'new', description: null, dueDate: null, priority: 'high' }, [T], NOW)
    expect(next).toMatchObject({ title: 'new', priority: 'high' })
    expect(next).not.toHaveProperty('description')
    expect(next).not.toHaveProperty('dueDate')
    expect(base.description).toBe('text')
  })

  it('reassigns to the matching user and ignores an unknown id', () => {
    expect(applyPatch(base, { assignee: 'u-e' }, [T, E], NOW).assignee).toEqual(E)
    expect(applyPatch(base, { assignee: 'ghost' }, [T, E], NOW).assignee).toEqual(T)
  })

  it('sets completedAt when a task becomes done and clears it when reopened', () => {
    const done = applyPatch(base, { status: 'done' }, [T], NOW)
    expect(done.completedAt).toBe(NOW.toISOString())
    expect(applyPatch(done, { status: 'doing' }, [T], NOW)).not.toHaveProperty('completedAt')
  })

  it('leaves rev alone', () => {
    expect(applyPatch(base, { title: 'x' }, [T], NOW).rev).toBe(base.rev)
  })
})

describe('buildOptimisticTask', () => {
  it('fills the API defaults and omits empty optional fields', () => {
    const created = buildOptimisticTask({ title: 'x', assignee: 'u-e' }, 'temp-1', T, E, NOW)
    expect(created).toMatchObject({ id: 'temp-1', priority: 'medium', status: 'todo', creator: T, assignee: E, rev: 0 })
    expect(created).not.toHaveProperty('description')
    expect(created).not.toHaveProperty('dueDate')
  })
})

describe('diffTask', () => {
  const base = task({ id: 'a', description: 'text', dueDate: '2026-12-10T12:00:00Z' })
  const draft = {
    title: 'a',
    description: 'text',
    assignee: 'u-t',
    priority: 'medium' as const,
    status: 'todo' as const,
    dueDate: '2026-12-10T12:00:00Z',
  }

  it('is empty when nothing changed', () => {
    expect(diffTask(base, draft)).toEqual({})
  })

  it('contains only changed fields and never rev', () => {
    const patch = diffTask(base, { ...draft, priority: 'urgent', assignee: 'u-e' })
    expect(patch).toEqual({ priority: 'urgent', assignee: 'u-e' })
    expect(patch).not.toHaveProperty('rev')
  })

  it('sends null to clear a description or due date', () => {
    expect(diffTask(base, { ...draft, description: '', dueDate: null })).toEqual({ description: null, dueDate: null })
  })
})
