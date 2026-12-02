import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  CopyPageSchema,
  EventContentSchema,
  ReplyEmailsSchema,
  applyPageSettings,
  copyContent,
  describeChanges,
  musicOf,
  pageSettingsOf,
  saveTheDateOf,
  thankYouOf,
  type EventContent,
} from '../src'

/** Copies, page history summaries and reply emails (plan 2026-12-02-account-tools, Task 1). */

const sample = (): EventContent =>
  EventContentSchema.parse(
    JSON.parse(readFileSync(join(import.meta.dirname, '..', 'samples', 'wedding-5-functions.json'), 'utf8')),
  )
const photo = (i: number) => ({ id: `med_photo${String(i).padStart(4, '0')}`, w: 1600, h: 1067 })

describe('pageSettingsOf', () => {
  it('carries today’s settings onto old words', () => {
    const now = sample()
    now.settings = { ...now.settings, easyMode: true, indexable: true, wishes: false }
    now.album = { ...now.album, allowDownload: true, watermark: true }
    now.music = { on: true, song: { kind: 'library', id: 'med_song00000001', title: 'Shehnai' } }
    now.thankYou = { on: true }
    const old = sample()
    old.story = { ...old.story!, text: 'The old story' }
    const back = applyPageSettings(old, pageSettingsOf(now))
    expect(back.story?.text).toBe('The old story')
    expect(back.settings).toMatchObject({ easyMode: true, indexable: true, wishes: false })
    expect(back.album).toMatchObject({ allowDownload: true, watermark: true })
    expect(musicOf(back)).toEqual(now.music)
    expect(thankYouOf(back)).toEqual({ on: true })
    expect(saveTheDateOf(back).on).toBe(false)
  })
})

describe('copyContent', () => {
  const from = () => {
    const c = sample()
    c.occasion = 'engagement'
    c.saveTheDate = { on: true, scratch: true, photoStrip: true, countdown: true }
    c.thankYou = { on: true }
    c.music = { on: true, song: { kind: 'own', id: 'sng_ownsong00001', title: 'Ours' } }
    c.album = { ...c.album, photos: [photo(1), photo(2)] }
    c.cover = { ...c.cover, photo: photo(1) }
    return c
  }

  it('makes a fresh page for the new occasion with the same words and functions', () => {
    const c = from()
    const copy = copyContent(c, { occasion: 'wedding', keepDesign: true, photos: true })
    expect(copy.occasion).toBe('wedding')
    expect(copy.title).toBe('Priya & Rahul’s wedding')
    expect(copy.functions.map((f) => f.name)).toEqual(c.functions.map((f) => f.name))
    for (const [i, f] of copy.functions.entries()) {
      expect(f.id).toMatch(/^fn_/)
      expect(f.id).not.toBe(c.functions[i]!.id)
    }
    expect(copy.look).toEqual(c.look)
    expect(saveTheDateOf(copy).on).toBe(false)
    expect(thankYouOf(copy).on).toBe(false)
    expect(musicOf(copy)).toEqual({ on: false })
    expect(copy.album.photos).toHaveLength(2)
    expect(EventContentSchema.safeParse(copy).success).toBe(true)
  })

  it('keeps a library song, and leaves out photos when asked', () => {
    const c = from()
    c.music = { on: true, song: { kind: 'library', id: 'med_song00000001', title: 'Shehnai' } }
    const copy = copyContent(c, { occasion: 'wedding', keepDesign: true, photos: false })
    expect(musicOf(copy)).toEqual(c.music)
    expect(copy.album.photos).toEqual([])
    expect(copy.cover.photo).toBeUndefined()
    expect(copy.story?.photo).toBeUndefined()
    expect(EventContentSchema.safeParse(copy).success).toBe(true)
  })
})

describe('describeChanges', () => {
  it('says what changed, in plain words', () => {
    const a = sample()
    expect(describeChanges(null, a)).toBe('Made the page live')
    expect(describeChanges(a, structuredClone(a))).toBe('Published changes')

    const time = structuredClone(a)
    time.functions[0] = { ...time.functions[0]!, startsAt: '2027-02-12T10:30:00+05:30' }
    expect(describeChanges(a, time)).toBe('Changed the Haldi time to 10:30 am')

    const place = structuredClone(a)
    place.functions[1] = { ...place.functions[1]!, venueName: 'The Lawn' }
    expect(describeChanges(a, place)).toBe('Changed the Mehendi place to The Lawn')

    const photos = structuredClone(a)
    photos.album = { ...photos.album, photos: [...a.album.photos, ...[1, 2, 3, 4, 5, 6].map(photo)] }
    expect(describeChanges(a, photos)).toBe('Added 6 photos')

    const added = structuredClone(a)
    added.functions.push({ ...a.functions[0]!, id: 'fn_brunch00001', name: 'Brunch' })
    expect(describeChanges(a, added)).toBe('Added the Brunch')
    expect(describeChanges(added, a)).toBe('Removed the Brunch')

    const faq = structuredClone(a)
    faq.faq = [...(a.faq ?? []), { q: 'Is there parking?', a: 'Yes.' }]
    expect(describeChanges(a, faq)).toBe('Changed the questions')

    const parts = structuredClone(a)
    parts.sections = [...a.sections].reverse()
    expect(describeChanges(a, parts)).toBe('Changed which parts show, and their order')
  })

  it('joins at most two changes', () => {
    const a = sample()
    const b = structuredClone(a)
    b.look = { ...b.look, templateId: 'celeste' }
    b.story = { ...b.story!, text: 'New words' }
    b.mainDate = '2027-02-15'
    expect(describeChanges(a, b, { designName: 'Céleste' })).toBe(
      'Changed the design to Céleste · Changed the date to 15 February 2027 and more',
    )
  })
})

describe('the inputs', () => {
  it('checks the reply emails choice and the copy request', () => {
    expect(ReplyEmailsSchema.parse({ mode: 'every', alsoTo: ['usr_x'] })).toEqual({
      mode: 'every',
      alsoTo: ['usr_x'],
    })
    expect(ReplyEmailsSchema.safeParse({ mode: 'hourly', alsoTo: [] }).success).toBe(false)
    expect(ReplyEmailsSchema.safeParse({ mode: 'daily', alsoTo: Array(11).fill('usr_x') }).success).toBe(
      false,
    )
    expect(
      CopyPageSchema.safeParse({ occasion: 'wedding', design: true, guests: true, photos: false }).success,
    ).toBe(true)
    expect(
      CopyPageSchema.safeParse({ occasion: 'reception', design: true, guests: true, photos: false }).success,
    ).toBe(false)
  })
})
