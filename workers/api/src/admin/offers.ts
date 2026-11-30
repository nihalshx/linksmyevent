import { liveOffer, newId, offerEnd, OfferSchema, type Offer } from '@linksmyevent/content'
import { createDb, deleteOffer, getOffer, listOffers, saveOffer } from '@linksmyevent/db'
import type { Context, Hono } from 'hono'
import type { AppEnv } from '../app'
import type { Env } from '../env'
import { apiError } from '../errors'
import { SITE_KEYS, type Audit, type Guard } from './website'

/**
 * Offers (build roadmap Part 2; board AdminOffer): one offer drives the top bar, the pop-up and the plans.
 * Every change rewrites KV `site:offers` (offers not yet over), which the site's Worker reads.
 */
type C = Context<AppEnv>

async function writeOffers(env: Env) {
  const now = Date.now()
  const current = (await listOffers(createDb(env.DB))).filter((o) => offerEnd(o) > now)
  await env.KV.put(SITE_KEYS.offers, JSON.stringify(current))
}

async function parseOffer(c: C, id: string) {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>
  const parsed = OfferSchema.safeParse({ ...body, id, endedAt: body.endedAt ?? null })
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return {
      error: apiError(
        c,
        400,
        'invalid',
        issue ? `${issue.path.join(' › ')}: ${issue.message}` : 'This offer looks wrong.',
      ),
    }
  }
  return { offer: parsed.data }
}

export function registerOfferRoutes(app: Hono<AppEnv>, { guard, audit }: { guard: Guard; audit: Audit }) {
  const denied = guard('site.edit')

  app.get('/v1/admin/offers', async (c) => {
    const no = denied(c)
    if (no) return no
    return c.json({ offers: await listOffers(createDb(c.env.DB)) })
  })

  app.post('/v1/admin/offers', async (c) => {
    const no = denied(c)
    if (no) return no
    const { offer, error } = await parseOffer(c, newId('ofr'))
    if (error) return error
    await saveOffer(createDb(c.env.DB), offer, c.get('staff').id)
    await writeOffers(c.env)
    await audit(c, 'offer.save', 'offer', offer.id, { name: offer.name })
    return c.json({ offer })
  })

  app.put('/v1/admin/offers/:id', async (c) => {
    const no = denied(c)
    if (no) return no
    const db = createDb(c.env.DB)
    const before = await getOffer(db, c.req.param('id'))
    if (!before) return apiError(c, 404, 'not_found', 'No such offer.')
    const { offer, error } = await parseOffer(c, before.id)
    if (error) return error
    await saveOffer(db, { ...offer, endedAt: before.endedAt }, c.get('staff').id)
    await writeOffers(c.env)
    await audit(c, 'offer.save', 'offer', offer.id, { name: offer.name })
    return c.json({ offer })
  })

  app.post('/v1/admin/offers/:id/end', async (c) => {
    const no = denied(c)
    if (no) return no
    const db = createDb(c.env.DB)
    const offer = await getOffer(db, c.req.param('id'))
    if (!offer) return apiError(c, 404, 'not_found', 'No such offer.')
    const ended: Offer = { ...offer, endedAt: new Date().toISOString() }
    await saveOffer(db, ended, c.get('staff').id)
    await writeOffers(c.env)
    await audit(c, 'offer.end', 'offer', offer.id, { name: offer.name })
    return c.json({ offer: ended })
  })

  app.delete('/v1/admin/offers/:id', async (c) => {
    const no = denied(c)
    if (no) return no
    const db = createDb(c.env.DB)
    const offer = await getOffer(db, c.req.param('id'))
    if (!offer) return apiError(c, 404, 'not_found', 'No such offer.')
    if (Date.parse(offer.startsAt) <= Date.now())
      return apiError(c, 409, 'started', 'This offer has started. End it instead; it stays in the list.')
    await deleteOffer(db, offer.id)
    await writeOffers(c.env)
    await audit(c, 'offer.delete', 'offer', offer.id, { name: offer.name })
    return c.json({ ok: true })
  })
}

/** The offer showing now and the next one, for the site and for checks. */
export function registerPublicOffers(app: Hono<AppEnv>) {
  app.get('/v1/public/offers', async (c) => {
    const offers = (await c.env.KV.get<Offer[]>(SITE_KEYS.offers, 'json')) ?? []
    const now = new Date()
    const live = liveOffer(offers, now)
    const next =
      offers
        .filter((o) => Date.parse(o.startsAt) > now.getTime() && o.endedAt === null)
        .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0] ?? null
    return c.json({ live, next })
  })
}
