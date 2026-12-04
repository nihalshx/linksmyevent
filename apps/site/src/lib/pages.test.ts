import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Every page wears admin's logo, top line and offer, which are read on request (src/lib/live.ts). A page built
 * ahead of time cannot read them, and the build fails when it tries. Only the 404 page is built ahead of time
 * (the site worker reads it from the static files, src/lib/not-found.ts).
 */
const pages = new URL('../pages', import.meta.url).pathname
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : path.endsWith('.astro') ? [path] : []
  })

describe('website pages', () => {
  it('render on request, except the 404 page', () => {
    const built = files(pages)
      .filter((f) => !/export const prerender = false/.test(readFileSync(f, 'utf8')))
      .map((f) => relative(pages, f))
    expect(built).toEqual(['404.astro'])
  })
})
