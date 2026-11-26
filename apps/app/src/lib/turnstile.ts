/** Cloudflare Turnstile for the email-code request (protects against code spam). */
export const TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) || ''

declare global {
  interface Window {
    turnstile?: {
      render(
        el: HTMLElement,
        options: { sitekey: string; callback: (t: string) => void; 'expired-callback'?: () => void },
      ): string
      reset(id?: string): void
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
