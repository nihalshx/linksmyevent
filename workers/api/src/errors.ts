import type { Context } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'

/** Every API error has the same shape: `{ error: { code, message } }`. */
export function apiError(c: Context, status: ContentfulStatusCode, code: string, message: string) {
  return c.json({ error: { code, message } }, status)
}

/** What an error is, safe for logs: its name and the database's own reason, never bound values. */
export function errorLabel(err: unknown): string {
  if (!(err instanceof Error)) return 'unknown'
  const cause = err.cause instanceof Error ? err.cause.message : ''
  const own = /^Failed query/i.test(err.message) ? '' : err.message.split('\n')[0]!.slice(0, 200)
  return [err.name, own, cause.split('\n')[0]!.slice(0, 200)].filter(Boolean).join(': ')
}
