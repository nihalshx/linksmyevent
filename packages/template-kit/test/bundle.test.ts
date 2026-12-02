import { join } from 'node:path'
import { REQUIRED_FILES } from '@linksmyevent/renderer'
import { describe, expect, it } from 'vitest'
import { buildBundle } from '../src'

describe('buildBundle', () => {
  const bundle = buildBundle(join(import.meta.dirname, '..', 'template'))

  it('reads the manifest and every required file of the starter template', () => {
    expect(bundle.manifest).toMatchObject({ id: 'starter', version: '1.1.0' })
    for (const f of REQUIRED_FILES.filter((f) => f !== 'template.json'))
      expect(Object.keys(bundle.files)).toContain(f)
  })

  it('leaves the designer notes out of the bundle', () => {
    expect(Object.keys(bundle.files)).not.toContain('CLAUDE.md')
  })
})
