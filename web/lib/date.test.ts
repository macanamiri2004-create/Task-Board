import { describe, expect, it } from 'vitest'
import { dueSoon, formatJalali, isOverdue, relativeDayLabel, relativeTimeLabel } from './date'
import { toFaDigits } from './digits'

const NOW = new Date('2026-12-02T10:00:00')
const daysFromNow = (n: number) => new Date(NOW.getTime() + n * 86_400_000).toISOString()

describe('toFaDigits', () => {
  it('converts Latin digits and leaves other text alone', () => {
    expect(toFaDigits(1405)).toBe('۱۴۰۵')
    expect(toFaDigits('a1-2')).toBe('a۱-۲')
  })
})

describe('relativeDayLabel', () => {
  it('names today, tomorrow and yesterday', () => {
    expect(relativeDayLabel(daysFromNow(0), NOW)).toBe('امروز')
    expect(relativeDayLabel(daysFromNow(1), NOW)).toBe('فردا')
    expect(relativeDayLabel(daysFromNow(-1), NOW)).toBe('دیروز')
  })

  it('counts days with Persian digits', () => {
    expect(relativeDayLabel(daysFromNow(-2), NOW)).toBe('۲ روز گذشته')
    expect(relativeDayLabel(daysFromNow(5), NOW)).toBe('۵ روز دیگر')
  })
})

describe('isOverdue / dueSoon', () => {
  it('flags past days as overdue, not due soon', () => {
    expect(isOverdue(daysFromNow(-1), NOW)).toBe(true)
    expect(dueSoon(daysFromNow(-1), NOW)).toBe(false)
  })

  it('treats today through two days ahead as due soon', () => {
    expect(isOverdue(daysFromNow(0), NOW)).toBe(false)
    expect(dueSoon(daysFromNow(0), NOW)).toBe(true)
    expect(dueSoon(daysFromNow(2), NOW)).toBe(true)
    expect(dueSoon(daysFromNow(3), NOW)).toBe(false)
  })
})

describe('formatJalali', () => {
  it('renders a Jalali day and month in Persian digits, adding the year when it differs', () => {
    expect(formatJalali('2026-12-05T12:00:00', NOW)).toBe('۱۴ آذر')
    expect(formatJalali('2027-12-05T12:00:00', NOW)).toBe('۱۴ آذر ۱۴۰۶')
  })
})

describe('relativeTimeLabel', () => {
  it('uses minutes, hours and days', () => {
    expect(relativeTimeLabel(new Date(NOW.getTime() - 5 * 60_000).toISOString(), NOW)).toBe('۵ دقیقه پیش')
    expect(relativeTimeLabel(new Date(NOW.getTime() - 2 * 3_600_000).toISOString(), NOW)).toBe('۲ ساعت پیش')
    expect(relativeTimeLabel(new Date(NOW.getTime() - 3 * 86_400_000).toISOString(), NOW)).toBe('۳ روز پیش')
  })
})
