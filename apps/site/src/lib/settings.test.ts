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

  it('uses the defaults when the stored JSON is broken', async () => {
    const kv = fakeKv({ 'site:published': '{ not json' })
    expect((await loadSettings(kv, url())).settings).toEqual(defaultSiteSettings())
  })

  it('reads the published settings with a one-minute edge cache', async () => {
    const s = defaultSiteSettings()
    hero(s).words.headline = 'Stored headline'
    s.home.sections.find((x) => x.id === 'numbers')!.shown = false
    const kv = fakeKv({ 'site:published': JSON.stringify({ version: 3, settings: s }) })
    const r = await loadSettings(kv, url())
    expect(hero(r.settings).words.headline).toBe('Stored headline')
    expect(r.settings.home.sections.find((x) => x.id === 'numbers')!.shown).toBe(false)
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
    s.home.sections.splice(ids.indexOf('numbers'), 0, faq)
    s.home.sections.find((x) => x.id === 'reviews')!.shown = false
    const container = await AstroContainer.create()
    const html = await container.renderToString(HomeSections, { props: { settings: s } })
    expect(html).toContain('Our')
    expect(html).toContain('headline')
    expect(html).not.toContain('data-section="reviews"')
    expect(html.indexOf('data-section="faq"')).toBeLessThan(html.indexOf('data-section="numbers"'))
  })
})
