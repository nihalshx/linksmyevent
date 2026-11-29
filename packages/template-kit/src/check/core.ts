import type { EventContent } from '@linksmyevent/content'
import type { TemplateBundle } from '@linksmyevent/renderer'
import type { DesignFiles } from '../bundle-core'
import {
  checkAnimations,
  checkContrast,
  checkPackage,
  checkRenders,
  checkSafety,
  checkTemplateVariables,
  checkWeight,
} from './static'
import type { CheckResult } from './types'

/** What the checks need besides the design: the sample couples, their photos' sizes, the page script's size. */
export interface CheckEnv {
  samples: Record<string, EventContent>
  photoBytes(id: string, width: number): number
  runtimeGzip: number
}

/**
 * Checks 1–6 and 8, the ones that need no browser, on a design's files in memory. `pnpm check` and the API
 * (design uploads in admin) both run this, so they always agree.
 */
export async function checkFiles(
  files: DesignFiles,
  env: CheckEnv,
): Promise<{ checks: CheckResult[]; bundle: TemplateBundle | null; weightKb?: number; rendersOk: boolean }> {
  const checks: CheckResult[] = []
  const { check, bundle } = checkPackage(files)
  checks.push(check)
  if (!bundle) return { checks, bundle, rendersOk: false }
  const renders = checkRenders(bundle, env.samples)
  checks.push(renders.check)
  checks.push(checkTemplateVariables(bundle))
  checks.push(checkSafety(bundle, renders.pages))
  checks.push(checkAnimations(bundle))
  const weight = await checkWeight(bundle, renders.pages, env.runtimeGzip, env.photoBytes)
  checks.push(weight.check)
  checks.push(checkContrast(bundle))
  return { checks, bundle, weightKb: weight.weightKb, rendersOk: renders.check.status !== 'fail' }
}
