'use client'

import { CaretDown, Check } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type SyntheticEvent } from 'react'
import { createPortal } from 'react-dom'
import { STATUS_ICON, statusClasses } from '@/components/ui/status'
import { STATUS_STYLE } from '@/lib/semantic'
import { fa } from '@/lib/fa'
import { snap } from '@/lib/motion'
import { STATUSES, type Status } from '@/lib/types'
import { useDismiss } from '@/lib/useDismiss'

const MENU_WIDTH = 188
const MENU_HEIGHT = 4 * 44 + 3 * 4 + 12
const EDGE = 8

type Position = { left: number; top?: number; bottom?: number }

// why: stops presses and keys inside the menu (rendered in a portal, but React still bubbles through the card)
// from opening the task or starting a drag.
const contain = (event: SyntheticEvent) => event.stopPropagation()

// Status chip that opens a menu. The menu is portaled to <body> with fixed positioning because the lane
// scroller would clip it.
export function StatusMenu({ status, onChange }: { status: Status; onChange: (status: Status) => void }) {
  const [position, setPosition] = useState<Position | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const open = position !== null
  const inside = useMemo(() => [triggerRef, menuRef], [])
  const close = useCallback(() => setPosition(null), [])
  useDismiss(open, close, inside)

  // why: focus lands on the current status so ArrowUp/Down and Enter work from there.
  useEffect(() => {
    if (open) menuRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()
  }, [open])

  function toggle(event: SyntheticEvent) {
    event.stopPropagation()
    const trigger = triggerRef.current
    if (!trigger || open) return close()
    const rect = trigger.getBoundingClientRect()
    const left = Math.max(EDGE, Math.min(rect.left, window.innerWidth - MENU_WIDTH - EDGE))
    const fitsBelow = rect.bottom + 6 + MENU_HEIGHT < window.innerHeight
    setPosition(fitsBelow ? { left, top: rect.bottom + 6 } : { left, bottom: window.innerHeight - rect.top + 6 })
  }

  function choose(next: Status) {
    close()
    triggerRef.current?.focus()
    if (next !== status) onChange(next)
  }

  function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    event.stopPropagation()
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])]
    const index = items.indexOf(document.activeElement as HTMLElement)
    const move = (to: number) => {
      event.preventDefault()
      items[(to + items.length) % items.length]?.focus()
    }
    if (event.key === 'ArrowDown') move(index + 1)
    else if (event.key === 'ArrowUp') move(index - 1)
    else if (event.key === 'Home') move(0)
    else if (event.key === 'End') move(items.length - 1)
    else if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') event.preventDefault()
      close()
      triggerRef.current?.focus()
    }
  }

  const Icon = STATUS_ICON[status]

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`${fa.card.changeStatus}: ${fa.status[status]}`}
        onClick={toggle}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') event.stopPropagation()
        }}
        className={`relative inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.8125rem] font-medium ring-1 transition-[background-color,transform] duration-500 ease-soft before:absolute before:-inset-x-1 before:-inset-y-2 before:content-[''] hover:bg-ink/10 active:scale-[0.97] ${statusClasses(status)}`}
      >
        <Icon aria-hidden className="size-4" />
        {fa.status[status]}
        <CaretDown aria-hidden className={`size-3 transition-transform duration-500 ease-soft ${open ? 'rotate-180' : ''}`} />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {position && (
              <motion.div
                ref={menuRef}
                id={menuId}
                role="menu"
                aria-label={fa.card.changeStatus}
                style={{ left: position.left, top: position.top, bottom: position.bottom, width: MENU_WIDTH }}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={snap}
                onClick={contain}
                onPointerDown={contain}
                onMouseDown={contain}
                onTouchStart={contain}
                onKeyDown={onMenuKeyDown}
                className="fixed z-60 flex flex-col gap-1 rounded-card bg-pop p-1.5 shadow-pop ring-1 ring-line"
              >
                {STATUSES.map((option) => {
                  const OptionIcon = STATUS_ICON[option]
                  const selected = option === status
                  return (
                    <button
                      key={option}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      onClick={() => choose(option)}
                      className={`flex h-11 items-center gap-2.5 rounded-field px-3 text-start text-sm transition-colors duration-300 ease-soft hover:bg-ink/10 focus-visible:bg-ink/10 ${selected ? 'bg-ink/[0.06]' : ''}`}
                    >
                      <OptionIcon aria-hidden className={`size-[1.125rem] ${STATUS_STYLE[option].text}`} />
                      <span className="flex-1">{fa.status[option]}</span>
                      {selected && <Check aria-hidden className="size-4 text-accent-ink" />}
                    </button>
                  )
                })}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  )
}
