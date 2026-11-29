import { Empty, ErrorState, Icon, Loading } from '@linksmyevent/ui'
import { useState } from 'react'
import { useOutletContext } from 'react-router'
import { Pill } from '../components/bits'
import { Confirm } from '../components/Confirm'
import { useAction, useTemplates } from '../lib/queries'
import type { Me, TemplateRow } from '../lib/types'

const STATUS: Record<TemplateRow['status'], [string, string]> = {
  published: ['Live for couples', 'live'],
  in_review: ['Waiting for review', 'warn'],
  draft: ['Draft', 'draft'],
  retired: ['Retired', 'off'],
}

/** Designs couples can pick (task 1.21). Files are uploaded with the template kit; here we switch them on or off. */
export default function Designs() {
  const me = useOutletContext<Me>()
  const { data, error, refetch, isPending } = useTemplates()
  const action = useAction()
  const [ask, setAsk] = useState<{ t: TemplateRow; to: 'publish' | 'retire'; version?: string } | null>(null)
  // The choice shows straight away while it saves (the list refreshes when the server answers).
  const [tierSaving, setTierSaving] = useState<{ slug: string; tier: TemplateRow['tier'] } | null>(null)
  const [tierError, setTierError] = useState<{ slug: string; message: string } | null>(null)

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
      </header>
      {isPending ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} retry={refetch} />
      ) : data.templates.length === 0 ? (
        <Empty icon="designs" title="No designs yet">
          <p>Upload one with the template kit (pnpm template:check).</p>
        </Empty>
      ) : (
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
                <p className="small">For: {t.occasions.map((o) => o.replace(/_/g, ' ')).join(', ')}</p>
                <p className={`small files ${t.bundleReady ? 'ok' : 'error'}`}>
                  <Icon name={t.bundleReady ? 'check' : 'alert'} size={18} />
                  {t.bundleReady ? 'Files uploaded' : 'Files not uploaded yet'}
                </p>
                {t.pendingVersion && (
                  <p className="small pending">
                    <Icon name="upload" size={18} />
                    Version {t.pendingVersion} uploaded, waiting for review
                  </p>
                )}
                {me.can['templates.publish'] && (
                  <TierSwitch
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
          ? `New pages get ${ask.version} straight away. Pages already using ${ask.t.currentVersion} keep it until the couple publishes again.`
          : 'Couples can pick it straight away. Check it with every sample file first (pnpm template:dev).'}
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

/** Free or Premium: the owner and the design team choose it here (premium designs need a paid plan). */
function TierSwitch({
  name,
  tier,
  busy,
  onPick,
}: {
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
            name={`tier-${name}`}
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
