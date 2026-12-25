import { zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { LIMITS, unzipDesign } from '../src/admin/unzip'

/** A design with two films is about 13 MB (Thirumanam, Raj Bagh), so the upload takes up to 20 MB. */
const MB = 1024 * 1024
const zip = (film: number) =>
  zipSync({ 'template.json': new Uint8Array(2), 'assets/opening.mp4': new Uint8Array(film) }, { level: 0 })

describe('design upload size', () => {
  it('opens a design with two films (13 MB)', () => {
    expect(unzipDesign(zip(13 * MB))).toHaveProperty('files')
  })

  it('refuses a zip over the limit and names the limit', () => {
    expect(LIMITS.zipBytes).toBe(20 * MB)
    expect(unzipDesign(zip(20 * MB))).toEqual({
      problem: 'The zip is over 20 MB. Make the films or pictures smaller.',
    })
  })
})
