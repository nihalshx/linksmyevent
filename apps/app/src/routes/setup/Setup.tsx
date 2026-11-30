import {
  FUNCTION_SUGGESTIONS,
  OCCASION_LABELS,
  OCCASIONS,
  type EventContent,
  type EventFunction,
  type Occasion,
} from '@linksmyevent/content'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Navigate, Route, Routes, useNavigate, useSearchParams } from 'react-router'
import { Confetti } from '../../components/Confetti'
import { FeedbackForm } from '../../components/Feedback'
import {
  firstFreeDesign,
  isLocked,
  PlusNotice,
  DesignCard,
  PaletteDots,
  sortForOccasion,
} from '../../components/DesignPicker'
import { errorMessage, ErrorState, Icon, Loading, Sheet, TextField, useToast } from '@linksmyevent/ui'
import { FunctionSheet } from '../../components/FunctionSheet'
import { Preview } from '../../components/Preview'
import { api, ApiError } from '../../lib/api'
import { forgetPickedDesign, pickedDesign } from '../../lib/picked-design'
import { rememberEvent, useEvent, usePublish, useSaveContent, useTemplates } from '../../lib/queries'
import { asset } from '../../lib/site'
import { formatWhen } from '../../lib/time'
import type { EventView } from '../../lib/types'
import { inviteMessage, names, whatsappUrl } from '../../lib/words'

/** Steps before the page is ready: what, names, functions, link, design. */
const STEP_COUNT = 5

/** Tinted tile and line drawing for each occasion (board AppSetup). */
const TILES: Record<Occasion, { tint: string; d: string }> = {
  wedding: {
    tint: '#FCE6CC',
    d: 'M9 15a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM15 18a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z',
  },
  engagement: { tint: '#EAE2FA', d: 'M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM9.5 4h5l1.5 3-4 2-4-2z' },
  birthday: {
    tint: '#FFF1B8',
    d: 'M5 21h14v-8H5zM5 16c2 1.2 3.5 1.2 5 0s3.5-1.2 5 0 3 1.2 4 0M12 13V9M12 6.5c-1-1 0-2.5 0-2.5s1 1.5 0 2.5z',
  },
  baby_shower: { tint: '#D7ECF0', d: 'M8 10a4 4 0 1 1 8 0v6a4 4 0 0 1-8 0zM12 3v3M9 13h6' },
  anniversary: { tint: '#F8D5DF', d: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z' },
  festive: { tint: '#DDF0E3', d: 'M12 3c1.5 2 3 3.5 3 5.5a3 3 0 0 1-6 0C9 6.5 10.5 5 12 3zM5 15h14l-2 5H7z' },
  other: { tint: '#F4EEE9', d: 'M12 4l1.8 4.6L18.5 10l-4.7 1.4L12 16l-1.8-4.6L5.5 10l4.7-1.4z' },
}

function Frame({
  step,
  title,
  sub,
  children,
  back,
}: {
  step: number
  title: ReactNode
  sub?: ReactNode
  children: ReactNode
  back?: string
}) {
  const navigate = useNavigate()
  return (
    <div className="setup">
      <header className="setup-top">
        {back !== undefined ? (
          <button type="button" className="icon-btn" onClick={() => navigate(back)} aria-label="Back">
            <Icon name="back" />
          </button>
        ) : (
          <span className="setup-top-gap" aria-hidden="true" />
        )}
        <div className="dots" aria-hidden="true">
          {Array.from({ length: STEP_COUNT }, (_, i) => (
            <i key={i} data-on={i <= step ? '' : undefined} data-current={i === step ? '' : undefined} />
          ))}
        </div>
        <span className="setup-count">
          {step + 1} of {STEP_COUNT}
        </span>
      </header>
      <main className="setup-main screen" key={step}>
        <div className="stack" style={{ gap: 8 }}>
          <h1>{title}</h1>
          {sub && <p className="muted">{sub}</p>}
        </div>
        {children}
      </main>
    </div>
  )
}

/** 1. What are you celebrating? */
function OccasionStep() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const start = params.get('o')
  // Weddings are most of our couples, so Wedding starts picked; one tap changes it.
  const [picked, setPicked] = useState<Occasion>(
    OCCASIONS.includes(start as Occasion) ? (start as Occasion) : 'wedding',
  )
  return (
    <Frame
      step={0}
      title="What are you celebrating?"
      sub="We’ll set up the right functions and questions for you."
    >
      <div className="tiles">
        {OCCASIONS.map((o) => (
          <button
            key={o}
            type="button"
            className="tile"
            aria-pressed={picked === o}
            onClick={() => setPicked(o)}
          >
            <span className="tile-icon" style={{ background: TILES[o].tint }} aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24">
                <path d={TILES[o].d} />
              </svg>
            </span>
            <strong>{OCCASION_LABELS[o]}</strong>
          </button>
        ))}
      </div>
      <div className="setup-cta">
        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          onClick={() => navigate(`/setup/names?o=${picked}`)}
        >
          Next
        </button>
      </div>
    </Frame>
  )
}

const ASK: Record<Occasion, { title: string; primary: string; secondary?: string }> = {
  wedding: { title: 'Who’s getting married?', primary: 'Bride’s name', secondary: 'Groom’s name' },
  engagement: { title: 'Who’s getting engaged?', primary: 'First name', secondary: 'Second name' },
  anniversary: { title: 'Whose anniversary is it?', primary: 'First name', secondary: 'Second name' },
  birthday: { title: 'Whose birthday is it?', primary: 'Name' },
  baby_shower: { title: 'Who is the baby shower for?', primary: 'Mother-to-be’s name' },
  festive: { title: 'Who’s hosting?', primary: 'Your name or family name' },
  other: { title: 'Whose celebration is it?', primary: 'Name' },
}

/** 2. Names and the main date. The page is created here, so nothing is lost if they leave. */
/** The same rules as the content schema (people.marriedYear), shown before saving. */
function marriedYearProblem(year: number | undefined, mainDate: string): string | null {
  if (year === undefined) return null
  if (!Number.isInteger(year) || year < 1900 || year > 2100) return 'Please check the year you married.'
  if (mainDate && year > Number(mainDate.slice(0, 4)))
    return 'The year you married can’t be after the celebration.'
  return null
}

function NamesStep() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const eventId = params.get('e')
  const existing = useEvent(eventId)
  const occasion = (existing.data?.content.occasion ?? params.get('o') ?? 'wedding') as Occasion
  const ask = ASK[occasion] ?? ASK.other
  const save = useSaveContent(eventId)
  const [form, setForm] = useState({
    primary: '',
    secondary: '',
    hosts: '',
    marriedYear: '',
    mainDate: '',
    city: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const c = existing.data?.content
    if (c)
      setForm({
        primary: c.people.primary,
        secondary: c.people.secondary ?? '',
        hosts: c.people.hosts ?? '',
        marriedYear: c.people.marriedYear ? String(c.people.marriedYear) : '',
        mainDate: c.mainDate,
        city: c.city ?? '',
      })
  }, [existing.data])

  if (!OCCASIONS.includes(occasion)) return <Navigate to="/setup" replace />
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!form.primary.trim()) next.primary = 'Please add a name.'
    if (ask.secondary && !form.secondary.trim()) next.secondary = 'Please add the second name.'
    if (!form.mainDate) next.mainDate = 'Please pick the date. You can change it later.'
    const marriedYear =
      occasion === 'anniversary' && form.marriedYear.trim() ? Number(form.marriedYear) : undefined
    const yearProblem = marriedYearProblem(marriedYear, form.mainDate)
    if (yearProblem) next.marriedYear = yearProblem
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true)
    try {
      let id = eventId
      if (id && existing.data) {
        const c = structuredClone(existing.data.content)
        c.people = {
          primary: form.primary.trim(),
          ...(form.secondary.trim() ? { secondary: form.secondary.trim() } : {}),
          ...(form.hosts.trim() ? { hosts: form.hosts.trim() } : {}),
          ...(marriedYear !== undefined ? { marriedYear } : {}),
        }
        c.mainDate = form.mainDate
        c.city = form.city.trim() || undefined
        await save.mutateAsync(c)
      } else {
        const res = await api<{ event: EventView }>('/v1/events', {
          method: 'POST',
          json: {
            occasion,
            primary: form.primary,
            secondary: form.secondary || undefined,
            hosts: form.hosts || undefined,
            marriedYear,
            mainDate: form.mainDate,
            city: form.city || undefined,
          },
        })
        id = res.event.id
        qc.setQueryData(['event', id], res.event)
        rememberEvent(id)
        void qc.invalidateQueries({ queryKey: ['events'] })
      }
      navigate(`/setup/functions?e=${id}`)
    } catch (err) {
      setErrors({ form: errorMessage(err) })
      setBusy(false)
    }
  }

  return (
    <Frame
      step={1}
      title={ask.title}
      sub="You can change any of this later."
      back={eventId ? undefined : '/setup'}
    >
      <form className="stack" onSubmit={submit} noValidate>
        <TextField
          label={ask.primary}
          value={form.primary}
          onChange={set('primary')}
          error={errors.primary}
          autoComplete="off"
          maxLength={80}
          autoFocus
        />
        {ask.secondary && (
          <TextField
            label={ask.secondary}
            value={form.secondary}
            onChange={set('secondary')}
            error={errors.secondary}
            autoComplete="off"
            maxLength={80}
          />
        )}
        {occasion === 'anniversary' && (
          <TextField
            label="Which year did you marry? (optional)"
            hint="Your page will say how many years you have been together."
            placeholder="2002"
            inputMode="numeric"
            maxLength={4}
            value={form.marriedYear}
            onChange={set('marriedYear')}
            error={errors.marriedYear}
          />
        )}
        {(occasion === 'wedding' || occasion === 'engagement') && (
          <TextField
            label="Blessings line (optional)"
            placeholder="With the blessings of the Menon and Nair families"
            value={form.hosts}
            onChange={set('hosts')}
            maxLength={200}
          />
        )}
        <TextField
          label="The main day"
          type="date"
          value={form.mainDate}
          onChange={set('mainDate')}
          error={errors.mainDate}
        />
        <TextField
          label="City (optional)"
          placeholder="Kochi"
          value={form.city}
          onChange={set('city')}
          maxLength={80}
        />
        {errors.form && <p className="error">{errors.form}</p>}
        <div className="setup-cta">
          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
            {busy ? 'Saving…' : 'Continue'}
          </button>
        </div>
      </form>
    </Frame>
  )
}

function useSetupEvent() {
  const [params] = useSearchParams()
  const id = params.get('e')
  return { id, event: useEvent(id) }
}

/** 3. Functions, each with its own time, venue and Google Maps link. */
function FunctionsStep() {
  const { id, event } = useSetupEvent()
  const navigate = useNavigate()
  const save = useSaveContent(id)
  const toast = useToast()
  const [editing, setEditing] = useState<Partial<EventFunction> | null>(null)
  if (!id) return <Navigate to="/setup" replace />
  if (event.isLoading) return <Loading />
  if (event.error || !event.data) return <ErrorState error={event.error} retry={() => event.refetch()} />
  const content = event.data.content
  const fns = content.functions
  const suggestions = FUNCTION_SUGGESTIONS[content.occasion]
    .filter((s) => !fns.some((f) => f.name.toLowerCase() === s.toLowerCase()))
    .slice(0, 6)

  async function store(next: EventFunction[]) {
    const c: EventContent = {
      ...content,
      functions: [...next].sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    }
    try {
      await save.mutateAsync(c)
      setEditing(null)
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  return (
    <Frame
      step={2}
      title={content.occasion === 'wedding' ? 'Add your functions' : 'When and where?'}
      sub="Each one gets its own time, venue, map and directions on your page."
      back={`/setup/names?e=${id}`}
    >
      {fns.length > 0 && (
        <ul className="stack" style={{ gap: 10 }}>
          {fns.map((f) => (
            <li key={f.id}>
              <button type="button" className="card fn-card" onClick={() => setEditing(f)}>
                <div className="spread">
                  <h3>{f.name}</h3>
                  <Icon name="edit" size={20} />
                </div>
                <p className="small muted row">
                  <Icon name="clock" size={16} /> {formatWhen(f.startsAt, content.timeZone)}
                </p>
                <p className="small muted row">
                  <Icon name="pin" size={16} /> {f.venueName}
                  {f.mapPlace ? ' · map added' : ''}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="stack" style={{ gap: 10 }}>
        <p className="label">{fns.length ? 'Add another' : 'Tap to add'}</p>
        <div className="row-wrap">
          {suggestions.map((s) => (
            <button key={s} type="button" className="chip chip-add" onClick={() => setEditing({ name: s })}>
              <Icon name="plus" size={16} /> {s}
            </button>
          ))}
          <button type="button" className="chip chip-add" onClick={() => setEditing({})}>
            <Icon name="plus" size={16} /> Something else
          </button>
        </div>
      </div>
      <div className="setup-cta">
        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          disabled={!fns.length}
          onClick={() => navigate(`/setup/link?e=${id}`)}
        >
          Continue
        </button>
        {!fns.length && (
          <p className="hint" style={{ textAlign: 'center' }}>
            Add at least one so guests know when and where.
          </p>
        )}
      </div>
      <FunctionSheet
        open={editing !== null}
        initial={editing}
        defaultDate={content.mainDate}
        timeZone={content.timeZone}
        onClose={() => setEditing(null)}
        onSave={(fn) => store([...fns.filter((f) => f.id !== fn.id), fn])}
        onDelete={editing?.id ? () => store(fns.filter((f) => f.id !== editing.id)) : undefined}
      />
    </Frame>
  )
}

interface SlugCheck {
  slug: string
  available: boolean
  message: string
  suggestions: string[]
  url: string | null
}

/** 4. Choose your link name, checked as they type. */
function LinkStep() {
  const { id, event } = useSetupEvent()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [value, setValue] = useState('')
  const [check, setCheck] = useState<SlugCheck | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (event.data && !value) setValue(event.data.slug)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.data])

  useEffect(() => {
    if (!id || !value) return setCheck(null)
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      api<SlugCheck>(`/v1/slugs/${encodeURIComponent(value.toLowerCase())}?eventId=${id}`, {
        signal: ctrl.signal,
      })
        .then(setCheck)
        .catch(() => {})
    }, 350)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [value, id])

  if (!id) return <Navigate to="/setup" replace />
  if (event.isLoading) return <Loading />
  if (!event.data) return <ErrorState error={event.error} />

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!check?.available) return setError(check?.message ?? 'Please choose a link name.')
    setBusy(true)
    try {
      const res = await api<{ event: EventView }>(`/v1/events/${id}/slug`, {
        method: 'PUT',
        json: { slug: check.slug },
      })
      qc.setQueryData(['event', id], res.event)
      navigate(`/setup/design?e=${id}`)
    } catch (err) {
      setBusy(false)
      setError(errorMessage(err))
    }
  }

  const host = event.data.url.replace(/^https?:\/\/[^.]+\./, '').replace(/\/$/, '')
  return (
    <Frame
      step={3}
      title="Choose your link name"
      sub="This is the link your guests will open. Keep it short and easy to say."
      back={`/setup/functions?e=${id}`}
    >
      <form className="stack" onSubmit={submit} noValidate>
        <label className="field">
          <span>Your link</span>
          <span className="prefix-input">
            <input
              value={value}
              onChange={(e) => {
                setError(null)
                setValue(e.target.value.toLowerCase().replace(/\s+/g, '-'))
              }}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={40}
              aria-describedby="slug-status"
            />
            <span className="suffix">.{host}</span>
          </span>
        </label>
        <div id="slug-status" aria-live="polite">
          {check &&
            (check.available ? (
              <p className="ok row">
                <Icon name="check" size={18} /> {check.message}
              </p>
            ) : (
              <p className="error">{check.message}</p>
            ))}
        </div>
        {check && !check.available && check.suggestions.length > 0 && (
          <div className="stack" style={{ gap: 8 }}>
            <p className="label">These are free</p>
            <div className="row-wrap">
              {check.suggestions.map((s) => (
                <button key={s} type="button" className="chip" onClick={() => setValue(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {error && <p className="error">{error}</p>}
        <div className="setup-cta">
          <button
            type="submit"
            className="btn btn-primary btn-lg btn-block"
            disabled={busy || !check?.available}
          >
            {busy ? 'Saving…' : 'Use this link'}
          </button>
        </div>
      </form>
    </Frame>
  )
}

/** 5. Pick a design, shown with their own names. Publishing happens here. */
function DesignStep() {
  const { id, event } = useSetupEvent()
  const navigate = useNavigate()
  const templates = useTemplates()
  const save = useSaveContent(id)
  const publish = usePublish(id)
  const toast = useToast()
  const [choice, setChoice] = useState<{ templateId: string; palette: string } | null>(null)
  const [previewing, setPreviewing] = useState(false)
  // The design picked with "Use it" on the website comes first, when it still exists.
  const [picked] = useState(pickedDesign)
  const sorted = useMemo(
    () => (templates.data && event.data ? sortForOccasion(templates.data, event.data.content.occasion) : []),
    [templates.data, event.data],
  )

  useEffect(() => {
    if (!event.data || !templates.data || choice) return
    const look = event.data.content.look
    const t =
      templates.data.find((x) => x.id === picked) ??
      templates.data.find((x) => x.id === look.templateId) ??
      templates.data[0]
    if (t)
      setChoice({
        templateId: t.id,
        palette: t.palettes.find((p) => p.id === look.palette)?.id ?? t.palettes[0]!.id,
      })
  }, [event.data, templates.data, choice, picked])

  if (!id) return <Navigate to="/setup" replace />
  if (event.isLoading || templates.isLoading) return <Loading />
  if (!event.data || !templates.data) return <ErrorState error={event.error ?? templates.error} />
  const content = event.data.content
  const current = templates.data.find((t) => t.id === choice?.templateId)
  const withChoice: EventContent = choice ? { ...content, look: { ...content.look, ...choice } } : content
  const locked = current ? isLocked(current, event.data) : false

  function useFreeDesign() {
    const free = firstFreeDesign(templates.data ?? [], content.occasion)
    if (free) setChoice({ templateId: free.id, palette: free.palettes[0]!.id })
  }

  async function finish() {
    if (!choice) return
    try {
      await save.mutateAsync(withChoice)
      await publish.mutateAsync()
      forgetPickedDesign()
      navigate(`/setup/ready?e=${id}`)
    } catch (e) {
      toast(e instanceof ApiError ? e.message : errorMessage(e), 'error')
    }
  }

  return (
    <Frame
      step={4}
      title="Pick a design"
      sub="Made by our design team. You can change it any time without losing anything."
      back={`/setup/link?e=${id}`}
    >
      <div className="designs">
        {sorted.map((t) => (
          <DesignCard
            key={t.id}
            template={t}
            content={content}
            palette={choice?.templateId === t.id ? choice.palette : t.palettes[0]!.id}
            selected={choice?.templateId === t.id}
            locked={isLocked(t, event.data!)}
            onSelect={() => setChoice({ templateId: t.id, palette: t.palettes[0]!.id })}
          />
        ))}
      </div>
      {current && locked && <PlusNotice name={current.name} onUseFree={useFreeDesign} />}
      {current && choice && (
        <div className="stack" style={{ gap: 8 }}>
          <p className="label">Colours</p>
          <PaletteDots
            template={current}
            value={choice.palette}
            onChange={(palette) => setChoice({ ...choice, palette })}
          />
        </div>
      )}
      <div className="setup-cta">
        <button
          type="button"
          className="btn btn-secondary btn-block"
          onClick={() => setPreviewing(true)}
          disabled={!choice}
        >
          <Icon name="eye" /> See it full size
        </button>
        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          onClick={finish}
          disabled={!choice || locked || save.isPending || publish.isPending}
        >
          {save.isPending || publish.isPending ? 'Making your page…' : 'Make my page live'}
        </button>
      </div>
      <Sheet open={previewing} onClose={() => setPreviewing(false)} title="Preview" wide>
        <Preview eventId={id} content={withChoice} />
      </Sheet>
    </Frame>
  )
}

/** 6. Your page is ready: confetti and the WhatsApp share. */
function ReadyStep() {
  const { id, event } = useSetupEvent()
  const navigate = useNavigate()
  const toast = useToast()
  if (!id) return <Navigate to="/setup" replace />
  if (!event.data) return <Loading />
  const { url, content } = event.data
  rememberEvent(id)
  return (
    <div className="setup">
      <Confetti />
      <main className="setup-main screen ready">
        <picture className="ready-logo">
          {/* The logo draws itself once; with reduced motion it is simply there. */}
          <source media="(prefers-reduced-motion: reduce)" srcSet={asset('brand/me-logo.svg')} />
          <img
            src={asset('brand/me-logo-toplight-draw-once.svg')}
            alt=""
            width="120"
            height="69"
            loading="lazy"
          />
        </picture>
        <div className="stack" style={{ gap: 8, textAlign: 'center' }}>
          <h1>Your page is ready</h1>
          <p className="muted">{names(content)}, share this link with your family and friends.</p>
        </div>
        <div className="link-card ready-link">
          <a href={url} target="_blank" rel="noreferrer" className="link-url">
            {url.replace(/^https?:\/\//, '').replace(/\/$/, '')}
          </a>
          <button
            type="button"
            className="btn btn-white btn-sm"
            onClick={() =>
              navigator.clipboard?.writeText(url).then(
                () => toast('Link copied'),
                () => toast('Copy didn’t work. Press and hold the link instead.', 'error'),
              )
            }
          >
            <Icon name="copy" /> Copy
          </button>
        </div>
        <a
          className="btn btn-whatsapp btn-lg btn-block"
          href={whatsappUrl(inviteMessage(content, url))}
          target="_blank"
          rel="noreferrer"
        >
          <Icon name="chat" /> Share on WhatsApp
        </a>
        <div className="row" style={{ width: '100%' }}>
          <a className="btn btn-secondary btn-block" href={url} target="_blank" rel="noreferrer">
            <Icon name="eye" /> See my page
          </a>
          <button
            type="button"
            className="btn btn-dark btn-block"
            onClick={() => navigate('/', { replace: true })}
          >
            Go to Home
          </button>
        </div>
        <section className="card ready-feedback" aria-label="Your feedback">
          <FeedbackForm source="ready" eventId={id} />
        </section>
      </main>
    </div>
  )
}

export default function Setup() {
  return (
    <Routes>
      <Route index element={<OccasionStep />} />
      <Route path="names" element={<NamesStep />} />
      <Route path="functions" element={<FunctionsStep />} />
      <Route path="link" element={<LinkStep />} />
      <Route path="design" element={<DesignStep />} />
      <Route path="ready" element={<ReadyStep />} />
      <Route path="*" element={<Navigate to="/setup" replace />} />
    </Routes>
  )
}
