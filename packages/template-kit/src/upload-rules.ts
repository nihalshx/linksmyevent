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
  const scripted = svgWithScript(bundle)
  if (scripted)
    return `${scripted} has script in it. Export the picture again as a plain SVG (shapes and colours only), then upload again.`
  if (existing?.status === 'published' && existing.current_version === version) {
    return `${id} ${version} is live on couples' pages and can't be replaced. Change "version" in template.json (for example to the next number) and upload again.`
  }
  // The checker uses template.json's tier; admin's choice is what couples get, so check that too.
  if (existing?.tier === 'free' && report.weightKb !== undefined && report.weightKb > 1024) {
    return `${id} ${version} weighs about ${(report.weightKb / 1024).toFixed(1)} MB, but ${id} is Free in admin and free designs must stay under 1 MB. Make the pictures smaller, or make it Premium in admin first.`
  }
  return null
}

/** What makes an SVG more than a picture: script, things that run on a tap or on load, and pages inside it. */
const SVG_SCRIPT = /<\s*(script|foreignObject|iframe|embed|object)\b|\son[a-z]+\s*=|javascript\s*:/i

/** The first SVG file of the design that carries script, or null. */
export function svgWithScript(bundle: TemplateBundle): string | null {
  for (const [path, asset] of Object.entries(bundle.assets)) {
    if (asset.mime !== 'image/svg+xml' && !path.toLowerCase().endsWith('.svg')) continue
    let text: string
    try {
      text = atob(asset.base64)
    } catch {
      return path
    }
    if (SVG_SCRIPT.test(text)) return path
  }
  return null
}
