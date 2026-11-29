import { createDb, getPublishedTemplate, getTemplateBySlug, listPublishedTemplates } from '@linksmyevent/db'
import { kvKeys } from '@linksmyevent/renderer'
import type { Hono } from 'hono'
import type { AppEnv } from '../app'
import { apiError } from '../errors'
import { verifyPreview } from '../signed'

/**
 * Which version of a design to show on a sample page (the render worker asks through its service
 * binding): the published one for the website's "Try it live", or, with a private link made in admin
 * (?version&exp&sig, an hour), any uploaded version in review. Design facts only: no couples, no guests.
 */
export function registerPublicDesigns(app: Hono<AppEnv>) {
  app.get('/v1/public/designs/:slug', async (c) => {
    const db = createDb(c.env.DB)
    const slug = c.req.param('slug')
    const version = c.req.query('version')
    if (version) {
      const ok = await verifyPreview(
        c.env.BETTER_AUTH_SECRET,
        slug,
        version,
        Number(c.req.query('exp')),
        c.req.query('sig') ?? '',
      )
      const template = ok ? await getTemplateBySlug(db, slug) : undefined
      if (!template || !(await c.env.KV.get(kvKeys.template(slug, version))))
        return apiError(c, 404, 'not_found', 'No such design.')
      return c.json(
        {
          design: {
            id: template.slug,
            name: template.name,
            version,
            tier: template.tier,
            occasions: template.occasions,
          },
        },
        200,
        { 'Cache-Control': 'no-store' },
      )
    }
    const template = await getPublishedTemplate(db, slug)
    const listed = template && (await listPublishedTemplates(db)).find((t) => t.id === template.id)
    if (!template?.version || !listed) return apiError(c, 404, 'not_found', 'No such design.')
    return c.json(
      {
        design: {
          id: template.id,
          name: template.name,
          version: template.version,
          tier: template.tier,
          occasions: listed.occasions,
        },
      },
      200,
      { 'Cache-Control': 'public, max-age=300' },
    )
  })
}
