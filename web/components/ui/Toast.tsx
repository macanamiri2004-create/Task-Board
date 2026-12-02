'use client'

import { CheckCircle, WarningCircle, X } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { fa } from '@/lib/fa'
import { snap } from '@/lib/motion'

type ToastKind = 'error' | 'success'
type ToastItem = { id: number; kind: ToastKind; message: string }
type ToastApi = { show: (message: string, kind?: ToastKind) => void }

const TOAST_MS = 5000
const MAX_TOASTS = 4

const ToastContext = createContext<ToastApi | null>(null)

export function useToast(): ToastApi {
  const api = useContext(ToastContext)
  if (!api) throw new Error('useToast must be used inside <ToastProvider>')
  return api
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(0)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((t) => t.id !== id))
  }, [])

  const show = useCallback(
    (message: string, kind: ToastKind = 'error') => {
      const id = nextId.current++
      setToasts((current) => [...current.slice(-(MAX_TOASTS - 1)), { id, kind, message }])
      setTimeout(() => dismiss(id), TOAST_MS)
    },
    [dismiss],
  )

  const api = useMemo(() => ({ show }), [show])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-100 flex flex-col items-center gap-2 px-4">
        <AnimatePresence initial={false}>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              layout
              role={toast.kind === 'error' ? 'alert' : 'status'}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96, filter: 'blur(6px)' }}
              transition={snap}
              className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-card bg-pop px-4 py-3 text-sm text-fg shadow-pop ring-1 ring-line"
            >
              {toast.kind === 'error' ? (
                <WarningCircle aria-hidden className="size-5 shrink-0 text-danger" />
              ) : (
                <CheckCircle aria-hidden className="size-5 shrink-0 text-accent-ink" />
              )}
              <span className="flex-1">{toast.message}</span>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label={fa.toast.dismiss}
                className="relative grid size-8 place-items-center rounded-full before:absolute before:-inset-1.5 before:content-[''] text-fg-muted transition-colors duration-500 ease-soft hover:bg-ink/10 hover:text-fg"
              >
                <X aria-hidden className="size-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}
