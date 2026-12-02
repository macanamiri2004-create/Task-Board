import type { Metadata } from 'next'
import { fa } from '@/lib/fa'
import { safeNext } from '@/lib/safeNext'
import { LoginForm } from './LoginForm'

export const metadata: Metadata = {
  title: `${fa.common.login} | ${fa.app.name}`,
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams
  // why: `next` is attacker-controlled, so it is validated on the server before it reaches the client.
  return <LoginForm next={safeNext(Array.isArray(next) ? next[0] : next)} />
}
