import { fa } from './fa'
import type { ApiErrorBody } from './types'

export class ApiClientError extends Error {
  readonly status: number
  readonly code: string
  readonly issues?: { path: string; message: string }[]

  constructor(status: number, code: string, message: string, issues?: { path: string; message: string }[]) {
    super(message)
    this.name = 'ApiClientError'
    this.status = status
    this.code = code
    this.issues = issues
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'

async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const isRead = method === 'GET'
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      // why: 'no-cache' makes the browser revalidate with If-None-Match, so idle polls get a 304
      // and fetch() still hands us the cached 200 body. Never 'no-store' (it drops the ETag).
      cache: 'no-cache',
      // why: the API rejects any non-GET that is not JSON (CSRF defence), so every write sends `{}` at minimum.
      headers: isRead ? undefined : { 'Content-Type': 'application/json' },
      body: isRead ? undefined : JSON.stringify(body ?? {}),
    })
  } catch {
    throw new ApiClientError(0, 'NETWORK', fa.errors.NETWORK)
  }

  if (response.status === 204) return undefined as T

  if (!response.ok) {
    const parsed = (await response.json().catch(() => null)) as Partial<ApiErrorBody> | null
    const error = parsed?.error
    throw new ApiClientError(response.status, error?.code ?? 'UNKNOWN', error?.message ?? response.statusText, error?.issues)
  }

  return (await response.json()) as T
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: (path: string) => request<void>('DELETE', path),
}

// why: a failed login is also a 401 (INVALID_CREDENTIALS) but must stay on the login form, not bounce.
export function isSessionExpired(error: unknown): boolean {
  return error instanceof ApiClientError && error.status === 401 && error.code !== 'INVALID_CREDENTIALS'
}

// why: the API's own message is English; the UI always shows Persian copy chosen by error code.
export function errorMessage(error: unknown): string {
  if (error instanceof ApiClientError && error.code in fa.errors) {
    return fa.errors[error.code as keyof typeof fa.errors]
  }
  return fa.errors.UNKNOWN
}
