import {
  BUILD_DAYS,
  rupees,
  BuildChangeSchema,
  BuildRequestSchema,
  friendlyIssues,
  OCCASION_LABELS,
  OPEN_OCCASIONS,
  type BuildChange,
  type BuildRequest,
  type BuildStatus,
  type Occasion,
} from '@linksmyevent/content'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { errorMessage, ErrorState, Icon, Loading, TextArea, TextField } from '@linksmyevent/ui'
import { api } from '../lib/api'
import { useBilling } from '../lib/billing'
import { pay } from '../lib/pay'
import { ownPageOf, rememberEvent, useCurrentEventId, useEvents, useMe, useTemplates } from '../lib/queries'

/**
 * Built for you (build roadmap Part 8d; boards BuiltForYou, BuiltForYouPhone): the couple sends their details and
 * our own team makes the page in their account. While payments are on (plan 2026-12-03-payments, Task 5) the
 * couple pays right after sending, and our team starts once it is paid; with payments off the button only
 * sends, as before.
 */
interface Build {
  id: string
  eventId: string
  status: BuildStatus
  details: BuildRequest
  changes: BuildChange[]
  /** Paid for (only asked while payments are on). */
  paid: boolean
  createdAt: string
}

const STEPS = [
  ['Send your details', 'Names, functions with dates and places, and your photos.'],
  ['We build it', `Usually within ${BUILD_DAYS} days. We email you when it is ready to check.`],
  ['You check it', 'Ask for changes until it is right, then share your link.'],
] as const

const useBuilds = () =>
  useQuery({
    queryKey: ['builds'],
    queryFn: async () => (await api<{ builds: Build[] }>('/v1/builds')).builds,
  })

export default function BuiltForYou() {
  const builds = useBuilds()
  const billing = useBilling()
  if (builds.isLoading || billing.isLoading) return <Loading />
  if (builds.error || !builds.data) return <ErrorState error={builds.error} retry={() => builds.refetch()} />
  const open = builds.data.find((b) => b.status !== 'done')
  // Only the owner pays; with payments off nobody is asked.
  const needsPay = (b: Build) => billing.data?.canPay === true && !b.paid && b.status === 'new'
  const latest = open ?? builds.data[0]
  return (
    <div className="screen settings-screen built">
      <header className="stack" style={{ gap: 6 }}>
        <h1>Built for you: our team makes your page</h1>
        <p className="muted">
          Busy with the celebration? Send us your details and photos. We set up every function, you check it
          and ask for changes, then you share your link.
        </p>
      </header>
      {latest ? needsPay(latest) ? <PayStep build={latest} /> : <Sent build={latest} /> : <Ask />}
    </div>
  )
}

function Steps() {
  return (
    <ol className="built-steps">
      {STEPS.map(([title, text]) => (
        <li key={title}>
          <strong>{title}</strong>
          <span className="small muted">{text}</span>
        </li>
      ))}
    </ol>
  )
}

function Ask() {
  const me = useMe()
  const templates = useTemplates()
  const qc = useQueryClient()
  const [occasion, setOccasion] = useState<Occasion>('wedding')
  const [primary, setPrimary] = useState('')
  const [secondary, setSecondary] = useState('')
  const [date, setDate] = useState('')
  const [functions, setFunctions] = useState('')
  const [about, setAbout] = useState('')
  const [design, setDesign] = useState('choose')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const email = me.data?.user.email
  // The page they have: the open one when it is theirs (an older account may have several).
  const events = useEvents()
  const { id } = useCurrentEventId()
  const page = ownPageOf(events.data, id)
  const billing = useBilling()
  // Payments on: sending is followed by paying (the next screen opens the payment window).
  const price = billing.data?.canPay ? rupees(billing.data.prices.build.now) : ''
  const designs = (templates.data ?? []).filter((t) => t.occasions.includes(occasion))

  async function send(e: FormEvent) {
    e.preventDefault()
    const parsed = BuildRequestSchema.safeParse({
      occasion,
      primary,
      secondary: secondary || undefined,
      date,
      functions,
      about: about || undefined,
      design: designs.some((d) => d.id === design) ? design : 'choose',
    })
    if (!parsed.success) {
      const found: Record<string, string> = {}
      for (const issue of friendlyIssues(parsed.error)) found[issue.path] ??= issue.message
      return setErrors(found)
    }
    setBusy(true)
    setErrors({})
    try {
      const { build } = await api<{ build: Build }>('/v1/builds', {
        method: 'POST',
        json: { ...parsed.data, ...(page ? { eventId: page.id } : {}) },
      })
      // The page is theirs already: switch to it, so "Add your photos" lands on the right one.
      rememberEvent(build.eventId)
      await qc.invalidateQueries()
    } catch (err) {
      setErrors({ form: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Steps />
      <p className="small muted built-trust">
        Made by our own team, never an outside company. Only the person building your page can open it, and
        every change is recorded.
      </p>
      <form className="card built-form" onSubmit={send} noValidate>
        <div className="stack" style={{ gap: 4 }}>
          <h2>Send us your details</h2>
          {email && (
            <p className="small muted">
              Signed in as {email}.{' '}
              {page ? `Our team will work on ${page.title}.` : 'We build the page in your account.'}
            </p>
          )}
        </div>
        <fieldset className="stack-sm help-topics">
          <legend>The occasion</legend>
          <div className="chips">
            {OPEN_OCCASIONS.map((o) => (
              <button
                key={o}
                type="button"
                className="chip"
                aria-pressed={occasion === o}
                onClick={() => setOccasion(o)}
              >
                {OCCASION_LABELS[o]}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="built-names">
          <TextField
            label="Your name"
            maxLength={80}
            autoComplete="off"
            value={primary}
            onChange={(e) => setPrimary(e.target.value)}
            error={errors.primary}
          />
          <TextField
            label="Your partner’s name"
            hint="Leave empty if the page is for one person."
            maxLength={80}
            autoComplete="off"
            value={secondary}
            onChange={(e) => setSecondary(e.target.value)}
            error={errors.secondary}
          />
        </div>
        <TextField
          label="The main date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          error={errors.date}
        />
        <TextArea
          label="Functions, with dates, times and places"
          hint="One on each line. For example: Haldi, 12 Feb, 10 am, at home in Kochi."
          rows={6}
          maxLength={2000}
          value={functions}
          onChange={(e) => setFunctions(e.target.value)}
          error={errors.functions}
        />
        <TextArea
          label="A few lines about you (optional)"
          rows={4}
          maxLength={1000}
          value={about}
          onChange={(e) => setAbout(e.target.value)}
          error={errors.about}
        />
        <fieldset className="stack-sm help-topics">
          <legend>Design</legend>
          <div className="chips">
            <button
              type="button"
              className="chip"
              aria-pressed={design === 'choose' || !designs.some((d) => d.id === design)}
              onClick={() => setDesign('choose')}
            >
              Choose for us
            </button>
            {designs.map((d) => (
              <button
                key={d.id}
                type="button"
                className="chip"
                aria-pressed={design === d.id}
                onClick={() => setDesign(d.id)}
              >
                {d.name}
              </button>
            ))}
          </div>
        </fieldset>
        <p className="small muted">
          You add your photos on the next screen, as many as your design has room for.
        </p>
        {errors.form && (
          <p className="error" role="alert">
            {errors.form}
          </p>
        )}
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
          {busy ? 'Sending…' : price ? `Pay ${price} and send to our team` : 'Send to our team'}
        </button>
      </form>
    </>
  )
}

/** Payments on: the details are with us, and our team starts once this is paid. */
function PayStep({ build }: { build: Build }) {
  const billing = useBilling()
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [slow, setSlow] = useState(false)
  const price = billing.data ? rupees(billing.data.prices.build.now) : ''

  // Paid, but our answer was slow: look again every 5 seconds, for a minute.
  useEffect(() => {
    if (!slow) return
    let tries = 0
    const timer = setInterval(() => {
      tries += 1
      void qc.invalidateQueries({ queryKey: ['builds'] })
      if (tries >= 12) clearInterval(timer)
    }, 5000)
    return () => clearInterval(timer)
  }, [slow, qc])

  async function payNow() {
    setBusy(true)
    setError(null)
    try {
      const answer = await pay({ item: 'build', buildRequestId: build.id })
      if (answer.result === 'paid') await qc.invalidateQueries()
      else if (answer.result === 'slow') setSlow(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card built-sent built-pay" data-build-status="unpaid">
      <h2>One step left: pay and we start</h2>
      <p className="muted">
        We have your details. Our team starts as soon as this is paid. Payments are handled by Razorpay; we
        never see your card or UPI details.
      </p>
      {slow ? (
        <p role="status">Your payment went through. This will show here in a minute.</p>
      ) : (
        <button type="button" className="btn btn-primary btn-lg btn-block" disabled={busy} onClick={payNow}>
          {busy ? 'Opening the payment window…' : `Pay ${price} and send to our team`}
        </button>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}

const STATUS_LINE: Record<BuildStatus, (email: string) => string> = {
  new: (email) => `Our team starts within a day and emails ${email} when your page is ready to check.`,
  building: (email) => `Our team is making your page now. We email ${email} when it is ready to check.`,
  with_couple: () =>
    'Your page is ready to check. Look at it in My page. Tell us what to change, or make it live when it is right.',
  done: () => 'Your page is finished. It is yours to change and share.',
}

function Sent({ build }: { build: Build }) {
  const me = useMe()
  const qc = useQueryClient()
  const [asking, setAsking] = useState(false)
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [told, setTold] = useState(false)
  const email = me.data?.user.email ?? 'you'

  async function send(e: FormEvent) {
    e.preventDefault()
    const parsed = BuildChangeSchema.safeParse({ text })
    if (!parsed.success) return setError(friendlyIssues(parsed.error)[0]?.message ?? 'Please check this.')
    setBusy(true)
    setError(null)
    try {
      await api(`/v1/builds/${build.id}/changes`, { method: 'POST', json: parsed.data })
      await qc.invalidateQueries({ queryKey: ['builds'] })
      setText('')
      setAsking(false)
      setTold(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card built-sent" data-build-status={build.status} role="status">
      <span className="help-sent-icon" aria-hidden="true">
        <Icon name="check" size={26} />
      </span>
      <h2>
        {build.status === 'with_couple'
          ? 'Your page is ready to check'
          : build.status === 'done'
            ? 'Your page is finished'
            : 'Thank you. We have your details.'}
      </h2>
      <p className="muted">{STATUS_LINE[build.status](email)}</p>
      {told && (
        <p className="small" role="status">
          We have your note. Our team will make the changes and email you.
        </p>
      )}
      <div className="built-actions">
        {build.status === 'with_couple' || build.status === 'done' ? (
          <Link className="btn btn-primary btn-lg" to="/page" onClick={() => rememberEvent(build.eventId)}>
            Look at my page
          </Link>
        ) : (
          <Link className="btn btn-primary btn-lg" to="/photos" onClick={() => rememberEvent(build.eventId)}>
            Add your photos
          </Link>
        )}
        {build.status !== 'done' && !asking && (
          <button type="button" className="btn btn-secondary btn-lg" onClick={() => setAsking(true)}>
            {build.status === 'with_couple' ? 'Ask for changes' : 'Change what we sent'}
          </button>
        )}
      </div>
      {asking && (
        <form className="stack" onSubmit={send} noValidate>
          <TextArea
            label="What should we change?"
            rows={5}
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            error={error}
          />
          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
            {busy ? 'Sending…' : 'Send to our team'}
          </button>
        </form>
      )}
      {build.changes.length > 0 && (
        <div className="stack-sm">
          <h3>What you asked us to change</h3>
          <ul className="built-changes">
            {build.changes.map((c) => (
              <li key={c.at}>{c.text}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
