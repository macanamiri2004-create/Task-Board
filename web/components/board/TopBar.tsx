'use client'

import { Plus } from '@phosphor-icons/react'
import { Button } from '@/components/ui/Button'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import type { Filter } from '@/lib/board'
import { fa } from '@/lib/fa'
import type { User } from '@/lib/types'
import { FilterControl } from './FilterControl'
import { UserMenu } from './UserMenu'

type Props = { me: User; filter: Filter; onFilter: (filter: Filter) => void; onNewTask: () => void }

// Detached floating pill. Below lg the filter drops to its own full-width row inside the bar.
export function TopBar({ me, filter, onFilter, onNewTask }: Props) {
  return (
    <header className="relative z-30 mt-4 flex shrink-0 flex-wrap items-center gap-x-4 gap-y-3 rounded-[1.75rem] bg-canvas/70 p-2.5 shadow-bar ring-1 ring-line backdrop-blur-xl lg:min-h-16 lg:flex-nowrap lg:rounded-full lg:ps-6">
      <h1 className="text-[1.0625rem] font-semibold tracking-tight">{fa.app.name}</h1>
      <FilterControl value={filter} onChange={onFilter} className="order-last w-full lg:order-none lg:ms-4 lg:w-auto" />
      <div className="ms-auto flex items-center gap-2">
        <Button variant="primary" onClick={onNewTask} aria-keyshortcuts="N" title={fa.task.newShortcutHint} trailingIcon={<Plus className="size-4" />}>
          {fa.task.new}
        </Button>
        <ThemeToggle />
        <UserMenu user={me} />
      </div>
    </header>
  )
}
