import { describe, expect, it } from 'vitest'
import { safeNext } from './safeNext'

describe('safeNext', () => {
  it('keeps same-origin absolute paths', () => {
    expect(safeNext('/')).toBe('/')
    expect(safeNext('/board?lane=1')).toBe('/board?lane=1')
  })

  it('falls back to / for missing or relative values', () => {
    expect(safeNext(undefined)).toBe('/')
    expect(safeNext(null)).toBe('/')
    expect(safeNext('')).toBe('/')
    expect(safeNext('board')).toBe('/')
  })

  it('rejects protocol-relative, backslash and absolute URLs', () => {
    expect(safeNext('//evil.com')).toBe('/')
    expect(safeNext('/\\evil.com')).toBe('/')
    expect(safeNext('https://evil.com')).toBe('/')
    expect(safeNext('javascript:alert(1)')).toBe('/')
  })

  it('rejects control characters that browsers strip', () => {
    expect(safeNext('/\t/evil.com')).toBe('/')
    expect(safeNext('/\n/evil.com')).toBe('/')
  })
})
