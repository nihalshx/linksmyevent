import { OCCASIONS } from '@linksmyevent/content'
import { OCCASION_LABELS } from '@linksmyevent/content/labels'
import { ErrorState, Icon, Loading, useToast } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router'
import { Confirm } from '../components/Confirm'
import { api } from '../lib/api'
import { useAction, useTemplates } from '../lib/queries'
import type { Me } from '../lib/types'

/** Every sample couple; the first choice is the design's own (its first occasion). */
const SAMPLES: [string, string][] = [
  ['', 'For its occasion'],
  ['wedding-5-functions.json', 'Wedding, five functions'],
  ['engagement.json', 'Engagement'],
  ['anniversary.json', 'Anniversary'],
  ['birthday.json', 'Birthday'],
  ['baby-shower.json', 'Baby shower'],
  ['long-names.json', 'Very long names'],
  ['malayalam.json', 'Malayalam'],
  ['no-photos.json', 'No photos'],
]
const WIDTHS = [
  ['Phone', 390],
  ['Tablet', 768],
  ['Computer', 1280],
] as const

/**
 * Review an uploaded design version (spec 2026-11-29-studio-upload): the real page server shows it through a
 * private link (an hour), with any sample couple, colour and width. Name and occasions can be corrected;
 * a lead publishes it.
 */
export default function DesignReview() {
  const me = useOutletContext<Me>()
  const { slug = '' } = useParams()
  const [params] = useSearchParams()
  const templates = useTemplates()
  const row = templates.data?.templates.find((t) => t.slug === slug)
  // A link without a version opens the one couples get now.
  const version = params.get('version') || row?.currentVersion || ''
  const link = useQuery({
    queryKey: ['admin', 'preview-link', slug, version],
    queryFn: () =>
      api<{ url: string; palettes: { id: string; name: string }[] }>(
        `/v1/admin/designs/${slug}/preview-link`,
        {
          method: 'POST',
          json: { version },
        },
      ),
    staleTime: 50 * 60_000,
    enabled: Boolean(version),
  })
  const [sample, setSample] = useState('')
  const [palette, setPalette] = useState('')
  const [width, setWidth] = useState<number>(390)
  const [name, setName] = useState('')
  const [occasions, setOccasions] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [detailsError, setDetailsError] = useState<string | null>(null)
  const [publishing, setPublishing] = useState(false)
  const toast = useToast()
  const qc = useQueryClient()
  const action = useAction()
  const navigate = useNavigate()

  useEffect(() => {
    if (row && !name) {
      setName(row.name)
      setOccasions(row.occasions)
    }
  }, [row, name])

  if (templates.isPending || (version && link.isPending)) return <Loading />
  if (templates.error || !row) return <ErrorState error={templates.error ?? new Error('No such design.')} />
  if (!version || link.error || !link.data)
    return (
      <div className="screen stack-lg">
        <header className="page-head">
          <div>
            <h1>Review {row.name}</h1>
            <p className="muted">
              {!version
                ? 'This design has no uploaded version to review yet.'
                : link.error instanceof Error
                  ? link.error.message
                  : 'This version couldn’t be opened.'}
            </p>
          </div>
        </header>
        <div className="row">
          <Link to="/designs" className="btn btn-secondary">
            Back to Designs
          </Link>
          {version && (
            <button type="button" className="btn btn-ghost" onClick={() => void link.refetch()}>
              Try again
            </button>
          )}
        </div>
      </div>
    )

  const src = new URL(link.data.url)
  if (sample) src.searchParams.set('sample', sample)
  if (palette) src.searchParams.set('palette', palette)
  const live = row.status === 'published' && row.currentVersion === version
  const canPublish = me.can['templates.publish'] && !live

  async function saveDetails(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setDetailsError(null)
    try {
      await api(`/v1/admin/templates/${slug}`, { method: 'PATCH', json: { name, occasions } })
      toast('Details saved')
      await qc.invalidateQueries({ queryKey: ['admin', 'templates'] })
    } catch (err) {
      setDetailsError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="screen stack-lg">
      <header className="page-head spread">
        <div>
          <p className="eyebrow">
            <Link to="/designs">Designs</Link>
          </p>
          <h1>
            Review {row.name} {version}
          </h1>
          <p className="muted">
            {live
              ? 'This version is live for couples.'
              : 'Look at it with several sample couples, in each colour and width, before publishing.'}
          </p>
        </div>
        {canPublish && (
          <button type="button" className="btn btn-primary" onClick={() => setPublishing(true)}>
            Publish {version}
          </button>
        )}
      </header>

      <div className="review-grid">
        <section className="stack review-preview" aria-label="Preview">
          <div className="review-controls">
            <label className="field">
              <span>Sample couple</span>
              <select value={sample} onChange={(e) => setSample(e.target.value)}>
                {SAMPLES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {link.data.palettes.length > 1 && (
              <label className="field">
                <span>Colours</span>
                <select value={palette} onChange={(e) => setPalette(e.target.value)}>
                  {link.data.palettes.map((p, i) => (
                    <option key={p.id} value={i === 0 ? '' : p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="chips" role="group" aria-label="Width">
              {WIDTHS.map(([label, w]) => (
                <button
                  key={label}
                  type="button"
                  className="chip"
                  aria-pressed={width === w}
                  onClick={() => setWidth(w)}
                >
                  <Icon name={w === 1280 ? 'desktop' : 'phone'} size={16} /> {label}
                </button>
              ))}
            </div>
            <a className="small" href={src.toString()} target="_blank" rel="noreferrer">
              Open in a new tab
            </a>
          </div>
          <div className="review-stage">
            <iframe
              className="review-frame"
              title={`${row.name} ${version}, preview`}
              src={src.toString()}
              style={{ width }}
            />
          </div>
        </section>

        <form className="card stack review-details" onSubmit={saveDetails}>
          <h2>Details</h2>
          <label className="field">
            <span>Name</span>
            <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          </label>
          <fieldset className="field">
            <legend>Made for</legend>
            <div className="occasion-picks">
              {OCCASIONS.map((o) => (
                <label key={o} className="check">
                  <input
                    type="checkbox"
                    checked={occasions.includes(o)}
                    onChange={(e) =>
                      setOccasions((now) => (e.target.checked ? [...now, o] : now.filter((x) => x !== o)))
                    }
                  />
                  {OCCASION_LABELS[o]}
                </label>
              ))}
            </div>
          </fieldset>
          <p className="small muted">
            Also change these in template.json, or the next upload brings the old ones back. Free or Premium
            is on the Designs list.
          </p>
          {detailsError && (
            <p className="error small" role="alert">
              {detailsError}
            </p>
          )}
          <div>
            <button type="submit" className="btn btn-secondary" disabled={saving}>
              {saving ? 'Saving…' : 'Save details'}
            </button>
          </div>
        </form>
      </div>

      <Confirm
        open={publishing}
        title={`Publish ${name} ${version}?`}
        action="Publish"
        tone="primary"
        onClose={() => setPublishing(false)}
        onConfirm={async () => {
          await action.mutateAsync({
            path: `/v1/admin/templates/${slug}/publish`,
            body: { version },
            done: `${name} ${version} is live for couples.`,
          })
          navigate('/designs')
        }}
      >
        {row.status === 'published'
          ? `New pages get ${version} straight away. Pages already using ${row.currentVersion} keep it until the couple publishes again.`
          : 'Couples can pick it straight away.'}
      </Confirm>
    </div>
  )
}
