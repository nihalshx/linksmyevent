import { describe, expect, it } from 'vitest'
import { GUEST_TOKEN, RsvpSubmissionSchema, friendlyIssues, newGuestToken, normalizePhone } from '../src'

describe('normalizePhone', () => {
  it.each([
    ['98765 43210', '+919876543210'],
    ['098765-43210', '+919876543210'],
    ['+91 98765 43210', '+919876543210'],
    ['919876543210', '+919876543210'],
    ['0091 98765 43210', '+919876543210'],
    ['+971 50 123 4567', '+971501234567'],
  ])('%s -> %s', (input, out) => expect(normalizePhone(input)).toBe(out))

  it.each(['12345', 'abc', '5876543210', '+0 12345678'])('rejects %s', (input) =>
    expect(normalizePhone(input)).toBeNull(),
  )
})

describe('RsvpSubmissionSchema', () => {
  it('cleans a typical reply', () => {
    const r = RsvpSubmissionSchema.parse({
      name: ' Lakshmi ',
      phone: '98765 43210',
      attending: 'yes',
      functions: ['fn_a'],
      guestCount: '4',
    })
    expect(r).toMatchObject({ name: 'Lakshmi', phone: '+919876543210', guestCount: 4, functions: ['fn_a'] })
  })
  it('explains problems in plain words', () => {
    const r = RsvpSubmissionSchema.safeParse({ name: '', phone: '123', attending: 'perhaps' })
    expect(r.success).toBe(false)
    if (!r.success) {
      const messages = friendlyIssues(r.error).map((i) => i.message)
      expect(messages).toContain('Please add your name.')
      expect(messages).toContain(
        'Please check the phone number (10 digits, or start with + and the country code).',
      )
      expect(messages).toContain('Please say if you are coming.')
    }
  })
})

describe('personal guest links', () => {
  it('takes the token from a guest’s own link', () => {
    const ok = RsvpSubmissionSchema.parse({ name: 'Anjali', attending: 'yes', guestToken: 'k3f9x2ab7qmd' })
    expect(ok.guestToken).toBe('k3f9x2ab7qmd')
    expect(RsvpSubmissionSchema.safeParse({ name: 'A', attending: 'yes', guestToken: '../etc' }).success).toBe(
      false,
    )
  })

  it('makes 12-letter tokens from lowercase letters and digits', () => {
    const a = newGuestToken()
    const b = newGuestToken()
    expect(a).toMatch(/^[0-9a-z]{12}$/)
    expect(a).not.toBe(b)
    expect(GUEST_TOKEN.test(a)).toBe(true)
  })
})
