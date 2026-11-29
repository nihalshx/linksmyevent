import type { CheckResult } from '@linksmyevent/template-kit/server'
import { textOf } from '@linksmyevent/template-kit/server'

/** Checks that need a browser: they come from the designer's own `pnpm check` (owner, 29 Nov 2026). */
export const BROWSER_CHECKS = [7, 9, 10] as const
export const MISSING_REPORT = 'Run pnpm check before zipping, so the report is inside.'

export type MergedCheck = CheckResult & { from?: 'designer' }
type Problem = { code: 'report_missing' | 'report_mismatch'; message: string }

/**
 * The server's checks (1–6, 8) with the designer's browser checks (7, 9, 10) from check-report.json, which
 * must be for this design and version. A skipped browser check counts as failed: it was never run.
 */
export function mergeDesignerReport(
  server: CheckResult[],
  raw: Uint8Array | undefined,
  design: { id: string; version: string },
): { checks: MergedCheck[]; passed: boolean } | { problem: Problem } {
  if (!raw) return { problem: { code: 'report_missing', message: MISSING_REPORT } }
  let report: { template?: { id?: string; version?: string } | null; checks?: Partial<CheckResult>[] }
  try {
    report = JSON.parse(textOf(raw))
  } catch {
    return { problem: { code: 'report_missing', message: MISSING_REPORT } }
  }
  const t = report.template
  if (t?.id !== design.id || t?.version !== design.version) {
    return {
      problem: {
        code: 'report_mismatch',
        message: `The check report is for ${t?.id ?? '?'} ${t?.version ?? '?'}, but this zip is ${design.id} ${design.version}. Run pnpm check again, then zip.`,
      },
    }
  }
  const checks: MergedCheck[] = [...server]
  for (const id of BROWSER_CHECKS) {
    const found = report.checks?.find((c) => c.id === id)
    if (!found) {
      return {
        problem: {
          code: 'report_mismatch',
          message: `The check report has no result for check ${id}. Run pnpm check with Chrome installed, then zip.`,
        },
      }
    }
    const ran = found.status === 'pass' || found.status === 'warn' || found.status === 'fail'
    checks.push({
      id,
      name: String(found.name ?? `Check ${id}`),
      status: ran ? (found.status as CheckResult['status']) : 'fail',
      messages: ran
        ? (found.messages ?? []).map(String).slice(0, 10)
        : ['Skipped on the designer’s computer. Run pnpm check with Chrome installed, then zip.'],
      from: 'designer',
    })
  }
  checks.sort((a, b) => a.id - b.id)
  return { checks, passed: checks.every((c) => c.status !== 'fail') }
}
