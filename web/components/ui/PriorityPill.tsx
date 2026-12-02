import { ArrowDown, CaretDoubleUp, Equals, Fire, type Icon } from '@phosphor-icons/react'
import { PRIORITY_STYLE, toneClasses } from '@/lib/semantic'
import { fa } from '@/lib/fa'
import type { Priority } from '@/lib/types'

// Priority is never conveyed by color alone: each level has its own icon and a text label.
export const PRIORITY_ICON: Record<Priority, Icon> = {
  urgent: Fire,
  high: CaretDoubleUp,
  medium: Equals,
  low: ArrowDown,
}

export function PriorityPill({ priority, className = '' }: { priority: Priority; className?: string }) {
  const Glyph = PRIORITY_ICON[priority]
  return (
    <span className={`inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.8125rem] font-medium ring-1 ${toneClasses(PRIORITY_STYLE[priority])} ${className}`}>
      <Glyph aria-hidden className="size-4" />
      {fa.priority[priority]}
    </span>
  )
}
