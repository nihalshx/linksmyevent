import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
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
import { API_URL, api } from '../lib/api'
import { downloadFile } from '../lib/download'
import { canEdit } from '../lib/role'
import { useCurrentEventId, useEvent, useGuests, useWishes } from '../lib/queries'
import type { Guest, GuestStatus, Reply } from '../lib/types'
import { initials, reminderMessage, whatsappUrl } from '../lib/words'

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
  groups,
  open,
  onClose,
}: {
  eventId: string
  guest: Partial<Guest> | null
  groups: string[]
  open: boolean
  onClose: () => void
}) {
  const qc = useQueryClient()
  const toast = useToast()
  const [form, setForm] = useState({ name: '', phone: '', partySize: '1', notes: '', group: '' })
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (open) {
      setForm({
        name: guest?.name ?? '',
        phone: guest?.phone ?? '',
        partySize: String(guest?.partySize ?? 1),
        notes: guest?.notes ?? '',
        group: guest?.group ?? '',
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
        group: form.group.trim() || null,
      }
      return guest?.id
        ? api(`/v1/events/${eventId}/guests/${guest.id}`, { method: 'PATCH', json })
        : api(`/v1/events/${eventId}/guests`, { method: 'POST', json })
    },
    onSuccess: async () => {
      // The list shows the change before the toast says so.
      await qc.invalidateQueries({ queryKey: ['guests', eventId] })
      toast(guest?.id ? 'Saved' : `${form.name.trim()} added`)
      onClose()
    },
    onError: (e) => setError(errorMessage(e)),
  })
  const remove = useMutation({
    mutationFn: () => api(`/v1/events/${eventId}/guests/${guest?.id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      // The list shows the change before the toast says so.
      await qc.invalidateQueries({ queryKey: ['guests', eventId] })
      toast('Removed from your list')
      onClose()
    },
  })
  // A guest can ask for their reply to go (privacy page, "For guests"). They stay on the list, as waiting.
  const deleteReply = useMutation({
    mutationFn: () => api(`/v1/events/${eventId}/replies/${guest?.reply?.id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      // The list shows the change before the toast says so.
      await qc.invalidateQueries({ queryKey: ['guests', eventId] })
      toast('Their reply is deleted for good.')
      onClose()
    },
    onError: (e) => setError(errorMessage(e)),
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
        <TextField
          label="Group (optional)"
          hint="Like Bride’s side or Office friends."
          list="guest-groups"
          value={form.group}
          onChange={set('group')}
          maxLength={40}
          autoComplete="off"
        />
        <datalist id="guest-groups">
          {groups.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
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
        {guest?.reply && (
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => {
              if (confirm(`Delete ${guest.name ?? 'this guest'}’s reply for good? This can’t be undone.`))
                deleteReply.mutate()
            }}
            disabled={deleteReply.isPending}
          >
            <Icon name="trash" /> Delete their reply
          </button>
        )}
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

/** One guest at a time: open WhatsApp with the message ready, then move to the next. */
function RemindRun({ eventId, list, onDone }: { eventId: string; list: Guest[]; onDone: () => void }) {
  const event = useEvent(eventId)
  const qc = useQueryClient()
  const [index, setIndex] = useState(0)
  const [sent, setSent] = useState<Set<string>>(new Set())
  const guest = list[index]
  if (!event.data || !guest) return null
  const message = reminderMessage(event.data.content, event.data.url, guest.name)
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
  const [pickedGroup, setGroup] = useState(params.get('group') ?? 'all')
  // A group that no longer exists (its last guest moved) shows everyone.
  const group = pickedGroup !== 'all' && data.data?.groups.includes(pickedGroup) ? pickedGroup : 'all'
  const inGroup = (g: Guest) => group === 'all' || g.group === group
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Partial<Guest> | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [saving, setSaving] = useState(false)
  // Viewers (helpers who see replies only, Part 6) get the list without the buttons that change it.
  const editor = canEdit(event.data?.role)
  const wishes = useWishes(id, editor)
  const reminding = editor && params.has('remind')

  const link = useMutation({
    mutationFn: ({ reply, guestId }: { reply: Reply; guestId?: string }) =>
      api(`/v1/events/${id}/replies/${reply.id}/link`, { method: 'POST', json: guestId ? { guestId } : {} }),
    onSuccess: async () => {
      // The list shows the change before the toast says so.
      await qc.invalidateQueries({ queryKey: ['guests', id] })
      toast('Added to your list')
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  })

  /** Every new reply onto the list, one after another (the server takes one at a time). */
  async function addAll() {
    for (const reply of data.data?.fromPage ?? []) {
      try {
        await link.mutateAsync({ reply })
      } catch {
        return
      }
    }
  }

  const dropReply = useMutation({
    mutationFn: (reply: Reply) => api(`/v1/events/${id}/replies/${reply.id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      // The list shows the change before the toast says so.
      await qc.invalidateQueries({ queryKey: ['guests', id] })
      toast('Deleted for good.')
    },
    onError: (e) => toast(errorMessage(e), 'error'),
  })

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (data.data?.guests ?? []).filter(
      (g) =>
        inGroup(g) &&
        (filter === 'all' || g.status === filter) &&
        (!q || g.name.toLowerCase().includes(q) || (g.phone ?? '').includes(q)),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.data, filter, query, group])
  const waitingWithPhone = (data.data?.guests ?? []).filter(
    (g) => inGroup(g) && g.status === 'waiting' && g.phone,
  )

  if (!id || data.isLoading || event.isLoading) return <Loading />
  if (data.error || !data.data || !event.data)
    return <ErrorState error={data.error} retry={() => data.refetch()} />
  const { guests, fromPage, summary, groups } = data.data
  const fns = event.data.content.functions.filter((f) => f.rsvpEnabled)
  const here = guests.filter(inGroup)
  const count = (s: Filter) => (s === 'all' ? here.length : here.filter((g) => g.status === s).length)
  const people = guests.reduce((n, g) => n + g.partySize, 0)
  const newWishes = wishes.data?.counts.new ?? 0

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
      </header>

      <div className="guest-actions">
        {editor && (
          <button
            type="button"
            className="btn btn-primary btn-block add-guest"
            onClick={() => setEditing({})}
          >
            <Icon name="plus" />
            Add guest
          </button>
        )}
        <div className="guest-actions-two">
          {editor && (
            <Link className="btn btn-secondary" to="/guests/add">
              <Icon name="guests" size={18} /> Add many
            </Link>
          )}
          <button type="button" className="btn btn-secondary" onClick={() => setDownloading(true)}>
            <Icon name="download" size={18} /> Download list
          </button>
        </div>
      </div>

      <nav className="guest-also" aria-label="From your guests">
        <Link className="card guest-also-tile" to="/wishes">
          <span className="more-icon" style={{ background: '#FCE6CC' }} aria-hidden="true">
            <Icon name="heart" size={20} />
          </span>
          <span className="grow">
            <strong>Wishes</strong>
            <span className="xs muted">
              {newWishes ? `${newWishes} new to read` : 'You choose which to show'}
            </span>
          </span>
          {newWishes > 0 && <span className="guest-also-count">{newWishes}</span>}
          <Icon name="right" size={18} />
        </Link>
        <Link className="card guest-also-tile" to="/guests/stats">
          <span className="more-icon" style={{ background: '#D7ECF0' }} aria-hidden="true">
            <Icon name="overview" size={20} />
          </span>
          <span className="grow">
            <strong>Page stats</strong>
            <span className="xs muted">Visits, people and replies</span>
          </span>
          <Icon name="right" size={18} />
        </Link>
      </nav>

      {reminding && waitingWithPhone.length > 0 && (
        <RemindRun eventId={id} list={waitingWithPhone} onDone={() => setParams({}, { replace: true })} />
      )}
      {reminding && waitingWithPhone.length === 0 && (
        <section className="card card-mint">
          <p className="small">Nobody to remind: everyone with a WhatsApp number has replied.</p>
        </section>
      )}
      {fromPage.length > 0 && (
        <section className="card new-replies" aria-labelledby="new-h">
          <div className="spread">
            <h2 id="new-h">
              {fromPage.length} new {fromPage.length === 1 ? 'reply' : 'replies'}
            </h2>
            {editor && fromPage.length > 1 && (
              <button
                type="button"
                className="btn btn-dark btn-sm"
                onClick={addAll}
                disabled={link.isPending}
              >
                Add all
              </button>
            )}
          </div>
          <p className="small muted">
            {editor
              ? 'These people replied on your page but aren’t on your list yet.'
              : 'These people replied on the page but aren’t on the guest list.'}
          </p>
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
                {editor && (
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
                        style={{ minHeight: 46, height: 46, flex: 1 }}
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
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      aria-label={`Delete ${r.name}’s reply`}
                      onClick={() => {
                        if (confirm(`Delete ${r.name}’s reply for good? This can’t be undone.`))
                          dropReply.mutate(r)
                      }}
                      disabled={dropReply.isPending}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {editor && !reminding && waitingWithPhone.length > 0 && (
        <section className="card remind-ask" aria-labelledby="remind-ask-h">
          <div>
            <h2 id="remind-ask-h">
              {waitingWithPhone.length} {waitingWithPhone.length === 1 ? 'person has' : 'people have'} not
              replied
            </h2>
            <p className="small">Send each one a ready message. You tap send.</p>
          </div>
          <button type="button" className="btn btn-whatsapp" onClick={() => setParams({ remind: '1' })}>
            <Icon name="chat" /> Remind on WhatsApp
          </button>
        </section>
      )}

      <div className="grid-2">
        <section className="stack">
          <div className="reply-boxes" role="group" aria-label="Show">
            {(['coming', 'waiting', 'not_coming'] as GuestStatus[]).map((f) => (
              <button
                key={f}
                type="button"
                className={`reply-box rb-${f === 'not_coming' ? 'no' : f}`}
                aria-pressed={filter === f}
                onClick={() => setFilter(filter === f ? 'all' : f)}
              >
                <strong>{count(f)}</strong> {STATUS[f]}
              </button>
            ))}
          </div>
          <p className="small muted filter-line">
            {filter === 'all' ? (
              'Tap a box to see only those guests.'
            ) : (
              <>
                Showing: {STATUS[filter]}.{' '}
                <button type="button" className="link-btn" onClick={() => setFilter('all')}>
                  Show everyone
                </button>
              </>
            )}
          </p>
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
          {groups.length > 0 && (
            <div className="chips" role="group" aria-label="Group">
              {['all', ...groups].map((g) => (
                <button
                  key={g}
                  type="button"
                  className="chip"
                  aria-pressed={group === g}
                  onClick={() => {
                    setGroup(g)
                    setParams(g === 'all' ? {} : { group: g }, { replace: true })
                  }}
                >
                  {g === 'all' ? 'All groups' : g}{' '}
                  <span className="chip-count">
                    {g === 'all' ? guests.length : guests.filter((x) => x.group === g).length}
                  </span>
                </button>
              ))}
            </div>
          )}
          <section className="card guest-list" aria-label="Guest list">
            {guests.length === 0 ? (
              <Empty icon="guests" title="Your guest list is empty">
                <p className="small">
                  Add the people you’re inviting to see who has replied and remind the rest on WhatsApp.
                </p>
                {editor && (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing({})}>
                    <Icon name="plus" size={18} /> Add a guest
                  </button>
                )}
              </Empty>
            ) : shown.length === 0 ? (
              <p className="small muted" style={{ padding: '20px 0' }}>
                Nobody here.
              </p>
            ) : (
              <ul className="list">
                {shown.map((g) => (
                  <li key={g.id} className="guest-li">
                    <button
                      type="button"
                      className="list-row"
                      disabled={!editor}
                      onClick={() => editor && setEditing(g)}
                    >
                      <span className="avatar" style={{ background: avatarTint(g.name) }} aria-hidden="true">
                        {initials(g.name)}
                      </span>
                      <span className="grow">
                        <strong style={{ display: 'block' }}>{g.name}</strong>
                        <span className="xs muted">
                          {g.reply?.attending === 'yes'
                            ? `${g.reply.guestCount} coming${g.reply.food ? ` · ${g.reply.food}` : ''}`
                            : `${g.partySize} ${g.partySize === 1 ? 'person' : 'people'}${g.phone ? ` · ${g.phone}` : ''}`}
                          {g.group ? ` · ${g.group}` : ''}
                        </span>
                      </span>
                      {!(editor && g.status === 'waiting' && g.phone) && (
                        <span className={`pill pill-${g.status}`}>{STATUS[g.status]}</span>
                      )}
                    </button>
                    {editor && g.status === 'waiting' && g.phone && (
                      <a
                        className="btn btn-whatsapp btn-sm row-remind"
                        href={whatsappUrl(
                          reminderMessage(event.data.content, event.data.url, g.name),
                          g.phone,
                        )}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Remind ${g.name} on WhatsApp`}
                        onClick={() => {
                          void api(`/v1/events/${id}/reminders`, {
                            method: 'POST',
                            json: { guestId: g.id },
                          }).then(() => qc.invalidateQueries({ queryKey: ['guests', id] }))
                        }}
                      >
                        <Icon name="chat" size={16} /> Remind
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>

        <section className="card" aria-labelledby="count-h">
          <h2 id="count-h">How many to plan for</h2>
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

      <Sheet open={downloading} onClose={() => setDownloading(false)} title="Download">
        <div className="stack">
          <button
            type="button"
            className="btn btn-secondary btn-lg btn-block"
            disabled={saving}
            onClick={async () => {
              setSaving(true)
              try {
                await downloadFile(
                  `${API_URL}/v1/events/${id}/guests/export.xlsx`,
                  `${event.data?.slug ?? 'my'}-guests.xlsx`,
                )
                toast('Guest list saved')
              } catch (e) {
                toast(errorMessage(e), 'error')
              } finally {
                setSaving(false)
              }
            }}
          >
            <Icon name="download" /> Guest list (Excel)
          </button>
          <p className="small muted">
            Every guest with their phone, group, reply and food, for you and your family.
          </p>
          <Link className="btn btn-secondary btn-lg btn-block" to="/guests/headcount">
            <Icon name="guests" /> Headcount for the caterer
          </Link>
          <p className="small muted">
            How many are coming to each function, and the food. No names or numbers.
          </p>
        </div>
      </Sheet>
      <GuestSheet
        eventId={id}
        guest={editing}
        groups={groups}
        open={editing !== null}
        onClose={() => setEditing(null)}
      />
    </div>
  )
}
