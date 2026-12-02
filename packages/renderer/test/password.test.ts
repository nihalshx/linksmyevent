import { describe, expect, it } from 'vitest'
import {
  checkPagePassword,
  checkPassCookie,
  hashPagePassword,
  makePassCookie,
  passCookieName,
  renderPasswordPage,
} from '../src'
import { bundle, runtime, sample } from './fixtures'

/** The page password (plan 2026-12-02-page-features, Task 5). */

describe('the page password', () => {
  it('the right password opens, a wrong one does not', async () => {
    const stored = await hashPagePassword('marigold')
    expect(stored).toMatch(/^pbkdf2\$10000\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/)
    expect(await checkPagePassword(' Marigold ', stored)).toBe(true)
    expect(await checkPagePassword('marigolds', stored)).toBe(false)
    expect(await checkPagePassword('', stored)).toBe(false)
  })

  it('uses few enough rounds for a Worker on the free plan, and still opens hashes with other counts', async () => {
    expect(await hashPagePassword('marigold')).toMatch(/^pbkdf2\$10000\$/)
    const older = await hashPagePassword('marigold', 20_000)
    expect(older).toMatch(/^pbkdf2\$20000\$/)
    expect(await checkPagePassword('marigold', older)).toBe(true)
    expect(await checkPagePassword('marigold', 'pbkdf2$99$c2FsdA==$aGFzaA==')).toBe(false)
  })

  it('two hashes of one password differ', async () => {
    expect(await hashPagePassword('marigold')).not.toBe(await hashPagePassword('marigold'))
  })

  it('a stored value in another shape never opens', async () => {
    expect(await checkPagePassword('marigold', 'marigold')).toBe(false)
    expect(await checkPagePassword('marigold', 'pbkdf2$1$x$y')).toBe(false)
  })
})

describe('the password cookie', () => {
  const now = Date.parse('2027-01-01T00:00:00Z')
  const exp = Math.floor(now / 1000) + 3600

  it('works until it ends', async () => {
    const stored = await hashPagePassword('marigold')
    const value = await makePassCookie(stored, 'evt_anu0001', exp)
    expect(passCookieName('evt_anu0001')).toBe('lme_pass_evt_anu0001')
    expect(await checkPassCookie(stored, 'evt_anu0001', value, now)).toBe(true)
    expect(await checkPassCookie(stored, 'evt_anu0001', value, now + 2 * 3600_000)).toBe(false)
    expect(await checkPassCookie(stored, 'evt_other001', value, now)).toBe(false)
  })

  it('a cookie for the old password fails after a change', async () => {
    const old = await hashPagePassword('marigold')
    const value = await makePassCookie(old, 'evt_anu0001', exp)
    const changed = await hashPagePassword('jasmine')
    expect(await checkPassCookie(changed, 'evt_anu0001', value, now)).toBe(false)
  })

  it('a forged cookie fails', async () => {
    const stored = await hashPagePassword('marigold')
    expect(await checkPassCookie(stored, 'evt_anu0001', `${exp}.${'0'.repeat(64)}`, now)).toBe(false)
    expect(await checkPassCookie(stored, 'evt_anu0001', 'nonsense', now)).toBe(false)
    expect(await checkPassCookie(stored, 'evt_anu0001', '', now)).toBe(false)
  })
})

describe('the password page', () => {
  const wedding = sample('wedding-5-functions.json')
  const page = (over: { error?: boolean; noCookie?: boolean } = {}) =>
    renderPasswordPage({ bundle, content: wedding, runtime: runtime(), ...over })

  it('shows the names, the date and the form, and nothing else of the page', () => {
    const html = page()
    expect(html).toContain('Priya &amp; Rahul')
    expect(html).toContain('This page has a password')
    expect(html).toContain('It came with your invitation.')
    expect(html).toMatch(/<form method="post" action="\/_pass">/)
    expect(html).toContain('name="e" value="evt_test"')
    expect(html).toMatch(/<label[^>]*for="lme-pass"[^>]*>Password<\/label>/)
    expect(html).toContain('You type it once. This phone remembers it.')
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">')
    for (const fn of wedding.functions) expect(html).not.toContain(fn.venueName)
    expect(html).not.toContain('<script')
  })

  it('says when the password was wrong, naming the couple', () => {
    expect(page({ error: true })).toContain(
      'That’s not the password. Check your invitation, or ask Priya or Rahul.',
    )
  })

  it('says when the phone kept no cookie', () => {
    expect(page({ noCookie: true })).toContain(
      'Your phone didn’t keep the password. Allow cookies for this page, or type it each time.',
    )
  })
})
