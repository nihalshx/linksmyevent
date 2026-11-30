import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import {
  Empty,
  errorMessage,
  ErrorState,
  Icon,
  Loading,
  Sheet,
  TextArea,
  TextField,
  useToast,
} from '@linksmyevent/ui'
import { api } from '../lib/api'
import { useCurrentEventId, useEvent, useGuests } from '../lib/queries'
import type { Guest, GuestStatus, Reply } from '../lib/types'
import { guestInviteMessage, initials, reminderMessage, whatsappUrl } from '../lib/words'

const STATUS: Record<GuestStatus, string> = {
  coming: 'Coming',
  waiting: 'Waiting',
  not_coming: 'Not coming',
  maybe: 'Maybe',
}
type Filter = 'all' | GuestStatus

/** Soft avatar colours, picked by the name so a person keeps theirs (board AppGuests). */
const AVATAR = ['#DDF0E3', '#FCE6CC', '#EAE2FA', '#D7ECF0', '#FFF1B8']
const avatarTint = (name: string) => AVATAR[(name.trim().codePointAt(0) ?? 0) % AVATAR.length]

function GuestSheet({
  eventId,
  guest,
  open,
  onClose,
}: {
  eventId: string
  guest: Partial<Guest> | null
  open: boolean
  onClose: () => void
}) {
  const qc = useQueryClient()
  const toast = useToast()
  const [form, setForm] = useState({ name: '', phone: '', partySize: '1', notes: '' })
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (open) {
      setForm({
        name: guest?.name ?? '',
        phone: guest?.phone ?? '',
        partySize: String(guest?.partySize ?? 1),
        notes: guest?.notes ?? '',
      })
      setError(null)
    }
  }, [open, guest])
  const save = useMutation({
    mutationFn: () => {
      const json = {
        name: form.name,
        phone: form.phone || null,
        partySize: Number(form.partySize),
        notes: form.notes || null,
      }
      return guest?.id
        ? api(`/v1/events/${eventId}/guests/${guest.id}`, { method: 'PATCH', json })
        : api(`/v1/events/${eventId}/guests`, { method: 'POST', json })
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['guests', eventId] })
      toast(guest?.id ? 'Saved' : `${form.name.trim()} added`)
      onClose()
    },
    onError: (e) => setError(errorMessage(e)),
  })
  const remove = useMutation({
    mutationFn: () => api(`/v1/events/${eventId}/guests/${guest?.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['guests', eventId] })
      toast('Removed from your list')
      onClose()
    },
  })
  function submit(e: FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) return setError('Please add a name.')
    save.mutate()
  }
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))
  return (
    <Sheet open={open} onClose={onClose} title={guest?.id ? 'Change guest' : 'Add a guest'}>
      {guest?.id && <GuestLink eventId={eventId} guest={guest as Guest} />}
      <form className="stack" onSubmit={submit} noValidate>
        <TextField label="Name" value={form.name} onChange={set('name')} maxLength={80} autoComplete="off" />
        <TextField
          label="WhatsApp number (optional)"
          hint="For one-tap reminders. Only you can see it."
          type="tel"
          inputMode="tel"
          placeholder="98xxx xxxxx"
          value={form.phone}
          onChange={set('phone')}
        />
        <div className="stepper">
          <span id="party-label">How many people?</span>
          <span className="stepper-controls">
            <button
              type="button"
              className="btn btn-secondary"
              aria-label="One less"
              onClick={() =>
                setForm((f) => ({ ...f, partySize: String(Math.max(1, Number(f.partySize) - 1)) }))
              }
              disabled={Number(form.partySize) <= 1}
            >
              −
            </button>
            <output aria-labelledby="party-label" aria-live="polite">
              {form.partySize}
            </output>
            <button
              type="button"
              className="btn btn-secondary"
              aria-label="One more"
              onClick={() =>
                setForm((f) => ({ ...f, partySize: String(Math.min(20, Number(f.partySize) + 1)) }))
              }
              disabled={Number(form.partySize) >= 20}
            >
              +
            </button>
          </span>
        </div>
        <TextArea
          label="Notes (optional)"
          value={form.notes}
          onChange={set('notes')}
          rows={2}
          maxLength={300}
          placeholder="Bride’s side, needs a ride…"
        />
        {error && <p className="error">{error}</p>}
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={save.isPending}>
          Save guest
        </button>
        {guest?.id && (
          <button
            type="button"
            className="btn btn-danger btn-block"
            onClick={() => remove.mutate()}
            disabled={remove.isPending}
          >
            <Icon name="trash" /> Remove from my list
          </button>
        )}
      </form>
    </Sheet>
  )
}

/**
 * "Their own link" (task 2.6): the link greets the guest by name and keeps their reply. Send it on
 * WhatsApp, copy it, or make a new one (the old link stops working) when it may have been forwarded.
 */
function GuestLink({ eventId, guest }: { eventId: string; guest: Guest }) {
  const event = useEvent(eventId)
  const qc = useQueryClient()
  const toast = useToast()
  const [link, setLink] = useState(guest.link)
  const [forwarded, setForwarded] = useState(guest.forwarded)
  useEffect(() => {
    setLink(guest.link)
    setForwarded(guest.forwarded)
  }, [guest.link, guest.forwarded])
  const renew = useMutation({
    mutationFn: () =>
      api<{ link: string }>(`/v1/events/${eventId}/guests/${guest.id}/new-link`, { method: 'POST' }),
    onSuccess: (res) => {
      setLink(res.link)
      setForwarded(false)
      toast('New link ready')
      void qc.invalidateQueries({ queryKey: ['guests', eventId] })
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  })
  if (!link || !event.data) return null
  return (
    <section className="guest-link stack" aria-labelledby="guest-link-h">
      <h3 id="guest-link-h">Their own link</h3>
      <p className="guest-link-url">{link}</p>
      {forwarded && (
        <p className="card card-warn small">
          This link was opened on {guest.linkPhones} phones. It may have been forwarded. Make a new link if
          that’s not right.
        </p>
      )}
      <a
        className="btn btn-whatsapp btn-block"
        href={whatsappUrl(guestInviteMessage(event.data.content, link, guest.name), guest.phone)}
        target="_blank"
        rel="noreferrer"
      >
        <Icon name="chat" /> Send invite on WhatsApp
      </a>
      <button
        type="button"
        className="btn btn-secondary btn-block"
        onClick={() =>
          navigator.clipboard?.writeText(link).then(
            () => toast('Link copied'),
            () => toast('Copy didn’t work. Press and hold the link instead.', 'error'),
          )
        }
      >
        <Icon name="copy" /> Copy link
      </button>
      <button
        type="button"
        className="link-btn"
        disabled={renew.isPending}
        onClick={() => {
          if (confirm('The old link will stop working. Send them the new one.')) renew.mutate()
        }}
      >
        Make a new link
      </button>
    </section>
  )
}

/** One guest at a time: open WhatsApp with the message ready, then move to the next. */
function RemindRun({ eventId, list, onDone }: { eventId: string; list: Guest[]; onDone: () => void }) {
  const event = useEvent(eventId)
  const qc = useQueryClient()
  const [index, setIndex] = useState(0)
  const [sent, setSent] = useState<Set<string>>(new Set())
  const guest = list[index]
  if (!event.data || !guest) return null
  const message = reminderMessage(event.data.content, guest.link ?? event.data.url, guest.name)
  const next = () => (index + 1 < list.length ? setIndex(index + 1) : onDone())
  return (
    <section className="card card-lilac remind" aria-labelledby="remind-h" aria-live="polite">
      <div className="spread">
        <h2 id="remind-h">Remind on WhatsApp</h2>
        <span className="small" style={{ fontWeight: 700 }}>
          {index + 1} of {list.length}
        </span>
      </div>
      <div className="row">
        <span className="avatar" aria-hidden="true">
          {initials(guest.name)}
        </span>
        <div>
          <p style={{ fontWeight: 800 }}>{guest.name}</p>
          <p className="xs muted">
            {guest.lastRemindedAt
              ? `Reminded ${new Date(guest.lastRemindedAt).toLocaleDateString('en-IN')}`
              : 'Not reminded yet'}
          </p>
        </div>
      </div>
      <p className="small remind-msg">{message}</p>
      <div className="row">
        <a
          className="btn btn-whatsapp btn-block"
          href={whatsappUrl(message, guest.phone)}
          target="_blank"
          rel="noreferrer"
          onClick={() => {
            setSent((s) => new Set(s).add(guest.id))
            void api(`/v1/events/${eventId}/reminders`, { method: 'POST', json: { guestId: guest.id } }).then(
              () => qc.invalidateQueries({ queryKey: ['guests', eventId] }),
            )
          }}
        >
          <Icon name="chat" /> {sent.has(guest.id) ? 'Send again' : 'Send on WhatsApp'}
        </a>
        <button type="button" className="btn btn-dark btn-block" onClick={next}>
          {index + 1 < list.length ? 'Next guest' : 'Done'}
        </button>
      </div>
      <button type="button" className="link-btn" onClick={onDone}>
        Stop reminding
      </button>
    </section>
  )
}

export default function Guests() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const data = useGuests(id)
  const qc = useQueryClient()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [filter, setFilter] = useState<Filter>((params.get('filter') as Filter) ?? 'all')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Partial<Guest> | null>(null)
  const reminding = params.has('remind')

  const link = useMutation({
    mutationFn: ({ reply, guestId }: { reply: Reply; guestId?: string }) =>
      api(`/v1/events/${id}/replies/${reply.id}/link`, { method: 'POST', json: guestId ? { guestId } : {} }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['guests', id] })
      toast('Added to your list')
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  })

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (data.data?.guests ?? []).filter(
      (g) =>
        (filter === 'all' || g.status === filter) &&
        (!q || g.name.toLowerCase().includes(q) || (g.phone ?? '').includes(q)),
    )
  }, [data.data, filter, query])
  const waitingWithPhone = (data.data?.guests ?? []).filter((g) => g.status === 'waiting' && g.phone)

  if (!id || data.isLoading || event.isLoading) return <Loading />
  if (data.error || !data.data || !event.data)
    return <ErrorState error={data.error} retry={() => data.refetch()} />
  const { guests, fromPage, summary } = data.data
  const fns = event.data.content.functions.filter((f) => f.rsvpEnabled)
  const count = (s: Filter) => (s === 'all' ? guests.length : guests.filter((g) => g.status === s).length)
  const people = guests.reduce((n, g) => n + g.partySize, 0)

  return (
    <div className="screen stack">
      <header className="head">
        <div>
          <h1>Guests</h1>
          <p className="muted">
            {guests.length === 0
              ? 'Nobody on your list yet'
              : `${people} ${people === 1 ? 'person' : 'people'} in ${guests.length} ${guests.length === 1 ? 'family' : 'families'}`}
          </p>
        </div>
        <button type="button" className="btn btn-primary add-guest" onClick={() => setEditing({})}>
          <Icon name="plus" />
          Add guest
        </button>
      </header>

      {reminding && waitingWithPhone.length > 0 && (
        <RemindRun eventId={id} list={waitingWithPhone} onDone={() => setParams({}, { replace: true })} />
      )}
      {reminding && waitingWithPhone.length === 0 && (
        <section className="card card-mint">
          <p className="small">Nobody to remind: everyone with a WhatsApp number has replied.</p>
        </section>
      )}
      {!reminding && waitingWithPhone.length > 0 && (
        <button type="button" className="btn btn-whatsapp" onClick={() => setParams({ remind: '1' })}>
          <Icon name="chat" /> Remind {waitingWithPhone.length} waiting on WhatsApp
        </button>
      )}

      {fromPage.length > 0 && (
        <section className="card" aria-labelledby="new-h">
          <div className="spread">
            <h2 id="new-h">New from the page</h2>
            <span className="pill pill-draft">{fromPage.length}</span>
          </div>
          <p className="small muted">These people replied on your page but aren’t on your list yet.</p>
          <ul className="list">
            {fromPage.map((r) => (
              <li key={r.id} className="list-row" style={{ cursor: 'default', flexWrap: 'wrap' }}>
                <span className="avatar" aria-hidden="true">
                  {initials(r.name)}
                </span>
                <span className="grow">
                  <strong>{r.name}</strong>
                  <span className="xs muted" style={{ display: 'block' }}>
                    {r.attending === 'yes'
                      ? `Coming, ${r.guestCount} ${r.guestCount === 1 ? 'person' : 'people'}`
                      : r.attending === 'no'
                        ? 'Can’t come'
                        : 'Maybe'}
                    {r.message ? ` · “${r.message}”` : ''}
                  </span>
                </span>
                <div className="row" style={{ width: '100%', paddingLeft: 52 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => link.mutate({ reply: r })}
                    disabled={link.isPending}
                  >
                    <Icon name="plus" /> Add to my list
                  </button>
                  {guests.length > 0 && (
                    <select
                      className="input"
                      style={{ minHeight: 46, flex: 1 }}
                      aria-label={`Same person as someone on my list`}
                      value=""
                      onChange={(e) => e.target.value && link.mutate({ reply: r, guestId: e.target.value })}
                    >
                      <option value="">Same as…</option>
                      {guests
                        .filter((g) => g.status === 'waiting')
                        .map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                    </select>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid-2">
        <section className="stack">
          <label className="search">
            <Icon name="search" size={20} />
            <span className="sr-only">Search guests</span>
            <input
              className="input"
              type="search"
              placeholder="Search by name or number"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="chips" role="group" aria-label="Show">
            {(['all', 'coming', 'waiting', 'not_coming'] as Filter[]).map((f) => (
              <button
                key={f}
                type="button"
                className="chip"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {f === 'all' ? 'All' : STATUS[f as GuestStatus]}{' '}
                <span className="chip-count">{count(f)}</span>
              </button>
            ))}
          </div>
          <section className="card guest-list" aria-label="Guest list">
            {guests.length === 0 ? (
              <Empty icon="guests" title="Your guest list is empty">
                <p className="small">
                  Add the people you’re inviting to see who has replied and remind the rest on WhatsApp.
                </p>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing({})}>
                  <Icon name="plus" /> Add a guest
                </button>
              </Empty>
            ) : shown.length === 0 ? (
              <p className="small muted" style={{ padding: '20px 0' }}>
                Nobody here.
              </p>
            ) : (
              <ul className="list">
                {shown.map((g) => (
                  <li key={g.id}>
                    <button type="button" className="list-row" onClick={() => setEditing(g)}>
                      <span className="avatar" style={{ background: avatarTint(g.name) }} aria-hidden="true">
                        {initials(g.name)}
                      </span>
                      <span className="grow">
                        <strong style={{ display: 'block' }}>{g.name}</strong>
                        <span className="xs muted">
                          {g.reply?.attending === 'yes'
                            ? `${g.reply.guestCount} coming${g.reply.food ? ` · ${g.reply.food}` : ''}`
                            : `${g.partySize} ${g.partySize === 1 ? 'person' : 'people'}${g.phone ? ` · ${g.phone}` : ''}`}
                          {g.forwarded ? ' · Link may have been forwarded' : ''}
                        </span>
                      </span>
                      <span className={`pill pill-${g.status}`}>{STATUS[g.status]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>

        <section className="card" aria-labelledby="count-h">
          <h2 id="count-h">Headcount</h2>
          {fns.length === 0 ? (
            <p className="small muted">Add functions to see who is coming to each.</p>
          ) : (
            <ul className="list">
              {fns.map((f) => (
                <li key={f.id} className="spread" style={{ minHeight: 48 }}>
                  <span style={{ fontWeight: 600 }}>{f.name}</span>
                  <span>
                    <strong>{summary.perFunction[f.id]?.coming ?? 0}</strong>{' '}
                    <span className="small muted">coming</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {Object.keys(summary.food).length > 0 && (
            <>
              <h3>Food</h3>
              <div className="row-wrap">
                {Object.entries(summary.food).map(([food, n]) => (
                  <span key={food} className="pill pill-coming">
                    {food}: {n}
                  </span>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      <GuestSheet eventId={id} guest={editing} open={editing !== null} onClose={() => setEditing(null)} />
    </div>
  )
}
