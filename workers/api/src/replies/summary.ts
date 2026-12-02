import { createDb, getReplyEmails, recentReplyCounts, replyRecipients } from '@linksmyevent/db'
import { kvKeys, type PublishedSnapshot } from '@linksmyevent/renderer'
import { accountLink, replyEmail, type SendEmail } from '../email'
import type { Env } from '../env'
import { functionsLine, totalsLine } from './emails'

/**
 * The 8 pm summary of replies (build roadmap Part 8, board ReplyEmails): one email for each live page that
 * chose "Once a day" (the default) and had replies in the last 24 hours. Counts only. Only event ids are logged.
 */
export const REPLY_SUMMARY_CRON = '30 14 * * *' // 8 pm in India

export async function sendReplySummaries(env: Env, deps: { sendEmail: SendEmail }, now = new Date()) {
  const db = createDb(env.DB)
  const counts = await recentReplyCounts(db, new Date(now.getTime() - 24 * 60 * 60 * 1000))
  for (const [eventId, today] of counts) {
    try {
      if ((await getReplyEmails(db, eventId)).mode !== 'daily') continue
      const snap = await env.KV.get<PublishedSnapshot>(kvKeys.published(eventId), 'json')
      if (!snap || snap.status !== 'live') continue
      const n = today.coming + today.notComing + today.maybe
      const { alsoTo } = await getReplyEmails(db, eventId)
      const lines = [totalsLine('', today), await functionsLine(db, eventId, snap.content)]
      const subject = n === 1 ? '1 new reply today' : `${n} new replies today`
      for (const to of await replyRecipients(db, snap.workspaceId, alsoTo))
        await deps.sendEmail(
          env,
          replyEmail(to, subject, lines, {
            guests: accountLink(env, '/guests'),
            settings: accountLink(env, '/more/emails'),
          }),
        )
    } catch {
      // One page's failure never stops the others.
      console.error('reply_summary_failed', eventId)
    }
  }
}
