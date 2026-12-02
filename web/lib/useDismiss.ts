'use client'

import { useEffect, type RefObject } from 'react'

// Closes a popover on Escape or a press outside every given element.
// why: the pointer listener is on the capture phase because React's stopPropagation (used by cards to keep
// clicks from opening the modal) would otherwise hide the press from a document listener.
export function useDismiss(open: boolean, onClose: () => void, inside: readonly RefObject<HTMLElement | null>[]) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node
      if (!inside.some((ref) => ref.current?.contains(target))) onClose()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer, true)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer, true)
    }
  }, [open, onClose, inside])
}
