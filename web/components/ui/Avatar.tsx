const SIZE = {
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-11 text-base',
} as const

// "MR T" -> "T": the last word is the person's letter.
function initialOf(displayName: string): string {
  const last = displayName.trim().split(/\s+/).at(-1) ?? ''
  return last.charAt(0).toUpperCase()
}

// Decorative: the person's name is always rendered next to it. Neutral monogram; the signed-in person gets the accent.
export function Avatar({ name, mine = false, size = 'md', className = '' }: { name: string; mine?: boolean; size?: keyof typeof SIZE; className?: string }) {
  return (
    <span
      aria-hidden
      dir="ltr"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold shadow-raised ring-1 ${SIZE[size]} ${
        mine ? 'bg-accent-ink/10 text-accent-ink ring-accent-ink/30' : 'bg-ink/[0.06] text-fg ring-line'
      } ${className}`}
    >
      {initialOf(name)}
    </span>
  )
}
