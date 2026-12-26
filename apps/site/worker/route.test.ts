import { describe, expect, it } from 'vitest'
import { pageIsReal, routeRequest, toRender, wantsSiteNotFound } from './route'

const r = (u: string) => routeRequest(new URL(u))

describe('routeRequest', () => {
  describe('page links on the main address forward to the page’s own address (Part 8d)', () => {
    const p = (u: string) => routeRequest(new URL(u), 'linksmyevent.com')
    it('forwards a page path to its own address', () => {
      expect(p('https://linksmyevent.com/anu-rahul')).toEqual({
        kind: 'forward',
        page: 'anu-rahul',
        to: 'https://anu-rahul.linksmyevent.com/',
      })
      expect(p('https://linksmyevent.com/Anu-Rahul/photos?x=1')).toEqual({
        kind: 'forward',
        page: 'anu-rahul',
        to: 'https://anu-rahul.linksmyevent.com/photos?x=1',
      })
      expect(p('https://linksmyevent.com/anu-rahul/')).toEqual({
        kind: 'forward',
        page: 'anu-rahul',
        to: 'https://anu-rahul.linksmyevent.com/',
      })
    })
    it('asks the page server whether a page is real, marked as coming from the website', async () => {
      const asked: Request[] = []
      const render = (status: number) => ({
        fetch: async (req: Request) => {
          asked.push(req)
          return new Response('', { status })
        },
      })
      const url = new URL('https://linksmyevent.com/anu-rahul/photos?x=1')
      expect(await pageIsReal(render(200), url, 'anu-rahul')).toBe(true)
      expect(await pageIsReal(render(401), url, 'anu-rahul')).toBe(true)
      expect(await pageIsReal(render(404), url, 'no-such-page')).toBe(false)
      expect(asked[0]!.url).toBe('https://linksmyevent.com/anu-rahul')
      expect(asked[0]!.method).toBe('HEAD')
      expect(asked[0]!.headers.get('x-lme-site')).toBe('1')
    })
    it('treats a page server that fails as a real page, so a guest is never wrongly told "not found"', async () => {
      const broken = {
        fetch: async () => {
          throw new Error('down')
        },
      }
      expect(await pageIsReal(broken, new URL('https://linksmyevent.com/anu-rahul'), 'anu-rahul')).toBe(true)
    })
    it('keeps page files, the account and unknown paths on the website', () => {
      expect(p('https://linksmyevent.com/_demo/celeste')).toEqual({ kind: 'event' })
      expect(p('https://linksmyevent.com/_al/evt_x/data.json')).toEqual({ kind: 'event' })
      expect(p('https://linksmyevent.com/account/guests')).toEqual({ kind: 'account' })
      expect(p('https://linksmyevent.com/pricing')).toEqual({ kind: 'notFound' })
    })
    it('only forwards from the main address itself', () => {
      expect(p('https://staging.linksmyevent.com/anu-rahul')).toEqual({ kind: 'event' })
    })
    it('keeps pages on paths when no page host is set', () => {
      expect(r('https://staging.linksmyevent.com/anu-rahul')).toEqual({ kind: 'event' })
    })
    it('no longer knows the app address', () => {
      expect(p('https://app.linksmyevent.com/guests').kind).not.toBe('redirect')
      expect(r('https://app.staging.linksmyevent.com/').kind).not.toBe('redirect')
    })
  })

  // Owner, 26 Dec 2026: birthdays and baby showers are hidden until they have designs; the Simple design is gone.
  describe('pages hidden for now open the designs', () => {
    it.each(['/birthday-invitation-link', '/baby-shower-invitation/', '/templates/simple'])('%s', (path) => {
      expect(r(`https://linksmyevent.com${path}`)).toEqual({
        kind: 'redirect',
        status: 302,
        to: 'https://linksmyevent.com/templates',
      })
    })
  })

  describe('the website’s sign-in words open the account’s sign-in', () => {
    it('/signup keeps the query', () => {
      expect(r('https://linksmyevent.com/signup?design=celeste')).toEqual({
        kind: 'redirect',
        status: 302,
        to: 'https://linksmyevent.com/account/signup?design=celeste',
      })
    })
    it('/signin', () => {
      expect(r('https://linksmyevent.com/signin')).toEqual({
        kind: 'redirect',
        status: 302,
        to: 'https://linksmyevent.com/account/signin',
      })
    })
  })

  it.each(['/account', '/account/', '/account/page/functions', '/account/assets/index-a1.js'])(
    'forwards %s to the account',
    (p) => {
      expect(r(`https://linksmyevent.com${p}`)).toEqual({ kind: 'account' })
    },
  )

  describe('what the site already did', () => {
    it('drops www', () => {
      expect(r('https://www.linksmyevent.com/pricing')).toEqual({
        kind: 'redirect',
        status: 301,
        to: 'https://linksmyevent.com/pricing',
      })
    })
    it('sends a page link to the page server', () => {
      expect(r('https://linksmyevent.com/priya-rahul')).toEqual({ kind: 'event' })
    })
    it('lower-cases a typed page link', () => {
      expect(r('https://linksmyevent.com/Priya-Rahul')).toEqual({
        kind: 'redirect',
        status: 301,
        to: 'https://linksmyevent.com/priya-rahul',
      })
    })
    it('sends a page’s own files and replies to the page server', () => {
      expect(r('https://linksmyevent.com/_rsvp')).toEqual({ kind: 'event' })
    })
    it('sends the page password form to the page server', () => {
      expect(r('https://linksmyevent.com/_pass')).toEqual({ kind: 'event' })
    })
    it('sends wishes and the page’s song to the page server (Part 8)', () => {
      expect(r('https://linksmyevent.com/_wish')).toEqual({ kind: 'event' })
      expect(r('https://linksmyevent.com/_a/evt_abc123/song.mp3')).toEqual({ kind: 'event' })
    })
    it('only the word account is the account', () => {
      expect(r('https://linksmyevent.com/accounts-team')).toEqual({ kind: 'event' })
      expect(r('https://linksmyevent.com/pricing-old')).toEqual({ kind: 'event' })
    })
    it('anything else is not found', () => {
      expect(r('https://linksmyevent.com/wp-admin.php')).toEqual({ kind: 'notFound' })
    })
  })
})

describe('toRender (plan 2026-12-02-sharing-and-team, Task 5)', () => {
  it('marks requests the website sends to the page server, keeping everything else', async () => {
    const req = new Request('https://linksmyevent.com/_rsvp', {
      method: 'POST',
      body: 'name=Lakshmi',
      headers: { cookie: 'lme_pass_evt=1', 'content-type': 'application/x-www-form-urlencoded' },
    })
    const out = toRender(req)
    expect(out.headers.get('x-lme-site')).toBe('1')
    expect(out.url).toBe('https://linksmyevent.com/_rsvp')
    expect(out.method).toBe('POST')
    expect(out.headers.get('cookie')).toBe('lme_pass_evt=1')
    expect(await out.text()).toBe('name=Lakshmi')
  })
})

describe('wantsSiteNotFound (staging audit, 5 Dec 2026)', () => {
  const page404 = new Response('<h1>This link doesn’t go anywhere</h1>', {
    status: 404,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  })
  const get = (u: string) => new Request(u)
  it('a mistyped website address that is no page shows the website’s own not-found page', () => {
    expect(wantsSiteNotFound(get('https://staging.linksmyevent.com/pricng'), page404)).toBe(true)
  })
  it('keeps the page server’s answer for real pages, replies and files', () => {
    const ok = new Response('<h1>Anu & Rahul</h1>', { headers: { 'content-type': 'text/html' } })
    expect(wantsSiteNotFound(get('https://staging.linksmyevent.com/anu-rahul'), ok)).toBe(false)
    const post = new Request('https://staging.linksmyevent.com/_rsvp', { method: 'POST' })
    expect(wantsSiteNotFound(post, page404)).toBe(false)
    const file = new Response('', { status: 404, headers: { 'content-type': 'image/webp' } })
    expect(wantsSiteNotFound(get('https://staging.linksmyevent.com/_a/x.webp'), file)).toBe(false)
  })
})
