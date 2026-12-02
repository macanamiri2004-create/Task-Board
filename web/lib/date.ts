import { differenceInCalendarDays, format, getYear, startOfDay } from 'date-fns-jalali'
import { faIR } from 'date-fns-jalali/locale'
import { toFaDigits } from './digits'
import { fa } from './fa'

const MS_PER_MINUTE = 60_000
const MS_PER_HOUR = 3_600_000
const MS_PER_DAY = 86_400_000
const DUE_SOON_DAYS = 2
const RELATIVE_TIME_DAYS = 30

// Dates are stored as UTC ISO strings and always displayed in Jalali with Persian digits.
export function formatJalali(iso: string, now: Date = new Date()): string {
  const date = new Date(iso)
  const pattern = getYear(date) === getYear(now) ? 'd MMMM' : 'd MMMM yyyy'
  return toFaDigits(format(date, pattern, { locale: faIR }))
}

function daysFromToday(iso: string, now: Date): number {
  return differenceInCalendarDays(new Date(iso), now)
}

export function relativeDayLabel(iso: string, now: Date = new Date()): string {
  const days = daysFromToday(iso, now)
  if (days === 0) return fa.time.today
  if (days === 1) return fa.time.tomorrow
  if (days === -1) return fa.time.yesterday
  return days > 0 ? fa.time.daysAhead(days) : fa.time.daysAgo(-days)
}

export function isOverdue(iso: string, now: Date = new Date()): boolean {
  return daysFromToday(iso, now) < 0
}

// Due today up to DUE_SOON_DAYS ahead. Overdue is a separate state, not "soon".
export function dueSoon(iso: string, now: Date = new Date()): boolean {
  const days = daysFromToday(iso, now)
  return days >= 0 && days <= DUE_SOON_DAYS
}

// "2 hours ago" style label for the activity timeline; falls back to a Jalali date after a month.
export function relativeTimeLabel(iso: string, now: Date = new Date()): string {
  const elapsed = now.getTime() - new Date(iso).getTime()
  if (elapsed < MS_PER_MINUTE) return fa.time.justNow
  if (elapsed < MS_PER_HOUR) return fa.time.minutesAgo(Math.floor(elapsed / MS_PER_MINUTE))
  if (elapsed < MS_PER_DAY) return fa.time.hoursAgo(Math.floor(elapsed / MS_PER_HOUR))
  const days = Math.floor(elapsed / MS_PER_DAY)
  if (days <= RELATIVE_TIME_DAYS) return fa.time.daysAgoShort(days)
  return formatJalali(iso, now)
}

// why: the picker yields a calendar day, not an instant. Noon local time keeps that day stable
// when the UTC ISO string is read back in any timezone within +/-12h.
export function dueDateToIso(day: Date): string {
  const noon = startOfDay(day)
  noon.setHours(12)
  return noon.toISOString()
}
