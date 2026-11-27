import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8')
const tokens = read('tokens.css').toLowerCase()
const base = read('base.css')

/** Custom properties declared in a stylesheet (`--name:`). */
const declared = (css: string) =>
  new Set([...css.matchAll(/(--[a-z0-9-]+)\s*:/gi)].map((m) => m[1].toLowerCase()))
/** Custom properties a stylesheet reads (`var(--name`). */
const used = (css: string) =>
  new Set([...css.matchAll(/var\(\s*(--[a-z0-9-]+)/gi)].map((m) => m[1].toLowerCase()))

describe('design tokens (new look, spec 2026-11-27)', () => {
  it('uses the new colours', () => {
    for (const pair of [
      '--ink: #231815',
      '--muted: #5f534d',
      '--primary: #c2410c',
      '--primary-hover: #a93a0a',
      '--surface: #fbf8f5',
      '--line: #f0e6df',
      '--whatsapp: #107c41',
      '--coming-ink: #1f5a37',
      '--waiting-ink: #7a4a00',
      '--no-ink: #8a2b2b',
    ]) {
      expect(tokens).toContain(pair)
    }
  })

  it('makes buttons pills', () => {
    expect(tokens).toContain('--radius-btn: 999px')
  })

  it('uses Inter Tight and nothing from the old look', () => {
    expect(tokens).toMatch(/--font-sans:\s*'inter tight'/)
    expect(tokens).not.toContain('jakarta')
    expect(base.toLowerCase()).not.toContain('jakarta')
  })

  it('defines every token base.css reads', () => {
    const have = new Set([...declared(tokens), ...declared(base)])
    const missing = [...used(base)].filter((name) => !have.has(name))
    expect(missing).toEqual([])
  })
})
