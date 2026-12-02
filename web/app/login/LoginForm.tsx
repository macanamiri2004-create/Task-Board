'use client'

import { ArrowUpLeft } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { useRouter } from 'next/navigation'
import { useId, type FormEvent } from 'react'
import { Bezel } from '@/components/ui/Bezel'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { errorMessage } from '@/lib/api'
import { fa } from '@/lib/fa'
import { useLogin } from '@/lib/hooks'
import { houseVariants } from '@/lib/motion'

export function LoginForm({ next }: { next: string }) {
  const router = useRouter()
  const login = useLogin()
  const errorId = useId()
  const hintId = useId()

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    login.mutate(
      { username: String(form.get('username') ?? '').trim(), password: String(form.get('password') ?? '') },
      { onSuccess: () => router.replace(next) },
    )
  }

  const hasError = login.isError
  const busy = login.isPending || login.isSuccess

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[1480px] flex-col justify-center px-4 py-10 lg:px-6 lg:ps-[8vw]">
      <motion.div className="w-full max-w-[26rem]" variants={houseVariants} initial="hidden" animate="show">
        <div className="mb-8 flex items-start justify-between gap-4 ps-1.5">
          <div>
            <p className="text-xl font-semibold tracking-tight">{fa.app.name}</p>
            <p className="mt-1 text-[0.9375rem] text-fg-muted">{fa.app.description}</p>
          </div>
          <ThemeToggle />
        </div>
        <Bezel coreClassName="p-7 sm:p-9">
          <h1 className="text-2xl font-semibold">{fa.login.title}</h1>
          <p className="mt-2 text-[0.9375rem] text-fg-muted">{fa.login.subtitle}</p>

          <form onSubmit={onSubmit} className="mt-9 flex flex-col gap-6" noValidate>
            <div className="flex flex-col gap-2">
              <label htmlFor="username" className="text-sm font-medium text-fg-muted">
                {fa.login.username}
              </label>
              <Input
                id="username"
                name="username"
                dir="ltr"
                autoFocus
                required
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={hasError}
                aria-describedby={hasError ? `${errorId} ${hintId}` : hintId}
              />
              <p id={hintId} className="text-sm text-fg-muted">
                {fa.login.usernameHint}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="password" className="text-sm font-medium text-fg-muted">
                {fa.login.password}
              </label>
              <Input
                id="password"
                name="password"
                type="password"
                dir="ltr"
                required
                autoComplete="current-password"
                aria-invalid={hasError}
                aria-describedby={hasError ? errorId : undefined}
              />
              <div id={errorId} role="alert" className="min-h-6 text-sm text-danger">
                {hasError ? errorMessage(login.error) : null}
              </div>
            </div>

            <Button type="submit" variant="primary" loading={busy} trailingIcon={<ArrowUpLeft className="size-4" />} className="w-full">
              {busy ? fa.login.submitting : fa.login.submit}
            </Button>

            <details className="text-sm text-fg-muted">
              <summary className="cursor-pointer rounded-full py-2 transition-colors duration-500 ease-soft hover:text-fg">{fa.login.forgot}</summary>
              <p className="mt-1 leading-7">{fa.login.forgotHelp}</p>
            </details>
          </form>
        </Bezel>
      </motion.div>
    </main>
  )
}
