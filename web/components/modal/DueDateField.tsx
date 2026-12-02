'use client'

import { CalendarBlank, X } from '@phosphor-icons/react'
import DatePicker from 'react-multi-date-picker'
import persian from 'react-date-object/calendars/persian'
import persian_fa from 'react-date-object/locales/persian_fa'
import 'react-multi-date-picker/styles/backgrounds/bg-dark.css'
import { dueDateToIso, formatJalali } from '@/lib/date'
import { fa } from '@/lib/fa'

// Jalali calendar picker. The API stores a UTC ISO string; the picker only ever yields a calendar day.
export function DueDateField({ value, onChange, id }: { value: string | null; onChange: (iso: string | null) => void; id: string }) {
  return (
    <div className="flex items-center gap-2">
      <DatePicker
        value={value ? new Date(value) : null}
        onChange={(date) => onChange(date && !Array.isArray(date) ? dueDateToIso(date.toDate()) : null)}
        calendar={persian}
        locale={persian_fa}
        className="bg-dark"
        portal
        containerClassName="flex-1"
        render={(_text, openCalendar) => (
          <button
            id={id}
            type="button"
            onClick={openCalendar}
            aria-label={value ? `${fa.task.pickDate}: ${formatJalali(value)}` : fa.task.pickDate}
            className="flex h-11 w-full items-center gap-2.5 rounded-field bg-field px-4 text-start text-[0.9375rem] shadow-field ring-1 ring-edge transition-colors duration-500 ease-soft hover:bg-field-hover"
          >
            <CalendarBlank aria-hidden className="size-4 text-fg-muted" />
            <span className={value ? 'text-fg' : 'text-fg-muted'}>{value ? formatJalali(value) : fa.card.noDue}</span>
          </button>
        )}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-label={fa.task.clearDate}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-ink/[0.06] text-fg-muted shadow-raised ring-1 ring-line transition-[background-color,color,transform] duration-500 ease-soft hover:bg-ink/[0.1] hover:text-fg active:scale-[0.95]"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
  )
}
