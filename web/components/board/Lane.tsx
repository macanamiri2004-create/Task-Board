'use client'

import { useDroppable } from '@dnd-kit/core'
import { CaretDown, Plus } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Avatar } from '@/components/ui/Avatar'
import { Bezel } from '@/components/ui/Bezel'
import { Button } from '@/components/ui/Button'
import { PersonName } from '@/components/ui/PersonName'
import { fa } from '@/lib/fa'
import { houseVariants, snap } from '@/lib/motion'
import type { Task, User } from '@/lib/types'
import { TaskCard, type CardActions } from './TaskCard'
import { WorkloadRing } from './WorkloadRing'

export const laneDropId = (userId: string) => `lane:${userId}`

type Props = CardActions & {
  user: User
  isMe: boolean
  open: Task[]
  done: Task[]
  // open tasks before the filter, so the header always tells the truth about the person's load
  openTotal: number
  filtered: boolean
  highlighted: ReadonlySet<string>
  onAdd: (userId: string) => void
}

function CardList({ tasks, highlighted, onOpen, onPatch }: CardActions & { tasks: Task[]; highlighted: ReadonlySet<string> }) {
  return (
    <ul role="list" className="flex flex-col gap-2">
      <AnimatePresence initial={false}>
        {tasks.map((task) => (
          <TaskCard key={task.id} task={task} highlighted={highlighted.has(task.id)} onOpen={onOpen} onPatch={onPatch} />
        ))}
      </AnimatePresence>
    </ul>
  )
}

export function Lane({ user, isMe, open, done, openTotal, filtered, highlighted, onAdd, onOpen, onPatch }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: laneDropId(user.id), data: { userId: user.id } })
  const [showDone, setShowDone] = useState(false)
  const addLabel = fa.lane.addTask(user.displayName)

  return (
    <motion.section
      ref={setNodeRef}
      variants={houseVariants}
      aria-label={fa.board.laneRegion(user.displayName)}
      className={`h-full shrink-0 basis-[92%] snap-start lg:min-w-[18rem] ${isMe ? 'lg:flex-[1.15]' : 'lg:flex-1'}`}
    >
      <Bezel active={isOver} className="h-full" coreClassName="flex flex-col overflow-hidden">
        <header className="flex items-center gap-3 px-5 pt-5 pb-4">
          <Avatar name={user.displayName} mine={isMe} size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[1.0625rem] font-semibold">
              <PersonName name={user.displayName} />
              {isMe && <span className="ms-2 text-xs font-normal text-fg-muted">({fa.common.me})</span>}
            </h2>
            <p className="text-[0.8125rem] text-fg-muted">{fa.lane.openCount(openTotal)}</p>
          </div>
          <WorkloadRing open={openTotal} />
          <button
            type="button"
            onClick={() => onAdd(user.id)}
            aria-label={addLabel}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-ink/[0.06] text-fg shadow-raised ring-1 ring-line transition-[transform,background-color] duration-500 ease-soft hover:bg-ink/[0.1] active:scale-[0.94] lg:size-10"
          >
            <Plus aria-hidden className="size-5" />
          </button>
        </header>

        <div className="scrollbar-thin-dark min-h-0 flex-1 overflow-y-auto px-2 pt-1 pb-2">
          {open.length > 0 && <CardList tasks={open} highlighted={highlighted} onOpen={onOpen} onPatch={onPatch} />}

          {open.length === 0 && (
            <div className="flex flex-col items-center gap-4 rounded-card border border-dashed border-line px-4 py-10 text-center">
              <p className="text-sm text-fg-muted">{filtered ? fa.board.noResults : fa.lane.emptyTitle}</p>
              <Button size="sm" onClick={() => onAdd(user.id)} aria-label={addLabel} trailingIcon={<Plus className="size-4" />}>
                {fa.common.add}
              </Button>
            </div>
          )}

          {done.length > 0 && (
            <div className="mt-2">
              <button
                type="button"
                onClick={() => setShowDone((value) => !value)}
                aria-expanded={showDone}
                className="flex h-11 w-full items-center gap-2 rounded-field px-3 text-sm font-medium text-fg-muted transition-colors duration-500 ease-soft hover:text-fg"
              >
                <CaretDown aria-hidden className={`size-4 transition-transform duration-500 ease-soft ${showDone ? '' : 'rotate-90'}`} />
                {fa.lane.doneCount(done.length)}
              </button>
              <AnimatePresence initial={false}>
                {showDone && (
                  <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={snap}>
                    <CardList tasks={done} highlighted={highlighted} onOpen={onOpen} onPatch={onPatch} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </Bezel>
    </motion.section>
  )
}
