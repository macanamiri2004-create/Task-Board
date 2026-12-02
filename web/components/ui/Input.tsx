import { CaretDown } from '@phosphor-icons/react'
import type { ComponentProps } from 'react'

// Recessed field. Pair with a <label htmlFor>; pass aria-invalid / aria-describedby for errors.
const FIELD =
  'w-full rounded-field bg-field px-4 py-2.5 text-start text-[0.9375rem] text-fg shadow-field ring-1 ring-edge transition-[background-color,box-shadow] duration-500 ease-soft placeholder:text-fg-muted hover:bg-field-hover aria-[invalid=true]:ring-danger/60'

export function Input({ className = '', ...rest }: ComponentProps<'input'>) {
  return <input className={`${FIELD} h-11 ${className}`} {...rest} />
}

export function Textarea({ className = '', ...rest }: ComponentProps<'textarea'>) {
  return <textarea className={`${FIELD} resize-none leading-7 ${className}`} {...rest} />
}

// A real <select> (keyboard and screen-reader friendly), restyled to match the other fields.
export function Select({ className = '', children, ...rest }: ComponentProps<'select'>) {
  return (
    <div className="relative">
      <select className={`${FIELD} h-11 cursor-pointer appearance-none pe-10 ${className}`} {...rest}>
        {children}
      </select>
      <CaretDown aria-hidden className="pointer-events-none absolute end-4 top-1/2 size-4 -translate-y-1/2 text-fg-muted" />
    </div>
  )
}
