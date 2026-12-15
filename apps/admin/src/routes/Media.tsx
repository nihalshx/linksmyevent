import {
  ErrorState,
  Icon,
  Loading,
  prepareIcon,
  prepareLogo,
  preparePhoto,
  prepareSticker,
  TextField,
  useToast,
} from '@linksmyevent/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useState, type ChangeEvent } from 'react'
import { Sum } from '../components/bits'
import { mediaSummary } from '../lib/summaries'
import { Confirm } from '../components/Confirm'
import { api, ApiError } from '../lib/api'
import { mediaUrl, SECTION_NAMES, useSiteMedia, type SiteMedia } from '../lib/website'

type Kind = SiteMedia['kind']
const TABS: [Kind, string][] = [
  ['sticker', 'Stickers'],
  ['photo', 'Photos'],
  ['video', 'Videos'],
  ['song', 'Songs'],
  ['logo', 'Logos'],
  ['favicon', 'Small icons'],
]
const VIDEO_MAX = 20 * 1024 * 1024
const SONG_MAX = 10 * 1024 * 1024

const size = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`
const where = (places: string[]) =>
  places.length
    ? `Used in: ${places.map((p) => SECTION_NAMES[p as keyof typeof SECTION_NAMES] ?? p).join(', ')}`
    : 'Not used yet'

/** A video's length and size, read in the browser before upload. */
function videoFacts(file: File) {
  return new Promise<{ seconds: number; w: number; h: number }>((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const v = document.createElement('video')
    v.preload = 'metadata'
    v.onloadedmetadata = () => {
      resolve({ seconds: Math.ceil(v.duration), w: v.videoWidth, h: v.videoHeight })
      URL.revokeObjectURL(url)
    }
    v.onerror = () => {
      reject(new Error('This video can’t be opened here. Use an MP4.'))
      URL.revokeObjectURL(url)
    }
    v.src = url
  })
}

/** Photos, videos and stickers the website shows (board AdminMedia). Pick them in Website for each section. */
export default function Media() {
  const media = useSiteMedia()
  const qc = useQueryClient()
  const toast = useToast()
  const [tab, setTab] = useState<Kind>('sticker')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState<SiteMedia | null>(null)

  if (media.error) return <ErrorState error={media.error} retry={() => void media.refetch()} />
  if (media.isPending) return <Loading />
  const all = media.data
  const shown = all.filter((m) => m.kind === tab)

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const label = name.trim() || file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')
    const form = new FormData()
    form.set('kind', tab)
    form.set('name', label)
    setBusy(true)
    try {
      if (tab === 'sticker') {
        const s = await prepareSticker(file)
        form.set('width', String(s.w))
        form.set('height', String(s.h))
        form.set('file', s.blob, 'sticker.webp')
      } else if (tab === 'logo' || tab === 'favicon') {
        // Drawn into a plain picture in this browser first (an SVG too); the server reads its real size.
        const p = tab === 'logo' ? await prepareLogo(file) : await prepareIcon(file)
        form.set('file', p.blob, tab === 'logo' ? 'logo.webp' : 'favicon.png')
      } else if (tab === 'photo') {
        const p = await preparePhoto(file)
        form.set('width', String(p.w))
        form.set('height', String(p.h))
        for (const w of [400, 800, 1600] as const) form.set(`w${w}`, p.blobs[w]!, `${w}.webp`)
      } else if (tab === 'song') {
        if (file.type !== 'audio/mpeg' && !/\.mp3$/i.test(file.name)) throw new Error('Use an MP3 song.')
        if (file.size > SONG_MAX) throw new Error('Songs must be 10 MB or smaller.')
        form.set('file', file, 'song.mp3')
      } else {
        if (file.type !== 'video/mp4') throw new Error('Use an MP4 video.')
        if (file.size > VIDEO_MAX) throw new Error('Videos must be 20 MB or smaller. Compress it first.')
        const v = await videoFacts(file)
        if (v.seconds > 60) throw new Error('Videos must be 60 seconds or shorter.')
        form.set('seconds', String(v.seconds))
        form.set('width', String(v.w))
        form.set('height', String(v.h))
        form.set('file', file, 'video.mp4')
      }
      await api('/v1/admin/site-media', { method: 'POST', body: form })
      toast(`${label} added.`)
      setName('')
      await qc.invalidateQueries({ queryKey: ['admin', 'site-media'] })
    } catch (err) {
      toast(err instanceof Error ? err.message : 'The upload didn’t work. Please try again.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const ACCEPT: Record<Kind, string> = {
    sticker: 'image/png,image/webp',
    photo: 'image/*',
    video: 'video/mp4',
    song: 'audio/mpeg,.mp3',
    logo: 'image/png,image/webp,image/svg+xml,image/jpeg',
    favicon: 'image/png,image/webp,image/svg+xml',
  }
  const ADD: Record<Kind, string> = {
    sticker: 'Add a sticker',
    photo: 'Add a photo',
    video: 'Add a video',
    song: 'Add a song',
    logo: 'Add a logo',
    favicon: 'Add a small icon',
  }
  const NOTE: Record<Kind, string> = {
    sticker: 'PNG with a clear background. We shrink it for phones, usually under 60 KB.',
    photo: 'Photos are turned into small WebP files for phones when you upload.',
    video:
      'Short videos only, up to 60 seconds and 20 MB, already compressed. They play muted and only when on screen.',
    song: 'Songs couples can choose for the “Play our song” button. MP3, up to 10 MB. Add only songs we have the right to use.',
    logo: 'The logo in the website’s header and footer. PNG, WebP or SVG, wider than it is tall; we turn it into a small picture. Choose which one shows in Website → Logo and colour.',
    favicon:
      'The small icon in the browser tab. A square PNG or SVG; we make it 192 px. Choose which one shows in Website → Logo and colour.',
  }
  const accept = ACCEPT[tab]
  const addLabel = ADD[tab]
  const note = NOTE[tab]

  return (
    <div className="screen stack-lg">
      <header className="page-head">
        <div>
          <h1>Photos, videos and stickers</h1>
          <p className="muted">
            Everything the website shows; pick them in Website for each section. Songs are for couples’ pages.
          </p>
        </div>
      </header>
      <section className="sum-row" aria-label="Files at a glance">
        <Sum label="Photos" value={String(mediaSummary(all).photo)} />
        <Sum label="Videos" value={String(mediaSummary(all).video)} />
        <Sum label="Stickers" value={String(mediaSummary(all).sticker)} />
        <Sum label="Songs" value={String(mediaSummary(all).song)} sub="For couples’ pages" />
      </section>

      <div className="tabs" role="tablist" aria-label="Kinds">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
          >
            {label} <span className="count">{all.filter((m) => m.kind === k).length}</span>
          </button>
        ))}
      </div>

      <section className="panel stack" aria-label={addLabel}>
        <div className="row">
          <TextField
            label="Name for the next upload"
            placeholder="Rose bouquet"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <label className="btn btn-primary file-btn" aria-disabled={busy}>
            <Icon name="upload" size={18} />
            {busy ? 'Uploading…' : addLabel}
            <input type="file" accept={accept} aria-label={addLabel} onChange={upload} disabled={busy} />
          </label>
        </div>
        <p className="muted small">{note}</p>
      </section>

      {shown.length ? (
        <ul className="media-grid">
          {shown.map((m) => (
            <li key={m.id} className="card stack-sm">
              {m.kind === 'song' ? (
                <audio controls preload="none" src={mediaUrl(m)} aria-label={`Listen to ${m.name}`} />
              ) : m.kind === 'video' ? (
                <div className="media-video" aria-hidden="true">
                  <Icon name="eye" />
                  <span className="small">{m.seconds} s</span>
                </div>
              ) : (
                <img src={mediaUrl(m)} alt="" loading="lazy" width={160} height={120} />
              )}
              <strong>{m.name}</strong>
              <span className="muted small">
                {size(m.bytes)} · {where(m.usedIn)}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label={`Delete ${m.name}`}
                onClick={() => setDeleting(m)}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Nothing here yet.</p>
      )}

      <Confirm
        open={Boolean(deleting)}
        title={`Delete ${deleting?.name ?? ''}?`}
        action="Delete"
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return
          try {
            await api(`/v1/admin/site-media/${deleting.id}`, { method: 'DELETE' })
            toast(`${deleting.name} deleted.`)
            await qc.invalidateQueries({ queryKey: ['admin', 'site-media'] })
          } catch (err) {
            toast(err instanceof ApiError ? err.message : 'That didn’t work. Please try again.', 'error')
          }
        }}
      >
        <p>It disappears from the website library. This can’t be undone.</p>
      </Confirm>
    </div>
  )
}
