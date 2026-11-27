import * as Sentry from '@sentry/cloudflare'
import { workerSentryOptions } from '@linksmyevent/monitoring'
import { createApp } from './app'
import type { Env } from './env'
import { BACKUP_CRON, nightlyBackup } from './ops'

const app = createApp()

export default Sentry.withSentry((env: Env) => workerSentryOptions(env, 'api'), {
  fetch: (request, env, ctx) => app.fetch(request, env, ctx),
  async scheduled(controller, env) {
    if (controller.cron === BACKUP_CRON) await nightlyBackup(env)
  },
} satisfies ExportedHandler<Env>)
