import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { EventContent } from '@linksmyevent/content'
import { Miniflare } from 'miniflare'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  backupDatabase,
  backupStatements,
  backupTime,
  createEvent,
  ensurePersonalWorkspace,
  pruneBackups,
  saveRsvp,
  schema,
  sqlValue,
} from '../src'
import { createTestD1 } from '../src/testing'

const wedding: EventContent = JSON.parse(
  readFileSync(join(import.meta.dirname, '../../content/samples/wedding-5-functions.json'), 'utf8'),
)
type T = Awaited<ReturnType<typeof createTestD1>>
let t: T
let empty: Miniflare

async function gunzipText(obj: R2ObjectBody | null) {
  const stream = new Response(await obj!.arrayBuffer()).body!.pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).text()
}

/** Every user table's rows, in rowid order. */
async function snapshot(d1: D1Database) {
  const { results } = await d1
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' ORDER BY name",
    )
    .all<{ name: string }>()
  const out: Record<string, unknown[]> = {}
  for (const { name } of results)
    out[name] = (await d1.prepare(`SELECT * FROM "${name}" ORDER BY rowid`).all()).results
  return out
}

beforeAll(async () => {
  t = await createTestD1()
  // A realistic little database, with text that is hard to copy correctly.
  await t.db.insert(schema.users).values([
    { id: 'usr_a', email: 'priya@example.com', name: "Priya O'Brien-Menon" },
    {
      id: 'usr_b',
      email: 'anjali@example.com',
      name: 'അഞ്ജലി 🌸',
      suspendedReason: 'line one\nline two\r\nwith "quotes"',
    },
    { id: 'usr_c', email: 'empty@example.com', name: '' },
  ])
  const wsp = await ensurePersonalWorkspace(t.db, { id: 'usr_a' })
  const event = await createEvent(t.db, { workspaceId: wsp, slug: 'priya-rahul', content: wedding })
  await saveRsvp(t.db, {
    eventId: event.id,
    name: 'Lakshmi',
    phone: '+919876543210',
    attending: 'yes',
    guestCount: 2,
    functions: wedding.functions.map((f) => ({ functionId: f.id, attending: true, count: 2 })),
    food: 'Vegetarian',
    message: "Can't wait!\nSee you there.",
  })
  // Someone is signed in, and a sign-in code is waiting: neither belongs in a backup.
  await t.db.insert(schema.sessions).values({
    id: 'ses_a',
    token: 'live-session-token-abc',
    userId: 'usr_a',
    expiresAt: new Date('2027-01-01T00:00:00Z'),
  })
  await t.db.insert(schema.verifications).values({
    id: 'ver_a',
    identifier: 'sign-in-otp-priya@example.com',
    value: 'waiting-code-123456',
    expiresAt: new Date('2027-01-01T00:00:00Z'),
  })
  // A payment and a coupon are backed up; Razorpay's event ids are not.
  await t.db.insert(schema.billingPayments).values({
    id: 'bpy_a',
    workspaceId: wsp,
    userId: 'usr_a',
    kind: 'plan',
    plan: 'plus',
    period: 'yearly',
    amountPaise: 400000,
    listPaise: 400000,
    status: 'paid',
    invoiceNumber: 'LME/2026-27/000001',
  })
  await t.db.insert(schema.webhookEvents).values({
    id: 'razorpay-event-abc',
    type: 'payment.captured',
    receivedAt: new Date('2026-11-27T10:00:00Z'),
  })
  empty = new Miniflare({ modules: true, script: 'export default {}', d1Databases: { DB: 'restore' } })
})
afterAll(async () => {
  await t.dispose()
  await empty.dispose()
})

describe('nightly backup (task 1.24)', () => {
  it('writes values as one-line SQL', () => {
    expect(sqlValue(null)).toBe('NULL')
    expect(sqlValue(42)).toBe('42')
    expect(sqlValue(0.1)).toBe('0.1')
    expect(sqlValue("it's")).toBe("'it''s'")
    expect(sqlValue('a\nb')).toBe("'a'||char(10)||'b'")
    expect(sqlValue(new Uint8Array([0, 255]))).toBe("X'00ff'")
  })

  it('copies the whole database to R2, and restores into an empty database exactly', async () => {
    const now = new Date('2026-11-27T20:17:00Z')
    const result = await backupDatabase(t.d1, t.r2, { prefix: 'd1/', now })
    expect(result).toMatchObject({ key: 'd1/2026-11-27T20-17-00-000Z.sql.gz', startedAt: now.toISOString() })
    expect(result.tables).toBeGreaterThanOrEqual(19)
    expect(result.rows).toBeGreaterThan(5)

    const obj = await t.r2.get(result.key)
    expect(obj?.httpMetadata?.contentType).toBe('application/gzip')
    expect(obj?.size).toBe(result.bytes)
    const sql = await gunzipText(obj)
    expect(sql.split('\n')[1]).toBe('PRAGMA defer_foreign_keys=TRUE;')

    const restored = (await empty.getD1Database('DB')) as unknown as D1Database
    await restored.batch(backupStatements(sql).map((s) => restored.prepare(s)))
    // Everything comes back except who was signed in and sign-in codes: those tables come back empty.
    expect(sql).not.toContain('live-session-token-abc')
    expect(sql).not.toContain('waiting-code-123456')
    const back = await snapshot(restored)
    expect(back.sessions).toEqual([])
    expect(back.verifications).toEqual([])
    expect(sql).not.toContain('razorpay-event-abc')
    expect(back.billing_payments).toHaveLength(1)
    expect(back).toEqual({ ...(await snapshot(t.d1)), sessions: [], verifications: [], webhook_events: [] })
    // indexes come back too
    const indexes = async (d1: D1Database) =>
      (
        await d1
          .prepare(
            "SELECT name, sql FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL ORDER BY name",
          )
          .all()
      ).results
    expect(await indexes(restored)).toEqual(await indexes(t.d1))
  })

  it('splits big backups into equal parts', async () => {
    // ~12 MB of text that doesn't compress much: more than one 5 MiB part.
    const big = await createTestD1()
    const random = (n: number) => {
      const out = new Uint8Array(n)
      for (let i = 0; i < n; i += 65_536) crypto.getRandomValues(out.subarray(i, i + 65_536))
      return out
    }
    const chunk = () => Array.from(random(400_000), (b) => b.toString(36)).join('')
    for (let i = 0; i < 16; i++) {
      await big.db
        .insert(schema.users)
        .values({ id: `usr_big${i}`, email: `big${i}@example.com`, name: 'Big', suspendedReason: chunk() })
    }
    const result = await backupDatabase(big.d1, big.r2, { partBytes: 5 * 1024 * 1024 })
    expect(result.bytes).toBeGreaterThan(5 * 1024 * 1024)
    const sql = await gunzipText(await big.r2.get(result.key))
    expect(sql).toContain('usr_big15')
    await big.dispose()
  }, 120_000)

  it('keeps 30 days of backups', async () => {
    for (const day of ['2026-10-20', '2026-10-27', '2026-10-29', '2026-11-26']) {
      await t.r2.put(`d1/${day}T20-17-00-000Z.sql.gz`, 'x')
    }
    await t.r2.put('other/2020-01-01T00-00-00-000Z.sql.gz', 'not a backup')
    expect(backupTime('d1/2026-10-28T20-17-00-000Z.sql.gz')).toBe(Date.parse('2026-10-28T20:17:00Z'))
    const removed = await pruneBackups(t.r2, { prefix: 'd1/', now: new Date('2026-11-27T20:17:00Z') })
    expect(removed).toBe(2)
    const left = (await t.r2.list({ prefix: 'd1/' })).objects.map((o) => o.key).sort()
    expect(left).toEqual([
      'd1/2026-10-29T20-17-00-000Z.sql.gz',
      'd1/2026-11-26T20-17-00-000Z.sql.gz',
      'd1/2026-11-27T20-17-00-000Z.sql.gz',
    ])
    expect(await t.r2.head('other/2020-01-01T00-00-00-000Z.sql.gz')).not.toBeNull()
  })
})
