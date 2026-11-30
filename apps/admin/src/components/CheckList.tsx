import { Icon } from '@linksmyevent/ui'
import type { ReportCheck } from '../lib/types'

const LABEL: Record<ReportCheck['status'], string> = {
  pass: 'Passed',
  warn: 'Passed with a warning',
  fail: 'Failed',
  skip: 'Not run',
}

/** The ten checks of an uploaded design, failures first in each line's words. */
export function CheckList({ checks }: { checks: ReportCheck[] }) {
  return (
    <ol className="check-list">
      {checks.map((c) => (
        <li key={c.id} className={`report-row check-${c.status}`}>
          <span className="check-icon" aria-hidden="true">
            <Icon name={c.status === 'pass' ? 'check' : c.status === 'fail' ? 'close' : 'alert'} size={18} />
          </span>
          <div className="check-text">
            <p className="check-name">
              <span className="sr-only">{LABEL[c.status]}: </span>
              {c.id}. {c.name}
              {c.from === 'designer' && <span className="check-from">from the designer’s check</span>}
            </p>
            {c.messages.length > 0 && (
              <ul className="check-messages">
                {c.messages.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}
