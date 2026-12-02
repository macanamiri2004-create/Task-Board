'use client'

import type { Icon } from '@phosphor-icons/react'

export type Option<T extends string> = {
  value: T
  label: string
  icon: Icon
  // classes for the selected state (text, bg, ring)
  active: string
}

// Pill buttons that behave as a single choice. Raised when idle, tinted and pressed when selected.
export function OptionGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly Option<T>[]
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const selected = option.value === value
        const Glyph = option.icon
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={`inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium ring-1 transition-[background-color,box-shadow,color,transform] duration-500 ease-soft active:scale-[0.97] ${
              selected
                ? `${option.active} shadow-pressed`
                : 'bg-ink/[0.05] text-fg-muted shadow-raised ring-line hover:bg-ink/[0.09] hover:text-fg'
            }`}
          >
            <Glyph aria-hidden className="size-4" />
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
