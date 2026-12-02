'use client'

import { useDraggable } from '@dnd-kit/core'
import { CalendarBlank, Check } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { Chip } from '@/components/ui/Chip'
import { PersonName } from '@/components/ui/PersonName'
import { PriorityPill } from '@/components/ui/PriorityPill'
import { dueSoon, formatJalali, isOverdue, relativeDayLabel } from '@/lib/date'
import { fa } from '@/lib/fa'
import { liftable, snap } from '@/lib/motion'
import type { Status, Task, UpdateTaskInput } from '@/lib/types'
import { StatusMenu } from './StatusMenu'

export type CardActions = {
  onOpen: (task: Task) => void
  onPatch: (task: Task, patch: UpdateTaskInput) => void
}

function DueChip({ task }: { task: Task }) {
  if (!task.dueDate) return null
  const open = task.status !== 'done'
  const overdue = open && isOverdue(task.dueDate)
  const soon = open && dueSoon(task.dueDate)
  return (
    <Chip tone={overdue ? 'danger' : soon ? 'warning' : 'neutral'} icon={<CalendarBlank aria-hidden className="size-4" />}>
      {formatJalali(task.dueDate)}
      <span aria-hidden className="h-3 w-px bg-current opacity-30" />
      {relativeDayLabel(task.dueDate)}
      {overdue && <span className="sr-only">{fa.card.overdue}</span>}
      {soon && <span className="sr-only">{fa.card.dueSoon}</span>}
    </Chip>
  )
}

// A dense plate on the lane core. Urgent cards get a tinted inner edge and hairline, never an outer halo.
function CardContent({ task, onPatch, highlighted = false }: { task: Task; onPatch: (patch: UpdateTaskInput) => void; highlighted?: boolean }) {
  const done = task.status === 'done'
  const fromOther = task.creator.id !== task.assignee.id
  const urgent = task.priority === 'urgent'

  return (
    <div
      className={`relative rounded-card p-4 ring-1 transition-colors duration-500 ease-soft ${
        urgent
          ? 'bg-danger/[0.06] shadow-urgent ring-danger/25'
          : 'bg-card shadow-[inset_0_1px_0_var(--hi-soft)] ring-line-soft group-hover:bg-card-hover'
      }`}
    >
      {highlighted && <span aria-hidden className="pointer-events-none absolute inset-0 rounded-card bg-accent-ink/10 ring-1 ring-accent-ink motion-safe:animate-flash" />}

      <div className="flex items-center justify-between gap-2">
        <PriorityPill priority={task.priority} />
        <span className="flex items-center gap-2.5">
          {task.status === 'doing' && <span aria-hidden className="size-1.5 rounded-full bg-accent-ink motion-safe:animate-pulse-dot" />}
          <StatusMenu status={task.status} onChange={(status: Status) => onPatch({ status })} />
        </span>
      </div>

      <div className="mt-3 flex items-start gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={done ? fa.card.markNotDone : fa.card.markDone}
          onClick={(event) => {
            event.stopPropagation()
            onPatch({ status: done ? 'todo' : 'done' })
          }}
          className={`relative mt-1 grid size-5 shrink-0 place-items-center rounded-md ring-1 transition-[background-color,box-shadow] duration-500 ease-soft before:absolute before:-inset-3 before:content-[''] ${
            done ? 'bg-accent text-on-accent ring-accent' : 'bg-field text-transparent shadow-field ring-edge hover:ring-ink/60'
          }`}
        >
          <Check aria-hidden className="size-3.5" />
        </button>
        <h3 dir="auto" className={`line-clamp-2 min-w-0 break-words text-start text-[0.9375rem] font-medium leading-7 ${done ? 'text-fg-muted line-through' : ''}`}>
          {task.title}
        </h3>
      </div>

      {(task.dueDate || fromOther) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-2">
          <DueChip task={task} />
          {fromOther && (
            <span className="text-[0.8125rem] text-fg-muted">
              {fa.card.from}: <PersonName name={task.creator.displayName} className="font-medium text-fg" />
            </span>
          )}
        </div>
      )}
    </div>
  )
}

type Props = CardActions & { task: Task; highlighted: boolean }

export function TaskCard({ task, highlighted, onOpen, onPatch }: Props) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id })

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 12, filter: 'blur(8px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={snap}
    >
      <motion.div
        ref={setNodeRef}
        {...liftable}
        {...attributes}
        {...listeners}
        // why: dnd-kit marks the node role="button", but the card contains real buttons; a group is valid there.
        role="group"
        aria-label={fa.card.open(task.title)}
        onClick={() => onOpen(task)}
        onKeyDown={(event) => {
          listeners?.onKeyDown?.(event)
          if (event.key === 'Enter' && event.target === event.currentTarget) {
            // why: the dialog grabs focus during this keydown, and without this the same Enter would then submit its form.
            event.preventDefault()
            onOpen(task)
          }
        }}
        className={`group cursor-pointer select-none rounded-card ${isDragging ? 'opacity-30' : ''}`}
      >
        <CardContent task={task} highlighted={highlighted} onPatch={(patch) => onPatch(task, patch)} />
      </motion.div>
    </motion.li>
  )
}

// The lifted copy that follows the pointer while dragging. Solid, so cards behind it never show through.
export function TaskCardOverlay({ task }: { task: Task }) {
  return (
    <motion.div inert initial={{ scale: 1 }} animate={{ scale: 1.03 }} transition={snap} className="cursor-grabbing rounded-card bg-raised shadow-pop">
      <CardContent task={task} onPatch={() => undefined} />
    </motion.div>
  )
}
