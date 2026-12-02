'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { api } from './api'
import { trackPolledTasks } from './highlight'
import { endSession } from './session'
import type { LoginInput, Task, TaskDetail, User } from './types'

export const queryKeys = {
  me: ['me'] as const,
  users: ['users'] as const,
  tasks: ['tasks'] as const,
  task: (id: string, rev: number) => ['task', id, rev] as const,
}

export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: async () => (await api.get<{ user: User }>('/auth/me')).user,
    staleTime: 5 * 60_000,
  })
}

export function useUsers() {
  return useQuery({
    queryKey: queryKeys.users,
    queryFn: async () => (await api.get<{ users: User[] }>('/users')).users,
    staleTime: 5 * 60_000,
  })
}

// Polling per spec s7. The ETag makes idle polls a 304 (see `cache: 'no-cache'` in api.ts).
export function useTasks() {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: queryKeys.tasks,
    queryFn: async () => {
      const { tasks } = await api.get<{ tasks: Task[] }>('/tasks')
      trackPolledTasks(tasks)
      return tasks
    },
    // why: a poll that lands mid-mutation would overwrite the optimistic state with stale data.
    refetchInterval: () => (queryClient.isMutating() > 0 ? false : 5000),
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  })
}

// Keyed by rev: when anyone changes the task the timeline refetches; the old one stays visible meanwhile.
export function useTaskDetail(id: string, rev: number) {
  return useQuery({
    queryKey: queryKeys.task(id, rev),
    queryFn: async () => (await api.get<{ task: TaskDetail }>(`/tasks/${id}`)).task,
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey[1] === id ? previous : undefined),
  })
}

export function useLogin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: LoginInput) => api.post<{ user: User }>('/auth/login', input),
    onSuccess: ({ user }) => {
      queryClient.setQueryData(queryKeys.me, user)
    },
  })
}

export function useChangePassword() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { currentPassword: string; newPassword: string }) => api.post<{ user: User }>('/auth/password', input),
    // why: the API signs out every other session and answers with a fresh cookie for this one
    onSuccess: ({ user }) => {
      queryClient.setQueryData(queryKeys.me, user)
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  const router = useRouter()
  return useMutation({
    mutationFn: () => api.post<void>('/auth/logout'),
    // why: leave even if the call failed; an expired session answers 401 and the cookie is useless anyway.
    onSettled: () => endSession(queryClient, router.replace),
  })
}
