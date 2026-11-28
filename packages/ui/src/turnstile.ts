/** Cloudflare Turnstile, loaded only when a screen needs it (the email-code request). */
declare global {
  interface Window {
    turnstile?: {
      render(
        el: HTMLElement,
        options: {
          sitekey: string
          callback: (t: string) => void
          'expired-callback'?: () => void
          'error-callback'?: (code: string) => boolean
        },
      ): string
      reset(id?: string): void
      remove(id: string): void
    }
  }
}

let loading: Promise<void> | null = null
export function loadTurnstile() {
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('turnstile'))
    document.head.appendChild(s)
  })
  return loading
}

/** What to tell a person whose browser keeps failing the check. */
export const TURNSTILE_FAILED = 'We couldn’t check this browser. Refresh the page, or try another browser.'

/**
 * Turnstile's `error-callback`. Without one, every failed check throws an uncaught error (which
 * Sentry then reports). Turnstile retries by itself, so the first failures stay quiet (falsy: a
 * console warning only); after `retries` failures in a row, or a setup problem a retry can't fix
 * (110xxx, 400xxx), `giveUp` runs once. Call `.passed()` from the success callback to start again.
 */
export function turnstileErrors(giveUp: (code: string) => void, retries = 2) {
  let failures = 0
  let told = false
  const onError = (code: string): boolean => {
    failures++
    const setup = /^(110|400)/.test(String(code))
    if (!setup && failures <= retries) return false
    if (!told) giveUp(String(code))
    told = true
    return true
  }
  onError.passed = () => {
    failures = 0
    told = false
  }
  return onError
}
