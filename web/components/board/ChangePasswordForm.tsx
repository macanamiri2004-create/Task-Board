'use client'

import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { errorMessage } from '@/lib/api'
import { fa } from '@/lib/fa'
import { useChangePassword } from '@/lib/hooks'

const MIN_LENGTH = 8

// Lives inside the user menu popover. The API checks the real rule (8 to 72 bytes); this only catches the obvious early.
export function ChangePasswordForm({ onDone }: { onDone: () => void }) {
  const change = useChangePassword()
  const toast = useToast()
  const errorId = useId()
  const [localError, setLocalError] = useState<string | null>(null)

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const currentPassword = String(form.get('current') ?? '')
    const newPassword = String(form.get('next') ?? '')
    if (newPassword.length < MIN_LENGTH) return setLocalError(fa.password.rule)
    if (newPassword !== String(form.get('confirm') ?? '')) return setLocalError(fa.password.mismatch)
    setLocalError(null)
    change.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          toast.show(fa.password.success, 'success')
          onDone()
        },
      },
    )
  }

  const error = localError ?? (change.isError ? errorMessage(change.error) : null)

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
      <Field id="pw-current" name="current" label={fa.password.current} autoComplete="current-password" invalid={!!error} errorId={errorId} autoFocus />
      <Field id="pw-next" name="next" label={fa.password.next} autoComplete="new-password" invalid={!!error} errorId={errorId} />
      <Field id="pw-confirm" name="confirm" label={fa.password.confirm} autoComplete="new-password" invalid={!!error} errorId={errorId} />
      <p id={errorId} role="alert" className="min-h-5 text-sm text-danger">
        {error}
      </p>
      <Button type="submit" variant="primary" loading={change.isPending} className="w-full">
        {fa.password.submit}
      </Button>
    </form>
  )
}

type FieldProps = { id: string; name: string; label: string; autoComplete: string; invalid: boolean; errorId: string; autoFocus?: boolean }

function Field({ id, name, label, autoComplete, invalid, errorId, autoFocus }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-fg-muted">
        {label}
      </label>
      <Input
        id={id}
        name={name}
        type="password"
        dir="ltr"
        required
        autoFocus={autoFocus}
        autoComplete={autoComplete}
        aria-invalid={invalid}
        aria-describedby={invalid ? errorId : undefined}
      />
    </div>
  )
}
