import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { gzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { readDirFiles } from '../src/bundle'
import { checkTemplate } from '../src/check'
import { pageScript } from '../src/preview'
import { PHOTOS_DIR, sampleNames } from '../src/samples'
import { RUNTIME_GZIP, SERVER_SAMPLES, checkUpload } from '../src/server'

const root = join(import.meta.dirname, '..', '..', '..')
const designs = {
  Céleste: join(root, 'templates/celeste'),
  Simple: join(root, 'packages/template-kit/template'),
}

describe('the checker on the server (design uploads in admin)', () => {
  for (const [name, dir] of Object.entries(designs)) {
    it(`gives the same results as pnpm check (${name})`, async () => {
      const cli = await checkTemplate(dir, { browser: false })
      const server = await checkUpload(readDirFiles(dir))
      // Page weight (6) uses the built-in page script size, which may be a little above the real one.
      const statuses = (checks: { id: number; status: string; messages: string[] }[]) =>
        checks.map((c) => [c.id, c.status, c.id === 6 ? '' : c.messages.join('\n')])
      expect(statuses(server.checks)).toEqual(
        statuses(cli.checks).filter(([id]) => (id as number) < 7 || id === 8),
      )
      expect(server.weightKb! - cli.weightKb!).toBeGreaterThanOrEqual(0)
      expect(server.weightKb! - cli.weightKb!).toBeLessThanOrEqual(2)
      expect(server.bundle?.manifest.id).toBe(cli.template?.id)
    }, 60_000)
  }

  it('has every sample file', () => {
    expect(Object.keys(SERVER_SAMPLES).sort()).toEqual(sampleNames())
  })

  it('knows the sample photos’ sizes', () => {
    const sizes = JSON.parse(readFileSync(join(PHOTOS_DIR, 'sizes.json'), 'utf8')) as Record<string, number>
    const real: Record<string, number> = {}
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((n) =>
        statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)],
      )
    for (const file of walk(PHOTOS_DIR).filter((f) => f.endsWith('.webp')))
      real[relative(PHOTOS_DIR, file).replace(/\.webp$/, '')] = statSync(file).size
    expect(sizes).toEqual(real)
  })

  it('counts at least the real page script', async () => {
    const scripts = await pageScript()
    expect(RUNTIME_GZIP).toBeGreaterThanOrEqual(
      gzipSync(scripts.page).length + gzipSync(scripts.motion).length,
    )
  })

  it('imports nothing from node, so it runs in a Worker', () => {
    const seen = new Set<string>()
    const visit = (file: string) => {
      if (seen.has(file)) return
      seen.add(file)
      const source = readFileSync(file, 'utf8')
      expect(source, file).not.toMatch(/from ['"]node:|require\(/)
      for (const m of source.matchAll(/from ['"](\.{1,2}\/[^'"]+)['"]/g)) {
        if (m[1]!.endsWith('.json')) continue
        visit(join(file, '..', `${m[1]}.ts`))
      }
    }
    visit(join(import.meta.dirname, '..', 'src', 'server.ts'))
    expect(seen.size).toBeGreaterThan(3)
  })
})
