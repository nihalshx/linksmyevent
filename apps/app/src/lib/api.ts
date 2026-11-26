/** Talks to workers/api with the session cookie. Errors carry the API's plain-word message. */
export const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8787'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly field?: string,
    readonly problems?: { path: string; message: string }[],
  ) {
    super(message)
  }
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, {
      credentials: 'include',
      ...rest,
      headers: { ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...rest.headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    })
  } catch {
    throw new ApiError(0, 'offline', 'No internet connection. Please try again when you’re back online.')
  }
  if (res.ok)
    return (res.headers.get('content-type')?.includes('json') ? res.json() : res.text()) as Promise<T>
  const data = (await res.json().catch(() => ({}))) as {
    error?: {
      code?: string
      message?: string
      field?: string
      problems?: { path: string; message: string }[]
    }
    message?: string
    code?: string
  }
  const e = data.error
  throw new ApiError(
    res.status,
    e?.code ?? data.code ?? 'error',
    e?.message ?? data.message ?? 'Something went wrong. Please try again.',
    e?.field,
    e?.problems,
  )
}

export const mediaUrl = (eventId: string, mediaId: string, w: 400 | 800 | 1600 = 400) =>
  `${API_URL}/v1/events/${eventId}/media/${mediaId}/${w}.webp`
