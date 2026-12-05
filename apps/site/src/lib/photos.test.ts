import { describe, expect, it } from 'vitest'
import { splitPhotos } from './photos'

describe('photos section layout', () => {
  it('keeps the first three in the big-and-two layout and puts the rest in rows below', () => {
    expect(splitPhotos(['a', 'b', 'c', 'd'])).toEqual({ featured: ['a', 'b', 'c'], more: ['d'] })
    const twelve = Array.from({ length: 12 }, (_, i) => `p${i}`)
    expect(splitPhotos(twelve).featured).toHaveLength(3)
    expect(splitPhotos(twelve).more).toEqual(twelve.slice(3))
  })

  it('shows one, two or three photos the way the board draws them, with nothing below', () => {
    expect(splitPhotos(['a'])).toEqual({ featured: ['a'], more: [] })
    expect(splitPhotos(['a', 'b'])).toEqual({ featured: ['a', 'b'], more: [] })
    expect(splitPhotos(['a', 'b', 'c'])).toEqual({ featured: ['a', 'b', 'c'], more: [] })
  })
})
