import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { readDirFiles } from '../bundle'
import { pageScript } from '../preview'
import { PHOTOS_DIR, loadSample, sampleNames } from '../samples'
import { browserChecks } from './browser'
import { checkFiles } from './core'
import type { CheckReport, CheckResult } from './types'

export type { CheckReport, CheckResult } from './types'

/** The template checker (docs/03-template-spec.md, "The checker"). */
export async function checkTemplate(
  dir: string,
  options: { lighthouse?: boolean; browser?: boolean } = {},
): Promise<CheckReport> {
  const scripts = await pageScript()
  const samples = Object.fromEntries(sampleNames().map((name) => [name, loadSample(name)]))
  const photoBytes = (id: string, width: number) => {
    const file = join(PHOTOS_DIR, id, `${width}.webp`)
    return existsSync(file) ? statSync(file).size : 0
  }
  const runtimeGzip = gzipSync(scripts.page).length + gzipSync(scripts.motion).length
  const core = await checkFiles(readDirFiles(dir), { samples, photoBytes, runtimeGzip })
  const checks: CheckResult[] = [...core.checks]
  const { bundle, weightKb } = core
  if (bundle && options.browser !== false && core.rendersOk) {
    checks.push(...(await browserChecks(dir, { lighthouse: options.lighthouse !== false })))
  }
  checks.sort((a, b) => a.id - b.id)
  return {
    template: bundle ? { id: bundle.manifest.id, version: bundle.manifest.version } : null,
    passed: checks.every((c) => c.status !== 'fail') && checks.length >= 7,
    checks,
    generatedAt: new Date().toISOString(),
    ...(weightKb !== undefined ? { weightKb } : {}),
  }
}

const ICON = { pass: '✓', fail: '✗', warn: '!', skip: '–' } as const

export function printReport(report: CheckReport) {
  const name = report.template ? `${report.template.id}@${report.template.version}` : 'template'
  console.log(`\nChecking ${name}\n`)
  for (const c of report.checks) {
    console.log(`  ${ICON[c.status]} ${c.id}. ${c.name}${c.status === 'skip' ? ' (skipped)' : ''}`)
    for (const m of c.messages) console.log(`      ${m}`)
  }
  console.log(
    report.passed
      ? '\n✓ Passed. Ready to upload.\n'
      : '\n✗ Not ready. Fix the items marked ✗ and run the check again.\n',
  )
}
