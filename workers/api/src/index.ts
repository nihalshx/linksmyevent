import * as Sentry from '@sentry/cloudflare'
import { workerSentryOptions } from '@linksmyevent/monitoring'
import { createApp } from './app'
import { DESIGNS_STALE_KEY, writeDesignMeta } from './designs'
import { runBillingDaily } from './billing/daily'
import { handleExportBatch, type ExportMessage } from './data/export'
import { sendWithResend } from './email'
import type { Env } from './env'
import { syncFreePages } from './free/days'
import { cleanExports, cleanSignIns, nightlyBackup } from './ops'
import { jobsDue } from './schedule'

const app = createApp()

/** Rewrites site:designs when the Deploy workflow marked it stale (packages/template-kit/src/staging-sync.ts). */
async function refreshDesignMeta(env: Env) {
  if (!(await env.KV.get(DESIGNS_STALE_KEY))) return
  await writeDesignMeta(env)
  await env.KV.delete(DESIGNS_STALE_KEY)
}

export default Sentry.withSentry((env: Env) => workerSentryOptions(env, 'api'), {
  fetch: (request, env, ctx) => app.fetch(request, env, ctx),
  async scheduled(controller, env) {
    // One tick every 10 minutes; schedule.ts says what is due. Every due job runs, and a failure of any is
    // thrown afterwards, so Sentry hears about it.
    const due = jobsDue(controller.scheduledTime)
    const jobs: Promise<unknown>[] = []
    if (due.includes('backup')) jobs.push(nightlyBackup(env), cleanExports(env), cleanSignIns(env))
    // Free's 14 days (end dates on live pages, the 5-day and 1-day emails).
    if (due.includes('free')) jobs.push(syncFreePages(env, { sendEmail: sendWithResend }))
    // Plans and payments (build roadmap Part 9): reminders, plans that ended, payments Razorpay never told us of.
    if (due.includes('billing'))
      jobs.push(
        runBillingDaily(env, { sendEmail: sendWithResend, fetch }, new Date(controller.scheduledTime)),
      )
    // A deploy that put a new design on staging asks for the website's list of designs to be written again.
    jobs.push(refreshDesignMeta(env))
    const results = await Promise.allSettled(jobs)
    for (const r of results) if (r.status === 'rejected') throw r.reason
  },
  // "Download everything" jobs (build roadmap Part 7).
  async queue(batch, env) {
    await handleExportBatch(batch as MessageBatch<ExportMessage>, env, { sendEmail: sendWithResend })
  },
} satisfies ExportedHandler<Env>)
