import { describe, expect, it } from 'vitest'
import { sortTasks } from './sort'
import type { Priority } from './types'

function task(id: string, priority: Priority, dueDate: string | undefined, createdAt: string) {
  return { id, priority, dueDate, createdAt }
}

describe('sortTasks', () => {
  it('orders by priority urgent -> low', () => {
    const sorted = sortTasks([
      task('a', 'low', undefined, '2026-01-01T00:00:00Z'),
      task('b', 'urgent', undefined, '2026-01-02T00:00:00Z'),
      task('c', 'medium', undefined, '2026-01-03T00:00:00Z'),
      task('d', 'high', undefined, '2026-01-04T00:00:00Z'),
    ])
    expect(sorted.map((t) => t.id)).toEqual(['b', 'd', 'c', 'a'])
  })

  it('orders by soonest due date within a priority, undated last', () => {
    const sorted = sortTasks([
      task('none', 'high', undefined, '2026-01-01T00:00:00Z'),
      task('late', 'high', '2026-03-01T00:00:00Z', '2026-01-02T00:00:00Z'),
      task('soon', 'high', '2026-02-01T00:00:00Z', '2026-01-03T00:00:00Z'),
    ])
    expect(sorted.map((t) => t.id)).toEqual(['soon', 'late', 'none'])
  })

  it('falls back to createdAt then id', () => {
    const sorted = sortTasks([
      task('b', 'low', undefined, '2026-01-02T00:00:00Z'),
      task('z', 'low', undefined, '2026-01-01T00:00:00Z'),
      task('a', 'low', undefined, '2026-01-01T00:00:00Z'),
    ])
    expect(sorted.map((t) => t.id)).toEqual(['a', 'z', 'b'])
  })

  it('does not mutate its input', () => {
    const input = [task('b', 'low', undefined, '2026-01-01T00:00:00Z'), task('a', 'urgent', undefined, '2026-01-01T00:00:00Z')]
    sortTasks(input)
    expect(input.map((t) => t.id)).toEqual(['b', 'a'])
  })
})
