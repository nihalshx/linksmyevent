import { planLimits, type PlanLimits } from '@linksmyevent/content'
import { getWorkspace, isFlagOn, type DB } from '@linksmyevent/db'

/**
 * What an account may do (build roadmap Part 9, step 1). Every route that checks a plan limit asks here, so
 * the table in `packages/content/src/limits.ts` is the only place a limit is written down. While the beta
 * switch (`beta_unlimited`) is on, nothing is limited. An account or a plan we do not know is Free. A Free
 * account that once had a plan is in memory mode: Free's limits, and its page is never paused.
 */
export async function limitsFor(db: DB, workspaceId: string): Promise<PlanLimits> {
  const [workspace, limitsOff] = await Promise.all([
    getWorkspace(db, workspaceId),
    isFlagOn(db, 'beta_unlimited'),
  ])
  return planLimits(workspace?.planId, limitsOff, Boolean(workspace?.paidUntil))
}
