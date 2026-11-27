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
                  <Pill tone={t.tier === 'premium' ? 'staff' : 'off'}>
                    {t.tier === 'premium' ? 'Premium' : 'Free'}
                  </Pill>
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
