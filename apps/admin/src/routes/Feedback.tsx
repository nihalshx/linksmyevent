import { Empty, ErrorState, Icon, Loading } from '@linksmyevent/ui'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { Ago, Pill } from '../components/bits'
import { useAction, useFeedback } from '../lib/queries'
import type { FeedbackRatings, FeedbackRow, Me } from '../lib/types'

const FACES: Record<number, [string, string]> = {
  1: ['😣', 'Very hard'],
  2: ['🙁', 'Hard'],
  3: ['😐', 'OK'],
  4: ['🙂', 'Easy'],
  5: ['😍', 'Very easy'],
}

function Summary({ ratings }: { ratings: FeedbackRatings }) {
  if (!ratings.total) return null
  const max = Math.max(...Object.values(ratings.counts), 1)
  return (
    <section className="panel ratings" aria-labelledby="ease">
      <div>
        <h2 id="ease">How easy is it?</h2>
        <p className="muted small">
          {ratings.total} rating{ratings.total === 1 ? '' : 's'} after publishing and from More
        </p>
      </div>
      <p className="ratings-average">
        <strong>{ratings.average!.toFixed(1)}</strong>
        <span className="muted"> / 5</span>
      </p>
      <ul className="ratings-bars">
        {[5, 4, 3, 2, 1].map((r) => (
          <li key={r}>
            <span className="ratings-face" aria-hidden="true">
              {FACES[r]![0]}
            </span>
            <span className="sr-only">{FACES[r]![1]}</span>
            <span className="ratings-track">
              <i style={{ width: `${((ratings.counts[r] ?? 0) / max) * 100}%` }} />
            </span>
            <span className="num small">{ratings.counts[r] ?? 0}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Note({ note, me }: { note: FeedbackRow; me: Me }) {
  const action = useAction()
  const face = note.rating ? FACES[note.rating] : null
  return (
    <li className="card note">
      <div className="spread">
        {face ? (
          <span className="note-face">
            <span aria-hidden="true">{face[0]}</span> {face[1]}
          </span>
        ) : (
          <span className="muted small">No rating</span>
        )}
        <span className="muted small">
          <Ago iso={note.createdAt} />
        </span>
      </div>
      {note.message ? (
        <blockquote>{note.message}</blockquote>
      ) : (
        <p className="muted small">Just the rating.</p>
      )}
      <p className="small note-from">
        {me.can['users.read'] ? (
          <Link to={`/people?open=${note.userId}`}>{note.name || note.email}</Link>
        ) : (
          note.name || note.email
        )}
        {note.eventSlug && (
          <>
            {' · '}
            {me.can['events.read'] ? (
              <Link to={`/pages?open=${note.eventId}`}>{note.eventSlug}</Link>
            ) : (
              note.eventSlug
            )}
          </>
        )}
        {' · '}
        <span className="muted">{note.source === 'ready' ? 'right after publishing' : 'from More'}</span>
      </p>
      <div className="actions">
        {note.canContact ? (
          <a
            className="btn btn-secondary btn-sm"
            href={`mailto:${note.email}?subject=${encodeURIComponent('Your note about Linksmyevent')}`}
          >
            <Icon name="chat" />
            Email them
          </a>
        ) : (
          <Pill tone="off">Didn’t ask to be contacted</Pill>
        )}
        {me.can['feedback.action'] && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() =>
              action.mutate({
                path: `/v1/admin/feedback/${note.id}/${note.status === 'new' ? 'done' : 'new'}`,
                done: note.status === 'new' ? 'Marked as done.' : 'Moved back to New.',
              })
            }
          >
            <Icon name={note.status === 'new' ? 'check' : 'undo'} />
            {note.status === 'new' ? 'Done' : 'Not done'}
          </button>
        )}
      </div>
    </li>
  )
}

/** Notes from couples during the beta (task 1.25). Read them all; fix the top few each week. */
export default function Feedback() {
  const me = useOutletContext<Me>()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') === 'done' ? 'done' : 'new'
  const { data, error, refetch, isPending } = useFeedback(status)
  return (
    <div className="screen stack-lg">
      <header className="page-head">
        <div>
          <h1>Feedback</h1>
          <p className="muted">
            What couples tell us during the beta: a one-tap rating right after their page goes live, and notes
            from “Tell us what to improve”. Mark a note done once it’s fixed or answered.
          </p>
        </div>
      </header>
      {data && <Summary ratings={data.ratings} />}
      <div className="tabs" role="tablist" aria-label="Feedback">
        {(['new', 'done'] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={status === s}
            className="tab-btn"
            onClick={() => setParams(s === 'new' ? {} : { status: s })}
          >
            {s === 'new' ? 'New' : 'Done'}
            {s === 'new' && status === 'new' && data && data.feedback.length > 0 && (
              <span className="count">{data.feedback.length}</span>
            )}
          </button>
        ))}
      </div>
      {isPending ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} retry={refetch} />
      ) : data.feedback.length === 0 ? (
        <Empty icon="star" title={status === 'new' ? 'No new notes' : 'Nothing done yet'}>
          {status === 'new' && <p>Notes from couples show up here.</p>}
        </Empty>
      ) : (
        <ul className="note-list">
          {data.feedback.map((n) => (
            <Note key={n.id} note={n} me={me} />
          ))}
        </ul>
      )}
    </div>
  )
}
