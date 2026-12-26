import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  EventContentSchema,
  ReplyEmailsSchema,
  applyPageSettings,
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
  it('checks the reply emails choice', () => {
    expect(ReplyEmailsSchema.parse({ mode: 'every', alsoTo: ['usr_x'] })).toEqual({
      mode: 'every',
      alsoTo: ['usr_x'],
    })
    expect(ReplyEmailsSchema.safeParse({ mode: 'hourly', alsoTo: [] }).success).toBe(false)
    expect(ReplyEmailsSchema.safeParse({ mode: 'daily', alsoTo: Array(11).fill('usr_x') }).success).toBe(
      false,
    )
  })
})
