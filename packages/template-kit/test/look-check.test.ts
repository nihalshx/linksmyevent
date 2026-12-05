import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkTemplate } from '../src/check'

/** Parts and the look file in the checker (plan 2026-12-02-studio-editor-and-team, Task 1). */

const starter = join(import.meta.dirname, '..', 'template')
const messages = (report: Awaited<ReturnType<typeof checkTemplate>>, id: number) =>
  report.checks.find((c) => c.id === id)?.messages.join('\n') ?? ''

/** A copy of the starter design with changes to template.json and an optional look.json. */
function design(change: (manifest: Record<string, unknown>) => void, look?: unknown) {
  const dir = mkdtempSync(join(tmpdir(), 'lme-look-'))
  cpSync(starter, dir, { recursive: true })
  const manifest = JSON.parse(readFileSync(join(dir, 'template.json'), 'utf8'))
  change(manifest)
  writeFileSync(join(dir, 'template.json'), JSON.stringify(manifest))
  if (look !== undefined) writeFileSync(join(dir, 'look.json'), JSON.stringify(look))
  return dir
}

describe('parts', () => {
  it('fails when a listed part has no data-part marker', async () => {
    const dir = design((m) => (m.parts = [{ id: 'nowhere', name: 'Nowhere' }]))
    const report = await checkTemplate(dir, { browser: false })
    expect(messages(report, 1)).toContain('Part "nowhere" has no data-part="nowhere" in any file')
  })
})

describe('look.json', () => {
  it('fails a look that isn’t valid', async () => {
    const dir = design(() => {}, { v: 1, parts: { names: { ink: 'red' } } })
    const report = await checkTemplate(dir, { browser: false })
    expect(messages(report, 1)).toContain('look.json parts.names.ink')
  })
  it('fails a look for a part the design doesn’t list', async () => {
    const dir = design((m) => (m.parts = []), { v: 1, parts: { names: { ink: '#000000' } } })
    const report = await checkTemplate(dir, { browser: false })
    expect(messages(report, 1)).toContain(
      'look.json changes "names", which template.json doesn’t list in parts',
    )
  })
  it('fails words that are hard to read on the background', async () => {
    const dir = design(
      (m) => {
        m.parts = [{ id: 'names', name: 'Names' }]
        for (const p of m.palettes as { vars: Record<string, string> }[]) p.vars['--bg'] = '#FFFFFF'
      },
      { v: 1, parts: { names: { ink: '#EEEEEE' } } },
    )
    const report = await checkTemplate(dir, { browser: false })
    expect(messages(report, 8)).toContain(
      'Names: the words are hard to read on this background (1.16:1; needs 4.5:1).',
    )
  })
  it('checks words against the part’s own background when it sets one', async () => {
    const dir = design((m) => (m.parts = [{ id: 'names', name: 'Names' }]), {
      v: 1,
      parts: { names: { ink: '#FFFFFF', bg: '#231815' } },
    })
    const report = await checkTemplate(dir, { browser: false })
    expect(messages(report, 8)).not.toContain('Names:')
  })
})

describe('the live designs (Task 3)', () => {
  const read = (dir: string) => {
    const manifest = JSON.parse(readFileSync(join(dir, 'template.json'), 'utf8'))
    return { manifest, dir }
  }
  const designs = {
    starter: { dir: starter, parts: ['above-names', 'names', 'date', 'celebrations', 'reply', 'footer'] },
    celeste: {
      dir: join(import.meta.dirname, '..', '..', '..', 'templates', 'celeste'),
      parts: [
        'envelope',
        'cover',
        'above-names',
        'names',
        'date',
        'place',
        'frame',
        'save-the-date',
        'celebrations',
        'dress-code',
        'moments',
        'reply',
      ],
    },
  }
  for (const [id, d] of Object.entries(designs))
    it(`${id} lists its parts, each marked in its files (parts came in 1.2.0)`, async () => {
      const { manifest } = read(d.dir)
      expect(manifest.version.localeCompare('1.2.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0)
      expect(manifest.parts.map((p: { id: string }) => p.id)).toEqual(d.parts)
      const report = await checkTemplate(d.dir, { browser: false })
      expect(messages(report, 1)).toBe('')
    })
})
