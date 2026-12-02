import { errorMessage, Icon, useToast } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api, API_URL } from '../lib/api'

interface State {
  export: { id: string; status: 'preparing' | 'ready' | 'failed' | 'expired'; size?: number | null } | null
  photos: number
  email: string
}

const size = (bytes: number) =>
  bytes >= 1024 ** 3
    ? `${(bytes / 1024 ** 3).toFixed(1)} GB`
    : bytes >= 1024 ** 2
      ? `${(bytes / 1024 ** 2).toFixed(1)} MB`
      : `${Math.max(1, Math.round(bytes / 1024))} KB`

/**
 * "Download all photos" (build roadmap Part 8, board DownloadAll): one ZIP of the page's photos in full size,
 * prepared in the background and emailed as a link back here.
 */
/** `count`: the album's photos, so a new upload asks again. */
export function PhotosDownload({ eventId, count }: { eventId: string; count: number }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  // Pressed in this visit: say where it goes, even when the ZIP is ready before the screen asks again.
  const [sent, setSent] = useState(false)
  const state = useQuery({
    queryKey: ['photos-download', eventId, count],
    queryFn: () => api<State>(`/v1/events/${eventId}/photos-download`),
    // While it's being prepared, look again now and then.
    refetchInterval: (q) => (q.state.data?.export?.status === 'preparing' ? 15_000 : false),
  })
  const s = state.data
  if (!s || s.photos === 0) return null
  const e = s.export

  async function ask() {
    setBusy(true)
    try {
      await api(`/v1/events/${eventId}/photos-download`, { method: 'POST', json: {} })
      setSent(true)
      await qc.invalidateQueries({ queryKey: ['photos-download', eventId] })
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card photos-download" aria-labelledby="dl-h">
      <h2 id="dl-h">Download all photos</h2>
      <p className="small muted">
        {s.photos} {s.photos === 1 ? 'photo' : 'photos'}, in full size. We make one ZIP file and email you a
        link, usually within a few minutes.
      </p>
      {(sent || e?.status === 'preparing') && (
        <p className="small" role="status">
          On its way to {s.email}. The link works for 7 days.
        </p>
      )}
      {e?.status === 'preparing' ? null : e?.status === 'ready' ? (
        <a className="btn btn-primary" href={`${API_URL}/v1/me/exports/${e.id}/download`}>
          <Icon name="download" size={18} /> Download{e.size ? ` (${size(e.size)})` : ''}
        </a>
      ) : (
        <>
          {e?.status === 'failed' && (
            <p className="small" role="alert">
              That didn’t work. Please try again.
            </p>
          )}
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void ask()}>
            Email me the link
          </button>
        </>
      )}
    </section>
  )
}
