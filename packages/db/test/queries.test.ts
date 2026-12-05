import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defaultContent, type EventContent } from '@linksmyevent/content'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  DbError,
  addGuest,
  createDb,
  groupIdFor,
  guestsWithReplies,
  importGuests,
  createEvent,
  ensurePersonalWorkspace,
  getEventForUser,
  getRole,
  isFlagOn,
  isSlugAvailable,
  forgetOldLink,
  keepOldLink,
  oldLinksOf,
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

let d1: D1Database
beforeAll(async () => {
  const t = await createTestD1()
  db = t.db
  d1 = t.d1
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

describe('old links (easy link change, 5 Dec 2026)', () => {
  async function page(user: string, slug: string) {
    const userId = await addUser(user)
    const workspaceId = await ensurePersonalWorkspace(db, { id: userId })
    return createEvent(db, { workspaceId, slug, content: wedding })
  }

  it('keeps an old name for its own page and nobody else', async () => {
    const a = await page('usr_old00001', 'anu-ravi')
    const b = await page('usr_old00002', 'meera-sam')
    expect(await keepOldLink(db, a.id, 'anu-ravi-old')).toEqual([])
    expect(await isSlugAvailable(db, 'anu-ravi-old')).toBe(false)
    expect(await isSlugAvailable(db, 'anu-ravi-old', b.id)).toBe(false)
    expect(await isSlugAvailable(db, 'anu-ravi-old', a.id)).toBe(true)
    // A name another page uses now is never "available", even to a page that once had it.
    expect(await isSlugAvailable(db, 'meera-sam', a.id)).toBe(false)
    await expect(
      createEvent(db, { workspaceId: a.workspaceId, slug: 'anu-ravi-old', content: wedding }),
    ).rejects.toMatchObject({
      code: 'slug_taken',
    })
    await forgetOldLink(db, a.id, 'anu-ravi-old')
    expect(await isSlugAvailable(db, 'anu-ravi-old')).toBe(true)
  })

  it('keeps three old names per page and drops the oldest', async () => {
    const a = await page('usr_old00003', 'tara-joe')
    expect(await keepOldLink(db, a.id, 'tara-joe-1')).toEqual([])
    expect(await keepOldLink(db, a.id, 'tara-joe-2')).toEqual([])
    expect(await keepOldLink(db, a.id, 'tara-joe-3')).toEqual([])
    expect(await keepOldLink(db, a.id, 'tara-joe-4')).toEqual(['tara-joe-1'])
    expect((await oldLinksOf(db, [a.id])).sort()).toEqual(['tara-joe-2', 'tara-joe-3', 'tara-joe-4'])
    expect(await isSlugAvailable(db, 'tara-joe-1')).toBe(true)
  })

  it('frees the old names when the page is deleted', async () => {
    const a = await page('usr_old00004', 'nisha-dev')
    await keepOldLink(db, a.id, 'nisha-dev-old')
    await db.delete(schema.events).where(eq(schema.events.id, a.id))
    expect(await oldLinksOf(db, [a.id])).toEqual([])
    expect(await isSlugAvailable(db, 'nisha-dev-old')).toBe(true)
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
      foodPerFunction: {
        fn_sangeet001: { Vegetarian: 4 },
        fn_wedding001: { Vegetarian: 4, 'Non-vegetarian': 2 },
      },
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

describe('groups, importing and food per function', () => {
  let eventId: string
  beforeAll(async () => {
    const userId = await addUser('usr_groups0001')
    const workspaceId = await ensurePersonalWorkspace(db, { id: userId })
    eventId = (await createEvent(db, { workspaceId, slug: 'groups-test', content: wedding })).id
  })

  it('foodPerFunction counts people per function and food', async () => {
    await saveRsvp(db, {
      eventId,
      name: 'Lakshmi',
      phone: '+919800000101',
      attending: 'yes',
      guestCount: 4,
      food: 'Vegetarian',
      functions: [
        { functionId: 'fn_sangeet001', attending: true, count: 4 },
        { functionId: 'fn_wedding001', attending: true, count: 4 },
      ],
    })
    await saveRsvp(db, {
      eventId,
      name: 'Ravi',
      phone: '+919800000102',
      attending: 'yes',
      guestCount: 2,
      food: 'Non-vegetarian',
      functions: [
        { functionId: 'fn_sangeet001', attending: false, count: 0 },
        { functionId: 'fn_wedding001', attending: true, count: 2 },
      ],
    })
    const { foodPerFunction } = await rsvpSummary(db, eventId)
    expect(foodPerFunction).toEqual({
      fn_sangeet001: { Vegetarian: 4 },
      fn_wedding001: { Vegetarian: 4, 'Non-vegetarian': 2 },
    })
  })

  it('groupIdFor matches groups whatever the case and spaces', async () => {
    const a = await groupIdFor(db, eventId, "bride's side")
    const b = await groupIdFor(db, eventId, "  Bride's   Side ")
    expect(a).toMatch(/^grp_/)
    expect(b).toBe(a)
    expect(await groupIdFor(db, eventId, '   ')).toBeNull()
    expect(await groupIdFor(db, eventId, null)).toBeNull()
    await addGuest(db, eventId, { name: 'Meena', group: "BRIDE'S SIDE" })
    const { guests } = await guestsWithReplies(db, eventId)
    expect(guests.find((g) => g.name === 'Meena')?.group).toBe("bride's side")
  })

  it('importGuests skips phones already on the list and repeats in the rows, and saves nothing on a dry run', async () => {
    await addGuest(db, eventId, { name: 'Already Here', phone: '+919800000201' })
    const rows = [
      { name: 'Already Here Again', phone: '+919800000201', partySize: 1, group: null, notes: null },
      { name: 'New One', phone: '+919800000202', partySize: 2, group: 'Office', notes: null },
      { name: 'New One Twice', phone: '+919800000202', partySize: 1, group: null, notes: null },
      { name: 'No Phone', phone: null, partySize: 1, group: 'office', notes: 'veg' },
      { name: 'no phone', phone: null, partySize: 1, group: null, notes: null },
      { name: 'Meena', phone: null, partySize: 1, group: null, notes: null },
    ]
    const before = (await guestsWithReplies(db, eventId)).guests.length
    const dry = await importGuests(db, eventId, rows, { dryRun: true })
    expect(dry).toEqual({ added: 2, alreadyOnList: 4, names: ['New One', 'No Phone'] })
    expect((await guestsWithReplies(db, eventId)).guests.length).toBe(before)
    const real = await importGuests(db, eventId, rows, { dryRun: false })
    expect(real).toEqual(dry)
    const { guests } = await guestsWithReplies(db, eventId)
    expect(guests.length).toBe(before + 2)
    expect(guests.find((g) => g.name === 'New One')).toMatchObject({ partySize: 2, group: 'Office' })
    expect(guests.find((g) => g.name === 'No Phone')).toMatchObject({ group: 'Office', notes: 'veg' })
  })

  it('adds 2000 guests in a handful of database statements', async () => {
    // Workers on the free plan allow few queries per request: an import must not grow with its rows.
    let prepared = 0
    const counting = new Proxy(d1, {
      get(target, prop) {
        if (prop === 'prepare')
          return (query: string) => {
            prepared++
            return target.prepare(query)
          }
        const value = Reflect.get(target, prop, target) as unknown
        return typeof value === 'function' ? value.bind(target) : value
      },
    })
    const counted = createDb(counting)
    const userId = await addUser('usr_bigimport1')
    const workspaceId = await ensurePersonalWorkspace(db, { id: userId })
    const big = (await createEvent(db, { workspaceId, slug: 'big-import', content: wedding })).id
    const rows = Array.from({ length: 2000 }, (_, i) => ({
      name: `Guest ${i} അനു "quoted" \\ back`,
      phone: i % 2 ? `+9198765${String(i).padStart(5, '0')}` : null,
      partySize: (i % 5) + 1,
      group: ['Bride', 'Groom', 'Office'][i % 3]!,
      notes: i % 7 ? null : 'Needs a ride',
    }))
    prepared = 0
    const res = await importGuests(counted, big, rows, { dryRun: false })
    expect(res.added).toBe(2000)
    expect(prepared).toBeLessThanOrEqual(10)
    const { guests } = await guestsWithReplies(db, big)
    expect(guests).toHaveLength(2000)
    const g7 = guests.find((g) => g.name === 'Guest 7 അനു "quoted" \\ back')
    expect(g7).toMatchObject({ phone: '+919876500007', partySize: 3, group: 'Groom', notes: 'Needs a ride' })
  }, 60_000)
})

describe('migration 0018: functions only', () => {
  it('turns a stored festive page into "other" and takes festive off designs', async () => {
    const user = await addUser('usr_festive')
    const workspaceId = await ensurePersonalWorkspace(db, { id: user, name: 'Priya Menon' })
    const event = await createEvent(db, { workspaceId, slug: 'old-festive-page', content: wedding })
    await d1
      .prepare(
        `UPDATE events SET occasion = 'festive', draft_content = json_set(draft_content, '$.occasion', 'festive') WHERE id = ?`,
      )
      .bind(event.id)
      .run()
    await d1
      .prepare(
        `INSERT INTO templates (id, slug, name, occasions, tags, created_at) VALUES (?, ?, ?, ?, '[]', ?)`,
      )
      .bind('tpl_old', 'old', 'Old', '["wedding","festive","other"]', new Date().toISOString())
      .run()
    const sql = readFileSync(join(import.meta.dirname, '../migrations/0018_no_festive.sql'), 'utf8')
    for (const statement of sql.split('--> statement-breakpoint')) await d1.prepare(statement).run()
    const row = await d1.prepare(`SELECT occasion FROM events WHERE id = ?`).bind(event.id).first()
    expect(row!.occasion).toBe('other')
    // The page's own content says the same, or the next save would bring the old word back.
    const draft = await d1
      .prepare(
        `SELECT json_extract(draft_content, '$.occasion') AS o, draft_content FROM events WHERE id = ?`,
      )
      .bind(event.id)
      .first()
    expect(draft!.o).toBe('other')
    expect(JSON.parse(draft!.draft_content as string).people).toEqual(wedding.people)
    const tpl = await d1.prepare(`SELECT occasions FROM templates WHERE id = 'tpl_old'`).first()
    expect(JSON.parse(tpl!.occasions as string)).toEqual(['wedding', 'other'])
  })
})
