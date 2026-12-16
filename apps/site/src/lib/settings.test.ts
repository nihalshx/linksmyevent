import { defaultSiteSettings, type SiteSettings } from '@linksmyevent/content'
import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { describe, expect, it } from 'vitest'
import HomeSections from '../components/home/HomeSections.astro'
import { heroLines, loadSettings, type SiteKv } from './settings'

type Call = { key: string; options: unknown }
function fakeKv(data: Record<string, string>) {
  const calls: Call[] = []
  const kv = {
    calls,
    async get(key: string, options?: unknown) {
      calls.push({ key, options })
      const raw = data[key]
      if (raw === undefined) return null
      const type =
        typeof options === 'object' && options && 'type' in options
          ? (options as { type: string }).type
          : 'text'
      return type === 'json' ? JSON.parse(raw) : raw
    },
  }
  return kv as unknown as SiteKv & { calls: Call[] }
}
const url = (q = '') => new URL(`https://linksmyevent.com/${q}`)
const hero = (s: SiteSettings) => s.home.sections.find((x) => x.id === 'hero')!

describe('loadSettings (build roadmap Part 2)', () => {
  it('uses the defaults without a KV binding', async () => {
    const r = await loadSettings(undefined, url())
    expect(r.settings).toEqual(defaultSiteSettings())
    expect(r.offers).toEqual([])
    expect(r.preview).toBe(false)
  })

  it('knows when admin has closed Pro (owner, 14 Dec 2026)', async () => {
    expect((await loadSettings(undefined, url())).proClosed).toBe(false)
    expect((await loadSettings(fakeKv({}), url())).proClosed).toBe(false)
    expect((await loadSettings(fakeKv({ 'site:plans': '{"proClosed":true}' }), url())).proClosed).toBe(true)
    expect((await loadSettings(fakeKv({ 'site:plans': '{"proClosed":false}' }), url())).proClosed).toBe(false)
    expect((await loadSettings(fakeKv({ 'site:plans': '"yes"' }), url())).proClosed).toBe(false)
  })

  it('uses the defaults when the stored JSON is broken', async () => {
    const kv = fakeKv({ 'site:published': '{ not json' })
    expect((await loadSettings(kv, url())).settings).toEqual(defaultSiteSettings())
  })

  it('reads the published settings with a one-minute edge cache', async () => {
    const s = defaultSiteSettings()
    hero(s).words.headline = 'Stored headline'
    s.home.sections.find((x) => x.id === 'team')!.shown = false
    const kv = fakeKv({ 'site:published': JSON.stringify({ version: 3, settings: s }) })
    const r = await loadSettings(kv, url())
    expect(hero(r.settings).words.headline).toBe('Stored headline')
    expect(r.settings.home.sections.find((x) => x.id === 'team')!.shown).toBe(false)
    const call = kv.calls.find((c) => c.key === 'site:published')!
    expect(call.options).toMatchObject({ cacheTtl: 60 })
  })

  it('reads a preview draft when the link has a token', async () => {
    const s = defaultSiteSettings()
    hero(s).words.headline = 'Draft headline'
    const kv = fakeKv({ 'site:preview:abc': JSON.stringify(s) })
    const r = await loadSettings(kv, url('?preview=abc'))
    expect(r.preview).toBe(true)
    expect(hero(r.settings).words.headline).toBe('Draft headline')
  })

  it('reads the names of the pictures beside the settings, published or previewed (Part 3)', async () => {
    const media = { med_haldi01: { name: 'Haldi at home', kind: 'photo', width: 1600, height: 1200 } }
    const s = defaultSiteSettings()
    const kv = fakeKv({
      'site:published': JSON.stringify({ version: 1, settings: s, media }),
      'site:preview:abc': JSON.stringify({ settings: s, media }),
    })
    expect((await loadSettings(kv, url())).media).toEqual(media)
    expect((await loadSettings(kv, url('?preview=abc'))).media).toEqual(media)
    expect((await loadSettings(undefined, url())).media).toEqual({})
  })

  it('drops media entries that are not a name and a shape', async () => {
    const kv = fakeKv({
      'site:published': JSON.stringify({
        version: 1,
        settings: defaultSiteSettings(),
        media: { med_ok: { name: 'Fine', kind: 'photo', width: 10, height: 10 }, med_bad: { name: 5 } },
      }),
    })
    expect(Object.keys((await loadSettings(kv, url())).media)).toEqual(['med_ok'])
  })
})

describe('heroLines', () => {
  it('splits the headline the way the hero is laid out', () => {
    expect(heroLines('One beautiful link for your wedding and all its functions')).toEqual([
      'One beautiful link',
      'for your wedding and',
      'all its',
      'functions',
    ])
    expect(heroLines('Hello')).toEqual(['Hello', '', '', ''])
  })
})

describe('HomeSections', () => {
  it('draws shown sections in the stored order with the stored words', async () => {
    const s = defaultSiteSettings()
    hero(s).words.headline = 'Our test headline'
    const ids = s.home.sections.map((x) => x.id)
    const faq = s.home.sections.splice(ids.indexOf('faq'), 1)[0]!
    s.home.sections.splice(ids.indexOf('team'), 0, faq)
    s.home.sections.find((x) => x.id === 'reviews')!.shown = false
    const container = await AstroContainer.create()
    const html = await container.renderToString(HomeSections, { props: { settings: s } })
    expect(html).toContain('Our')
    expect(html).toContain('headline')
    expect(html).not.toContain('data-section="reviews"')
    expect(html.indexOf('data-section="faq"')).toBeLessThan(html.indexOf('data-section="team"'))
  })
})

describe('the strip of designs', () => {
  // Owner, 16 Dec 2026: the moving row of designs ends with the way to all of them.
  it('has a "See all designs" button under the row, going to the designs page', async () => {
    const container = await AstroContainer.create()
    const html = await container.renderToString(HomeSections, { props: { settings: defaultSiteSettings() } })
    const strip = html.slice(html.indexOf('data-section="strip"'), html.indexOf('data-section="designs"'))
    expect(strip).toMatch(/<a[^>]*href="\/templates"[^>]*data-strip-all[^>]*>\s*See all designs\s*<\/a>/)
  })
})

describe('home reviews (plan 2026-12-02-website-pages-and-blog, final check)', () => {
  it('shows at most 12 verified reviews and links to the Reviews page', async () => {
    const s = defaultSiteSettings()
    s.reviews = Array.from({ length: 20 }, (_, i) => ({
      id: `r${i}`,
      names: `Couple ${i}`,
      stars: 5 as const,
      quote: `Quote ${i}`,
      pageUrl: null,
      verified: true,
    }))
    const container = await AstroContainer.create()
    const html = await container.renderToString(HomeSections, { props: { settings: s } })
    expect(html.match(/data-review(?=[\s>])/g)).toHaveLength(12)
    expect(html).toContain('href="/reviews"')
  })
})

describe('design details from admin (plan 2026-12-02-admin-support-and-data, Task 2)', () => {
  it('is empty without KV', async () => {
    expect((await loadSettings(undefined, url())).designs).toEqual({})
  })
  it('reads each design’s New badge day and drops anything malformed', async () => {
    const kv = fakeKv({
      'site:designs': JSON.stringify({
        celeste: { newUntil: '2027-01-31', shows: ['Countdown'] },
        starter: { newUntil: null },
        broken: { newUntil: '31-01-2027' },
        'Bad Id': { newUntil: '2027-01-31' },
      }),
    })
    const { designs } = await loadSettings(kv, url())
    expect(designs).toEqual({ celeste: { newUntil: '2027-01-31' }, starter: { newUntil: null } })
    expect(kv.calls.find((c) => c.key === 'site:designs')!.options).toMatchObject({ cacheTtl: 60 })
  })
})
