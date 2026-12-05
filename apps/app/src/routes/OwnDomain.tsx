import { normalizeHostname } from '@linksmyevent/content'
import { ApiError, errorMessage, ErrorState, Loading, TextField, useToast } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { useCurrentEventId, useEvent } from '../lib/queries'
import { SHOPS, type ShopId } from '../lib/shops'
import type { DomainView } from '../lib/types'
import { PlansLink } from '../components/PlansLink'

/**
 * Your own domain (board OwnDomain; build roadmap Part 6). The couple types an address they already own,
 * picks the shop they bought it from, adds one CNAME record there, and we watch for it. We never sell
 * domains. Plus and Pro only; the server decides.
 */
interface DomainAnswer {
  domain: DomainView | null
  allowed: boolean
  target: string
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const toast = useToast()
  return (
    <div className="record-row">
      <span className="record-label">{label}</span>
      <code className="record-value">{value}</code>
      {label !== 'Type' && (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          aria-label={`Copy the ${label.toLowerCase()}, ${value}`}
          onClick={() =>
            navigator.clipboard?.writeText(value).then(
              () => toast('Copied'),
              () => toast('Copy didn’t work. Press and hold the text instead.', 'error'),
            )
          }
        >
          Copy
        </button>
      )}
    </div>
  )
}

function Record({ name, target }: { name: string; target: string }) {
  return (
    <div className="record" role="group" aria-label="The record to add">
      <CopyRow label="Type" value="CNAME" />
      <CopyRow label="Name" value={name} />
      <CopyRow label="Value" value={target} />
    </div>
  )
}

function Status({
  domain,
  owner,
  eventId,
  onChanged,
}: {
  domain: DomainView
  owner: boolean
  eventId: string
  onChanged: (d: DomainView | null) => void
}) {
  const toast = useToast()
  const [busy, setBusy] = useState<'check' | 'remove' | null>(null)
  const [confirm, setConfirm] = useState(false)

  async function check() {
    setBusy('check')
    try {
      const { domain: fresh } = await api<{ domain: DomainView }>(`/v1/events/${eventId}/domain/check`, {
        method: 'POST',
        json: {},
      })
      onChanged(fresh)
      if (fresh.status !== 'active') toast('Not yet. We keep checking every few minutes.')
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function remove() {
    setBusy('remove')
    try {
      await api(`/v1/events/${eventId}/domain`, { method: 'DELETE' })
      onChanged(null)
      toast('Address removed. Your linksmyevent.com link still works.')
    } catch (err) {
      toast(errorMessage(err), 'error')
      setBusy(null)
    }
  }

  return (
    <section className="card settings-group domain-status" aria-labelledby="domain-h" aria-live="polite">
      {domain.status === 'active' ? (
        <>
          <h2 id="domain-h">Live, with a secure lock</h2>
          <a className="domain-address" href={`https://${domain.hostname}/`} target="_blank" rel="noreferrer">
            {domain.hostname}
          </a>
          <p className="muted">Share it anywhere. Both addresses open the same page.</p>
        </>
      ) : (
        <>
          <h2 id="domain-h">{domain.status === 'failed' ? 'Needs help' : 'Waiting for your record'}</h2>
          <p className="domain-address">{domain.hostname}</p>
          {domain.status === 'failed' && domain.error ? (
            <p className="field-error">{domain.error}</p>
          ) : (
            <p className="muted">
              We check every few minutes and email you when it’s live. It can take up to a day after you save
              the record.
            </p>
          )}
          <Record name={domain.recordName} target={domain.target} />
          {owner && (
            <button type="button" className="btn btn-dark" disabled={busy !== null} onClick={check}>
              {busy === 'check' ? 'Checking…' : 'Check now'}
            </button>
          )}
        </>
      )}
      {owner &&
        (confirm ? (
          <div className="stack" style={{ gap: 8 }}>
            <p className="small">
              Remove {domain.hostname}? It stops opening your page. Your linksmyevent.com link keeps working.
            </p>
            <div className="row-wrap">
              <button type="button" className="btn btn-danger" disabled={busy !== null} onClick={remove}>
                {busy === 'remove' ? 'Removing…' : 'Remove address'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setConfirm(false)}>
                Keep it
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="danger-link" onClick={() => setConfirm(true)}>
            Remove this address
          </button>
        ))}
    </section>
  )
}

function Wizard({
  eventId,
  target,
  onAdded,
}: {
  eventId: string
  target: string
  onAdded: (d: DomainView) => void
}) {
  const [address, setAddress] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [shop, setShop] = useState<ShopId | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const check = address.trim() ? normalizeHostname(address) : null
  const ready = check?.ok ? check : null
  const guide = SHOPS.find((s) => s.id === shop)

  async function add(ev: FormEvent) {
    ev.preventDefault()
    if (!ready)
      return setFieldError(
        check && !check.ok ? check.message : 'Type the address you own, like www.anuandrahul.in.',
      )
    setBusy(true)
    setError(null)
    try {
      const { domain } = await api<{ domain: DomainView }>(`/v1/events/${eventId}/domain`, {
        method: 'PUT',
        json: { hostname: ready.hostname },
      })
      onAdded(domain)
    } catch (err) {
      setError(err instanceof ApiError && err.code === 'invalid' ? null : errorMessage(err))
      if (err instanceof ApiError && err.code === 'invalid') setFieldError(err.message)
      setBusy(false)
    }
  }

  return (
    <form className="stack-lg domain-wizard" onSubmit={add} noValidate>
      <section className="card settings-group" aria-labelledby="step-1">
        <h2 id="step-1">
          <span className="step-num">1</span> Which address do you own?
        </h2>
        <TextField
          label="Your address"
          hint="Use the www. version. We can’t sell you a domain; buy one at any shop first."
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="www.anuandrahul.in"
          value={address}
          error={fieldError}
          onChange={(e) => {
            setAddress(e.target.value)
            setFieldError(null)
          }}
          onBlur={() => check && !check.ok && setFieldError(check.message)}
        />
        {ready?.addedWww && <p className="small muted">We’ll use {ready.hostname}.</p>}
      </section>

      <section className="card settings-group" aria-labelledby="step-2">
        <h2 id="step-2">
          <span className="step-num">2</span> Where did you buy it?
        </h2>
        <div className="row-wrap" role="group" aria-labelledby="step-2">
          {SHOPS.map((s) => (
            <button
              key={s.id}
              type="button"
              className="chip"
              aria-pressed={shop === s.id}
              onClick={() => setShop(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </section>

      <section className="card settings-group" aria-labelledby="step-3">
        <h2 id="step-3">
          <span className="step-num">3</span> Add this record
        </h2>
        {guide && (
          <div className="stack" style={{ gap: 6 }}>
            <p className="small">
              <strong>
                {guide.id === 'other' ? 'At the shop where you bought it' : `In ${guide.label}`}
              </strong>
            </p>
            <ol className="domain-steps">
              {guide.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        )}
        <Record name={ready?.recordName ?? 'www'} target={target} />
        <p className="small muted">If there’s already a record with the same name, delete it first.</p>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
          {busy ? 'Adding…' : 'I’ve added it'}
        </button>
      </section>
    </form>
  )
}

export default function OwnDomain() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const qc = useQueryClient()
  const answer = useQuery({
    queryKey: ['domain', id],
    queryFn: () => api<DomainAnswer>(`/v1/events/${id}/domain`),
    enabled: Boolean(id),
    // "Status updates live": while we wait for the record, look again every 30 seconds.
    refetchInterval: (q) => {
      const status = q.state.data?.domain?.status
      return status === 'pending' || status === 'failed' ? 30_000 : false
    },
  })

  if (event.isLoading || answer.isLoading) return <Loading />
  if (!event.data || !answer.data)
    return <ErrorState error={event.error ?? answer.error} retry={() => void answer.refetch()} />
  const owner = event.data.role === 'owner'
  const { domain, allowed, target } = answer.data
  const set = (d: DomainView | null) =>
    qc.setQueryData<DomainAnswer>(['domain', id], { ...answer.data!, domain: d })

  return (
    <div className="screen settings-screen">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Your own domain</h1>
        <p className="muted">
          Use a web address you already own, like www.anuandrahul.in. Your linksmyevent.com link keeps working
          too.
        </p>
      </div>
      {domain ? (
        <Status domain={domain} owner={owner} eventId={event.data.id} onChanged={set} />
      ) : !allowed ? (
        <section className="card settings-group">
          <h2>Your own domain comes with Plus and Pro.</h2>
          <PlansLink className="btn btn-primary" plan="plus" />
        </section>
      ) : !owner ? (
        <p className="card settings-group muted">Only the page owner can add an address.</p>
      ) : (
        <Wizard eventId={event.data.id} target={target} onAdded={set} />
      )}
    </div>
  )
}
