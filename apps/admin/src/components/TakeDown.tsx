import { PAGE_RULES, PAGE_RULE_IDS, type PageRule } from '@linksmyevent/content'
import type { ReactNode } from 'react'
import { useAction } from '../lib/queries'
import type { ReportReason } from '../lib/types'
import { Confirm } from './Confirm'

// Only where a guest's reason points to one rule; "Money or scam" could be either, so staff pick.
const RULE_FOR_REASON: Partial<Record<ReportReason, PageRule>> = {
  impersonation: 'impersonation',
  harmful: 'harmful',
}
const OPTIONS: [string, string][] = PAGE_RULE_IDS.map((id) => [id, `It ${PAGE_RULES[id]}`])

/** Take a page down: which rule it broke (emailed to the couple) and a note for the team (audit only). */
export function TakeDownConfirm({
  open,
  eventId,
  title,
  report,
  onClose,
  children,
}: {
  open: boolean
  eventId: string
  title: string
  report?: { id: string; reason: ReportReason; source?: 'guest' | 'auto' }
  onClose: () => void
  children: ReactNode
}) {
  const action = useAction()
  return (
    <Confirm
      open={open}
      title={`Take down “${title}”?`}
      action="Take down"
      choices={{
        legend: 'Which rule did it break?',
        hint: 'The couple gets an email saying this.',
        missing: 'Choose the rule. The couple’s email says it.',
        options: OPTIONS,
        initial: report && report.source !== 'auto' ? RULE_FOR_REASON[report.reason] : undefined,
      }}
      reason={{
        label: 'Note for the team',
        hint: 'Only the team sees this, in the audit log.',
        placeholder: 'A short note for the team, e.g. “Asks guests to pay by UPI”',
        initial: report ? (report.source === 'auto' ? 'Automatic check: ' : 'Guest report: ') : '',
      }}
      onClose={onClose}
      onConfirm={(reason, rule) =>
        action.mutateAsync({
          path: `/v1/admin/events/${eventId}/take-down`,
          body: { reason, rule, reportId: report?.id },
          done: (r) =>
            r.emailed === false
              ? 'Taken down, but the email to the couple didn’t send. Please write to them.'
              : 'Taken down. We emailed the couple which rule it broke.',
        })
      }
    >
      {children}
    </Confirm>
  )
}
