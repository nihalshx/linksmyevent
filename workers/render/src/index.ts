import { workerSentryOptions } from '@linksmyevent/monitoring'
import * as Sentry from '@sentry/cloudflare'
import { bundleByKey, createApp } from './app'
import type { Env } from './env'
import { checkPages, HEALTH_CRON, PagesFailing, recordPagesCheck } from './health'

const app = createApp()

export default Sentry.withSentry((env: Env) => workerSentryOptions(env, 'render'), {
  fetch: (request, env, ctx) => app.fetch(request, env, ctx),
  // Every 10 minutes: can a page be built? A failure goes to Sentry, which emails the team.
  async scheduled(controller, env) {
    if (controller.cron !== HEALTH_CRON) return
    const check = await recordPagesCheck(env, await checkPages(env, (key) => bundleByKey(env, key)))
    if (!check.ok) {
      Sentry.withScope((scope) => {
        scope.setFingerprint(['event-pages-failing'])
        scope.setTag('service', 'render')
        Sentry.captureException(new PagesFailing(check.error ?? 'unknown'))
      })
    }
  },
} satisfies ExportedHandler<Env>)
