import { useSyncExternalStore } from 'react'

/** True on screens wide enough for the live preview beside the editor (matches the CSS at 1180 px). */
export function useWide(query = '(min-width: 1180px)') {
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => matchMedia(query).matches,
  )
}
