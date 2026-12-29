import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_LOOK, OPEN_OCCASIONS } from '@linksmyevent/content'
import { describe, expect, it } from 'vitest'

const repo = join(import.meta.dirname, '..', '..', '..')

function manifest(id: string): { occasions: string[]; tier: string; palettes: { id: string }[] } | null {
  try {
    return JSON.parse(readFileSync(join(repo, 'templates', id, 'template.json'), 'utf8'))
  } catch {
    return null
  }
}

describe('the designs we ship', () => {
  // The fast checks (no browser): every built design passes the same rules the design team's uploads meet.
  it.each(['celeste', 'rose-swan'])('%s passes the safety checks', async (id) => {
    const { checkTemplate } = await import('../src/check')
    const report = await checkTemplate(join(repo, 'templates', id), { browser: false })
    expect(report.checks.find((c) => c.id === 4)?.messages ?? []).toEqual([])
  })
})

describe('the launch set', () => {
  it.each(OPEN_OCCASIONS)(
    'starts a new %s page on a built design made for it, free, in one of its colours',
    (occasion) => {
      const look = DEFAULT_LOOK[occasion]
      const m = manifest(look.templateId)
      expect(m, `the design ${look.templateId} does not exist`).not.toBeNull()
      expect(m!.occasions).toContain(occasion)
      // Every design made for birthdays is premium (owner, 29 Dec 2026: "publish everything as premium").
      if (occasion !== 'birthday') expect(m!.tier).toBe('free')
      expect(m!.palettes.map((p) => p.id)).toContain(look.palette)
    },
  )
})
