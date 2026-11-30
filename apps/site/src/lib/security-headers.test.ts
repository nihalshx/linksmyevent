import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SECURITY_HEADERS } from './security-headers'

/** public/_headers covers prebuilt files only; pages rendered on request get the same `/*` headers. */
function headersFor(rule: string) {
  const text = readFileSync(new URL('../../public/_headers', import.meta.url), 'utf8')
  const block = text.split(/\n(?=\S)/).find((b) => b.split('\n')[0]!.trim() === rule) ?? ''
  return Object.fromEntries(
    block
      .split('\n')
      .slice(1)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]),
  )
}

describe('security headers on pages rendered on request', () => {
  it('match the site-wide rule in public/_headers', () => {
    expect(SECURITY_HEADERS).toEqual(headersFor('/*'))
  })
})
