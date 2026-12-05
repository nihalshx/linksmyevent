import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const dir = new URL('./covers/', import.meta.url).pathname
const pub = new URL('../../public/', import.meta.url).pathname

describe('design covers (build roadmap Part 3)', () => {
  // Small phones on the home page draw a cover about 150 px wide: a 300 px picture is enough for them.
  it('offers a 300 px picture beside the 600 px one, and both exist', () => {
    const files = readdirSync(dir).filter((f) => f.endsWith('.html') && !f.includes('-opening'))
    expect(files.length).toBeGreaterThan(0)
    for (const f of files) {
      const html = readFileSync(join(dir, f), 'utf8')
      const src = html.match(/src="(\/designs\/[\w-]+)\.webp"/)?.[1]
      expect(src, f).toBeTruthy()
      expect(html, f).toContain(`srcset="${src}-300.webp 300w, ${src}.webp 600w"`)
      expect(existsSync(join(pub, `${src}.webp`)), `${src}.webp`).toBe(true)
      expect(existsSync(join(pub, `${src}-300.webp`)), `${src}-300.webp`).toBe(true)
    }
  })

  // An opening drawn by hand looked like a different design (owner, 5 Dec 2026): each is a picture of the real one.
  it('shows every opening as a picture of the real design', () => {
    const files = readdirSync(dir).filter((f) => f.endsWith('-opening.html'))
    expect(files.length).toBeGreaterThan(0)
    for (const f of files) {
      const src = `/designs/${f.replace(/\.html$/, '')}`
      expect(readFileSync(join(dir, f), 'utf8'), f).toContain(
        `srcset="${src}-300.webp 300w, ${src}.webp 600w"`,
      )
      expect(existsSync(join(pub, `${src}.webp`)), `${src}.webp`).toBe(true)
    }
  })
})
