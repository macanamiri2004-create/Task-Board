'use client'

import { CaretDown, Key, SignOut } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { PersonName } from '@/components/ui/PersonName'
import { fa } from '@/lib/fa'
import { useLogout } from '@/lib/hooks'
import { snap } from '@/lib/motion'
import type { User } from '@/lib/types'
import { useDismiss } from '@/lib/useDismiss'
import { ChangePasswordForm } from './ChangePasswordForm'

export function UserMenu({ user }: { user: User }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const logout = useLogout()
  const inside = useMemo(() => [rootRef], [])
  const [changing, setChanging] = useState(false)
  const close = useCallback(() => {
    setOpen(false)
    setChanging(false)
  }, [])
  useDismiss(open, close, inside)

  return (
    <div
      ref={rootRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          close()
          triggerRef.current?.focus()
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={`${fa.a11y.userMenu}: ${user.displayName}`}
        onClick={() => setOpen((value) => !value)}
        className="flex h-11 items-center gap-2 rounded-full bg-ink/[0.06] ps-1.5 pe-3 text-sm font-medium shadow-raised ring-1 ring-line transition-[background-color,transform] duration-500 ease-soft hover:bg-ink/[0.1] active:scale-[0.98] max-sm:pe-2.5"
      >
        <Avatar name={user.displayName} mine size="sm" />
        <PersonName name={user.displayName} className="max-sm:hidden" />
        <CaretDown aria-hidden className={`size-4 text-fg-muted transition-transform duration-500 ease-soft ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={snap}
            className="absolute end-0 top-full z-40 mt-3 flex w-72 flex-col gap-3 rounded-card bg-pop p-3 shadow-pop ring-1 ring-line"
          >
            <div className="flex items-center gap-3">
              <Avatar name={user.displayName} mine />
              <PersonName name={user.displayName} className="font-semibold" />
            </div>
            {changing ? (
              <ChangePasswordForm onDone={close} />
            ) : (
              <Button onClick={() => setChanging(true)} className="w-full">
                <Key aria-hidden weight="light" className="size-4" />
                {fa.password.open}
              </Button>
            )}
            <Button onClick={() => logout.mutate()} loading={logout.isPending} className="w-full">
              <SignOut aria-hidden className="size-4 -scale-x-100" />
              {fa.common.logout}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
