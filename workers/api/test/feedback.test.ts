import { schema } from '@linksmyevent/db'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { stepAt, totpCode } from '../src/admin/totp'
import { ADMIN, testApi } from './helpers'

type Api = Awaited<ReturnType<typeof testApi>>
type Client = Awaited<ReturnType<Api['signIn']>>
const json = async (res: Response) => (await res.json()) as any

let api: Api
let priya: Client
let meera: Client
let eventId: string

async function staff(email: string, role: string) {
  const c = await api.signIn(email, ADMIN)
  const user = (await api.db.select().from(schema.users).all()).find((u) => u.email === email)!
  await api.db
    .insert(schema.staff)
    .values({ id: `stf_${role}0000001`, userId: user.id, role: role as 'support' })
  const { secret } = await json(await c.post('/v1/admin/2fa/setup'))
  await c.post('/v1/admin/2fa/enable', { code: await totpCode(secret, stepAt()) })
  return c
}

beforeAll(async () => {
  api = await testApi()
  priya = await api.signIn('priya@example.com')
  meera = await api.signIn('meera@example.com')
  eventId = (
    await json(
      await priya.post('/v1/events', {
        occasion: 'wedding',
        primary: 'Priya',
        secondary: 'Rahul',
        mainDate: '2027-02-14',
      }),
    )
  ).event.id
})
afterAll(() => api.dispose())

describe('beta feedback from couples (task 1.25)', () => {
  let noteId: string

  it('takes a one-tap rating, then words and permission to write back', async () => {
    const res = await priya.post('/v1/feedback', { rating: 5, source: 'ready', eventId })
    expect(res.status).toBe(201)
    noteId = (await json(res)).id
    expect(noteId).toMatch(/^fbk_/)
    expect(
      (
        await priya.patch(`/v1/feedback/${noteId}`, {
          message: '  Loved the Royal design!  ',
          canContact: true,
        })
      ).status,
    ).toBe(200)
    const [row] = await api.db.select().from(schema.feedback).all()
    expect(row).toMatchObject({
      rating: 5,
      message: 'Loved the Royal design!',
      canContact: true,
      eventId,
      source: 'ready',
      status: 'new',
    })
  })

  it('needs a rating or some words', async () => {
    const res = await priya.post('/v1/feedback', { source: 'more', message: '   ' })
    expect(await json(res)).toMatchObject({
      error: { code: 'empty', message: 'Please choose how easy it was, or write a few words.' },
    })
    expect((await priya.post('/v1/feedback', { source: 'more', rating: 9 })).status).toBe(400)
  })

  it('never links someone else’s page, or lets them change your note', async () => {
    const res = await meera.post('/v1/feedback', { source: 'more', message: 'Hi', eventId })
    const id = (await json(res)).id
    expect((await api.db.select().from(schema.feedback).all()).find((f) => f.id === id)!.eventId).toBeNull()
    expect((await meera.patch(`/v1/feedback/${noteId}`, { message: 'changed' })).status).toBe(404)
  })

  it('accepts up to 20 notes a day from one person', async () => {
    for (let i = 0; i < 18; i++) await meera.post('/v1/feedback', { source: 'more', rating: 3 })
    expect((await meera.post('/v1/feedback', { source: 'more', rating: 3 })).status).toBe(201) // the 20th
    expect((await meera.post('/v1/feedback', { source: 'more', rating: 3 })).status).toBe(429)
  })
})

describe('feedback in admin', () => {
  it('shows notes with who sent them and their page, and how easy people found it', async () => {
    const support = await staff('support@linksmyevent.com', 'support')
    const { feedback, ratings } = await json(await support.get('/v1/admin/feedback'))
    const mine = feedback.find((f: { message: string }) => f.message === 'Loved the Royal design!')
    expect(mine).toMatchObject({ email: 'priya@example.com', eventId, canContact: true, rating: 5 })
    expect(ratings).toMatchObject({ total: 20, counts: { 5: 1, 3: 19 } }) // Meera's first note had words only
    expect(ratings.average).toBeCloseTo((5 + 57) / 20)
    expect((await json(await support.get('/v1/admin/overview'))).stats.newFeedback).toBe(21)

    expect((await support.post(`/v1/admin/feedback/${mine.id}/done`)).status).toBe(200)
    expect((await json(await support.get('/v1/admin/feedback?status=done'))).feedback).toHaveLength(1)
    const audit = await api.db.select().from(schema.auditLog).all()
    expect(audit.some((a) => a.action === 'feedback.done' && a.targetId === mine.id)).toBe(true)
  })

  it('lets designers read notes but not close them', async () => {
    const designer = await staff('design@linksmyevent.com', 'designer')
    expect((await designer.get('/v1/admin/feedback')).status).toBe(200)
    const any = (await json(await designer.get('/v1/admin/feedback'))).feedback[0]
    expect((await json(await designer.post(`/v1/admin/feedback/${any.id}/done`))).error.code).toBe(
      'not_allowed',
    )
  })
})
