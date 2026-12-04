import { Icon, Logo, prepareIcon, prepareLogo, useToast } from '@linksmyevent/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useState, type ChangeEvent } from 'react'
import { api } from '../../lib/api'
import { mediaUrl, type SiteMedia } from '../../lib/website'

const WORDS = {
  logo: {
    title: 'Logo',
    note: 'Shown in the website’s header and footer in place of our drawn logo and name. PNG, WebP or SVG, wider than it is tall. We turn it into a small picture, so it loads fast and is safe.',
    builtIn: 'Our drawn logo',
    add: 'Upload a logo',
    accept: 'image/png,image/webp,image/svg+xml,image/jpeg',
  },
  favicon: {
    title: 'Small icon in the browser tab',
    note: 'The little picture beside the page’s name in a browser tab. A square PNG or SVG; we make it 192 px.',
    builtIn: 'Our drawn icon',
    add: 'Upload a small icon',
    accept: 'image/png,image/webp,image/svg+xml',
  },
} as const

/**
 * The website's logo, or its small browser-tab icon (Website → Logo and colour): choose our drawn one or one
 * you uploaded, or upload a new one (it is chosen at once). Old ones are deleted in Media.
 */
export function BrandPicture({
  kind,
  value,
  media,
  onChange,
}: {
  kind: 'logo' | 'favicon'
  value: string | null
  media: SiteMedia[]
  onChange: (id: string | null) => void
}) {
  const w = WORDS[kind]
  const qc = useQueryClient()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const mine = media.filter((m) => m.kind === kind)

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      // Drawn into a plain picture in this browser first (an SVG too): nothing that can run is ever uploaded.
      const p = kind === 'logo' ? await prepareLogo(file) : await prepareIcon(file)
      const form = new FormData()
      form.set('kind', kind)
      form.set('name', file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ') || w.title)
      form.set('file', p.blob, kind === 'logo' ? 'logo.webp' : 'favicon.png')
      const { id } = await api<{ id: string }>('/v1/admin/site-media', { method: 'POST', body: form })
      await qc.invalidateQueries({ queryKey: ['admin', 'site-media'] })
      onChange(id)
      toast('Uploaded and chosen. Publish to show it on the website.')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'The upload didn’t work. Please try again.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel stack" aria-labelledby={`${kind}-h`}>
      <h2 id={`${kind}-h`}>{w.title}</h2>
      <p className="muted small">{w.note}</p>
      <div className="brand-picks" role="radiogroup" aria-label={w.title}>
        <label className="brand-pick">
          <input
            type="radio"
            name={`brand-${kind}`}
            checked={value === null}
            onChange={() => onChange(null)}
          />
          <span className="brand-pick-img" aria-hidden="true">
            <Logo size={kind === 'logo' ? 34 : 28} />
          </span>
          <span>{w.builtIn}</span>
        </label>
        {mine.map((m) => (
          <label key={m.id} className="brand-pick">
            <input
              type="radio"
              name={`brand-${kind}`}
              checked={value === m.id}
              onChange={() => onChange(m.id)}
            />
            <span className="brand-pick-img" aria-hidden="true">
              <img src={mediaUrl(m)} alt="" width={m.width} height={m.height} loading="lazy" />
            </span>
            <span>{m.name}</span>
          </label>
        ))}
      </div>
      <label className="btn btn-secondary file-btn brand-upload" aria-disabled={busy}>
        <Icon name="upload" size={18} />
        {busy ? 'Uploading…' : w.add}
        <input type="file" accept={w.accept} aria-label={w.add} onChange={upload} disabled={busy} />
      </label>
    </section>
  )
}
