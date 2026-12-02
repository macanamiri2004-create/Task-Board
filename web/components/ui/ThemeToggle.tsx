'use client'

import { Moon, Sun } from '@phosphor-icons/react'
import { useSyncExternalStore } from 'react'
import { fa } from '@/lib/fa'
import { applyTheme, type Theme } from '@/lib/theme'

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => observer.disconnect()
}

const readTheme = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')
const serverTheme = (): Theme => 'dark'

// The icon shows where a click goes: the sun while dark, the moon while light.
export function ThemeToggle({ className = '' }: { className?: string }) {
  const theme = useSyncExternalStore(subscribe, readTheme, serverTheme)
  const label = theme === 'dark' ? fa.theme.toLight : fa.theme.toDark
  const Icon = theme === 'dark' ? Sun : Moon
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => applyTheme(theme === 'dark' ? 'light' : 'dark')}
      className={`grid size-11 shrink-0 place-items-center rounded-full bg-ink/[0.06] text-fg shadow-raised ring-1 ring-line transition-[background-color,transform] duration-500 ease-soft hover:bg-ink/[0.1] active:scale-[0.94] ${className}`}
    >
      <Icon aria-hidden weight="light" className="size-5" />
    </button>
  )
}
