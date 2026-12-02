import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  EventContentSchema,
  PagePasswordSchema,
  PageSettingsSchema,
  applyPageSettings,
  saveTheDateOf,
  type EventContent,
} from '../src'

const sample = (): EventContent =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../samples/wedding-5-functions.json'), 'utf8'))

describe('saveTheDateOf', () => {
  it('gives the defaults for older pages', () => {
    const content = sample()
    expect(content.saveTheDate).toBeUndefined()
    expect(saveTheDateOf(content)).toEqual({ on: false, scratch: true, photoStrip: true, countdown: true })
  })
})

describe('applyPageSettings', () => {
  it('changes only what it is given', () => {
    const before = sample()
    const after = applyPageSettings(before, { allowDownload: true, indexable: true })
    expect(after.album.allowDownload).toBe(true)
    expect(after.settings.indexable).toBe(true)
    expect({ ...after, album: before.album, settings: before.settings }).toEqual(before)
    expect(before.album.allowDownload).toBe(false)
  })

  it('turns the save-the-date on', () => {
    const after = applyPageSettings(sample(), {
      saveTheDate: { on: true, scratch: true, photoStrip: false, countdown: true },
    })
    expect(saveTheDateOf(after).on).toBe(true)
    expect(saveTheDateOf(after).photoStrip).toBe(false)
  })
})

describe('PageSettingsSchema', () => {
  it('refuses unknown fields', () => {
    expect(PageSettingsSchema.safeParse({ password: 'x' }).success).toBe(false)
    expect(PageSettingsSchema.safeParse({ easyMode: true }).success).toBe(true)
  })
})

describe('PagePasswordSchema', () => {
  it('needs six letters or numbers, trims, and allows removing', () => {
    const short = PagePasswordSchema.safeParse({ password: 'abcde' })
    expect(short.success).toBe(false)
    expect(short.error!.issues[0]!.message).toBe('Use at least 6 letters or numbers.')
    expect(PagePasswordSchema.parse({ password: '  marigold ' }).password).toBe('marigold')
    expect(PagePasswordSchema.parse({ password: null }).password).toBeNull()
  })
})

describe('older content', () => {
  it('still parses without the new fields', () => {
    const content = sample() as Record<string, unknown>
    expect(EventContentSchema.safeParse(content).success).toBe(true)
  })

  it('takes the new fields', () => {
    const content = sample()
    const parsed = EventContentSchema.safeParse({
      ...content,
      settings: { ...content.settings, indexable: true },
      saveTheDate: { on: true, scratch: false, photoStrip: true, countdown: false },
      look: { ...content.look, fonts: 'easy' },
    })
    expect(parsed.success).toBe(true)
    expect(parsed.data!.saveTheDate).toEqual({ on: true, scratch: false, photoStrip: true, countdown: false })
    expect(parsed.data!.look.fonts).toBe('easy')
    expect(parsed.data!.settings.indexable).toBe(true)
  })
})
