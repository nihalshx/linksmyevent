import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const dir = new URL('./covers/', import.meta.url).pathname
const pub = new URL('../../public/', import.meta.url).pathname
/** A picture's srcset with its spacing evened out (the formatter may spread a long one over several lines). */
const srcset = (html: string) =>
  html
    .match(/srcset="([^"]*)"/)?.[1]
    ?.trim()
    .replace(/\s+/g, ' ')

describe('design covers (build roadmap Part 3)', () => {
  // Small phones on the home page draw a cover about 150-180 px wide: on a phone screen (about 2 dots a pixel) the
  // 450 px picture is enough, and it is the one the hero phone takes, so the home page loads one copy.
  it('offers 300 and 450 px pictures beside the 600 px one, and all exist', () => {
    const files = readdirSync(dir).filter((f) => f.endsWith('.html') && !f.includes('-opening'))
    expect(files.length).toBeGreaterThan(0)
    for (const f of files) {
      const html = readFileSync(join(dir, f), 'utf8')
      const src = html.match(/src="(\/designs\/[\w-]+)\.webp"/)?.[1]
      expect(src, f).toBeTruthy()
      expect(srcset(html), f).toBe(`${src}-300.webp 300w, ${src}-450.webp 450w, ${src}.webp 600w`)
      for (const size of ['', '-450', '-300'])
        expect(existsSync(join(pub, `${src}${size}.webp`)), `${src}${size}.webp`).toBe(true)
    }
  })

  // An opening drawn by hand looked like a different design (owner, 5 Dec 2026): each is a picture of the real one.
  it('shows every opening as a picture of the real design', () => {
    const files = readdirSync(dir).filter((f) => f.endsWith('-opening.html'))
    expect(files.length).toBeGreaterThan(0)
    for (const f of files) {
      const src = `/designs/${f.replace(/\.html$/, '')}`
      expect(srcset(readFileSync(join(dir, f), 'utf8')), f).toBe(
        `${src}-300.webp 300w, ${src}-450.webp 450w, ${src}.webp 600w`,
      )
      expect(existsSync(join(pub, `${src}.webp`)), `${src}.webp`).toBe(true)
    }
  })
})
