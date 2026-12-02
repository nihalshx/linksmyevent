import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/** Functions only: no festival pages anywhere a couple or a visitor reads (owner, 3 Dec 2026). */
const root = join(import.meta.dirname, '..', '..', '..')
const siteContent = join(root, 'apps/site/src/content')
const files = [
  join(root, 'packages/content/src/site-defaults.ts'),
  join(root, 'packages/content/src/labels.ts'),
  ...readdirSync(siteContent)
    .filter((f) => f.endsWith('.ts'))
    .map((f) => join(siteContent, f)),
]

describe('no festival words', () => {
  it.each(files)('%s', (file) => {
    const hit = readFileSync(file, 'utf8').match(/festiv|diwali|onam\b|christmas|\beid\b/i)
    expect(hit?.[0]).toBeUndefined()
  })
})
