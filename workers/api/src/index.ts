import * as Sentry from '@sentry/cloudflare'
import { workerSentryOptions } from '@linksmyevent/monitoring'
import { createApp } from './app'
import { checkPendingDomains } from './domains/cron'
import { handleExportBatch, type ExportMessage } from './data/export'
import { sendWithResend } from './email'
import type { Env } from './env'
import { syncFreePages } from './free/days'
import { cleanExports, nightlyBackup } from './ops'
import { sendReplySummaries } from './replies/summary'
import { jobsDue } from './schedule'

const app = createApp()

export default Sentry.withSentry((env: Env) => workerSentryOptions(env, 'api'), {
  fetch: (request, env, ctx) => app.fetch(request, env, ctx),
  async scheduled(controller, env) {
    // One tick every 10 minutes; schedule.ts says what is due. Every due job runs, and a failure of any is
    // thrown afterwards, so Sentry hears about it.
    const due = jobsDue(controller.scheduledTime)
    const jobs: Promise<unknown>[] = []
    if (due.includes('domains')) jobs.push(checkPendingDomains(env, { fetch, sendEmail: sendWithResend }))
    if (due.includes('backup')) jobs.push(nightlyBackup(env), cleanExports(env))
    // The reply summaries, and Free's 30 days (end dates on live pages, the 5-day and 1-day emails).
    if (due.includes('summary'))
      jobs.push(
        sendReplySummaries(env, { sendEmail: sendWithResend }),
        syncFreePages(env, { sendEmail: sendWithResend }),
      )
    const results = await Promise.allSettled(jobs)
    for (const r of results) if (r.status === 'rejected') throw r.reason
  },
  // "Download everything" jobs (build roadmap Part 7).
  async queue(batch, env) {
    await handleExportBatch(batch as MessageBatch<ExportMessage>, env, { sendEmail: sendWithResend })
  },
} satisfies ExportedHandler<Env>)
