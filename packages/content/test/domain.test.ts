import { describe, expect, it } from 'vitest'
import { normalizeHostname } from '../src'

/** The own-address rule (plan 2026-12-02-sharing-and-team, Task 2). */

const ok = (input: string) => {
  const r = normalizeHostname(input)
  if (!r.ok) throw new Error(`refused ${input}: ${r.message}`)
  return r
}
const refused = (input: string) => {
  const r = normalizeHostname(input)
  if (r.ok) throw new Error(`accepted ${input}`)
  return r.message
}

describe('normalizeHostname', () => {
  it('tidies what people paste', () => {
    expect(ok(' https://WWW.AnuAndRahul.in/ ')).toEqual({
      ok: true,
      hostname: 'www.anuandrahul.in',
      recordName: 'www',
      addedWww: false,
    })
    expect(ok('www.anuandrahul.in.').hostname).toBe('www.anuandrahul.in')
    expect(ok('www.anuandrahul.in:443/our-story').hostname).toBe('www.anuandrahul.in')
  })

  it('adds www. to a bare domain, including two-part endings', () => {
    expect(ok('anuandrahul.in')).toMatchObject({
      hostname: 'www.anuandrahul.in',
      recordName: 'www',
      addedWww: true,
    })
    expect(ok('anuandrahul.co.in')).toMatchObject({ hostname: 'www.anuandrahul.co.in', addedWww: true })
    expect(ok('anu.com.au').hostname).toBe('www.anu.com.au')
  })

  it('keeps another name in front, and uses it as the record name', () => {
    expect(ok('wedding.anu.in')).toMatchObject({
      hostname: 'wedding.anu.in',
      recordName: 'wedding',
      addedWww: false,
    })
  })

  it('turns letters in other scripts into the form DNS uses', () => {
    expect(ok('www.अनु.in').hostname).toMatch(/^www\.xn--[a-z0-9-]+\.in$/)
  })

  it('refuses empty, our own, local and malformed addresses in plain words', () => {
    expect(refused('')).toBe('Type the address you own, like www.anuandrahul.in.')
    expect(refused('   ')).toBe('Type the address you own, like www.anuandrahul.in.')
    expect(refused('www.linksmyevent.com')).toBe('That’s our address. Type one you own.')
    expect(refused('x.linksmyevent.com')).toBe('That’s our address. Type one you own.')
    expect(refused('linksmyevent.com')).toBe('That’s our address. Type one you own.')
    expect(refused('192.168.1.1')).toBe('Type a web address, like www.anuandrahul.in.')
    expect(refused('localhost')).toBe('Type a web address, like www.anuandrahul.in.')
    expect(refused('www.-bad-.in')).toBe('That doesn’t look like a web address. Check the spelling.')
    expect(refused('a b.in')).toBe('That doesn’t look like a web address. Check the spelling.')
    expect(refused('anu@rahul.in')).toBe('That doesn’t look like a web address. Check the spelling.')
  })
})
