import { describe, expect, it } from 'vitest'
import { scrubBreadcrumb, scrubEvent, scrubText, workerSentryOptions } from '../src'

describe('what reaches Sentry', () => {
  it('blanks out emails and phone numbers, but keeps dates and IDs', () => {
    expect(scrubText('No account for priya.menon+test@example.co.in')).toBe('No account for [email]')
    expect(scrubText('Phone +91 98765 43210 or 098765-43210 or 9876543210')).toBe(
      'Phone [number] or [number] or [number]',
    )
    expect(scrubText('Event evt_M1yzcRQ2Spmz2FPR on 2026-11-27 failed')).toBe(
      'Event evt_M1yzcRQ2Spmz2FPR on 2026-11-27 failed',
    )
  })

  it('cuts a failed query at its bound values', () => {
    const text =
      'Failed query: insert into "rsvps" ("name", "note") values (?, ?)\nparams: Lakshmi Nair,See you at the haldi'
    const out = scrubText(text)
    expect(out).not.toContain('Lakshmi')
    expect(out).not.toContain('haldi')
    expect(out).toContain('insert into "rsvps"')
    const event = scrubEvent({ exception: { values: [{ value: text }] } })
    expect(event.exception!.values![0]!.value).not.toContain('Lakshmi')
  })

  it('drops the user, cookies, bodies and query strings', () => {
    const event = scrubEvent({
      message: 'RSVP from lakshmi@example.com failed',
      user: { id: 'usr_1', email: 'priya@example.com', ip_address: '203.0.113.7' },
      request: {
        url: 'https://api.linksmyevent.com/v1/public/media/a.webp?exp=1&sig=secret',
        query_string: 'exp=1&sig=secret',
        data: { name: 'Lakshmi', phone: '+919876543210' },
        cookies: { session: 'abc' },
        headers: { 'User-Agent': 'Chrome', Cookie: 'session=abc', 'CF-Connecting-IP': '203.0.113.7' },
      },
      exception: { values: [{ value: 'Duplicate phone 9876543210' }] },
      breadcrumbs: [
        { category: 'console', message: 'debug' },
        { category: 'fetch', data: { url: 'https://x.test/a?token=1' } },
      ],
    })
    expect(event).toEqual({
      message: 'RSVP from [email] failed',
      request: {
        url: 'https://api.linksmyevent.com/v1/public/media/a.webp',
        headers: { 'User-Agent': 'Chrome' },
      },
      exception: { values: [{ value: 'Duplicate phone [number]' }] },
      breadcrumbs: [{ category: 'fetch', data: { url: 'https://x.test/a' } }],
    })
  })

  it('is off without a DSN', () => {
    expect(workerSentryOptions({ ENVIRONMENT: 'dev' }, 'api')).toMatchObject({
      enabled: false,
      dsn: undefined,
    })
    expect(
      workerSentryOptions(
        {
          SENTRY_DSN: 'https://k@o1.ingest.sentry.io/2',
          ENVIRONMENT: 'production',
          CF_VERSION_METADATA: { id: 'v9' },
        },
        'render',
      ),
    ).toMatchObject({
      enabled: true,
      environment: 'production',
      release: 'v9',
      dataCollection: { userInfo: false, cookies: false, httpBodies: [], urlQueryParams: false },
      initialScope: { tags: { service: 'render' } },
    })
  })

  it('takes the ?query off the addresses in a "moved to another screen" note (the sign-in email is there)', () => {
    const crumb = scrubBreadcrumb({
      category: 'navigation',
      data: { from: '/account/signin', to: '/account/signin/code?email=priya@example.com' },
    })
    expect(crumb?.data).toEqual({ from: '/account/signin', to: '/account/signin/code' })
  })
})
