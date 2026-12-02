import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { createApp } from '../src/app'

const env = { ENVIRONMENT: 'dev', APP_ORIGIN: 'https://app.example.com' } as never

describe('api', () => {
  it('answers the health route', async () => {
    const res = await createApp().request('/v1/health', {}, env)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, service: 'api', env: 'dev' })
  })

  it('returns the standard error shape for unknown routes', async () => {
    const res = await createApp().request('/nope', {}, env)
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: { code: 'not_found', message: 'We could not find that.' } })
  })

  it('rejects signed-in writes from other origins', async () => {
    const res = await createApp().request(
      '/v1/events',
      { method: 'POST', headers: { origin: 'https://priya-rahul.linksmyevent.com' } },
      env,
    )
    expect(res.status).toBe(403)
  })

  it('lets public writes through the origin check', async () => {
    const res = await createApp().request(
      '/v1/public/events/evt_1/rsvp',
      { method: 'POST', headers: { origin: 'https://priya-rahul.linksmyevent.com' } },
      env,
    )
    expect(res.status).not.toBe(403) // not blocked by the origin check (the body is empty, so 400)
  })

  // The account lives on the website (build roadmap Part 1): its origin is the website's.
  describe('the account on the website', () => {
    const site = { ENVIRONMENT: 'dev', APP_ORIGIN: 'https://linksmyevent.com' } as never
    it('accepts signed-in writes from the website', async () => {
      const res = await createApp().request(
        '/v1/events',
        { method: 'POST', headers: { origin: 'https://linksmyevent.com' } },
        site,
      )
      expect(res.status).not.toBe(403) // past the origin check (no session, so 401)
    })
    it('refuses them from the old app address', async () => {
      const res = await createApp().request(
        '/v1/events',
        { method: 'POST', headers: { origin: 'https://app.linksmyevent.com' } },
        site,
      )
      expect(res.status).toBe(403)
      expect(((await res.json()) as { error: { code: string } }).error.code).toBe('bad_origin')
    })
    it('is configured for staging and production', () => {
      const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8')
      const origin = (env: string) =>
        toml.split(`[env.${env}.vars]`)[1]!.match(/^APP_ORIGIN = "([^"]+)"/m)![1]
      expect(origin('staging')).toBe('https://staging.linksmyevent.com')
      expect(origin('production')).toBe('https://linksmyevent.com')
    })
  })
})

describe('what an error leaves in the logs', () => {
  it('never the bound values of a failed query', async () => {
    const { errorLabel } = await import('../src/errors')
    const err = new Error('Failed query: insert into "guests" ("name") values (?)\nparams: Lakshmi Nair', {
      cause: new Error('D1_ERROR: database is locked'),
    })
    err.name = 'DrizzleQueryError'
    expect(errorLabel(err)).toBe('DrizzleQueryError: D1_ERROR: database is locked')
    expect(errorLabel(new TypeError('x is not a function'))).toBe('TypeError: x is not a function')
    expect(errorLabel('boom')).toBe('unknown')
  })
})
