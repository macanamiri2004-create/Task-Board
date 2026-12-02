import type { QueryClient } from '@tanstack/react-query'
import { resetHighlights } from './highlight'

// Drops everything cached for the old session, then sends the user to /login.
// why: the cache holds other people's tasks; it must not survive a logout or an expired session.
export function endSession(client: QueryClient, replace: (href: string) => void): void {
  void client.cancelQueries()
  client.clear()
  resetHighlights()
  replace('/login')
}
