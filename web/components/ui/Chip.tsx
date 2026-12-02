import type { ComponentProps, ReactNode } from 'react'

// Small label with a hairline ring. Tones follow DESIGN.md: neutral by default, accent for "live", alarm or caution only for meaning.
const TONE = {
  neutral: 'bg-ink/[0.06] text-fg-muted ring-line-soft',
  danger: 'bg-danger/10 text-danger ring-danger/30',
  warning: 'bg-transparent text-warn ring-warn/30',
} as const

type Props = ComponentProps<'span'> & {
  tone?: keyof typeof TONE
  icon?: ReactNode
}

export function Chip({ tone = 'neutral', icon, className = '', children, ...rest }: Props) {
  return (
    <span className={`inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[0.8125rem] font-medium ring-1 ${TONE[tone]} ${className}`} {...rest}>
      {icon}
      {children}
    </span>
  )
}
