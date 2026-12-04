import { describe, expect, it } from 'vitest'
import { SIGNED_IN_KEY, noteSignedIn } from '../src/signed-in'

function fakeStorage() {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  }
}

describe('noteSignedIn: the note the website reads to show "My account"', () => {
  it('leaves a note when someone is signed in', () => {
    const s = fakeStorage()
    noteSignedIn(true, s)
    expect(s.getItem(SIGNED_IN_KEY)).toBe('1')
  })
  it('removes the note when they are signed out', () => {
    const s = fakeStorage()
    noteSignedIn(true, s)
    noteSignedIn(false, s)
    expect(s.getItem(SIGNED_IN_KEY)).toBeNull()
  })
  it('holds nothing about the person', () => {
    expect(SIGNED_IN_KEY).toBe('lme.in')
  })
  it('never throws when the browser refuses storage', () => {
    const refuses = {
      getItem: () => null,
      setItem: () => {
        throw new Error('blocked')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    }
    expect(() => noteSignedIn(true, refuses)).not.toThrow()
    expect(() => noteSignedIn(false, refuses)).not.toThrow()
  })
})
