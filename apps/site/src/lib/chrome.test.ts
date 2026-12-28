import { defaultSiteSettings, type Offer, type SiteMediaMap, type SiteSettings } from '@linksmyevent/content'
import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { describe, expect, it } from 'vitest'
import Footer from '../components/Footer.astro'
import Header from '../components/Header.astro'
import HomeSections from '../components/home/HomeSections.astro'
import { templates } from '../content/templates'
import Base from '../layouts/Base.astro'
import { logoBox, siteChrome } from './chrome'

describe('a whole page', () => {
  const page = async (props: Record<string, unknown>) =>
    (await AstroContainer.create()).renderToString(Base, {
      props: { title: 'A page', description: 'A page.', ...props },
      request: new Request('https://linksmyevent.com/pricing'),
    })
  const chosen = () =>
    settings({
      brand: { colour: '#C2410C', badge: 'simple', logo: 'med_logo', favicon: 'med_icon' },
      ...line({ link: '/templates', linkText: 'See designs' }),
    })

  it('wears the built-in icon and logo, with no line, without settings (pages built ahead of time)', async () => {
    const html = await page({})
    expect(html).toMatch(/<link rel="icon" href="\/favicon\.svg"/)
    expect(html).toContain('href="/apple-touch-icon.png"')
    expect(html).not.toContain('data-announce')
    expect(html).not.toContain('site-media')
  })

  it('wears admin’s icon, logo and line when they are set', async () => {
    const html = await page({ settings: chosen(), media, apiOrigin: API })
    const icon = `${API}/v1/public/site-media/med_icon/favicon.png`
    expect(html).toMatch(new RegExp(`<link rel="icon" href="${icon}" type="image/png" sizes="192x192"`))
    expect(html).toMatch(new RegExp(`<link rel="apple-touch-icon" href="${icon}"`))
    expect(html).not.toContain('/favicon.svg')
    // Once in the header, once in the footer.
    expect(html.match(/site-media\/med_logo\/logo\.webp/g)).toHaveLength(2)
    expect(html).toContain('data-announce')
    expect(html).toContain('New designs are here.')
  })

  it('hides the line while an offer’s top bar shows', async () => {
    const live = { ...offer(true), startsAt: '2020-01-01T00:00:00.000Z', endsAt: '2999-01-01T00:00:00.000Z' }
    const html = await page({ settings: chosen(), media, apiOrigin: API, offer: live })
    expect(html).toContain('data-offer-bar')
    expect(html).not.toContain('data-announce')
  })
})

const API = 'https://api.example.com'
const now = new Date('2026-12-04T10:00:00Z')
const media: SiteMediaMap = {
  med_logo: { name: 'Our logo', kind: 'logo', width: 640, height: 160 },
  med_icon: { name: 'Our icon', kind: 'favicon', width: 192, height: 192 },
  med_sticker: { name: 'Rose', kind: 'sticker', width: 300, height: 300 },
}
const settings = (over: Partial<SiteSettings> = {}): SiteSettings => ({ ...defaultSiteSettings(), ...over })
const line = (over: Partial<SiteSettings['announcement']> = {}) => ({
  announcement: {
    ...defaultSiteSettings().announcement,
    enabled: true,
    text: 'New designs are here.',
    ...over,
  },
})
const offer = (bar: boolean): Offer => ({
  id: 'ofr_1',
  name: 'Wedding season',
  barLine: '30% off',
  popupTitle: 'Offer',
  popupWords: '',
  popupMediaId: null,
  plusPct: 30,
  startsAt: '2026-12-01T00:00:00.000Z',
  endsAt: '2026-12-20T00:00:00.000Z',
  endedAt: null,
  show: { bar, popup: false, plans: true },
})
const chrome = (s: SiteSettings, more: Partial<Parameters<typeof siteChrome>[0]> = {}) =>
  siteChrome({ settings: s, media, apiOrigin: API, offer: null, now, ...more })

describe('the website’s logo, small icon and top line (from admin’s settings)', () => {
  it('draws the built-in logo and icon and no line until admin sets them', () => {
    expect(chrome(settings())).toEqual({ logo: null, favicon: null, announcement: null })
    expect(siteChrome({ now })).toEqual({ logo: null, favicon: null, announcement: null })
  })

  it('uses the uploaded logo and icon, with their shapes', () => {
    const c = chrome(
      settings({ brand: { colour: '#C2410C', badge: 'simple', logo: 'med_logo', favicon: 'med_icon' } }),
    )
    expect(c.logo).toEqual({
      src: `${API}/v1/public/site-media/med_logo/logo.webp`,
      width: 640,
      height: 160,
    })
    expect(c.favicon).toEqual({ src: `${API}/v1/public/site-media/med_icon/favicon.png`, size: 192 })
  })

  it('keeps the built-in ones when the picture is missing, the wrong kind, or the API’s address is unknown', () => {
    const wrong = settings({
      brand: { colour: '#C2410C', badge: 'simple', logo: 'med_sticker', favicon: 'med_gone' },
    })
    expect(chrome(wrong)).toMatchObject({ logo: null, favicon: null })
    const ok = settings({
      brand: { colour: '#C2410C', badge: 'simple', logo: 'med_logo', favicon: 'med_icon' },
    })
    expect(chrome(ok, { apiOrigin: undefined })).toMatchObject({ logo: null, favicon: null })
  })

  it('fits a logo into its place without changing its shape', () => {
    expect(logoBox({ width: 640, height: 160 }, 34, 180)).toEqual({ width: 136, height: 34 })
    // A very wide logo is made less tall so it never pushes the buttons off a phone.
    expect(logoBox({ width: 800, height: 100 }, 34, 180)).toEqual({ width: 180, height: 23 })
    expect(logoBox({ width: 200, height: 200 }, 34, 180)).toEqual({ width: 34, height: 34 })
  })

  it('shows the line only while it is switched on and inside its dates, at the moment of the request', () => {
    const s = settings(line({ startsAt: '2026-12-04T10:00:00.000Z', endsAt: '2026-12-04T11:00:00.000Z' }))
    const shown = { text: 'New designs are here.', link: '/pricing', linkText: 'See plans' }
    expect(chrome(s, { now: new Date('2026-12-04T09:59:59Z') }).announcement).toBeNull()
    expect(chrome(s, { now: new Date('2026-12-04T10:00:00Z') }).announcement).toEqual(shown)
    expect(chrome(s, { now: new Date('2026-12-04T11:00:00Z') }).announcement).toBeNull()
  })

  it('hides the line while an offer’s top bar shows: the offer wins', () => {
    const s = settings(line())
    expect(chrome(s, { offer: offer(true) }).announcement).toBeNull()
    // An offer without a top bar, or one that has ended, does not hide it.
    expect(chrome(s, { offer: offer(false) }).announcement).not.toBeNull()
    expect(
      chrome(s, { offer: offer(true), now: new Date('2026-12-21T00:00:00Z') }).announcement,
    ).not.toBeNull()
  })

  it('shows the line without a link when the link or its words are empty', () => {
    expect(chrome(settings(line({ link: '' }))).announcement).toEqual({
      text: 'New designs are here.',
      link: null,
      linkText: 'See plans',
    })
    expect(chrome(settings(line({ linkText: ' ' }))).announcement?.link).toBeNull()
  })
})

describe('the header and footer', () => {
  const render = async (
    component: Parameters<AstroContainer['renderToString']>[0],
    props: Record<string, unknown>,
  ) => (await AstroContainer.create()).renderToString(component, { props })

  it('draw the built-in mark and name by default, and no line at the top', async () => {
    const header = await render(Header, {})
    expect(header).toContain('class="wordmark')
    expect(header).not.toContain('data-announce')
    expect(header).not.toContain('site-media')
    expect(await render(Footer, {})).toContain('/favicon.svg')
  })

  it('draw the uploaded logo instead of the mark and name, named "Linksmyevent", with its size set', async () => {
    const logo = { src: `${API}/v1/public/site-media/med_logo/logo.webp`, width: 640, height: 160 }
    const header = await render(Header, { logo })
    expect(header).toContain(`src="${logo.src}"`)
    expect(header).toMatch(/<img[^>]+width="136"[^>]+height="34"/)
    expect(header).toContain('aria-label="Linksmyevent home"')
    expect(header).not.toContain('class="wordmark')
    for (const variant of ['full', 'compact']) {
      const footer = await render(Footer, { logo, variant })
      expect(footer).toContain(`src="${logo.src}"`)
      expect(footer).toMatch(/<img[^>]+width="\d+"[^>]+height="\d+"/)
      expect(footer).toContain('aria-label="Linksmyevent home"')
      expect(footer).not.toContain('/favicon.svg')
    }
  })

  it('draws the line at the top with its link, as text only', async () => {
    const header = await render(Header, {
      announcement: { text: 'Hello <b>there</b>', link: '/templates', linkText: 'See designs' },
    })
    expect(header).toContain('data-announce')
    expect(header).toContain('Hello &lt;b&gt;there&lt;/b&gt;')
    expect(header).toMatch(/<a href="\/templates"[^>]*>\s*See designs\s*<\/a>/)
    const plain = await render(Header, { announcement: { text: 'Hello', link: null, linkText: '' } })
    expect(plain).toContain('data-announce')
    expect(plain.split('data-announce')[1]!.split('</div>')[0]).not.toContain('<a ')
  })
})

describe('designs on the home page', () => {
  const strip = (html: string) => [...html.matchAll(/data-strip-design="([^"]+)"/g)].map((m) => m[1])
  const render = async (s: SiteSettings) =>
    (await AstroContainer.create()).renderToString(HomeSections, { props: { settings: s } })
  const all = templates.map((t) => t.id)

  const cards = (html: string) => [...html.matchAll(/data-design-card="([^"]+)"/g)].map((m) => m[1])

  // Owner, 26 Dec 2026: the row still showed three designs when the website had twenty.
  it('the moving row shows every design, and the cards the first nine, when admin has chosen none', async () => {
    const html = await render(settings())
    expect(strip(html)).toEqual(all)
    expect(cards(html)).toEqual(all.slice(0, 9))
  })

  it('its pictures wait until the visitor gets near, and still show without JavaScript', async () => {
    const html = await render(settings())
    const row = html.slice(html.indexOf('data-section="strip"'), html.indexOf('data-section="how"'))
    const waiting = row.replace(/<noscript>[\s\S]*?<\/noscript>/g, '')
    expect(waiting).toContain('data-srcset')
    expect(waiting).not.toMatch(/\ssrc(set)?="[^"]*\/designs\//)
    expect(row).toMatch(/<noscript>\s*<img[^>]*\ssrc="\/designs\//)
  })

  it('shows admin’s designs in admin’s order, skipping ones the website does not have', async () => {
    const last = all.at(-1)!
    const html = await render(settings({ featuredDesigns: ['retired-design', last] }))
    // The row begins with them and goes on with all the others; the cards are only the chosen ones.
    expect(strip(html)).toEqual([last, ...all.slice(0, -1)])
    expect(cards(html)).toEqual([last])
  })
})
