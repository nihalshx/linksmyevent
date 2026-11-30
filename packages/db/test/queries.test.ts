import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defaultContent, type EventContent } from '@linksmyevent/content'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  DbError,
  addGuest,
  guestByToken,
  guestsWithReplies,
  newGuestLinkToken,
  recordLinkDevice,
  createEvent,
  ensurePersonalWorkspace,
  getEventForUser,
  getRole,
  isFlagOn,
  isSlugAvailable,
  listUserWorkspaces,
  rsvpSummary,
  saveDraft,
  saveRsvp,
  schema,
  writeAudit,
  type DB,
} from '../src'
import { createTestD1 } from '../src/testing'

const wedding: EventContent = JSON.parse(
  readFileSync(join(import.meta.dirname, '../../content/samples/wedding-5-functions.json'), 'utf8'),
)

let db: DB
let dispose: () => Promise<void>

async function addUser(id: string, name = 'Priya Menon') {
  await db.insert(schema.users).values({ id, email: `${id}@example.com`, name })
  return id
}

beforeAll(async () => {
  const t = await createTestD1()
  db = t.db
  dispose = t.dispose
})
afterAll(() => dispose())

describe('migrations', () => {
  it('create every phase 1 table', async () => {
    const rows = await db.all<{ name: string }>(
      `select name from sqlite_master where type = 'table' order by name`,
    )
    const names = rows.map((r) => r.name)
    for (const table of [
      'users',
      'sessions',
      'accounts',
      'verifications',
      'workspaces',
      'workspace_members',
      'events',
      'guests',
      'guest_groups',
      'rsvps',
      'rsvp_function_answers',
      'reminders_log',
      'media',
      'templates',
      'template_versions',
      'staff',
      'reports',
      'audit_log',
      'feature_flags',
    ]) {
      expect(names).toContain(table)
    }
  })

  it('stores timestamps as ISO strings and reads them as dates', async () => {
    await addUser('usr_isotest01')
    const raw = await db.all<{ created_at: string }>(
      `select created_at from users where id = 'usr_isotest01'`,
    )
    expect(raw[0]?.created_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
    const user = await db.select().from(schema.users).where(eq(schema.users.id, 'usr_isotest01')).get()
    expect(user?.createdAt).toBeInstanceOf(Date)
  })
})

describe('workspaces', () => {
  it('creates one personal workspace per user, owned by them', async () => {
    const userId = await addUser('usr_wsp00001', 'Priya Menon')
    const a = await ensurePersonalWorkspace(db, { id: userId, name: 'Priya Menon' })
    const b = await ensurePersonalWorkspace(db, { id: userId, name: 'Priya Menon' })
    expect(a).toBe(b)
    expect(await getRole(db, a, userId)).toBe('owner')
    expect(await listUserWorkspaces(db, userId)).toEqual([
      { id: a, name: 'Priya’s events', kind: 'personal', planId: 'free', role: 'owner' },
    ])
  })
})

describe('events', () => {
  it('creates an event from content and refuses a taken or bad link name', async () => {
    const userId = await addUser('usr_evt00001')
    const workspaceId = await ensurePersonalWorkspace(db, { id: userId })
    const event = await createEvent(db, { workspaceId, slug: 'Priya-Rahul', content: wedding })
    expect(event.slug).toBe('priya-rahul')
    expect(event.mainDate).toBe('2027-02-14')
    expect(await isSlugAvailable(db, 'priya-rahul')).toBe(false)
    await expect(
      createEvent(db, { workspaceId, slug: 'priya-rahul', content: wedding }),
    ).rejects.toMatchObject({
      code: 'slug_taken',
    })
    await expect(createEvent(db, { workspaceId, slug: 'admin', content: wedding })).rejects.toBeInstanceOf(
      DbError,
    )
  })

  it('refuses invalid content with a friendly message', async () => {
    const userId = await addUser('usr_evt00002')
    const workspaceId = await ensurePersonalWorkspace(db, { id: userId })
    const bad = { ...wedding, people: { primary: '' } }
    await expect(createEvent(db, { workspaceId, slug: 'bad-content', content: bad })).rejects.toThrow(
      'Please add a name.',
    )
  })

  it('never shows an event to someone outside its workspace', async () => {
    const owner = await addUser('usr_evt00003')
    const stranger = await addUser('usr_evt00004')
    const workspaceId = await ensurePersonalWorkspace(db, { id: owner })
    await ensurePersonalWorkspace(db, { id: stranger })
    const event = await createEvent(db, {
      workspaceId,
      slug: 'anjali-vishnu',
      content: defaultContent('wedding', { primary: 'Anjali', secondary: 'Vishnu', mainDate: '2027-05-07' }),
    })
    expect(await getEventForUser(db, event.id, owner)).not.toBeNull()
    expect(await getEventForUser(db, event.id, stranger)).toBeNull()
    await db.insert(schema.workspaceMembers).values({ workspaceId, userId: stranger, role: 'viewer' })
    expect(await getEventForUser(db, event.id, stranger, 'viewer')).not.toBeNull()
    expect(await getEventForUser(db, event.id, stranger, 'editor')).toBeNull()
  })

  it('keeps title, date and occasion columns in step with the draft', async () => {
    const userId = await addUser('usr_evt00005')
    const workspaceId = await ensurePersonalWorkspace(db, { id: userId })
    const event = await createEvent(db, {
      workspaceId,
      slug: 'aarav-5',
      content: defaultContent('birthday', { primary: 'Aarav', mainDate: '2027-03-20' }),
    })
    const next = defaultContent('birthday', { primary: 'Aarav', mainDate: '2027-03-21' })
    next.title = 'Aarav turns 5!'
    await saveDraft(db, event.id, next)
    const row = await db.select().from(schema.events).where(eq(schema.events.id, event.id)).get()
    expect(row).toMatchObject({ title: 'Aarav turns 5!', mainDate: '2027-03-21' })
    expect(row?.draftContent.title).toBe('Aarav turns 5!')
  })
})

describe('RSVP', () => {
  let eventId: string
  beforeAll(async () => {
    const userId = await addUser('usr_rsvp0001')
    const workspaceId = await ensurePersonalWorkspace(db, { id: userId })
    eventId = (await createEvent(db, { workspaceId, slug: 'rsvp-test', content: wedding })).id
  })
  const fns = (sangeet: number, wedding: number) => [
    { functionId: 'fn_sangeet001', attending: sangeet > 0, count: sangeet },
    { functionId: 'fn_wedding001', attending: wedding > 0, count: wedding },
  ]

  it('counts people per function and food', async () => {
    await saveRsvp(db, {
      eventId,
      name: 'Lakshmi',
      phone: '+919800000001',
      attending: 'yes',
      guestCount: 4,
      food: 'Vegetarian',
      functions: fns(4, 4),
    })
    await saveRsvp(db, {
      eventId,
      name: 'Arjun',
      phone: '+919800000002',
      attending: 'yes',
      guestCount: 2,
      food: 'Non-vegetarian',
      functions: fns(0, 2),
    })
    await saveRsvp(db, { eventId, name: 'Fatima', attending: 'no', guestCount: 3, functions: fns(0, 0) })
    expect(await rsvpSummary(db, eventId)).toEqual({
      replies: 3,
      coming: 6,
      notComing: 1,
      maybe: 0,
      perFunction: { fn_sangeet001: { coming: 4, notComing: 2 }, fn_wedding001: { coming: 6, notComing: 1 } },
      food: { Vegetarian: 4, 'Non-vegetarian': 2 },
    })
  })

  it('updates the earlier reply when the same phone replies again', async () => {
    const again = await saveRsvp(db, {
      eventId,
      name: 'Lakshmi Iyer',
      phone: '+919800000001',
      attending: 'yes',
      guestCount: 5,
      food: 'Vegetarian',
      functions: fns(5, 5),
    })
    expect(again.updated).toBe(true)
    const s = await rsvpSummary(db, eventId)
    expect(s.replies).toBe(3)
    expect(s.coming).toBe(7)
    expect(s.perFunction.fn_sangeet001).toEqual({ coming: 5, notComing: 2 })
  })

  it('treats the same name without a phone as a duplicate only within 10 minutes', async () => {
    const t0 = new Date('2027-01-01T10:00:00Z')
    const first = await saveRsvp(
      db,
      { eventId, name: 'Ravi', attending: 'yes', guestCount: 1, functions: [] },
      t0,
    )
    const quick = await saveRsvp(
      db,
      { eventId, name: 'ravi ', attending: 'yes', guestCount: 2, functions: [] },
      new Date(t0.getTime() + 5 * 60_000),
    )
    expect(quick).toEqual({ id: first.id, updated: true })
    const later = await saveRsvp(
      db,
      { eventId, name: 'Ravi', attending: 'yes', guestCount: 1, functions: [] },
      new Date(t0.getTime() + 30 * 60_000),
    )
    expect(later.updated).toBe(false)
  })
})

describe('admin helpers', () => {
  it('writes the audit log and reads feature flags', async () => {
    const userId = await addUser('usr_staff001')
    await db.insert(schema.staff).values({ id: 'stf_test0001', userId, role: 'super_admin' })
    await writeAudit(db, {
      staffId: 'stf_test0001',
      action: 'event.take_down',
      targetType: 'event',
      targetId: 'evt_x',
      details: { reason: 'scam' },
    })
    const rows = await db.select().from(schema.auditLog).all()
    expect(rows[0]).toMatchObject({ action: 'event.take_down', details: { reason: 'scam' } })

    expect(await isFlagOn(db, 'beta_unlimited')).toBe(false)
    await db.insert(schema.featureFlags).values({ key: 'beta_unlimited', enabled: true })
    expect(await isFlagOn(db, 'beta_unlimited')).toBe(true)
  })
})

describe('personal guest links', () => {
  let eventId: string
  let otherEventId: string
  beforeAll(async () => {
    const userId = await addUser('usr_links0001')
    const workspaceId = await ensurePersonalWorkspace(db, { id: userId })
    eventId = (await createEvent(db, { workspaceId, slug: 'links-test', content: wedding })).id
    otherEventId = (await createEvent(db, { workspaceId, slug: 'links-other', content: wedding })).id
  })
  const fns = [{ functionId: 'fn_wedding001', attending: true, count: 1 }]

  it('gives every new guest their own link token', async () => {
    const a = await addGuest(db, eventId, { name: 'Anjali Nair' })
    const b = await addGuest(db, eventId, { name: 'Ravi Kumar' })
    expect(a.token).toMatch(/^[0-9a-z]{12}$/)
    expect(b.token).toMatch(/^[0-9a-z]{12}$/)
    expect(a.token).not.toBe(b.token)
  })

  it('finds a guest by their token only on their own event', async () => {
    const g = await addGuest(db, eventId, { name: 'Meera Menon' })
    expect((await guestByToken(db, eventId, g.token))?.name).toBe('Meera Menon')
    expect(await guestByToken(db, otherEventId, g.token)).toBeNull()
    expect(await guestByToken(db, eventId, 'nope12345678')).toBeNull()
  })

  it('finds the reply a guest sent from their phone before they had a link', async () => {
    const g = await addGuest(db, eventId, { name: 'Suresh Pillai', phone: '+919895012345' })
    await saveRsvp(db, {
      eventId,
      name: 'Suresh',
      phone: '+919895012345',
      attending: 'yes',
      guestCount: 2,
      functions: fns,
    })
    const found = await guestByToken(db, eventId, g.token)
    expect(found?.reply?.attending).toBe('yes')
    expect(found?.reply?.guestCount).toBe(2)
  })

  it('counts each phone once and keeps at most ten', async () => {
    const g = await addGuest(db, eventId, { name: 'Lots of Phones' })
    expect(await recordLinkDevice(db, g.id, 'aaaaaaaaaaaaaaaa')).toBe(1)
    expect(await recordLinkDevice(db, g.id, 'aaaaaaaaaaaaaaaa')).toBe(1)
    let count = 0
    for (let i = 0; i < 12; i++) count = await recordLinkDevice(db, g.id, `phone${String(i).padStart(11, '0')}`)
    expect(count).toBe(10)
    const { guests } = await guestsWithReplies(db, eventId)
    expect(guests.find((x) => x.id === g.id)?.linkPhones).toBe(10)
  })

  it('stops the old token and forgets the phones on a new link', async () => {
    const g = await addGuest(db, eventId, { name: 'Renew Me' })
    await recordLinkDevice(db, g.id, 'bbbbbbbbbbbbbbbb')
    const token = await newGuestLinkToken(db, eventId, g.id)
    expect(token).toMatch(/^[0-9a-z]{12}$/)
    expect(token).not.toBe(g.token)
    expect(await guestByToken(db, eventId, g.token)).toBeNull()
    expect((await guestByToken(db, eventId, token!))?.name).toBe('Renew Me')
    const { guests } = await guestsWithReplies(db, eventId)
    expect(guests.find((x) => x.id === g.id)?.linkPhones).toBe(0)
    expect(await newGuestLinkToken(db, otherEventId, g.id)).toBeNull()
  })

  it('never takes over someone else’s reply with the same name from a guest link', async () => {
    const plain = await saveRsvp(db, {
      eventId,
      name: 'Kavya Iyer',
      attending: 'yes',
      guestCount: 3,
      functions: fns,
    })
    const g = await addGuest(db, eventId, { name: 'Kavya Iyer' })
    const own = await saveRsvp(db, {
      eventId,
      guestId: g.id,
      name: 'Kavya Iyer',
      attending: 'no',
      guestCount: 1,
      functions: [{ functionId: 'fn_wedding001', attending: false, count: 0 }],
    })
    expect(own.id).not.toBe(plain.id)
    expect(own.updated).toBe(false)
    const first = await db.select().from(schema.rsvps).where(eq(schema.rsvps.id, plain.id)).get()
    expect(first).toMatchObject({ attending: 'yes', guestCount: 3, guestId: null })
  })

  it('updates the guest’s own reply and keeps their phone and message when left empty', async () => {
    const g = await addGuest(db, eventId, { name: 'Anjali Nair', phone: '+919895099999' })
    const first = await saveRsvp(db, {
      eventId,
      name: 'Anjali',
      phone: '+919895099999',
      attending: 'yes',
      guestCount: 1,
      message: 'See you!',
      functions: fns,
    })
    const again = await saveRsvp(db, {
      eventId,
      guestId: g.id,
      replyId: first.id,
      name: 'Anjali Nair',
      attending: 'no',
      guestCount: 1,
      functions: [{ functionId: 'fn_wedding001', attending: false, count: 0 }],
    })
    expect(again).toEqual({ id: first.id, updated: true })
    const row = await db.select().from(schema.rsvps).where(eq(schema.rsvps.id, first.id)).get()
    expect(row).toMatchObject({
      attending: 'no',
      phone: '+919895099999',
      message: 'See you!',
      guestId: g.id,
      name: 'Anjali Nair',
    })
  })
})
