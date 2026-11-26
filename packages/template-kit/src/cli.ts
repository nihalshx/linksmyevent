#!/usr/bin/env node
/**
 *   lme-template dev [dir]      preview with every sample file, hot reload
 *   lme-template check [dir]    run the checker, print and save the JSON report
 *   lme-template bundle [dir]   write <id>@<version>.json (what goes into KV)
 */
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { buildBundle } from './bundle'
import { startPreview } from './preview'

const [command = 'dev', target = '.'] = process.argv.slice(2)
const dir = resolve(process.env.INIT_CWD ?? process.cwd(), target)

if (command === 'dev') {
  await startPreview(dir, Number(process.env.PORT ?? 5190))
} else if (command === 'bundle') {
  const bundle = buildBundle(dir)
  const file = `${bundle.manifest.id}@${bundle.manifest.version}.json`
  writeFileSync(file, JSON.stringify(bundle))
  console.log(`Wrote ${file}`)
} else if (command === 'check') {
  const { checkTemplate, printReport } = await import('./check/index')
  const report = await checkTemplate(dir, { lighthouse: !process.argv.includes('--no-lighthouse') })
  printReport(report)
  writeFileSync(resolve(dir, 'check-report.json'), JSON.stringify(report, null, 2))
  process.exitCode = report.passed ? 0 : 1
} else {
  console.error(`Unknown command "${command}". Use dev, check or bundle.`)
  process.exitCode = 1
}
