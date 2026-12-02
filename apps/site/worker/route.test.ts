import { describe, expect, it } from 'vitest'
import { routeRequest, toRender } from './route'

const r = (u: string) => routeRequest(new URL(u))

describe('routeRequest', () => {
  describe('old app addresses go to the same screen under /account', () => {
    it('the app home', () => {
      expect(r('https://app.linksmyevent.com/')).toEqual({
        kind: 'redirect',
        status: 301,
        to: 'https://linksmyevent.com/account',
      })
    })
    it('a screen with its query', () => {
      expect(r('https://app.linksmyevent.com/guests?remind=1')).toEqual({
        kind: 'redirect',
        status: 301,
        to: 'https://linksmyevent.com/account/guests?remind=1',
      })
    })
    it('staging', () => {
      expect(r('https://app.staging.linksmyevent.com/signin/code?email=a%40b.in')).toEqual({
        kind: 'redirect',
        status: 301,
        to: 'https://staging.linksmyevent.com/account/signin/code?email=a%40b.in',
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
