import { errorMessage, Icon, useToast } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { photosWord, sizeWord } from '../lib/album'
import { api, API_URL } from '../lib/api'

interface State {
  export: {
    id: string
    status: 'preparing' | 'ready' | 'failed' | 'expired'
    parts?: { part: number; size: number; photos: number | null }[]
  } | null
  photos: number
  bytes: number
  email: string
}

/**
 * "Download the whole album" (build roadmap Part 8d, board DownloadAll): every photo in full size, in ZIP
 * files of up to 300 photos, prepared in the background and emailed as a link back here.
 */
export function AlbumDownload({ eventId, count }: { eventId: string; count: number }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const state = useQuery({
    queryKey: ['album-download', eventId, count],
    queryFn: () => api<State>(`/v1/events/${eventId}/album/download`),
    refetchInterval: (q) => (q.state.data?.export?.status === 'preparing' ? 15_000 : false),
  })
  const s = state.data
  if (!s || s.photos === 0) return null
  const e = s.export
  const parts = e?.status === 'ready' ? (e.parts ?? []) : []

  async function ask() {
    setBusy(true)
    try {
      await api(`/v1/events/${eventId}/album/download`, { method: 'POST', json: {} })
      setSent(true)
      await qc.invalidateQueries({ queryKey: ['album-download', eventId] })
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card photos-download" aria-labelledby="album-dl-h">
      <h2 id="album-dl-h">Download the whole album</h2>
      <p className="small muted">
        {photosWord(s.photos)}, {sizeWord(s.bytes)}, in full size. We make the ZIP files and email you a link,
        usually within an hour.
      </p>
      {(sent || e?.status === 'preparing') && parts.length === 0 && (
        <p className="small" role="status">
          On its way to {s.email}. The link works for 7 days.
        </p>
      )}
      {parts.length > 0 && (
        <ul className="album-zips">
          {parts.map((p) => (
            <li key={p.part}>
              <a
                className="btn btn-secondary"
                href={`${API_URL}/v1/me/exports/${e!.id}/download?part=${p.part}`}
              >
                <Icon name="download" size={18} />
                {parts.length > 1 ? `Part ${p.part} of ${parts.length}` : 'Download'}
                <span className="xs muted">
                  {p.photos ? `${photosWord(p.photos)} · ` : ''}
                  {sizeWord(p.size)}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {e?.status !== 'preparing' && (
        <>
          {e?.status === 'failed' && (
            <p className="small" role="alert">
              That didn’t work. Please try again.
            </p>
          )}
          <button
            type="button"
            className={parts.length ? 'btn btn-secondary' : 'btn btn-primary'}
            disabled={busy}
            onClick={() => void ask()}
          >
            {parts.length ? 'Prepare it again' : 'Email me the link'}
          </button>
        </>
      )}
    </section>
  )
}
