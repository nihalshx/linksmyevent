import { defaultSiteSettings, type Offer } from '@linksmyevent/content'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  addSiteMedia,
  createDb,
  deleteOffer,
  deleteSiteMedia,
  getSiteDraft,
  getOffer,
  getSiteMedia,
  listOffers,
  listSiteMedia,
  listSiteVersions,
  publishSiteDraft,
  republishSite,
  saveSiteDraft,
  saveOffer,
} from '../src'
import { createTestD1 } from '../src/testing'

type T = Awaited<ReturnType<typeof createTestD1>>
let t: T
let db: ReturnType<typeof createDb>
const STAFF = 'stf_test0001'
const withHeadline = (headline: string) => {
  const s = defaultSiteSettings()
  s.home.sections[0]!.words.headline = headline
  return s
}

beforeAll(async () => {
  t = await createTestD1()
  db = createDb(t.d1)
})
afterAll(() => t.dispose())

describe('website versions (Part 2)', () => {
  it('saves a draft and publishes it as version 1', async () => {
    const saved = await saveSiteDraft(db, withHeadline('First'), STAFF, null)
    expect(saved).toEqual({ number: 1 })
    expect((await getSiteDraft(db))?.number).toBe(1)
    const pub = await publishSiteDraft(db, STAFF)
    expect(pub.number).toBe(1)
    expect(await getSiteDraft(db)).toBeNull()
  })

  it('publishes a second version and keeps the first as old', async () => {
    expect(await saveSiteDraft(db, withHeadline('Second'), STAFF, 1)).toEqual({ number: 2 })
    await publishSiteDraft(db, STAFF)
    const versions = await listSiteVersions(db)
    expect(versions.map((v) => [v.number, v.status])).toEqual([
      [2, 'published'],
      [1, 'old'],
    ])
  })

  it('refuses a draft based on an old version', async () => {
    expect(await saveSiteDraft(db, withHeadline('Stale'), STAFF, 1)).toBe('stale')
    expect(await saveSiteDraft(db, withHeadline('Third'), STAFF, 2)).toEqual({ number: 3 })
    // editing the same draft again keeps its number
    expect(await saveSiteDraft(db, withHeadline('Third, again'), STAFF, 3)).toEqual({ number: 3 })
  })

  it('goes back by publishing a copy of an older version on top', async () => {
    const back = await republishSite(db, 1, STAFF)
    expect(back.number).toBe(4)
    expect((back.data as ReturnType<typeof withHeadline>).home.sections[0]!.words.headline).toBe('First')
    const versions = await listSiteVersions(db)
    expect(versions[0]).toMatchObject({ number: 4, status: 'published' })
    expect(versions.find((v) => v.number === 2)?.status).toBe('old')
    // going back drops the unpublished draft, so nothing half-made survives
    expect(await getSiteDraft(db)).toBeNull()
  })
})

describe('website media and offers', () => {
  it('stores, lists and deletes media', async () => {
    await addSiteMedia(db, {
      id: 'med_rose0001',
      kind: 'sticker',
      name: 'Rose bouquet',
      r2Key: 'site/med_rose0001',
      bytes: 58_000,
      width: 600,
      height: 600,
      seconds: null,
      createdBy: STAFF,
    })
    expect((await getSiteMedia(db, 'med_rose0001'))?.name).toBe('Rose bouquet')
    expect((await listSiteMedia(db)).map((m) => m.id)).toEqual(['med_rose0001'])
    await deleteSiteMedia(db, 'med_rose0001')
    expect(await getSiteMedia(db, 'med_rose0001')).toBeNull()
  })

  it('stores and lists offers', async () => {
    const offer: Offer = {
      id: 'ofr_test0001',
      name: 'Wedding season offer',
      barLine: '30% off Plus and Pro',
      popupTitle: 'Wedding season offer',
      popupWords: '',
      popupMediaId: null,
      plusPct: 30,
      proPct: 30,
      startsAt: '2030-01-01T00:00:00.000Z',
      endsAt: '2030-01-05T00:00:00.000Z',
      endedAt: null,
      show: { bar: true, popup: true, plans: true },
    }
    await saveOffer(db, offer, STAFF)
    await saveOffer(db, { ...offer, plusPct: 25 }, STAFF)
    expect((await getOffer(db, offer.id))?.plusPct).toBe(25)
    expect(await listOffers(db)).toHaveLength(1)
    await deleteOffer(db, offer.id)
    expect(await listOffers(db)).toHaveLength(0)
  })
})
