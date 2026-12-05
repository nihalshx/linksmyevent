import { musicOf, type Song } from '@linksmyevent/content'
import { errorMessage, ErrorState, Icon, Loading, Toggle, useToast } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ChangeEvent } from 'react'
import { api, API_URL } from '../lib/api'
import { useCurrentEventId, useEvent } from '../lib/queries'
import { useSaveSettings } from '../lib/settings'
import type { EventView } from '../lib/types'

const SONG_MAX = 10 * 1024 * 1024

const useLibrary = () =>
  useQuery({
    queryKey: ['music-library'],
    queryFn: async () => (await api<{ songs: { id: string; title: string }[] }>('/v1/music/library')).songs,
    staleTime: 10 * 60_000,
  })

/**
 * Music (build roadmap Part 8, board MusicPicker): a "Play our song" button on the page. Music never starts by
 * itself. The couple uploads their own MP3 or picks one from our library.
 */
export default function Music() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  if (event.isLoading) return <Loading />
  if (!event.data) return <ErrorState error={event.error} retry={() => void event.refetch()} />
  return <Picker key={event.data.id} event={event.data} />
}

function Picker({ event: e }: { event: EventView }) {
  const library = useLibrary()
  const save = useSaveSettings(e.id)
  const qc = useQueryClient()
  const toast = useToast()
  const saved = musicOf(e.content)
  const [on, setOn] = useState(saved.on)
  const [song, setSong] = useState<Song | undefined>(saved.song)
  const [own, setOwn] = useState<Song | undefined>(saved.song?.kind === 'own' ? saved.song : undefined)
  const [busy, setBusy] = useState<'upload' | 'save' | null>(null)

  async function upload(ev: ChangeEvent<HTMLInputElement>) {
    const file = ev.target.files?.[0]
    ev.target.value = ''
    if (!file) return
    if (file.size > SONG_MAX) return toast('Songs must be 10 MB or smaller.', 'error')
    const form = new FormData()
    form.set('file', file, file.name)
    setBusy('upload')
    try {
      const res = await api<{ song: Song }>(`/v1/events/${e.id}/music`, { method: 'POST', body: form })
      setOwn(res.song)
      setSong(res.song)
      await qc.invalidateQueries({ queryKey: ['event', e.id] })
      toast(`${res.song.title} is your song.`)
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function store() {
    if (on && !song) return toast('Choose a song first.', 'error')
    setBusy('save')
    try {
      await save({ music: song ? { on, song } : { on } })
      toast(on ? 'Saved. Guests can play your song.' : 'Saved. The play button is off.')
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setBusy(null)
    }
  }

  const songs = library.data ?? []
  return (
    <div className="screen settings-screen music-screen">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Music</h1>
        <p className="muted">A “Play our song” button on your page. Music never starts by itself.</p>
      </div>
      <div className="card settings-group">
        <Toggle label="Play button on my page" checked={on} onChange={setOn} />
      </div>
      <fieldset className="card music-choices">
        <legend className="sr-only">Your song</legend>
        <div className="music-choice">
          <label className="music-pick">
            <input
              type="radio"
              name="song"
              checked={song?.kind === 'own'}
              disabled={!own}
              onChange={() => setSong(own)}
            />
            <span className="grow">
              <strong>Your own song</strong>
              <span className="xs muted">{own ? own.title : 'MP3, up to 10 MB'}</span>
            </span>
          </label>
          <label className="btn btn-secondary btn-sm file-btn" aria-disabled={busy === 'upload'}>
            <Icon name="upload" size={16} />
            {busy === 'upload' ? 'Uploading…' : own ? 'Choose another' : 'Upload'}
            <input
              type="file"
              className="sr-only"
              accept="audio/mpeg,.mp3"
              aria-label="Upload your own song"
              disabled={busy === 'upload'}
              onChange={upload}
            />
          </label>
        </div>
        {songs.map((s) => (
          <div key={s.id} className="music-choice">
            <label className="music-pick">
              <input
                type="radio"
                name="song"
                checked={song?.kind === 'library' && song.id === s.id}
                onChange={() => setSong({ kind: 'library', id: s.id, title: s.title })}
              />
              <span className="grow">
                <strong>{s.title}</strong>
                <span className="xs muted">From our library</span>
              </span>
            </label>
            <audio
              controls
              preload="none"
              src={`${API_URL}/v1/public/site-media/${s.id}/song.mp3`}
              aria-label={`Listen to ${s.title}`}
            />
          </div>
        ))}
      </fieldset>
      <p className="small muted">
        {songs.length > 0 && 'The library songs are free to use. '}
        Upload your own song only if you have the right to use it.
      </p>
      <div className="settings-save">
        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          disabled={busy !== null}
          onClick={() => void store()}
        >
          {busy === 'save' ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  )
}
