/**
 * A small note in this browser that says "someone is signed in here". The website is plain files and cannot
 * ask the server, so its header reads this note to show "My account" in place of "Sign in" (the website and
 * the account share one address). It holds nothing about the person, and it opens nothing: the account still
 * asks the server who is signed in.
 */
export const SIGNED_IN_KEY = 'lme.in'

type NoteStore = Pick<Storage, 'setItem' | 'removeItem'>

export function noteSignedIn(signedIn: boolean, store?: NoteStore): void {
  try {
    const s = store ?? localStorage
    if (signedIn) s.setItem(SIGNED_IN_KEY, '1')
    else s.removeItem(SIGNED_IN_KEY)
  } catch {
    // Private windows may refuse storage. The header then keeps saying "Sign in", which still works.
  }
}
