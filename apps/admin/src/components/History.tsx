import type { AuditEntry } from '../lib/types'
import { actionLabel, when } from '../lib/words'

/** What the team did to this person or page, newest first (super admins only). */
export function History({ entries }: { entries: AuditEntry[] }) {
  return (
    <section className="stack">
      <h3>History</h3>
      {entries.length === 0 ? (
        <p className="muted small">The team hasn’t done anything here yet.</p>
      ) : (
        <ol className="timeline">
          {entries.map((e) => (
            <li key={e.id}>
              <strong>{actionLabel(e.action)}</strong>
              <span className="muted small">
                {e.staffEmail} · {when(e.createdAt)}
              </span>
              {typeof e.details.reason === 'string' && <q>{e.details.reason}</q>}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
