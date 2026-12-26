import { useSyncExternalStore } from 'react'

/**
 * Photos on their way to a page. It lives outside the Photos screen, so leaving that screen (or coming back to it)
 * while photos upload loses nothing: the same spots still say how far they are, and saves still wait for each other.
 */
interface Work {
  /** What each spot is doing: how far its photo is, 0 to 1. */
  busy: Readonly<Record<string, number>>
  /** What to say about the last photos picked. */
  said: readonly string[]
}

const NOTHING: Work = { busy: {}, said: [] }
const pages = new Map<string, Work>()
const queues = new Map<string, Promise<unknown>>()
const listeners = new Set<() => void>()

const stay = (e: BeforeUnloadEvent) => e.preventDefault()

function set(eventId: string, next: Partial<Work>) {
  pages.set(eventId, { ...(pages.get(eventId) ?? NOTHING), ...next })
  // Closing the tab now would lose a photo, so the browser asks first.
  const working = [...pages.values()].some((w) => Object.keys(w.busy).length > 0)
  if (working) window.addEventListener('beforeunload', stay)
  else window.removeEventListener('beforeunload', stay)
  listeners.forEach((l) => l())
}

export function setProgress(eventId: string, spot: string, p: number | null) {
  const busy = { ...(pages.get(eventId) ?? NOTHING).busy }
  if (p === null) delete busy[spot]
  else busy[spot] = p
  set(eventId, { busy })
}

export const setSaid = (eventId: string, said: string[]) => set(eventId, { said })

/** Photos stored for a page whose save got no answer: nobody knows yet whether the page has them. */
const unsure = new Map<string, Set<string>>()
export function unsurePhotos(eventId: string) {
  const known = unsure.get(eventId) ?? new Set<string>()
  unsure.set(eventId, known)
  return known
}

/** Run saves of one page one after another, on every screen; one that fails does not stop the next. */
export function inTurn<T>(eventId: string, job: () => Promise<T>): Promise<T> {
  const run = (queues.get(eventId) ?? Promise.resolve()).then(job)
  queues.set(
    eventId,
    run.catch(() => undefined),
  )
  return run
}

export function usePhotoWork(eventId: string | null): Work {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => (eventId && pages.get(eventId)) || NOTHING,
  )
}
