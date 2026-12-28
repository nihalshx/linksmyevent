import { DESIGN_STICKERS, HOME_STICKERS, type DesignStickerId } from '@linksmyevent/content'
import { describe, expect, it } from 'vitest'
import { designStickerSrc } from '../src/lib/design-stickers'

describe('our own stickers', () => {
  it('has a picture for every sticker admin can pick', () => {
    const ids = Object.keys(DESIGN_STICKERS) as DesignStickerId[]
    expect(ids.filter((id) => !designStickerSrc(id))).toEqual([])
    // Never more than the eight places around the phone, and every one a picture we have.
    expect(HOME_STICKERS.length).toBeLessThanOrEqual(8)
    expect(HOME_STICKERS.filter((id) => !designStickerSrc(id))).toEqual([])
  })
})
