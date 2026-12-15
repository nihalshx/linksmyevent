import { Empty, ErrorState, Icon, Loading, useToast } from '@linksmyevent/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { Pill, Sum } from '../components/bits'
import { Confirm } from '../components/Confirm'
import { api } from '../lib/api'
import { useAction, useTemplates } from '../lib/queries'
import { designSummary } from '../lib/overview'
import type { Me, TemplateRow } from '../lib/types'
import { badgeDay } from '../lib/words'

const STATUS: Record<TemplateRow['status'], [string, string]> = {
  published: ['Live for couples', 'live'],
  in_review: ['Waiting for review', 'warn'],
  draft: ['Draft', 'draft'],
  retired: ['Retired', 'off'],
}

/** Designs couples can pick (task 1.21). Upload a design here (the studio), review it, publish or retire it. */
export default function Designs() {
  const me = useOutletContext<Me>()
  const { data, error, refetch, isPending } = useTemplates()
  const action = useAction()
  const [ask, setAsk] = useState<{
    t: TemplateRow
    to: 'publish' | 'retire' | 'update'
    version?: string
  } | null>(null)
  // The choice shows straight away while it saves (the list refreshes when the server answers).
  const [tierSaving, setTierSaving] = useState<{ slug: string; tier: TemplateRow['tier'] } | null>(null)
  const [tierError, setTierError] = useState<{ slug: string; message: string } | null>(null)

  const allPages = (data?.templates ?? []).reduce((sum, t) => sum + t.livePages, 0)

  return (
    <div className="screen stack-lg">
      <header className="page-head">
        <div>
          <h1>Designs</h1>
          <p className="muted">
            Publish a design to show it to couples, or retire it. Pages already using a retired design keep
            working.
          </p>
        </div>
        {me.can['templates.upload'] && (
          <Link className="btn btn-primary" to="/designs/upload">
            <Icon name="upload" size={18} /> Upload a design
          </Link>
        )}
      </header>
      {isPending ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} retry={refetch} />
      ) : data.templates.length === 0 ? (
        <Empty icon="designs" title="No designs yet">
          <p>Upload one with “Upload a design”.</p>
        </Empty>
      ) : (
        <>
          <DesignSums templates={data.templates} />
          <ul className="design-grid">
            {data.templates.map((t) => {
              const [label, tone] = STATUS[t.status]
              return (
                <li key={t.id} className="card design">
                  <div className="spread">
                    <Pill tone={tone}>{label}</Pill>
                    {!me.can['templates.publish'] && (
                      <Pill tone={t.tier === 'premium' ? 'staff' : 'off'}>
                        {t.tier === 'premium' ? 'Premium' : 'Free'}
                      </Pill>
                    )}
                  </div>
                  <div>
                    <h3>{t.name}</h3>
                    <p className="muted small">
                      <code>{t.slug}</code> · version {t.currentVersion ?? '—'}
                    </p>
                  </div>
                  {t.status === 'published' && (
                    <div className="design-use">
                      <p className="small">
                        <strong>{t.livePages.toLocaleString('en-IN')}</strong>{' '}
                        {t.livePages === 1 ? 'live page uses' : 'live pages use'} it
                      </p>
                      <span className="use-bar" aria-hidden="true">
                        <span
                          style={{ width: `${allPages ? Math.round((t.livePages / allPages) * 100) : 0}%` }}
                        />
                      </span>
                    </div>
                  )}
                  <p className="small">For: {t.occasions.map((o) => o.replace(/_/g, ' ')).join(', ')}</p>
                  {t.shows && <p className="small">Shows: {t.shows.join(', ')}</p>}
                  {me.can['templates.publish'] ? (
                    <NewBadge slug={t.slug} name={t.name} newUntil={t.newUntil} />
                  ) : (
                    t.newUntil && <p className="small muted">New badge until {t.newUntil}</p>
                  )}
                  <p className={`small files ${t.bundleReady ? 'ok' : 'error'}`}>
                    <Icon name={t.bundleReady ? 'check' : 'alert'} size={18} />
                    {t.bundleReady ? 'Files uploaded' : 'Files not uploaded yet'}
                  </p>
                  {me.can['templates.look'] && t.status === 'published' && (
                    <Link className="btn btn-secondary btn-sm" to={`/designs/${t.slug}/look`}>
                      <Icon name="edit" size={18} /> Edit the look
                    </Link>
                  )}
                  {t.pendingVersion && (
                    <p className="small pending">
                      <Icon name="upload" size={18} />
                      Version {t.pendingVersion} uploaded, waiting for review
                    </p>
                  )}
                  {(t.pendingVersion ?? (t.status !== 'published' ? t.currentVersion : null)) && (
                    <Link
                      className="small review-link"
                      to={`/designs/${t.slug}/review?version=${encodeURIComponent(t.pendingVersion ?? t.currentVersion ?? '')}`}
                    >
                      <Icon name="eye" size={18} /> Review {t.pendingVersion ?? t.currentVersion}
                    </Link>
                  )}
                  {t.status === 'published' && t.olderLivePages > 0 && (
                    <p className="small pending">
                      <Icon name="alert" size={18} />
                      {pages(t.olderLivePages)} {t.olderLivePages === 1 ? 'shows' : 'show'} a different
                      version
                    </p>
                  )}
                  {me.can['templates.publish'] && (
                    <TierSwitch
                      slug={t.slug}
                      name={t.name}
                      tier={tierSaving?.slug === t.slug ? tierSaving.tier : t.tier}
                      busy={tierSaving?.slug === t.slug}
                      onPick={async (tier) => {
                        setTierSaving({ slug: t.slug, tier })
                        setTierError(null)
                        try {
                          await action.mutateAsync({
                            path: `/v1/admin/templates/${t.slug}/tier`,
                            body: { tier },
                            done: `${t.name} is now ${tier === 'premium' ? 'Premium' : 'Free'}.`,
                          })
                        } catch (e) {
                          setTierError({ slug: t.slug, message: e instanceof Error ? e.message : String(e) })
                        } finally {
                          setTierSaving(null)
                        }
                      }}
                    />
                  )}
                  {tierError?.slug === t.slug && (
                    <p className="error small" role="alert">
                      {tierError.message}
                    </p>
                  )}
                  {me.can['templates.publish'] && (
                    <div className="actions">
                      {t.pendingVersion && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={!t.pendingReady}
                          onClick={() => setAsk({ t, to: 'publish', version: t.pendingVersion! })}
                        >
                          Publish {t.pendingVersion}
                        </button>
                      )}
                      {t.status === 'published' && t.olderLivePages > 0 && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={!t.bundleReady}
                          onClick={() => setAsk({ t, to: 'update' })}
                        >
                          Update live pages to {t.currentVersion}
                        </button>
                      )}
                      {t.status === 'published' ? (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setAsk({ t, to: 'retire' })}
                        >
                          Retire
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={!t.bundleReady}
                          onClick={() => setAsk({ t, to: 'publish' })}
                        >
                          Publish
                        </button>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}
      <Confirm
        open={ask?.to === 'publish'}
        title={`Publish ${ask?.t.name ?? ''} ${ask?.version ?? ask?.t.currentVersion ?? ''}?`}
        action="Publish"
        tone="primary"
        onClose={() => setAsk(null)}
        onConfirm={() =>
          action.mutateAsync({
            path: `/v1/admin/templates/${ask!.t.slug}/publish`,
            body: { version: ask!.version ?? ask!.t.currentVersion },
            done: `${ask!.t.name} ${ask!.version ?? ask!.t.currentVersion} is live for couples.`,
          })
        }
      >
        {ask?.version
          ? `New pages get ${ask.version} straight away. Pages already using ${ask.t.currentVersion} keep it until the couple publishes again, or until you press “Update live pages” for a fix.`
          : 'Couples can pick it straight away. Look at it on its review screen first.'}
      </Confirm>
      <Confirm
        open={ask?.to === 'update'}
        title={`Update ${pages(ask?.t.olderLivePages ?? 0)} to ${ask?.t.name ?? ''} ${ask?.t.currentVersion ?? ''}?`}
        action="Update pages"
        tone="primary"
        onClose={() => setAsk(null)}
        onConfirm={() =>
          action.mutateAsync({
            path: `/v1/admin/templates/${ask!.t.slug}/update-live-pages`,
            done: (r) =>
              r.left
                ? `${pages(r.moved ?? 0)} updated. ${pages(r.left)} still to do: press Update again.`
                : `${pages(r.moved ?? 0)} now ${r.moved === 1 ? 'shows' : 'show'} ${ask!.t.name} ${ask!.t.currentVersion}.`,
          })
        }
      >
        Use this for fixes. Guests see {ask?.t.currentVersion} straight away; the couples’ words, photos and
        replies stay as they are, and each page’s history notes the change. Look at {ask?.t.currentVersion} on
        its review screen first.
      </Confirm>
      <Confirm
        open={ask?.to === 'retire'}
        title={`Retire ${ask?.t.name ?? ''}?`}
        action="Retire"
        onClose={() => setAsk(null)}
        onConfirm={() =>
          action.mutateAsync({
            path: `/v1/admin/templates/${ask!.t.slug}/retire`,
            done: `${ask!.t.name} is retired.`,
          })
        }
      >
        New couples can’t pick it. Pages already using it keep working and keep their look.
      </Confirm>
    </div>
  )
}

const pages = (n: number) => `${n} live ${n === 1 ? 'page' : 'pages'}`

/** Free or Premium: the owner and the design team choose it here (premium designs need a paid plan). */
/** The summary on top: what couples can pick, the pages using them, the favourite, what waits. */
function DesignSums({ templates }: { templates: TemplateRow[] }) {
  const sum = designSummary(templates)
  return (
    <section className="sum-row" aria-label="Designs at a glance">
      <Sum
        label="Live for couples"
        value={String(sum.live)}
        sub={`${sum.premium} premium · ${sum.free} free`}
      />
      <Sum label="Live pages using them" value={sum.pages.toLocaleString('en-IN')} />
      <Sum
        label="Most chosen"
        value={sum.top?.name ?? '—'}
        sub={
          sum.top
            ? `${sum.top.pages.toLocaleString('en-IN')} pages · ${sum.top.pct}% of all live pages`
            : 'No live page yet'
        }
      />
      <Sum
        label="Waiting for review"
        value={String(sum.waiting)}
        sub={sum.waiting ? 'Open “Review” on the design' : 'Nothing waits'}
        tone={sum.waiting ? 'warn' : undefined}
      />
    </section>
  )
}

function TierSwitch({
  slug,
  name,
  tier,
  busy,
  onPick,
}: {
  /** The design's id: two designs may share a name, never an id (one radio group each). */
  slug: string
  name: string
  tier: TemplateRow['tier']
  busy: boolean
  onPick: (tier: TemplateRow['tier']) => void
}) {
  return (
    <fieldset className="tier-switch" disabled={busy}>
      <legend className="sr-only">Who can use {name}</legend>
      {(['free', 'premium'] as const).map((value) => (
        <label key={value}>
          <input
            type="radio"
            name={`tier-${slug}`}
            value={value}
            checked={tier === value}
            onChange={() => onPick(value)}
          />
          <span>{value === 'premium' ? 'Premium' : 'Free'}</span>
        </label>
      ))}
    </fieldset>
  )
}

/** The New badge's last day (board AdminDesigns, build roadmap Part 7): the website and app show it until then. */
function NewBadge({ slug, name, newUntil }: { slug: string; name: string; newUntil: string | null }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const save = async (value: string | null) => {
    setBusy(true)
    try {
      await api(`/v1/admin/templates/${slug}`, { method: 'PATCH', json: { newUntil: value } })
      toast(value ? `${name} shows New until ${badgeDay(value)}.` : `${name} no longer shows New.`)
      await qc.invalidateQueries({ queryKey: ['admin'] })
    } catch (e) {
      toast(e instanceof Error ? e.message : 'That didn’t work.', 'error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="row new-badge">
      <label className="field">
        <span>New badge until</span>
        <input
          type="date"
          value={newUntil ?? ''}
          disabled={busy}
          onChange={(e) => e.target.value && void save(e.target.value)}
        />
      </label>
      {newUntil && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={busy}
          onClick={() => void save(null)}
        >
          Clear
        </button>
      )}
    </div>
  )
}
