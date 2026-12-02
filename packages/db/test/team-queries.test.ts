import { defaultContent } from '@linksmyevent/content'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  acceptInvite,
  countHelpers,
  createEvent,
  createInvite,
  domainsToCheck,
  ensurePersonalWorkspace,
  getDomainForEvent,
  getInviteByTokenHash,
  insertDomain,
  listMembers,
  listPendingInvites,
  markLiveEmailSent,
  removeMember,
  schema,
  updateDomain,
  type DB,
} from '../src'
import { createTestD1 } from '../src/testing'

/** Domains and helpers (plan 2026-12-02-sharing-and-team, Task 1). */

let db: DB
let dispose: () => Promise<void>
let ws: string
let eventA: string
let eventB: string
const now = Date.parse('2027-01-10T10:00:00Z')
const later = (days: number) => new Date(now + days * 86_400_000).toISOString()

async function addUser(id: string, name: string) {
  await db.insert(schema.users).values({ id, email: `${id}@example.com`, name })
  return id
}

beforeAll(async () => {
  const t = await createTestD1()
  db = t.db
  dispose = t.dispose
  await addUser('usr_owner', 'Anu Menon')
  await addUser('usr_amma', 'Lakshmi')
  ws = await ensurePersonalWorkspace(db, { id: 'usr_owner', name: 'Anu Menon' })
  const content = defaultContent('wedding', { primary: 'Anu', secondary: 'Rahul', mainDate: '2027-02-14' })
  eventA = (await createEvent(db, { workspaceId: ws, slug: 'anu-rahul', content })).id
  eventB = (await createEvent(db, { workspaceId: ws, slug: 'anu-rahul-2', content })).id
})
afterAll(() => dispose())

describe('domains', () => {
  it('one address per page, and one page per address', async () => {
    const d = await insertDomain(db, { eventId: eventA, hostname: 'www.anuandrahul.in', cfHostnameId: 'cf1' })
    expect(d.id).toMatch(/^dom_/)
    expect(d.status).toBe('pending')
    expect((await getDomainForEvent(db, eventA))?.hostname).toBe('www.anuandrahul.in')
    await expect(
      insertDomain(db, { eventId: eventA, hostname: 'www.other.in', cfHostnameId: 'cf2' }),
    ).rejects.toThrow()
    await expect(
      insertDomain(db, { eventId: eventB, hostname: 'www.anuandrahul.in', cfHostnameId: 'cf3' }),
    ).rejects.toThrow()
  })

  it('the live email is claimed once', async () => {
    const d = (await getDomainForEvent(db, eventA))!
    expect(await markLiveEmailSent(db, d.id, new Date(now))).toBe(true)
    expect(await markLiveEmailSent(db, d.id, new Date(now))).toBe(false)
  })

  it('checks pending and failed addresses, never-checked first, and skips live ones', async () => {
    const a = (await getDomainForEvent(db, eventA))!
    await updateDomain(db, a.id, { status: 'failed', lastCheckedAt: new Date(now) })
    const b = await insertDomain(db, { eventId: eventB, hostname: 'www.second.in', cfHostnameId: 'cf4' })
    expect((await domainsToCheck(db, 10)).map((d) => d.id)).toEqual([b.id, a.id])
    await updateDomain(db, b.id, { status: 'active' })
    expect((await domainsToCheck(db, 10)).map((d) => d.id)).toEqual([a.id])
  })
})

describe('helpers', () => {
  it('an accepted invite makes a member once, and pending invites hide used or old ones', async () => {
    const invite = await createInvite(db, {
      workspaceId: ws,
      eventId: eventA,
      email: 'usr_amma@example.com',
      role: 'viewer',
      tokenHash: 'hash-one',
      invitedBy: 'usr_owner',
      sentAt: new Date(now),
      expiresAt: new Date(later(14)),
    })
    expect(invite.id).toMatch(/^inv_/)
    await createInvite(db, {
      workspaceId: ws,
      eventId: eventA,
      email: 'old@example.com',
      role: 'editor',
      tokenHash: 'hash-old',
      invitedBy: 'usr_owner',
      sentAt: new Date(now - 20 * 86_400_000),
      expiresAt: new Date(now - 6 * 86_400_000),
    })
    expect((await listPendingInvites(db, ws, new Date(now))).map((i) => i.email)).toEqual([
      'usr_amma@example.com',
    ])
    expect(await countHelpers(db, ws, new Date(now))).toBe(1)

    const found = (await getInviteByTokenHash(db, 'hash-one'))!
    await acceptInvite(db, found, 'usr_amma', new Date(now))
    await acceptInvite(db, found, 'usr_amma', new Date(now))
    const members = await listMembers(db, ws)
    expect(members.map((m) => [m.userId, m.role])).toEqual([
      ['usr_owner', 'owner'],
      ['usr_amma', 'viewer'],
    ])
    expect(members[1]).toMatchObject({ name: 'Lakshmi', email: 'usr_amma@example.com' })
    expect(await listPendingInvites(db, ws, new Date(now))).toEqual([])
    expect(await countHelpers(db, ws, new Date(now))).toBe(1)
  })

  it('counts members and pending invites together', async () => {
    await createInvite(db, {
      workspaceId: ws,
      eventId: eventA,
      email: 'ravi@example.com',
      role: 'editor',
      tokenHash: 'hash-two',
      invitedBy: 'usr_owner',
      sentAt: new Date(now),
      expiresAt: new Date(later(14)),
    })
    expect(await countHelpers(db, ws, new Date(now))).toBe(2)
    await removeMember(db, ws, 'usr_amma')
    expect(await countHelpers(db, ws, new Date(now))).toBe(1)
  })
})
