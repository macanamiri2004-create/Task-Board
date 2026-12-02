'use client'

import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { useToast } from '@/components/ui/Toast'
import { api, ApiClientError, isSessionExpired } from './api'
import { applyPatch, buildOptimisticTask, TEMP_ID_PREFIX } from './board'
import { fa } from './fa'
import { markOwnChange } from './highlight'
import { queryKeys } from './hooks'
import type { CreateTaskInput, Task, TaskDetail, UpdateTaskInput, User, UserLite } from './types'

type Context = { previous: Task[] | undefined; tempId?: string }

// Snapshot, then write the optimistic state. Cancelling in-flight polls stops them overwriting it.
async function applyOptimistic(client: QueryClient, update: (tasks: Task[]) => Task[]): Promise<Context> {
  await client.cancelQueries({ queryKey: queryKeys.tasks })
  const previous = client.getQueryData<Task[]>(queryKeys.tasks)
  client.setQueryData<Task[]>(queryKeys.tasks, (current) => (current ? update(current) : current))
  return { previous }
}

function rollback(client: QueryClient, context: Context | undefined) {
  if (context?.previous) client.setQueryData(queryKeys.tasks, context.previous)
}

function lite(user: User): UserLite {
  return { id: user.id, displayName: user.displayName, color: user.color }
}

function failureMessage(error: unknown, fallback: string): string | null {
  // why: an expired session already redirects to /login; a toast on top of that is noise.
  if (isSessionExpired(error)) return null
  if (error instanceof ApiClientError) {
    if (error.code === 'CONFLICT') return fa.toast.conflict
    if (error.code === 'NOT_FOUND') return fa.toast.notFound
  }
  return fallback
}

export function useCreateTask() {
  const client = useQueryClient()
  const toast = useToast()
  const counter = useRef(0)

  return useMutation({
    mutationFn: (input: CreateTaskInput) => api.post<{ task: TaskDetail }>('/tasks', input),
    onMutate: async (input) => {
      const me = client.getQueryData<User>(queryKeys.me)
      const assignee = client.getQueryData<User[]>(queryKeys.users)?.find((u) => u.id === input.assignee)
      const tempId = `${TEMP_ID_PREFIX}${counter.current++}`
      if (!me || !assignee) return { previous: undefined, tempId }
      const optimistic = buildOptimisticTask(input, tempId, lite(me), lite(assignee))
      const context = await applyOptimistic(client, (tasks) => [...tasks, optimistic])
      return { ...context, tempId }
    },
    onSuccess: ({ task }, _input, context) => {
      markOwnChange(task)
      client.setQueryData<Task[]>(queryKeys.tasks, (tasks) => tasks?.map((t) => (t.id === context?.tempId ? task : t)))
    },
    onError: (error, _input, context) => {
      rollback(client, context)
      const message = failureMessage(error, fa.toast.createFailed)
      if (message) toast.show(message)
    },
    onSettled: () => client.invalidateQueries({ queryKey: queryKeys.tasks }),
  })
}

export function useUpdateTask() {
  const client = useQueryClient()
  const toast = useToast()

  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: UpdateTaskInput }) =>
      api.patch<{ task: TaskDetail }>(`/tasks/${id}`, patch),
    onMutate: ({ id, patch }) => {
      const users = client.getQueryData<User[]>(queryKeys.users) ?? []
      return applyOptimistic(client, (tasks) => tasks.map((t) => (t.id === id ? applyPatch(t, patch, users) : t)))
    },
    onSuccess: ({ task }) => {
      markOwnChange(task)
      client.setQueryData<Task[]>(queryKeys.tasks, (tasks) => tasks?.map((t) => (t.id === task.id ? task : t)))
    },
    onError: (error, { patch }, context) => {
      rollback(client, context)
      const reassignOnly = Object.keys(patch).length === 1 && 'assignee' in patch
      const message = failureMessage(error, reassignOnly ? fa.toast.moveFailed : fa.toast.saveFailed)
      if (message) toast.show(message)
    },
    onSettled: () => client.invalidateQueries({ queryKey: queryKeys.tasks }),
  })
}

export function useDeleteTask() {
  const client = useQueryClient()
  const toast = useToast()

  return useMutation({
    mutationFn: (id: string) => api.delete(`/tasks/${id}`),
    onMutate: (id) => applyOptimistic(client, (tasks) => tasks.filter((t) => t.id !== id)),
    onError: (error, _id, context) => {
      rollback(client, context)
      const message = failureMessage(error, fa.toast.deleteFailed)
      if (message) toast.show(message)
    },
    onSettled: () => client.invalidateQueries({ queryKey: queryKeys.tasks }),
  })
}
