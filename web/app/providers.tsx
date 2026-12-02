'use client'

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { IconContext } from '@phosphor-icons/react'
import { MotionConfig } from 'motion/react'
import { useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { ToastProvider } from '@/components/ui/Toast'
import { ApiClientError, isSessionExpired } from '@/lib/api'
import { endSession } from '@/lib/session'

function isClientError(error: unknown): boolean {
  return error instanceof ApiClientError && error.status >= 400 && error.status < 500
}

export function Providers({ children }: { children: ReactNode }) {
  const router = useRouter()

  const [queryClient] = useState(() => {
    // why: any expired session, from any query or mutation, ends the same way.
    const onError = (error: unknown) => {
      if (isSessionExpired(error)) endSession(client, router.replace)
    }
    const client: QueryClient = new QueryClient({
      queryCache: new QueryCache({ onError }),
      mutationCache: new MutationCache({ onError }),
      defaultOptions: {
        // why: retrying a 4xx cannot succeed (and would hammer the login rate limit).
        queries: { retry: (count, error) => !isClientError(error) && count < 2 },
        mutations: { retry: false },
      },
    })
    return client
  })

  return (
    // why: reducedMotion="user" drops transform/layout animation under prefers-reduced-motion but keeps opacity feedback.
    <MotionConfig reducedMotion="user">
      <IconContext.Provider value={{ weight: 'light' }}>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>{children}</ToastProvider>
        </QueryClientProvider>
      </IconContext.Provider>
    </MotionConfig>
  )
}
