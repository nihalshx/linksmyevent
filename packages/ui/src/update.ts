const KEY = 'lme.updated'
const QUIET_MS = 60_000

/**
 * A screen's file can be missing only because we published a new version while the app was open.
 * Reload once to pick the new version up; not again within a minute, so a real fault cannot loop.
 */
export function shouldReloadForUpdate(last: string | null, now: number): boolean {
  const at = Number(last)
  return !last || !Number.isFinite(at) || now - at > QUIET_MS
}

/** Call once when the app starts. Vite tells us when a screen's file fails to load. */
export function reloadWhenUpdated(win: Window = window): void {
  win.addEventListener('vite:preloadError', (event) => {
    let last: string | null = null
    try {
      last = win.sessionStorage.getItem(KEY)
      if (!shouldReloadForUpdate(last, Date.now())) return
      win.sessionStorage.setItem(KEY, String(Date.now()))
    } catch {
      // Storage is blocked: we could not remember the reload, so show the error screen instead of looping.
      return
    }
    event.preventDefault()
    win.location.reload()
  })
}
