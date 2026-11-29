import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_LOOK, OCCASIONS } from '@linksmyevent/content'
import { describe, expect, it } from 'vitest'

const repo = join(import.meta.dirname, '..', '..', '..')

function manifest(id: string): { occasions: string[]; palettes: { id: string }[] } | null {
  try {
    const dir = id === 'starter' ? join(repo, 'packages/template-kit/template') : join(repo, 'templates', id)
    return JSON.parse(readFileSync(join(dir, 'template.json'), 'utf8'))
  } catch {
    return null
  }
}

describe('the launch set', () => {
  it.each(OCCASIONS)(
    'starts a new %s page on a built design made for it, in one of its colours',
    (occasion) => {
      const look = DEFAULT_LOOK[occasion]
      const m = manifest(look.templateId)
      expect(m, `the design ${look.templateId} does not exist`).not.toBeNull()
      expect(m!.occasions).toContain(occasion)
      expect(m!.palettes.map((p) => p.id)).toContain(look.palette)
    },
  )
})
