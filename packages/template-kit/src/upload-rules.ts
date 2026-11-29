/**
 * What stops an upload, shared by `pnpm template:upload` and design uploads in admin: the checks must pass,
 * a live version is never replaced, and a design that is Free in admin stays under 1 MB.
 */
import type { TemplateBundle } from '@linksmyevent/renderer'
import type { CheckReport } from './check/types'

export interface Existing {
  status: string
  current_version: string | null
  /** Free or premium, as chosen in admin (uploads keep that choice). */
  tier?: string
}

/** Why this upload can't go ahead, or null. */
export function uploadProblem(
  bundle: TemplateBundle,
  existing: Existing | undefined,
  report: Pick<CheckReport, 'passed' | 'weightKb'>,
): string | null {
  const { id, version } = bundle.manifest
  if (!report.passed) return `${id} ${version} didn't pass the checker. Fix what it says, then upload again.`
  if (existing?.status === 'published' && existing.current_version === version) {
    return `${id} ${version} is live on couples' pages and can't be replaced. Change "version" in template.json (for example to the next number) and upload again.`
  }
  // The checker uses template.json's tier; admin's choice is what couples get, so check that too.
  if (existing?.tier === 'free' && report.weightKb !== undefined && report.weightKb > 1024) {
    return `${id} ${version} weighs about ${(report.weightKb / 1024).toFixed(1)} MB, but ${id} is Free in admin and free designs must stay under 1 MB. Make the pictures smaller, or make it Premium in admin first.`
  }
  return null
}
