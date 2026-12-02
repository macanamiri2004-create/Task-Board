'use client'

import { Trash, X } from '@phosphor-icons/react'
import { motion, useIsPresent } from 'motion/react'
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Bezel } from '@/components/ui/Bezel'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { PersonName } from '@/components/ui/PersonName'
import { PRIORITY_ICON } from '@/components/ui/PriorityPill'
import { STATUS_ICON, statusClasses } from '@/components/ui/status'
import { diffTask, type TaskDraft } from '@/lib/board'
import { formatJalali } from '@/lib/date'
import { fa } from '@/lib/fa'
import { spring } from '@/lib/motion'
import { PRIORITY_STYLE, toneClasses } from '@/lib/semantic'
import { PRIORITIES, STATUSES, type CreateTaskInput, type Priority, type Status, type Task, type UpdateTaskInput, type User } from '@/lib/types'
import { ActivityTimeline } from './ActivityTimeline'
import { DueDateField } from './DueDateField'
import { OptionGroup, type Option } from './OptionGroup'

export const TITLE_MAX = 140
export const DESCRIPTION_MAX = 2000

export type ModalTarget = { kind: 'create'; assigneeId: string } | { kind: 'edit'; task: Task }

type Props = {
  target: ModalTarget
  users: readonly User[]
  onClose: () => void
  onCreate: (input: CreateTaskInput) => void
  onUpdate: (task: Task, patch: UpdateTaskInput) => void
  onDelete: (task: Task) => void
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

const PRIORITY_OPTIONS: readonly Option<Priority>[] = PRIORITIES.map((value) => ({
  value,
  label: fa.priority[value],
  icon: PRIORITY_ICON[value],
  active: toneClasses(PRIORITY_STYLE[value]),
}))

const STATUS_OPTIONS: readonly Option<Status>[] = STATUSES.map((value) => ({
  value,
  label: fa.status[value],
  icon: STATUS_ICON[value],
  active: statusClasses(value),
}))

function initialDraft(target: ModalTarget): TaskDraft {
  if (target.kind === 'create') {
    return { title: '', description: '', assignee: target.assigneeId, priority: 'medium', status: 'todo', dueDate: null }
  }
  const { task } = target
  return {
    title: task.title,
    description: task.description ?? '',
    assignee: task.assignee.id,
    priority: task.priority,
    status: task.status,
    dueDate: task.dueDate ?? null,
  }
}

// Groups without a single control (the pill rows) carry their own aria-label, so their visible label is decorative.
function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      {htmlFor ? (
        <label htmlFor={htmlFor} className="text-sm font-medium text-fg-muted">
          {label}
        </label>
      ) : (
        <span aria-hidden className="text-sm font-medium text-fg-muted">
          {label}
        </span>
      )}
      {children}
    </div>
  )
}

export function TaskModal({ target, users, onClose, onCreate, onUpdate, onDelete }: Props) {
  const [draft, setDraft] = useState(() => initialDraft(target))
  const [titleMissing, setTitleMissing] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const ids = { heading: useId(), title: useId(), titleError: useId(), description: useId(), assignee: useId(), due: useId() }
  const task = target.kind === 'edit' ? target.task : null
  // why: the diff is taken against the task as it was when the dialog opened, so a poll that brings someone
  // else's change in the meantime is not silently reverted by this save.
  const [base] = useState(task)

  // why: the opener is read during render, because the commit that mounts this dialog also makes the board inert,
  // and the browser drops focus from an element the moment it becomes inert.
  const [opener] = useState(() => document.activeElement)

  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  const isPresent = useIsPresent()
  useEffect(() => {
    if (!isPresent && opener instanceof HTMLElement) opener.focus()
  }, [isPresent, opener])

  function setField<K extends keyof TaskDraft>(key: K, value: TaskDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
      return
    }
    if (event.key !== 'Tab') return
    const focusable = [...(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].filter((el) => el.offsetParent !== null)
    const first = focusable[0]
    const last = focusable.at(-1)
    if (!first || !last) return
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    const title = draft.title.trim()
    if (!title) {
      setTitleMissing(true)
      titleRef.current?.focus()
      return
    }
    const description = draft.description.trim()
    if (base) {
      const patch = diffTask(base, { ...draft, title, description })
      if (Object.keys(patch).length > 0) onUpdate(base, patch)
    } else {
      onCreate({
        title,
        assignee: draft.assignee,
        priority: draft.priority,
        status: draft.status,
        ...(description && { description }),
        ...(draft.dueDate && { dueDate: draft.dueDate }),
      })
    }
    onClose()
  }

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center bg-scrim p-0 backdrop-blur-sm sm:items-center sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.18 } }}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={ids.heading}
        onKeyDown={onKeyDown}
        initial={{ opacity: 0, y: 24, scale: 0.97, filter: 'blur(10px)' }}
        animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
        exit={{ opacity: 0, y: 12, scale: 0.98, transition: { duration: 0.18 } }}
        transition={spring}
        className="flex max-h-[92dvh] w-full max-w-xl"
      >
        <Bezel className="flex min-h-0 w-full shadow-dialog max-sm:rounded-b-none max-sm:pb-0" coreClassName="flex min-h-0 w-full flex-col max-sm:rounded-b-none">
          <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
            <header className="flex shrink-0 items-center justify-between gap-4 px-6 pt-5 pb-3">
              <h2 id={ids.heading} className="text-lg font-semibold">
                {task ? fa.task.edit : fa.task.new}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label={fa.common.close}
                className="grid size-11 place-items-center rounded-full text-fg-muted transition-colors duration-500 ease-soft hover:bg-ink/10 hover:text-fg"
              >
                <X aria-hidden className="size-5" />
              </button>
            </header>

            <div className="scrollbar-thin-dark flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-3">
              <Field label={fa.task.title} htmlFor={ids.title}>
                <Input
                  ref={titleRef}
                  id={ids.title}
                  dir="auto"
                  value={draft.title}
                  maxLength={TITLE_MAX}
                  placeholder={fa.task.titlePlaceholder}
                  aria-invalid={titleMissing && !draft.title.trim()}
                  aria-describedby={titleMissing && !draft.title.trim() ? ids.titleError : undefined}
                  onChange={(event) => setField('title', event.target.value)}
                />
                {titleMissing && !draft.title.trim() && (
                  <p id={ids.titleError} role="alert" className="text-sm text-danger">
                    {fa.task.titleRequired}
                  </p>
                )}
              </Field>

              <Field label={fa.task.description} htmlFor={ids.description}>
                <Textarea
                  id={ids.description}
                  dir="auto"
                  rows={3}
                  value={draft.description}
                  maxLength={DESCRIPTION_MAX}
                  placeholder={fa.task.descriptionPlaceholder}
                  onChange={(event) => setField('description', event.target.value)}
                />
              </Field>

              <div className="grid gap-6 sm:grid-cols-2">
                <Field label={fa.task.assignee} htmlFor={ids.assignee}>
                  <Select id={ids.assignee} value={draft.assignee} onChange={(event) => setField('assignee', event.target.value)}>
                    {users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.displayName}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={fa.task.dueDate} htmlFor={ids.due}>
                  <DueDateField id={ids.due} value={draft.dueDate} onChange={(iso) => setField('dueDate', iso)} />
                </Field>
              </div>

              <Field label={fa.task.priority}>
                <OptionGroup label={fa.task.priority} value={draft.priority} options={PRIORITY_OPTIONS} onChange={(value) => setField('priority', value)} />
              </Field>

              <Field label={fa.task.status}>
                <OptionGroup label={fa.task.status} value={draft.status} options={STATUS_OPTIONS} onChange={(value) => setField('status', value)} />
              </Field>

              {task && (
                <section aria-label={fa.task.activity} className="flex flex-col gap-4 border-t border-line-soft pt-6">
                  <h3 className="text-sm font-medium">{fa.task.activity}</h3>
                  <p className="flex flex-wrap gap-x-5 gap-y-1 text-[0.8125rem] text-fg-muted">
                    <span>
                      {fa.task.creator}: <PersonName name={task.creator.displayName} className="font-medium text-fg" />
                    </span>
                    <span>
                      {fa.task.createdAt}: {formatJalali(task.createdAt)}
                    </span>
                  </p>
                  <ActivityTimeline taskId={task.id} rev={task.rev} />
                </section>
              )}
            </div>

            <footer className="flex shrink-0 flex-col gap-3 border-t border-line-soft px-6 py-4">
              {confirmingDelete && task && (
                <div role="alert" className="flex flex-col gap-3 rounded-card bg-danger/[0.07] p-4 ring-1 ring-danger/25">
                  <p className="text-sm">
                    <strong>{fa.task.deleteTitle}</strong>: {fa.task.deleteBody}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="danger"
                      onClick={() => {
                        onDelete(task)
                        onClose()
                      }}
                    >
                      <Trash aria-hidden className="size-4" />
                      {fa.task.deleteConfirm}
                    </Button>
                    <Button autoFocus onClick={() => setConfirmingDelete(false)}>
                      {fa.common.cancel}
                    </Button>
                  </div>
                </div>
              )}
              <div className="flex items-center gap-2">
                {task && !confirmingDelete && (
                  <Button variant="danger" onClick={() => setConfirmingDelete(true)}>
                    <Trash aria-hidden className="size-4" />
                    {fa.common.delete}
                  </Button>
                )}
                <span className="ms-auto flex gap-2">
                  <Button onClick={onClose}>{fa.common.cancel}</Button>
                  <Button type="submit" variant="primary" className="min-w-24">
                    {fa.common.save}
                  </Button>
                </span>
              </div>
            </footer>
          </form>
        </Bezel>
      </motion.div>
    </motion.div>
  )
}
