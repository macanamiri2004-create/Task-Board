import { describe, expect, it } from 'vitest';
import { sortTasks, type Sortable } from '../src/lib/sortTasks.js';

const task = (id: string, over: Partial<Sortable> = {}): Sortable => ({
  id,
  priority: 'medium',
  createdAt: '2026-01-01T00:00:00.000Z',
  ...over,
});

describe('sortTasks', () => {
  it('orders by priority first', () => {
    const sorted = sortTasks([
      task('low', { priority: 'low' }),
      task('urgent', { priority: 'urgent' }),
      task('high', { priority: 'high' }),
      task('medium'),
    ]);
    expect(sorted.map((t) => t.id)).toEqual(['urgent', 'high', 'medium', 'low']);
  });

  it('orders by due date ascending with missing due dates last', () => {
    const sorted = sortTasks([
      task('none'),
      task('late', { dueDate: '2026-03-01T00:00:00.000Z' }),
      task('soon', { dueDate: '2026-02-01T00:00:00.000Z' }),
    ]);
    expect(sorted.map((t) => t.id)).toEqual(['soon', 'late', 'none']);
  });

  it('falls back to createdAt, then id', () => {
    const sorted = sortTasks([
      task('b', { createdAt: '2026-01-02T00:00:00.000Z' }),
      task('d'),
      task('a'),
      task('c', { createdAt: '2026-01-02T00:00:00.000Z' }),
    ]);
    expect(sorted.map((t) => t.id)).toEqual(['a', 'd', 'b', 'c']);
  });

  it('does not mutate its input', () => {
    const input = [task('b', { priority: 'low' }), task('a', { priority: 'urgent' })];
    sortTasks(input);
    expect(input.map((t) => t.id)).toEqual(['b', 'a']);
  });
});
