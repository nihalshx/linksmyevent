import * as Sentry from '@sentry/cloudflare'
import { workerSentryOptions } from '@linksmyevent/monitoring'
import { createApp } from './app'
import { checkPendingDomains, DOMAIN_CRON } from './domains/cron'
import { handleExportBatch, type ExportMessage } from './data/export'
import { sendWithResend } from './email'
import type { Env } from './env'
import { syncFreePages } from './free/days'
import { BACKUP_CRON, cleanExports, nightlyBackup } from './ops'
import { REPLY_SUMMARY_CRON, sendReplySummaries } from './replies/summary'

const app = createApp()

export default Sentry.withSentry((env: Env) => workerSentryOptions(env, 'api'), {
  fetch: (request, env, ctx) => app.fetch(request, env, ctx),
  async scheduled(controller, env) {
    if (controller.cron === BACKUP_CRON) {
      // Both run; a failure of either is thrown afterwards, so Sentry hears about it.
      const results = await Promise.allSettled([nightlyBackup(env), cleanExports(env)])
      for (const r of results) if (r.status === 'rejected') throw r.reason
    }
    if (controller.cron === DOMAIN_CRON) await checkPendingDomains(env, { fetch, sendEmail: sendWithResend })
    if (controller.cron === REPLY_SUMMARY_CRON) {
      // The reply summaries, and Free's 30 days (end dates on live pages, the 5-day and 1-day emails).
      const results = await Promise.allSettled([
        sendReplySummaries(env, { sendEmail: sendWithResend }),
        syncFreePages(env, { sendEmail: sendWithResend }),
      ])
      for (const r of results) if (r.status === 'rejected') throw r.reason
    }
  },
  // "Download everything" jobs (build roadmap Part 7).
  async queue(batch, env) {
    await handleExportBatch(batch as MessageBatch<ExportMessage>, env, { sendEmail: sendWithResend })
  },
} satisfies ExportedHandler<Env>)
