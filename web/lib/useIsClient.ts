'use client'

import { useSyncExternalStore } from 'react'

const subscribe = () => () => undefined

// false during server render and hydration, true afterwards. For things that need `document` (portals).
export function useIsClient(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false)
}
