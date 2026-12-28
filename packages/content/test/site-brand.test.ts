import { describe, expect, it } from 'vitest'
import {
  announcementLive,
  defaultSiteSettings,
  FEATURED_DESIGNS_MAX,
  HOME_DESIGNS_DEFAULT,
  HOME_DESIGNS_MAX,
  homeDesigns,
  mediaIdsIn,
  resolveSiteSettings,
  SiteSettingsSchema,
  fromIndiaInput,
  toIndiaInput,
  type SiteSettings,
} from '../src'

describe('dates admin types in India time', () => {
  it('shows a stored UTC time in India time, and reads it back', () => {
    expect(toIndiaInput('2026-12-10T04:00:00.000Z')).toBe('2026-12-10T09:30')
    expect(fromIndiaInput('2026-12-10T09:30')).toBe('2026-12-10T04:00:00.000Z')
    // Just after midnight in India is still the day before in UTC.
    expect(fromIndiaInput('2026-12-10T00:15')).toBe('2026-12-09T18:45:00.000Z')
    expect(toIndiaInput('2026-12-09T18:45:00.000Z')).toBe('2026-12-10T00:15')
  })

  it('reads an empty or broken box as no date', () => {
    expect(toIndiaInput(null)).toBe('')
    expect(toIndiaInput('nonsense')).toBe('')
    expect(fromIndiaInput('')).toBeNull()
    expect(fromIndiaInput('10 December')).toBeNull()
    expect(fromIndiaInput('2026-13-40T99:99')).toBeNull()
  })
})

const d = () => defaultSiteSettings()
const withLine = (over: Partial<SiteSettings['announcement']> = {}): SiteSettings => ({
  ...d(),
  announcement: { ...d().announcement, enabled: true, text: 'New designs are here.', ...over },
})
const at = (iso: string) => new Date(iso)

describe('logo and small icon (admin uploads them)', () => {
  it('start empty: the drawn logo and icon, as before', () => {
    expect(d().brand).toEqual({ colour: '#C2410C', badge: 'simple', logo: null, favicon: null })
    expect(SiteSettingsSchema.safeParse(d()).success).toBe(true)
  })

  it('settings saved before logos existed still resolve', () => {
    const old = { ...d(), brand: { colour: '#1F6F5C' } } as unknown
    expect(resolveSiteSettings(old).brand).toEqual({
      colour: '#1F6F5C',
      badge: 'simple',
      logo: null,
      favicon: null,
    })
  })

  it('keeps a chosen logo and icon, and drops anything that is not a media id', () => {
    const ok = {
      ...d(),
      brand: { colour: '#C2410C', badge: 'simple', logo: 'med_logo1', favicon: 'med_icon1' },
    }
    expect(resolveSiteSettings(ok).brand).toEqual(ok.brand)
    const bad = {
      ...d(),
      brand: { colour: '#C2410C', badge: 'simple', logo: 'https://evil.example/x.svg', favicon: 7 },
    }
    expect(resolveSiteSettings(bad).brand).toEqual({
      colour: '#C2410C',
      badge: 'simple',
      logo: null,
      favicon: null,
    })
    expect(SiteSettingsSchema.safeParse(bad).success).toBe(false)
  })

  it('counts the logo and the icon among the media the settings use', () => {
    const s = {
      ...d(),
      brand: {
        colour: '#C2410C' as const,
        badge: 'simple' as const,
        logo: 'med_logo1',
        favicon: 'med_icon1',
      },
    }
    expect(mediaIdsIn(s).sort()).toEqual(['med_icon1', 'med_logo1'])
  })
})

describe('designs on the home page', () => {
  const all = ['celeste', 'starter', 'marigold'].map((id) => ({ id }))
  const ids = (list: { id: string }[]) => list.map((t) => t.id)

  it('starts empty, and settings saved before it existed resolve to empty', () => {
    expect(d().featuredDesigns).toEqual([])
    const { featuredDesigns: _, ...old } = d()
    expect(resolveSiteSettings(old).featuredDesigns).toEqual([])
  })

  it('empty means every design in the usual order', () => {
    expect(ids(homeDesigns(d(), all))).toEqual(['celeste', 'starter', 'marigold'])
  })

  it('shows the chosen designs in the chosen order, ignoring unknown and retired ones', () => {
    const s = { ...d(), featuredDesigns: ['marigold', 'gone', 'celeste'] }
    expect(ids(homeDesigns(s, all))).toEqual(['marigold', 'celeste'])
  })

  it('falls back to every design when none of the chosen ones exist any more', () => {
    expect(ids(homeDesigns({ ...d(), featuredDesigns: ['gone'] }, all))).toEqual(ids(all))
  })

  it(`shows the first ${HOME_DESIGNS_DEFAULT} when none is chosen, and never more than ${HOME_DESIGNS_MAX} chosen ones`, () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ id: `design-${i}` }))
    expect(homeDesigns(d(), many)).toEqual(many.slice(0, HOME_DESIGNS_DEFAULT))
    expect(homeDesigns(d(), many)).toHaveLength(HOME_DESIGNS_DEFAULT)
    const s = { ...d(), featuredDesigns: many.map((t) => t.id).slice(0, FEATURED_DESIGNS_MAX) }
    expect(homeDesigns(s, many)).toHaveLength(HOME_DESIGNS_MAX)
  })

  it('drops bad ids and repeats when reading, and refuses them when saving', () => {
    const stored = { ...d(), featuredDesigns: ['celeste', 'celeste', 'Not An Id', 5, 'starter'] }
    expect(resolveSiteSettings(stored).featuredDesigns).toEqual(['celeste', 'starter'])
    expect(SiteSettingsSchema.safeParse({ ...d(), featuredDesigns: ['celeste', 'celeste'] }).success).toBe(
      false,
    )
    expect(SiteSettingsSchema.safeParse({ ...d(), featuredDesigns: ['<script>'] }).success).toBe(false)
    expect(resolveSiteSettings({ ...d(), featuredDesigns: 'celeste' }).featuredDesigns).toEqual([])
  })
})

describe('the line at the top of the website', () => {
  it('starts switched off, and settings saved before it existed resolve to off', () => {
    expect(d().announcement).toEqual({
      enabled: false,
      text: '',
      link: '/pricing',
      linkText: 'See plans',
      startsAt: null,
      endsAt: null,
    })
    const { announcement: _, ...old } = d()
    expect(resolveSiteSettings(old).announcement).toEqual(d().announcement)
    expect(announcementLive(d(), new Date())).toBe(false)
  })

  it('shows while switched on when there are no dates', () => {
    expect(announcementLive(withLine(), at('2026-12-04T10:00:00Z'))).toBe(true)
    expect(announcementLive(withLine({ enabled: false }), at('2026-12-04T10:00:00Z'))).toBe(false)
    expect(announcementLive(withLine({ text: '   ' }), at('2026-12-04T10:00:00Z'))).toBe(false)
  })

  it('shows from its start up to (not including) its end', () => {
    const s = withLine({ startsAt: '2026-12-10T00:00:00.000Z', endsAt: '2026-12-12T00:00:00.000Z' })
    expect(announcementLive(s, at('2026-12-09T23:59:59Z'))).toBe(false)
    expect(announcementLive(s, at('2026-12-10T00:00:00Z'))).toBe(true)
    expect(announcementLive(s, at('2026-12-11T23:59:59Z'))).toBe(true)
    expect(announcementLive(s, at('2026-12-12T00:00:00Z'))).toBe(false)
  })

  it('works with only a start or only an end', () => {
    const from = withLine({ startsAt: '2026-12-10T00:00:00.000Z' })
    expect(announcementLive(from, at('2026-12-09T00:00:00Z'))).toBe(false)
    expect(announcementLive(from, at('2027-06-01T00:00:00Z'))).toBe(true)
    const until = withLine({ endsAt: '2026-12-10T00:00:00.000Z' })
    expect(announcementLive(until, at('2026-12-09T00:00:00Z'))).toBe(true)
    expect(announcementLive(until, at('2026-12-10T00:00:01Z'))).toBe(false)
  })

  it('accepts a page on the website or an https address as its link, and nothing else', () => {
    const ok = ['/pricing', '/templates?tier=free', '/#how', 'https://example.com/offer', '']
    for (const link of ok) expect(SiteSettingsSchema.safeParse(withLine({ link })).success, link).toBe(true)
    const bad = [
      'javascript:alert(1)',
      'JavaScript:alert(1)',
      'data:text/html,hi',
      'http://example.com',
      '//evil.example',
      '/\\evil.example',
      'pricing',
      '/a b',
      ' /pricing',
      'https://',
    ]
    for (const link of bad) {
      expect(SiteSettingsSchema.safeParse(withLine({ link })).success, link).toBe(false)
      // A stored line with a bad link is never drawn: the whole line falls back to off.
      const read = resolveSiteSettings(withLine({ link }))
      expect(read.announcement, link).toEqual(d().announcement)
    }
  })

  it('refuses dates that are not UTC times, and an end before the start', () => {
    const bad = [
      { startsAt: 'tomorrow' },
      { endsAt: '2026-12-10' },
      { startsAt: '2026-12-12T00:00:00.000Z', endsAt: '2026-12-10T00:00:00.000Z' },
    ]
    for (const over of bad) {
      expect(SiteSettingsSchema.safeParse(withLine(over)).success).toBe(false)
      expect(resolveSiteSettings(withLine(over)).announcement.enabled).toBe(false)
    }
  })

  it('keeps a good stored line as it is', () => {
    const s = withLine({ startsAt: '2026-12-10T00:00:00.000Z', endsAt: null })
    expect(resolveSiteSettings(s).announcement).toEqual(s.announcement)
  })

  it('refuses words that are too long', () => {
    expect(SiteSettingsSchema.safeParse(withLine({ text: 'x'.repeat(141) })).success).toBe(false)
    expect(SiteSettingsSchema.safeParse(withLine({ linkText: 'x'.repeat(41) })).success).toBe(false)
  })
})
