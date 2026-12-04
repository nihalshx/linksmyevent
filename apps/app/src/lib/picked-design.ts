/**
 * The design a visitor chose on the website through an older "Use it" link (/signup?design=<id>; "Use it"
 * now opens /make?design=<id>). It is kept in sessionStorage, which survives the Google sign-in round trip
 * in the same tab, until /make puts it in the draft.
 */
const KEY = 'lme.design'

export function rememberDesign(id: string | null) {
  if (!id || !/^[a-z0-9-]{1,40}$/.test(id)) return
  try {
    sessionStorage.setItem(KEY, id)
  } catch {
    /* storage blocked: /make simply starts on its usual design */
  }
}

export function pickedDesign(): string | null {
  try {
    return sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function forgetPickedDesign() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* nothing to forget */
  }
}
