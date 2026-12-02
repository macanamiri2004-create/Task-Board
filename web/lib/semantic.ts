import type { Priority, Status } from './types'

// why: Tailwind only emits classes it can read as complete literal strings, so every value is spelled out.
// Meaning is carried by icon + label first; colour is a quiet second channel (alarm red only for urgent,
// then a neutral-to-accent ramp). The user's `color` enum from the API drives nothing visual.
export type ToneStyle = { text: string; bg: string; ring: string }

export const PRIORITY_STYLE: Record<Priority, ToneStyle> = {
  urgent: { text: 'text-danger', bg: 'bg-danger/10', ring: 'ring-danger/30' },
  high: { text: 'text-accent-ink', bg: 'bg-accent-ink/10', ring: 'ring-accent-ink/25' },
  medium: { text: 'text-fg', bg: 'bg-ink/[0.06]', ring: 'ring-line' },
  low: { text: 'text-fg-muted', bg: 'bg-transparent', ring: 'ring-line-soft' },
}

export const STATUS_STYLE: Record<Status, ToneStyle> = {
  todo: { text: 'text-fg', bg: 'bg-ink/[0.06]', ring: 'ring-line' },
  doing: { text: 'text-accent-ink', bg: 'bg-accent-ink/10', ring: 'ring-accent-ink/25' },
  blocked: { text: 'text-warn', bg: 'bg-transparent', ring: 'ring-warn/30' },
  done: { text: 'text-accent-ink', bg: 'bg-transparent', ring: 'ring-accent-ink/20' },
}

export const toneClasses = (style: ToneStyle) => `${style.text} ${style.bg} ${style.ring}`
