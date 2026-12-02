import * as Sentry from '@sentry/cloudflare'
import { workerSentryOptions } from '@linksmyevent/monitoring'
import { createApp } from './app'
import { checkPendingDomains, DOMAIN_CRON } from './domains/cron'
import { sendWithResend } from './email'
import type { Env } from './env'
import { BACKUP_CRON, nightlyBackup } from './ops'

const app = createApp()

export default Sentry.withSentry((env: Env) => workerSentryOptions(env, 'api'), {
  fetch: (request, env, ctx) => app.fetch(request, env, ctx),
  async scheduled(controller, env) {
    if (controller.cron === BACKUP_CRON) await nightlyBackup(env)
    if (controller.cron === DOMAIN_CRON) await checkPendingDomains(env, { fetch, sendEmail: sendWithResend })
  },
} satisfies ExportedHandler<Env>)
