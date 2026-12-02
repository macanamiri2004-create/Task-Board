import { CircleNotch } from '@phosphor-icons/react'
import type { ComponentProps, ReactNode } from 'react'

const VARIANT = {
  primary: 'bg-accent text-on-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.35)] hover:bg-accent-strong',
  ghost: 'bg-ink/[0.06] text-fg shadow-raised ring-1 ring-line hover:bg-ink/[0.1]',
  danger: 'bg-danger/10 text-danger ring-1 ring-danger/30 hover:bg-danger/[0.16]',
} as const

const SIZE = {
  md: 'h-11 text-sm',
  sm: 'h-11 text-sm lg:h-9',
} as const

type Props = ComponentProps<'button'> & {
  variant?: keyof typeof VARIANT
  size?: keyof typeof SIZE
  loading?: boolean
  // Button-in-button: a trailing glyph in its own circle, flush with the inline end padding. It nudges on hover.
  trailingIcon?: ReactNode
}

export function Button({ variant = 'ghost', size = 'md', loading = false, trailingIcon, disabled, className = '', children, type = 'button', ...rest }: Props) {
  const nested = trailingIcon !== undefined
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`group inline-flex items-center gap-2 rounded-full font-medium whitespace-nowrap transition-[transform,background-color,color] duration-500 ease-soft active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${
        nested ? 'justify-between ps-5 pe-1.5' : 'justify-center px-5'
      } ${SIZE[size]} ${VARIANT[variant]} ${className}`}
      {...rest}
    >
      {loading && <CircleNotch aria-hidden className="size-4 motion-safe:animate-spin" />}
      {children}
      {nested && (
        <span
          aria-hidden
          className="grid size-8 place-items-center rounded-full bg-black/15 transition-transform duration-500 ease-soft group-hover:scale-105 group-hover:-translate-y-px rtl:group-hover:-translate-x-0.5"
        >
          {trailingIcon}
        </span>
      )}
    </button>
  )
}
