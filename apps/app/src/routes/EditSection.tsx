import {
  EventContentSchema,
  OCCASION_LABELS,
  OPEN_OCCASIONS,
  SECTION_LABELS,
  SECTION_TYPES,
  friendlyIssues,
  type EventContent,
  type EventFunction,
  type MediaRef,
  type SectionType,
} from '@linksmyevent/content'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Link, Navigate, useBlocker, useNavigate, useParams } from 'react-router'
import {
  errorMessage,
  ErrorState,
  Field,
  Icon,
  Loading,
  TextArea,
  TextField,
  Toggle,
  useToast,
} from '@linksmyevent/ui'
import { FunctionSheet } from '../components/FunctionSheet'
import { Preview } from '../components/Preview'
import { mediaUrl } from '../lib/api'
import { useCurrentEventId, useEditContent, useEvent } from '../lib/queries'
import { hasWords, isOn, turn, madeTitle, putPart } from '../lib/sections'
import { formatWhen } from '../lib/time'
import { useWide } from '../lib/use-wide'
import { PlansLink } from '../components/PlansLink'

type Set = (fn: (c: EventContent) => void) => void

/** Photos are added in the Photos tab, one per spot the design has (Part 8d); here is what the spot holds. */
function PhotoNote({ eventId, value, name }: { eventId: string; value?: MediaRef; name: string }) {
  return (
    <div className="photo-note">
      {value && <img src={mediaUrl(eventId, value.id, 400)} alt={value.alt ?? name} loading="lazy" />}
      <p className="small muted">
        {value ? 'Change or remove it in ' : 'Add it in '}
        <Link to="/photos">Photos</Link>.
      </p>
    </div>
  )
}

function ListEditor<T>({
  items,
  render,
  add,
  addLabel,
  onChange,
}: {
  items: T[]
  render: (item: T, update: (patch: Partial<T>) => void) => ReactNode
  add: () => T
  addLabel: string
  onChange: (items: T[]) => void
}) {
  return (
    <div className="stack">
      {items.map((item, i) => (
        <div key={i} className="card list-item">
          {render(item, (patch) =>
            onChange(
              items.map((x, j) =>
                // A food choice is a word, not a form: the new word takes its place.
                j !== i ? x : typeof x === 'object' ? { ...x, ...patch } : (patch as T),
              ),
            ),
          )}
          <button
            type="button"
            className="link-btn"
            style={{ color: 'var(--no-ink)' }}
            onClick={() => onChange(items.filter((_, j) => j !== i))}
          >
            Remove
          </button>
        </div>
      ))}
      <button type="button" className="btn btn-secondary" onClick={() => onChange([...items, add()])}>
        <Icon name="plus" /> {addLabel}
      </button>
    </div>
  )
}

function FunctionsForm({ draft, set, limit }: { draft: EventContent; set: Set; limit: number | null }) {
  const [editing, setEditing] = useState<Partial<EventFunction> | null>(null)
  return (
    <div className="stack">
      {draft.functions.length === 0 && (
        <p className="small muted">No functions yet. Add one so guests know when and where.</p>
      )}
      {limit !== null && draft.functions.length > limit && (
        <div className="card card-lilac plus-notice" role="status">
          <p className="plus-notice-title">Free pages have {limit} functions</p>
          <p className="small muted">Remove one, or choose Plus to keep them all.</p>
          <div className="plus-notice-actions">
            <PlansLink className="btn btn-secondary btn-sm" plan="plus" />
          </div>
        </div>
      )}
      <ul className="stack" style={{ gap: 10 }}>
        {draft.functions.map((f) => (
          <li key={f.id}>
            <button type="button" className="card fn-card" onClick={() => setEditing(f)}>
              <div className="spread">
                <h3>{f.name}</h3>
                <Icon name="edit" size={20} />
              </div>
              <p className="small muted">
                {formatWhen(f.startsAt, draft.timeZone)} · {f.venueName}
              </p>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-secondary" onClick={() => setEditing({})}>
        <Icon name="plus" /> Add a function
      </button>
      <FunctionSheet
        open={editing !== null}
        initial={editing}
        defaultDate={draft.mainDate}
        timeZone={draft.timeZone}
        onClose={() => setEditing(null)}
        onSave={(fn) => {
          set((c) => {
            c.functions = [...c.functions.filter((f) => f.id !== fn.id), fn].sort((a, b) =>
              a.startsAt.localeCompare(b.startsAt),
            )
          })
          setEditing(null)
        }}
        onDelete={
          editing?.id
            ? () => {
                set((c) => {
                  c.functions = c.functions.filter((f) => f.id !== editing.id)
                })
                setEditing(null)
              }
            : undefined
        }
      />
    </div>
  )
}

function SectionForm({
  type,
  draft,
  set,
  eventId,
  functionLimit,
  designOptions,
}: {
  type: SectionType
  draft: EventContent
  set: Set
  eventId: string
  functionLimit: number | null
  /** The switches the page's design offers (a live map, hiding its colour dots). */
  designOptions: readonly string[]
}) {
  const text = (get: (c: EventContent) => string | undefined, put: (c: EventContent, v: string) => void) => ({
    value: get(draft) ?? '',
    onChange: (e: { target: { value: string } }) => set((c) => put(c, e.target.value)),
  })
  switch (type) {
    case 'cover':
      return (
        <div className="stack">
          <fieldset className="stack-sm help-topics">
            <legend>What are you celebrating?</legend>
            <div className="chips">
              {[...new Set([...OPEN_OCCASIONS, draft.occasion])].map((o) => (
                <button
                  key={o}
                  type="button"
                  className="chip"
                  aria-pressed={draft.occasion === o}
                  onClick={() =>
                    set((c) => {
                      c.occasion = o
                      // Years together belong to an anniversary; a wedding page must not count them.
                      if (o !== 'anniversary') delete c.people.marriedYear
                    })
                  }
                >
                  {OCCASION_LABELS[o]}
                </button>
              ))}
            </div>
          </fieldset>
          <TextField
            label="Name"
            {...text(
              (c) => c.people.primary,
              (c, v) => (c.people.primary = v),
            )}
            maxLength={80}
          />
          {(draft.people.secondary !== undefined ||
            ['wedding', 'engagement', 'anniversary'].includes(draft.occasion)) && (
            <TextField
              label="Second name"
              {...text(
                (c) => c.people.secondary,
                (c, v) => (c.people.secondary = v || undefined),
              )}
              maxLength={80}
            />
          )}
          {draft.occasion === 'anniversary' && (
            <TextField
              label="Which year did you marry? (optional)"
              hint="Your page will say how many years you have been together."
              placeholder="2002"
              inputMode="numeric"
              maxLength={4}
              value={draft.people.marriedYear ? String(draft.people.marriedYear) : ''}
              onChange={(e) =>
                set((c) => {
                  const digits = e.target.value.replace(/\D/g, '')
                  c.people.marriedYear = digits ? Number(digits) : undefined
                })
              }
            />
          )}
          <TextField
            label="Blessings or hosts line (optional)"
            {...text(
              (c) => c.people.hosts,
              (c, v) => (c.people.hosts = v || undefined),
            )}
            maxLength={200}
          />
          <TextField
            label="Short line under your names (optional)"
            placeholder="Two families, one celebration"
            {...text(
              (c) => c.cover.tagline,
              (c, v) => (c.cover.tagline = v || undefined),
            )}
            maxLength={160}
          />
          <TextField
            label="Page title"
            hint="Shown in WhatsApp link previews"
            {...text(
              (c) => c.title,
              (c, v) => (c.title = v),
            )}
            maxLength={120}
          />
          <TextField
            label="The main day"
            type="date"
            {...text(
              (c) => c.mainDate,
              (c, v) => (c.mainDate = v),
            )}
          />
          <TextField
            label="City (optional)"
            {...text(
              (c) => c.city,
              (c, v) => (c.city = v || undefined),
            )}
            maxLength={80}
          />
          <Field label="Cover photo">
            <PhotoNote eventId={eventId} value={draft.cover.photo} name="Cover photo" />
          </Field>
        </div>
      )
    case 'story':
      return (
        <div className="stack">
          <TextField
            label="Heading"
            placeholder="Our story"
            value={draft.story?.heading ?? ''}
            onChange={(e) =>
              set(
                (c) =>
                  (c.story = { text: c.story?.text ?? '', ...c.story, heading: e.target.value || undefined }),
              )
            }
            maxLength={80}
          />
          <TextArea
            label="A few lines about you"
            hint="How you met, or a note for your guests."
            value={draft.story?.text ?? ''}
            onChange={(e) =>
              set((c) => (c.story = e.target.value ? { ...c.story, text: e.target.value } : undefined))
            }
            rows={6}
            maxLength={3000}
          />
          <Field label="Photo (optional)">
            <PhotoNote eventId={eventId} value={draft.story?.photo} name="Our story" />
          </Field>
        </div>
      )
    case 'functions':
      return (
        <div className="stack">
          <FunctionsForm draft={draft} set={set} limit={functionLimit} />
          {designOptions.includes('liveMap') && (
            <Toggle
              label="Show a live Google map"
              hint="Guests see the real map of each venue on your page and can move it. Off: the page shows the design’s own map or a directions button."
              checked={draft.settings.liveMap === true}
              onChange={(v) => set((c) => (c.settings.liveMap = v))}
            />
          )}
          {designOptions.includes('dressColours') && (
            <Toggle
              label="Show the design’s dress colours"
              hint="The colour dots drawn in this design. Turn this off if they don’t match your dress code."
              checked={draft.settings.dressColours !== false}
              onChange={(v) => set((c) => (c.settings.dressColours = v))}
            />
          )}
        </div>
      )
    case 'rsvp':
      return (
        <div className="stack">
          <TextField
            label="Reply by (optional)"
            type="date"
            value={draft.rsvp.deadline ?? ''}
            onChange={(e) => set((c) => (c.rsvp.deadline = e.target.value || undefined))}
          />
          <Toggle
            label="Ask how many people are coming"
            checked={draft.rsvp.askGuestCount}
            onChange={(v) => set((c) => (c.rsvp.askGuestCount = v))}
          />
          {draft.rsvp.askGuestCount && (
            <Field label="Most people in one reply">
              <select
                value={draft.rsvp.maxGuestsPerReply}
                onChange={(e) => set((c) => (c.rsvp.maxGuestsPerReply = Number(e.target.value)))}
              >
                {[1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </Field>
          )}
          <Toggle
            label="Ask about food"
            checked={draft.rsvp.askFood}
            onChange={(v) => set((c) => (c.rsvp.askFood = v))}
          />
          {draft.rsvp.askFood && (
            <ListEditor
              items={draft.rsvp.foodOptions}
              addLabel="Add a food choice"
              add={() => ''}
              onChange={(items) => set((c) => (c.rsvp.foodOptions = items))}
              render={(item, update) => (
                <input
                  className="input"
                  value={item}
                  aria-label="Food choice"
                  maxLength={40}
                  onChange={(e) => update(e.target.value as never)}
                />
              )}
            />
          )}
          <Toggle
            label="Let guests write a note"
            checked={draft.rsvp.askMessage}
            onChange={(v) => set((c) => (c.rsvp.askMessage = v))}
          />
          <p className="small muted">
            Each function has its own “Ask guests if they’re coming” switch under Functions.
          </p>
        </div>
      )
    case 'livestream':
      return (
        <div className="stack">
          <TextField
            label="Live stream link"
            placeholder="https://youtube.com/…"
            type="url"
            value={draft.livestream?.url ?? ''}
            onChange={(e) =>
              set(
                (c) => (c.livestream = e.target.value ? { ...c.livestream, url: e.target.value } : undefined),
              )
            }
          />
          <TextField
            label="Button words (optional)"
            placeholder="Watch the wedding live"
            value={draft.livestream?.label ?? ''}
            onChange={(e) => set((c) => c.livestream && (c.livestream.label = e.target.value || undefined))}
            maxLength={60}
          />
        </div>
      )
    case 'links':
      return (
        <ListEditor
          items={draft.links}
          addLabel="Add a link"
          add={() => ({
            id: `lnk_${Math.random().toString(36).slice(2, 8)}`,
            label: '',
            url: 'https://',
            kind: 'website' as const,
          })}
          onChange={(items) => set((c) => (c.links = items))}
          render={(item, update) => (
            <>
              <TextField
                label="Words on the button"
                value={item.label}
                onChange={(e) => update({ label: e.target.value })}
                maxLength={40}
              />
              <TextField
                label="Link"
                type="url"
                value={item.url}
                onChange={(e) => update({ url: e.target.value })}
              />
              <Field label="Kind">
                <select
                  value={item.kind}
                  onChange={(e) => update({ kind: e.target.value as typeof item.kind })}
                >
                  <option value="instagram">Instagram</option>
                  <option value="youtube">YouTube</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="website">Website</option>
                  <option value="other">Other</option>
                </select>
              </Field>
            </>
          )}
        />
      )
    case 'faq':
      return (
        <ListEditor
          items={draft.faq ?? []}
          addLabel="Add a question"
          add={() => ({ q: '', a: '' })}
          onChange={(items) => set((c) => (c.faq = items))}
          render={(item, update) => (
            <>
              <TextField
                label="Question"
                placeholder="Is there parking?"
                value={item.q}
                onChange={(e) => update({ q: e.target.value })}
                maxLength={200}
              />
              <TextArea
                label="Answer"
                value={item.a}
                onChange={(e) => update({ a: e.target.value })}
                rows={3}
                maxLength={1000}
              />
            </>
          )}
        />
      )
    default:
      return null
  }
}

/** Parts that have a screen of their own, and those with nothing to write. */
const ELSEWHERE: Partial<Record<SectionType, string>> = {
  album: '/photos',
  countdown: '/page/arrange',
  footer: '/page',
}
/** What the switch at the top of each form is called. The names and the functions are always there. */
const SWITCH: Partial<Record<SectionType, string>> = {
  story: 'Show our story on my page',
  rsvp: 'Take replies on my page',
  livestream: 'Show the live stream on my page',
  links: 'Show these links on my page',
  faq: 'Show these questions on my page',
}
/** Hidden long ago on an older page: a switch to bring them back. */
const BRING_BACK: Partial<Record<SectionType, string>> = {
  cover: 'Show the names and date on my page',
  functions: 'Show the functions on my page',
}

export default function EditSection() {
  const type = useParams().section as SectionType
  // A new form for each part, so nothing typed in one is left in another.
  return <EditPart key={type} type={type} />
}

function EditPart({ type }: { type: SectionType }) {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const { edit, isPending } = useEditContent(id)
  const toast = useToast()
  const navigate = useNavigate()
  const [draft, setDraft] = useState<EventContent | null>(null)
  const [changed, setChanged] = useState(false)
  const [wasHidden, setWasHidden] = useState(false)
  /** The title is the one we made, so it follows the names and the occasion until they write their own. */
  const autoTitle = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const wide = useWide()

  useEffect(() => {
    if (!event.data || draft) return
    const start = structuredClone(event.data.content)
    // Opening an empty part means they want it: its switch starts on.
    if (SWITCH[type] && !hasWords(start, type)) turn(start, type, true)
    setWasHidden(!isOn(start, type))
    autoTitle.current = start.title.trim() === madeTitle(start)
    setDraft(start)
  }, [event.data, draft, type])

  // Leaving with something typed and not saved: ask, so it is never lost by a stray tap.
  const leaving = useBlocker(changed)
  useEffect(() => {
    if (leaving.state !== 'blocked') return
    if (confirm('Leave without saving? What you changed here will be lost.')) leaving.proceed()
    else leaving.reset()
  }, [leaving])

  // Closing the tab or loading it again: the browser asks.
  useEffect(() => {
    if (!changed) return
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [changed])

  if (!SECTION_TYPES.includes(type)) return <Navigate to="/page" replace />
  if (ELSEWHERE[type]) return <Navigate to={ELSEWHERE[type]} replace />
  if (event.isLoading || !draft) return event.error ? <ErrorState error={event.error} /> : <Loading />
  const set: Set = (fn) => {
    setChanged(true)
    setDraft((d) => {
      const next = structuredClone(d!)
      fn(next)
      if (next.title !== d!.title) autoTitle.current = false
      else if (autoTitle.current && next.people.primary.trim()) next.title = madeTitle(next)
      return next
    })
  }

  async function submit() {
    if (!draft) return
    const clean = structuredClone(draft)
    if (clean.rsvp.foodOptions)
      clean.rsvp.foodOptions = clean.rsvp.foodOptions.map((f) => f.trim()).filter(Boolean)
    if (clean.faq) clean.faq = clean.faq.filter((f) => f.q.trim() || f.a.trim())
    const check = EventContentSchema.safeParse(clean)
    if (!check.success) return setError(friendlyIssues(check.error)[0]?.message ?? 'Please check the form.')
    setError(null)
    try {
      const saved = await edit((c) => putPart(c, check.data, type))
      flushSync(() => setChanged(false))
      toast(saved.status === 'live' ? 'Saved. Tap “Publish changes” to show it on your page.' : 'Saved')
      navigate('/page')
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const { name, hint } = SECTION_LABELS[type]
  const shown = isOn(draft, type)
  const switchWords = SWITCH[type] ?? (wasHidden ? BRING_BACK[type] : undefined)
  return (
    <div className="screen edit-layout">
      <div className="edit-form stack">
        <header className="edit-head">
          <Link to="/page" className="edit-back">
            <Icon name="back" size={20} /> My page
          </Link>
          <h1>{name}</h1>
          <p className="muted">{hint}</p>
        </header>
        {switchWords && (
          <section className="card edit-switch">
            <Toggle
              label={switchWords}
              hint={shown ? undefined : 'Off. Guests don’t see this part.'}
              checked={shown}
              onChange={(on) => set((c) => turn(c, type, on))}
            />
          </section>
        )}
        <section className="card" data-off={(switchWords && !shown) || undefined}>
          <SectionForm
            type={type}
            draft={draft}
            set={set}
            eventId={id!}
            functionLimit={event.data?.limits.functions ?? null}
            designOptions={event.data?.designOptions ?? []}
          />
        </section>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="save-bar">
          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            onClick={submit}
            disabled={isPending}
          >
            {isPending ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
      {wide && (
        <aside className="edit-preview" aria-label="Live preview">
          <p className="small muted">Live preview</p>
          <Preview eventId={id!} content={draft} />
        </aside>
      )}
    </div>
  )
}
