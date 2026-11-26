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
})
