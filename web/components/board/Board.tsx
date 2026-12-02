'use client'

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
} from '@dnd-kit/core'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { TaskModal, type ModalTarget } from '@/components/modal/TaskModal'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { laneTasks, openCount, orderLanes, type Filter } from '@/lib/board'
import { fa } from '@/lib/fa'
import { highlightStore } from '@/lib/highlight'
import { useMe, useTasks, useUsers } from '@/lib/hooks'
import { staggerParent } from '@/lib/motion'
import { useCreateTask, useDeleteTask, useUpdateTask } from '@/lib/mutations'
import type { CreateTaskInput, Task, UpdateTaskInput } from '@/lib/types'
import { useIsClient } from '@/lib/useIsClient'
import { BoardError, BoardSkeleton } from './BoardStates'
import { Lane, laneDropId } from './Lane'
import { TaskCardOverlay } from './TaskCard'
import { TopBar } from './TopBar'

type ModalState = { kind: 'create'; assigneeId: string } | { kind: 'edit'; taskId: string } | null

// why: pointer position decides the lane when dragging with a mouse or finger; the keyboard has no pointer,
// so it falls back to rectangle overlap.
const detectLane: CollisionDetection = (args) => {
  const hits = pointerWithin(args)
  return hits.length > 0 ? hits : rectIntersection(args)
}

const isTypingTarget = (target: EventTarget | null) =>
  target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]') !== null

export function Board() {
  const me = useMe()
  const users = useUsers()
  const tasks = useTasks()
  const toast = useToast()
  const createTask = useCreateTask()
  const updateTask = useUpdateTask()
  const deleteTask = useDeleteTask()
  const reducedMotion = useReducedMotion()
  const isClient = useIsClient()
  const highlighted = useSyncExternalStore(highlightStore.subscribe, highlightStore.getSnapshot, highlightStore.getServerSnapshot)

  const [filter, setFilter] = useState<Filter>('all')
  const [modal, setModal] = useState<ModalState>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // why: a short press-and-hold starts a touch drag, so a plain swipe still scrolls the lane.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    // why: Enter opens the card, so only Space lifts it.
    useSensor(KeyboardSensor, { keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] } }),
  )

  const meData = me.data
  const usersData = users.data
  const tasksData = tasks.data

  const editing = modal?.kind === 'edit' ? tasksData?.find((t) => t.id === modal.taskId) : undefined
  const target: ModalTarget | null =
    modal?.kind === 'create' ? modal : editing ? { kind: 'edit', task: editing } : null
  const modalOpen = target !== null

  const openNew = useCallback(
    (assigneeId?: string) => {
      if (meData) setModal({ kind: 'create', assigneeId: assigneeId ?? meData.id })
    },
    [meData],
  )

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.code !== 'KeyN' || event.ctrlKey || event.metaKey || event.altKey) return
      if (modalOpen || isTypingTarget(event.target)) return
      event.preventDefault()
      openNew()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [modalOpen, openNew])

  const patchTask = useCallback(
    (task: Task, patch: UpdateTaskInput) => updateTask.mutate({ id: task.id, patch }),
    [updateTask],
  )

  const openTask = useCallback((task: Task) => setModal({ kind: 'edit', taskId: task.id }), [])

  function handleDragEnd({ active, over }: DragEndEvent) {
    setDraggingId(null)
    const task = tasksData?.find((t) => t.id === active.id)
    const laneUserId = over?.data.current?.userId as string | undefined
    if (!task || !laneUserId || laneUserId === task.assignee.id) return
    updateTask.mutate(
      { id: task.id, patch: { assignee: laneUserId } },
      { onSuccess: () => toast.show(fa.toast.reassigned, 'success') },
    )
  }

  const announcements = useMemo<Announcements>(() => {
    const titleOf = (id: unknown) => tasksData?.find((t) => t.id === id)?.title ?? ''
    const laneName = (overId: unknown) => usersData?.find((u) => laneDropId(u.id) === overId)?.displayName ?? ''
    return {
      onDragStart: ({ active }) => fa.board.dnd.pickedUp(titleOf(active.id)),
      onDragOver: ({ active, over }) => (over ? fa.board.dnd.over(titleOf(active.id), laneName(over.id)) : undefined),
      onDragEnd: ({ active, over }) => {
        const moved = over && tasksData?.find((t) => t.id === active.id)?.assignee.id !== over.data.current?.userId
        return moved ? fa.board.dnd.dropped(titleOf(active.id), laneName(over.id)) : fa.board.dnd.droppedBack(titleOf(active.id))
      },
      onDragCancel: ({ active }) => fa.board.dnd.cancelled(titleOf(active.id)),
    }
  }, [tasksData, usersData])

  const ready = meData && usersData && tasksData
  const failure = [me, users, tasks].find((query) => query.isError && !query.data)
  const draggedTask = draggingId ? tasksData?.find((t) => t.id === draggingId) : undefined

  function handleCreate(input: CreateTaskInput) {
    createTask.mutate(input, { onSuccess: () => toast.show(fa.toast.created, 'success') })
  }

  function handleUpdate(task: Task, patch: UpdateTaskInput) {
    updateTask.mutate({ id: task.id, patch }, { onSuccess: () => toast.show(fa.toast.updated, 'success') })
  }

  function handleDelete(task: Task) {
    deleteTask.mutate(task.id, { onSuccess: () => toast.show(fa.toast.deleted, 'success') })
  }

  return (
    <>
      <div inert={modalOpen} className="mx-auto flex h-dvh w-full max-w-[1480px] flex-col gap-4 px-4 pb-4 lg:px-6">
        <a
          href="#board"
          className="sr-only rounded-full bg-accent px-5 py-2.5 font-medium text-on-accent focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50"
        >
          {fa.a11y.skipToContent}
        </a>

        {meData ? (
          <TopBar me={meData} filter={filter} onFilter={setFilter} onNewTask={() => openNew()} />
        ) : (
          <header className="mt-4 flex h-16 shrink-0 items-center justify-between rounded-full bg-canvas/70 ps-6 pe-2.5 shadow-bar ring-1 ring-line">
            <h1 className="text-[1.0625rem] font-semibold tracking-tight">{fa.app.name}</h1>
            <Skeleton className="h-11 w-40 rounded-full" />
          </header>
        )}

        <main id="board" aria-label={fa.board.title} className="min-h-0 flex-1">
          {ready ? (
            <DndContext
              id="board-dnd"
              sensors={sensors}
              collisionDetection={detectLane}
              accessibility={{ announcements, screenReaderInstructions: { draggable: fa.card.dragHint } }}
              onDragStart={({ active }) => setDraggingId(String(active.id))}
              onDragEnd={handleDragEnd}
              onDragCancel={() => setDraggingId(null)}
            >
              <motion.div
                variants={staggerParent}
                initial={reducedMotion ? false : 'hidden'}
                animate="show"
                className="scrollbar-thin-dark max-lg:scrollbar-hidden flex h-full snap-x snap-mandatory gap-4 overflow-x-auto lg:snap-none"
              >
                {orderLanes(usersData, meData.id).map((user) => {
                  const { open, done } = laneTasks(tasksData, user.id, filter, meData.id)
                  return (
                    <Lane
                      key={user.id}
                      user={user}
                      isMe={user.id === meData.id}
                      open={open}
                      done={done}
                      openTotal={openCount(tasksData, user.id)}
                      filtered={filter !== 'all'}
                      highlighted={highlighted}
                      onAdd={openNew}
                      onOpen={openTask}
                      onPatch={patchTask}
                    />
                  )
                })}
              </motion.div>
              {isClient &&
                createPortal(
                  // why: portaled to <body> because a lane's entrance filter would otherwise become the overlay's positioning parent.
                  <DragOverlay dropAnimation={reducedMotion ? null : undefined}>
                    {draggedTask && <TaskCardOverlay task={draggedTask} />}
                  </DragOverlay>,
                  document.body,
                )}
            </DndContext>
          ) : failure ? (
            <BoardError
              error={failure.error}
              onRetry={() => {
                void me.refetch()
                void users.refetch()
                void tasks.refetch()
              }}
            />
          ) : (
            <BoardSkeleton />
          )}
        </main>

        <p role="status" aria-live="polite" className="sr-only">
          {highlighted.size > 0 ? fa.board.updatedByOther : ''}
        </p>
      </div>

      <AnimatePresence>
        {target && usersData && (
          <TaskModal
            key={target.kind === 'edit' ? target.task.id : `new-${target.assigneeId}`}
            target={target}
            users={usersData}
            onClose={() => setModal(null)}
            onCreate={handleCreate}
            onUpdate={handleUpdate}
            onDelete={handleDelete}
          />
        )}
      </AnimatePresence>
    </>
  )
}
