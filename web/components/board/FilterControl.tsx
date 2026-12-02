'use client'

import { motion } from 'motion/react'
import { FILTERS, type Filter } from '@/lib/board'
import { fa } from '@/lib/fa'
import { snap } from '@/lib/motion'

// Segmented control. The active pill is one shared element that slides between options (layoutId).
export function FilterControl({ value, onChange, className = '' }: { value: Filter; onChange: (filter: Filter) => void; className?: string }) {
  return (
    <div
      role="group"
      aria-label={fa.filter.label}
      className={`scrollbar-hidden flex gap-1 overflow-x-auto rounded-full bg-field p-1 shadow-field ring-1 ring-line-soft ${className}`}
    >
      {FILTERS.map((filter) => {
        const active = filter === value
        return (
          <button
            key={filter}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(filter)}
            className={`relative h-10 shrink-0 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors duration-500 ease-soft max-sm:flex-1 max-sm:px-3 max-sm:text-[0.8125rem] lg:h-9 ${active ? 'text-fg' : 'text-fg-muted hover:text-fg'}`}
          >
            {active && (
              <motion.span layoutId="filter-pill" transition={snap} className="absolute inset-0 rounded-full bg-ink/[0.09] shadow-raised ring-1 ring-line" />
            )}
            <span className="relative">{fa.filter[filter]}</span>
          </button>
        )
      })}
    </div>
  )
}
