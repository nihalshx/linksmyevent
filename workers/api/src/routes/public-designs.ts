import { createDb, getPublishedTemplate, listPublishedTemplates } from '@linksmyevent/db'
import type { Hono } from 'hono'
import type { AppEnv } from '../app'
import { apiError } from '../errors'

/**
 * Which version of a design is published, for the website's "Try it live" sample pages (the render
 * worker asks through its service binding). Design facts only: no couples, no guests.
 */
export function registerPublicDesigns(app: Hono<AppEnv>) {
  app.get('/v1/public/designs/:slug', async (c) => {
    const db = createDb(c.env.DB)
    const template = await getPublishedTemplate(db, c.req.param('slug'))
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
