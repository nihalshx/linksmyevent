/** A small JSON client for workers/api. Errors carry the API's plain-word message. */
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

/** Something we can say in plain words without asking the server (a photo that can't be opened here). */
export class PlainError extends Error {}

export type ApiInit = RequestInit & { json?: unknown }

/** `base` is the API's address: the full URL (couple app) or a same-origin prefix like "/api" (admin). */
export function createApi(base: string) {
  return async function api<T>(path: string, init: ApiInit = {}): Promise<T> {
    const { json, ...rest } = init
    let res: Response
    try {
      res = await fetch(`${base}${path}`, {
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
}
