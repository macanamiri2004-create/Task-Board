import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { changedIds, highlightStore, markOwnChange, resetHighlights, snapshotOf, trackPolledTasks } from './highlight'
import type { Task } from './types'

const USER = { id: 'u', displayName: 'MR T', color: 'cyan' as const }

function task(id: string, rev = 1, updatedAt = '2026-12-01T00:00:00Z'): Task {
  return { id, title: id, assignee: USER, creator: USER, priority: 'medium', status: 'todo', rev, createdAt: updatedAt, updatedAt }
}

describe('changedIds', () => {
  const previous = snapshotOf([task('a'), task('b')])

  it('reports new tasks and tasks whose rev changed', () => {
    expect(changedIds(previous, [task('a'), task('b', 2), task('c')], () => false)).toEqual(['b', 'c'])
  })

  it('reports a task whose updatedAt changed', () => {
    expect(changedIds(previous, [task('a', 1, '2026-12-02T00:00:00Z')], () => false)).toEqual(['a'])
  })

  it('is empty when nothing changed', () => {
    expect(changedIds(previous, [task('a'), task('b')], () => false)).toEqual([])
  })

  it('skips changes this client made and optimistic temp tasks', () => {
    expect(changedIds(previous, [task('a', 2), task('temp-1', 0)], (t) => t.id === 'a')).toEqual([])
  })
})

describe('trackPolledTasks', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    resetHighlights()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('does not flag anything on the first load', () => {
    trackPolledTasks([task('a'), task('b')])
    expect(highlightStore.getSnapshot().size).toBe(0)
  })

  it("flags another person's change, then clears it after the pulse", () => {
    trackPolledTasks([task('a')])
    trackPolledTasks([task('a', 2), task('b')])
    expect([...highlightStore.getSnapshot()].sort()).toEqual(['a', 'b'])
    vi.advanceTimersByTime(2000)
    expect(highlightStore.getSnapshot().size).toBe(0)
  })

  it('ignores a change that matches a write this client made', () => {
    trackPolledTasks([task('a')])
    markOwnChange({ id: 'a', rev: 2 })
    trackPolledTasks([task('a', 2)])
    expect(highlightStore.getSnapshot().size).toBe(0)
  })

  it('notifies subscribers', () => {
    const listener = vi.fn()
    const unsubscribe = highlightStore.subscribe(listener)
    trackPolledTasks([task('a')])
    trackPolledTasks([task('a', 2)])
    expect(listener).toHaveBeenCalled()
    unsubscribe()
  })
})
