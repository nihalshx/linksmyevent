import { describe, expect, it } from 'vitest'
import { biggest, cropAt, maxZoom } from '../src/lib/photos'

const wide = { w: 1600, h: 1200 }
const tall = { w: 900, h: 1600 }
const shapeOf = (p: { w: number; h: number }, c: { w: number; h: number }) => (c.w * p.w) / (c.h * p.h)

describe('cutting a photo to a spot', () => {
  it('starts with the biggest piece of the spot’s shape', () => {
    for (const photo of [wide, tall])
      for (const shape of [0.46, 0.75, 1, 1.5]) {
        const piece = biggest(photo, shape)
        expect(shapeOf(photo, piece)).toBeCloseTo(shape, 5)
        expect(Math.max(piece.w, piece.h)).toBeCloseTo(1, 5)
      }
  })

  it('never leaves the photo, however far it is moved', () => {
    for (const middle of [
      { x: -1, y: -1 },
      { x: 2, y: 2 },
      { x: 0.5, y: 0.5 },
    ]) {
      const c = cropAt(wide, 0.75, 1.5, middle)
      expect(c.x).toBeGreaterThanOrEqual(0)
      expect(c.y).toBeGreaterThanOrEqual(0)
      expect(c.x + c.w).toBeLessThanOrEqual(1.000001)
      expect(c.y + c.h).toBeLessThanOrEqual(1.000001)
      expect(shapeOf(wide, c)).toBeCloseTo(0.75, 5)
    }
  })

  it('does not zoom a small photo until it blurs', () => {
    expect(maxZoom({ w: 480, h: 640 }, 0.75)).toBe(1)
    expect(maxZoom({ w: 1600, h: 2133 }, 0.75)).toBeGreaterThan(3)
    expect(maxZoom({ w: 1600, h: 2133 }, 0.75)).toBeLessThanOrEqual(4)
  })
})
