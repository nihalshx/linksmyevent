import { defaultSiteSettings, type Offer } from '@linksmyevent/content'
import { ToastProvider } from '@linksmyevent/ui'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BrandPicture } from '../src/components/website/BrandPicture'
import { FeaturedDesigns } from '../src/components/website/FeaturedDesigns'
import { HeroDesign } from '../src/components/website/HeroDesign'
import { FirstPopup, popupToSave } from '../src/components/website/FirstPopup'
import { TopLine } from '../src/components/website/TopLine'
import type { SiteMedia } from '../src/lib/website'

/** The screens as first drawn, with what the API would have answered already in hand. */
function draw(node: ReactNode, data: { templates?: unknown[]; offers?: Offer[] } = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } })
  qc.setQueryData(['admin', 'templates'], { templates: data.templates ?? [] })
  qc.setQueryData(['admin', 'offers'], data.offers ?? [])
  return renderToStaticMarkup(
    <QueryClientProvider client={qc}>
      <ToastProvider>{node}</ToastProvider>
    </QueryClientProvider>,
  )
}
// As the API sends them: the website knows a design by its slug (`starter`), not by the row's id (`tpl_starter`).
const design = (slug: string, name: string, status = 'published', tier = 'free') => ({
  id: `tpl_${slug}`,
  slug,
  name,
  status,
  tier,
})
const rows = (html: string) => [...html.matchAll(/<li[^>]*data-id="([^"]+)"/g)].map((m) => m[1])
const noop = () => {}

describe('Website → Designs on the home page', () => {
  const templates = [
    design('celeste', 'Céleste', 'published', 'premium'),
    design('starter', 'Simple'),
    design('old-one', 'Old one', 'retired'),
    design('wip', 'Not ready', 'draft'),
  ]

  it('lists the published designs, unticked, when none is chosen', () => {
    const html = draw(<FeaturedDesigns value={[]} onChange={noop} />, { templates })
    expect(rows(html)).toEqual(['celeste', 'starter'])
    expect(html).not.toContain('checked=""')
    expect(html).toContain('Tick none and the home page shows every design')
    expect(html).not.toContain('Move ')
  })

  it('puts the chosen designs first, in their order, each with real up and down buttons', () => {
    const html = draw(<FeaturedDesigns value={['starter', 'celeste']} onChange={noop} />, { templates })
    expect(rows(html)).toEqual(['starter', 'celeste'])
    expect(html).toContain('1. Simple')
    expect(html).toContain('2. Céleste')
    expect(html).toMatch(/<button[^>]*aria-label="Move Simple up"[^>]*disabled=""/)
    expect(html).toMatch(/<button[^>]*aria-label="Move Simple down"/)
    expect(html).toMatch(/<button[^>]*aria-label="Move Céleste down"[^>]*disabled=""/)
  })

  it('says so when a chosen design is no longer published', () => {
    const html = draw(<FeaturedDesigns value={['old-one', 'starter']} onChange={noop} />, { templates })
    expect(rows(html)).toEqual(['old-one', 'starter', 'celeste'])
    expect(html).toContain('Not published any more: the website skips it')
  })
})

describe('Website → Line at the top of the website', () => {
  const line = { ...defaultSiteSettings().announcement, enabled: true, text: 'New designs are here.' }
  const offer: Offer = {
    id: 'ofr_1',
    name: 'Season',
    barLine: '30% off',
    popupTitle: 'Offer',
    popupWords: '',
    popupMediaId: null,
    plusPct: 30,
    proPct: 30,
    startsAt: '2020-01-01T00:00:00.000Z',
    endsAt: '2999-01-01T00:00:00.000Z',
    endedAt: null,
    show: { bar: true, popup: false, plans: true },
  }

  it('shows the dates in India time, with labels, and says the offer bar wins', () => {
    const html = draw(
      <TopLine
        value={{ ...line, startsAt: '2026-12-10T04:00:00.000Z', endsAt: '2999-12-12T18:45:00.000Z' }}
        onChange={noop}
      />,
    )
    expect(html).toContain('Line at the top of the website')
    expect(html).toContain('Starts (India time)')
    expect(html).toContain('value="2026-12-10T09:30"')
    expect(html).toContain('value="2999-12-13T00:15"')
    expect(html).toContain('the offer wins and this line stays hidden')
    expect(html.match(/type="datetime-local"/g)).toHaveLength(2)
    expect(html).toContain('Remove the start')
  })

  it('says when it is switched off, has no words, or is hidden by a live offer bar', () => {
    expect(draw(<TopLine value={{ ...line, enabled: false }} onChange={noop} />)).toContain('Switched off.')
    expect(draw(<TopLine value={{ ...line, text: '' }} onChange={noop} />)).toContain(
      'Add the words to show it.',
    )
    expect(draw(<TopLine value={line} onChange={noop} />)).toContain('Shows until you switch it off.')
    expect(draw(<TopLine value={line} onChange={noop} />, { offers: [offer] })).toContain('Hidden for now')
  })
})

describe('Website → Logo and small icon', () => {
  const media = [
    { id: 'med_l1', kind: 'logo', name: 'Gold logo', width: 640, height: 160 },
    { id: 'med_i1', kind: 'favicon', name: 'Gold icon', width: 192, height: 192 },
    { id: 'med_s1', kind: 'sticker', name: 'Rose', width: 300, height: 300 },
  ] as SiteMedia[]

  it('offers our drawn logo and the uploaded logos only, with an upload button', () => {
    const html = draw(<BrandPicture kind="logo" value="med_l1" media={media} onChange={noop} />)
    expect(html).toContain('Our drawn logo')
    expect(html).toContain('/api/v1/public/site-media/med_l1/logo.webp')
    expect(html).not.toContain('med_i1')
    expect(html).not.toContain('med_s1')
    expect(html).toMatch(/<input type="radio"[^>]*checked=""[^>]*\/><span[^>]*><img[^>]*med_l1/)
    expect(html).toMatch(/<input type="file"[^>]*aria-label="Upload a logo"/)
  })

  it('names the small icon in plain words', () => {
    const html = draw(<BrandPicture kind="favicon" value={null} media={media} onChange={noop} />)
    expect(html).toContain('Small icon in the browser tab')
    expect(html).toContain('/api/v1/public/site-media/med_i1/favicon.png')
  })
})

// Website → Pop-up (owner, 6 Dec 2026): admin picks which pop-up a new visitor sees.
describe('Website → Pop-up', () => {
  const popup = defaultSiteSettings().popup
  const picked = (html: string) =>
    html.match(/<input[^>]*checked=""[^>]*>/)?.[0].match(/value="(free|offer|none)"/)?.[1]

  it('shows which pop-up is chosen, and the free pop-up’s words', () => {
    const html = draw(<FirstPopup value={popup} media={[]} onChange={noop} />)
    expect(picked(html)).toBe('free')
    expect(html).toContain('value="Make your wedding page, free"')
    expect(html).toContain('No price is shown')
  })

  it('says so when the offer pop-up is chosen and no offer is running', () => {
    const html = draw(<FirstPopup value={{ ...popup, show: 'offer' }} media={[]} onChange={noop} />)
    expect(picked(html)).toBe('offer')
    expect(html).toContain('No offer is running now, so visitors see no pop-up.')
  })

  it('saves only words that can be shown: a title and a button, and no empty lines', () => {
    expect(popupToSave({ ...popup, title: '  ' })).toBeNull()
    expect(popupToSave({ ...popup, button: '' })).toBeNull()
    expect(popupToSave({ ...popup, points: ['One', '', '  ', 'Two'] })?.points).toEqual(['One', 'Two'])
  })
})

// Website → Designs and top line (owner, 6 Dec 2026): the design that plays in the home page phone.
describe('Website → Design in the home page phone', () => {
  const templates = [
    { id: 'tpl_celeste', slug: 'celeste', name: 'Céleste', status: 'published', tier: 'premium' },
    { id: 'tpl_rose', slug: 'rose-swan', name: 'Rosé Swan', status: 'published', tier: 'premium' },
    { id: 'tpl_old', slug: 'old', name: 'Old', status: 'draft', tier: 'free' },
  ]
  const chosen = (html: string) => html.match(/<option[^>]*selected=""[^>]*>([^<]*)</)?.[1]

  it('offers the published designs and the website’s own choice', () => {
    const html = draw(<HeroDesign value={null} onChange={noop} />, { templates })
    expect(chosen(html)).toBe('The usual one (Céleste)')
    expect(html).toContain('>Rosé Swan<')
    expect(html).not.toContain('>Old<')
  })
  it('shows the chosen design', () => {
    expect(chosen(draw(<HeroDesign value="rose-swan" onChange={noop} />, { templates }))).toBe('Rosé Swan')
  })
})
