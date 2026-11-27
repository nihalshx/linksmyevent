import { statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { phones } from './phones'

const publicDir = fileURLToPath(new URL('../../public', import.meta.url))

describe('real phone frames', () => {
  it('has the three frames from the owner’s photos', () => {
    expect(Object.keys(phones).sort()).toEqual(['front', 'tilt-left', 'tilt-right'])
  })

  for (const [kind, f] of Object.entries(phones)) {
    it(`${kind}: matrix3d has 16 finite numbers`, () => {
      const n = f.matrix3d.split(',').map(Number)
      expect(n).toHaveLength(16)
      expect(n.every(Number.isFinite)).toBe(true)
    })

    it(`${kind}: has a size and a light image file`, () => {
      expect(f.w).toBeGreaterThan(0)
      expect(f.h).toBeGreaterThan(0)
      const bytes = statSync(publicDir + f.src).size
      expect(bytes).toBeLessThanOrEqual(60 * 1024)
    })
  }
})
