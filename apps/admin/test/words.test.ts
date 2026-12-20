import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { AuditEntry } from '../src/lib/types'
import {
  actionLabel,
  AUDIT_FILTERS,
  auditTarget,
  badgeDay,
  firstName,
  nameOrEmail,
  paymentNote,
  refundWords,
} from '../src/lib/words'

/** Every `audit(c, 'action', 'targetType', …)` the API writes, plus the few it builds from a variable. */
function apiAuditCalls() {
  const dir = new URL('../../../workers/api/src/', import.meta.url).pathname
  const files = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'))
  const calls: { action: string; type: string }[] = []
  for (const f of files)
    for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/audit\(c, '([a-z_.]+)', '([a-z_]+)'/g))
      calls.push({ action: m[1]!, type: m[2]! })
  calls.push(
    { action: 'feedback.done', type: 'feedback' },
    { action: 'feedback.reopen', type: 'feedback' },
    { action: 'flag.on', type: 'flag' },
    { action: 'flag.off', type: 'flag' },
    { action: 'article.publish', type: 'article' },
    { action: 'article.unpublish', type: 'article' },
  )
  return calls
}

const entry = (over: Partial<AuditEntry>): AuditEntry => ({
  id: 'aud_1',
  action: 'x',
  targetType: 'user',
  targetId: 'usr_1',
  details: {},
  createdAt: '2026-12-05T10:00:00Z',
  staffEmail: 'team@example.com',
  targetLabel: null,
  ...over,
})

describe('audit log words (admin check, 5 Dec 2026)', () => {
  it('names every action the server writes, in plain words', () => {
    const calls = apiAuditCalls()
    expect(calls.length).toBeGreaterThan(40)
    for (const { action } of calls) expect(actionLabel(action), action).not.toBe(action)
  })

  it('offers a filter for every kind of thing the log records', () => {
    const types = new Set(AUDIT_FILTERS.map(([t]) => t))
    for (const { type } of apiAuditCalls()) expect(types.has(type), type).toBe(true)
  })

  it('says what an entry was about in words, never an internal code', () => {
    expect(auditTarget(entry({ targetType: 'site', targetId: '3' }))).toEqual({ text: 'Website version 3' })
    expect(
      auditTarget(entry({ targetType: 'site_media', targetId: 'med_abc', details: { name: 'Team video' } })),
    ).toEqual({ text: 'Team video' })
    expect(auditTarget(entry({ targetType: 'site_media', targetId: 'med_abc' }))).toEqual({
      text: 'A photo or video',
    })
    expect(auditTarget(entry({ targetType: 'user', targetLabel: 'a@example.com' }))).toEqual({
      text: 'a@example.com',
      to: '/people?open=usr_1',
    })
    expect(
      auditTarget(entry({ targetType: 'event', targetId: 'evt_1', targetLabel: 'priya-rahul' })),
    ).toEqual({
      text: 'priya-rahul',
      to: '/pages?open=evt_1',
    })
    expect(auditTarget(entry({ targetType: 'support', targetId: 'sup_1' }))).toEqual({
      text: 'A support message',
    })
    expect(auditTarget(entry({ targetType: 'feedback', targetId: 'fb_1' }))).toEqual({
      text: 'A note from a couple',
    })
    expect(auditTarget(entry({ targetType: 'template', targetId: 'tpl_1', targetLabel: 'Céleste' }))).toEqual(
      {
        text: 'Céleste',
      },
    )
    // A deleted article has no title left to show: the words of its address stand in.
    expect(
      auditTarget(
        entry({ targetType: 'article', targetId: 'art_1', details: { slug: 'wedding-invite-wording' } }),
      ),
    ).toEqual({ text: 'Wedding invite wording' })
    expect(auditTarget(entry({ targetType: 'article', targetId: 'art_1' }))).toEqual({
      text: 'A blog article',
    })
    expect(
      auditTarget(entry({ targetType: 'offer', targetId: 'ofr_1', details: { name: 'Diwali offer' } })),
    ).toEqual({
      text: 'Diwali offer',
    })
    expect(auditTarget(entry({ targetType: 'staff_invite', targetId: 'inv_1' }))).toEqual({
      text: 'A team invite',
    })
  })
})

describe('names and dates on admin screens', () => {
  it('greets by first name, and by nothing rather than an email', () => {
    expect(firstName('Nihal N')).toBe('Nihal')
    expect(firstName('  ')).toBe('')
    expect(firstName(null)).toBe('')
  })

  // People who sign in with an email code have an empty name: show their email, never a blank.
  it('names a person, or shows their email when they have no name', () => {
    expect(nameOrEmail({ name: 'Nihal N', email: 'n@example.com' })).toBe('Nihal N')
    expect(nameOrEmail({ name: '', email: 'n@example.com' })).toBe('n@example.com')
    expect(nameOrEmail({ name: '  ', email: 'n@example.com' })).toBe('n@example.com')
    expect(nameOrEmail({ name: null, email: 'n@example.com' })).toBe('n@example.com')
  })

  // The numbers under an amount add up: an upgrade names the offer too (staging, 5 Dec 2026).
  it('says what came off a payment', () => {
    const p = (amountPaise: number, creditPaise = 0) => ({ amountPaise, listPaise: 500000, creditPaise })
    expect(paymentNote(p(500000))).toBeNull()
    expect(paymentNote(p(375000))).toBe('Offer or coupon, from ₹5,000')
    expect(paymentNote(p(200000, 300000))).toBe('Upgrade: ₹5,000 less ₹3,000 for days left on the old plan')
    expect(paymentNote(p(0, 350000))).toBe(
      'Upgrade: ₹5,000 less ₹1,500 offer or coupon and ₹3,500 for days left on the old plan',
    )
  })

  // An old upgrade where nothing was paid (the unused days covered it): our team undoes it, no money moves.
  it('a payment of nothing is undone, not refunded', () => {
    expect(refundWords({ amountPaise: 400000 })).toEqual({
      button: 'Refund',
      title: 'Refund ₹4,000?',
      action: 'Refund in full',
      done: 'Refunded',
      example: 'A short note for the team, e.g. “The couple asked for their money back”',
    })
    expect(refundWords({ amountPaise: 0 })).toEqual({
      button: 'Undo',
      title: 'Undo this upgrade?',
      action: 'Undo the upgrade',
      done: 'Upgrade undone',
      example: 'A short note for the team, e.g. “They want to stay on Plus”',
    })
  })

  it('shows the New badge’s last day as a date people read', () => {
    expect(badgeDay('2026-12-20')).toBe('20 Dec 2026')
  })
})
