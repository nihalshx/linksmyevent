/**
 * Personal guest links (task 2.6): `?g=<token>`. Kept apart from page.ts so it can be tested without a
 * browser. The pattern is a copy of `GUEST_TOKEN` in @linksmyevent/content: importing that package would
 * bring Zod into every event page.
 */
const TOKEN = /^[a-z0-9]{8,24}$/

/** The guest's token from the page address, or null when there is none (or it can't be one). */
export function guestTokenFrom(search: string): string | null {
  const g = new URLSearchParams(search).get('g')
  return g && TOKEN.test(g) ? g : null
}

type Store = Pick<Storage, 'getItem' | 'setItem'>

/**
 * A random id for this phone, kept in its storage, so the couple can see when one link is opened on
 * many phones (never who). When storage is blocked (private browsing, some in-app browsers), a fresh
 * one each time: the page must still work.
 */
export function deviceId(storage: () => Store, make: () => string): string {
  try {
    const store = storage()
    const kept = store.getItem('lme-device')
    if (kept) return kept
    const id = make()
    store.setItem('lme-device', id)
    return id
  } catch {
    return make()
  }
}

/** What the page server answers for a guest's own link (never their phone or message). */
export interface GuestAnswer {
  name: string
  reply: {
    attending: 'yes' | 'no' | 'maybe'
    guestCount: number
    food: string | null
    functions: { functionId: string; attending: boolean }[]
  } | null
}
