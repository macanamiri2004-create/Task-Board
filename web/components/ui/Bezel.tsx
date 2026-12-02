import type { ComponentProps } from 'react'

// Double-Bezel: an outer shell (the tray) holding an inner core (the plate). The core radius is the shell
// radius minus the shell padding, so the two curves stay concentric. No blur: bezels hold scrolling content.
type Props = ComponentProps<'div'> & {
  // inner core classes (layout, padding)
  coreClassName?: string
  // paints the shell ring in the accent, e.g. while a card hovers over a drop target
  active?: boolean
}

export function Bezel({ coreClassName = '', active = false, className = '', children, ...rest }: Props) {
  return (
    <div
      className={`rounded-shell bg-shell p-1.5 ring-1 transition-shadow duration-500 ease-soft ${active ? 'ring-accent-ink/60' : 'ring-line'} ${className}`}
      {...rest}
    >
      <div className={`h-full rounded-core bg-core shadow-core ${coreClassName}`}>{children}</div>
    </div>
  )
}
