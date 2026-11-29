import { gzipSync } from 'node:zlib'
import { pageScript } from '../preview'
import { browserChecks } from './browser'
import {
  checkAnimations,
  checkContrast,
  checkPackage,
  checkRenders,
  checkSafety,
  checkTemplateVariables,
  checkWeight,
} from './static'
import type { CheckReport, CheckResult } from './types'

export type { CheckReport, CheckResult } from './types'

/** The template checker (docs/03-template-spec.md, "The checker"). */
export async function checkTemplate(
  dir: string,
  options: { lighthouse?: boolean; browser?: boolean } = {},
): Promise<CheckReport> {
  const checks: CheckResult[] = []
  let weightKb: number | undefined
  const { check, bundle } = checkPackage(dir)
  checks.push(check)
  if (bundle) {
    const renders = checkRenders(bundle)
    checks.push(renders.check)
    checks.push(checkTemplateVariables(bundle))
    checks.push(checkSafety(bundle, renders.pages))
    checks.push(checkAnimations(bundle))
    const scripts = await pageScript()
    const weight = checkWeight(
      bundle,
      renders.pages,
      gzipSync(scripts.page).length + gzipSync(scripts.motion).length,
    )
    checks.push(weight.check)
    weightKb = weight.weightKb
    checks.push(checkContrast(bundle))
    if (options.browser !== false && renders.check.status !== 'fail') {
      checks.push(...(await browserChecks(dir, { lighthouse: options.lighthouse !== false })))
    }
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
