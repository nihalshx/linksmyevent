import { ErrorState, Loading, useToast } from '@linksmyevent/ui'
import { useNavigate } from 'react-router'
import { LinkForm } from '../components/LinkForm'
import { useCurrentEventId, useEvent } from '../lib/queries'

/**
 * More → Change my link name (`/more/link`). The link is first chosen while making the page (/make/link); this
 * changes it later. A live page moves to the new link at once and the old one stops working, so say so first.
 */
export default function LinkName() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const navigate = useNavigate()
  const toast = useToast()
  if (event.isLoading) return <Loading />
  if (!event.data) return <ErrorState error={event.error} retry={() => void event.refetch()} />
  const before = event.data.slug
  return (
    <div className="screen settings-screen">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Change my link name</h1>
        <p className="muted">This is the link your guests open. Short and easy to type is best.</p>
      </div>
      {event.data.status === 'live' && (
        <p className="card card-warn small">
          Your page is live. When you change the name, the old link stops working, so send the new link to
          everyone who has the old one.
        </p>
      )}
      <LinkForm
        event={event.data}
        submitLabel="Use this link"
        onSaved={(saved) => {
          if (saved.slug !== before) toast('Your link is changed.')
          navigate('/more')
        }}
      />
    </div>
  )
}
