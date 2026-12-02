import { NextResponse, type NextRequest } from 'next/server'
import { safeNext } from './lib/safeNext'

// Next 16 renamed middleware.ts to proxy.ts. UX gate only: it checks that the session cookie exists;
// the API is the real guard and answers 401 for a missing, expired or revoked token.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl

  if (pathname === '/login' || request.cookies.has('tem_session')) return NextResponse.next()

  const login = request.nextUrl.clone()
  login.pathname = '/login'
  login.search = ''
  const next = safeNext(pathname + search)
  if (next !== '/') login.searchParams.set('next', next)
  return NextResponse.redirect(login)
}

export const config = {
  // why: skip the API (rewritten to Express), Next internals and any path with a file extension (static assets).
  matcher: ['/((?!api/|_next/|.*\\..*).*)'],
}
