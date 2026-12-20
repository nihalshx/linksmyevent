import { FREE_OPEN_DAYS, rupees } from '@linksmyevent/content'
import { errorMessage, ErrorState, Icon, Loading, Sheet, TextField } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { api, API_URL } from '../lib/api'
import {
  billingKey,
  useBilling,
  useBillingWorkspace,
  type BillingView,
  type PaidPlan,
  type Period,
  type Quote,
} from '../lib/billing'
import { dayWords, pay } from '../lib/pay'
import {
  busyWords,
  cardAction,
  cardsShown,
  creditLine,
  freeDaysUsed,
  priceNotReady,
  receiptAmount,
} from '../lib/plan-card'
import { useCurrentEventId, useEvent } from '../lib/queries'

/**
 * Plan and billing (board PlanBilling; plan 2026-12-03-payments, Tasks 5 and 6). The couple sees their plan,
 * picks Plus or Pro, pays in Razorpay's own window and finds their receipts. Every price comes from the
 * server. The screen is only there while payments are on; a helper sees the plan and no buttons.
 */
const PLANS: { id: PaidPlan; name: string; who: string; items: string[] }[] = [
  {
    id: 'plus',
    name: 'Plus',
    who: 'For most weddings',
    items: [
      '1 live page',
      'Every function, unlimited replies',
      'Every design, Premium too',
      'Your own domain and a password page',
      'No badge, 1 helper',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    who: 'For big families and many events',
    items: [
      '10 live pages',
      'Photo album after the day, for every function',
      'Guests find their own photos by face',
      'Everything in Plus',
      '5 helpers',
    ],
  },
]
const NAME = { free: 'Free', plus: 'Plus', pro: 'Pro' } as const
const backOn = (day: string) => `Auto-renew is on again. Your next payment is on ${dayWords(day)}.`

const isPlan = (v: string | null): v is PaidPlan => v === 'plus' || v === 'pro'

export default function Plan() {
  const billing = useBilling()
  const event = useEvent(useCurrentEventId().id)
  const workspace = useBillingWorkspace()
  const qc = useQueryClient()
  const [params] = useSearchParams()
  const picked = params.get('plan')
  const [period, setPeriod] = useState<Period>(params.get('period') === 'monthly' ? 'monthly' : 'yearly')
  const [codeOpen, setCodeOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState<PaidPlan | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [slow, setSlow] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [stopBusy, setStopBusy] = useState(false)
  const [stopError, setStopError] = useState<string | null>(null)
  const pickedCard = useRef<HTMLElement>(null)

  const data = billing.data
  const monthly = data?.monthly === true
  const shown: Period = monthly ? period : 'yearly'
  // A code is for yearly plans only.
  const usedCode = shown === 'yearly' ? code : ''
  // Admin can close Pro: then only Plus is offered (an account on Pro still sees its plan).
  const cards = data ? cardsShown(data) : []
  const plans = PLANS.filter((p) => cards.includes(p.id))
  const quotes = useQuery({
    queryKey: ['billing-quote', workspace ?? 'own', shown, usedCode, data?.plan, data?.endsOn, cards.join()],
    queryFn: () =>
      Promise.all(
        plans.map((p) =>
          api<Quote>('/v1/billing/quote', {
            method: 'POST',
            json: {
              item: p.id,
              period: shown,
              ...(usedCode ? { coupon: usedCode } : {}),
              ...(workspace ? { workspace } : {}),
            },
          }),
        ),
      ),
    enabled: data?.on === true && data.canPay,
  })

  // The payment went through but our answer was slow: look again every 5 seconds, for a minute.
  const planNow = data?.plan
  const receiptsNow = data?.invoices.length
  const renewsNow = data?.renewsOn
  const before = useRef<{ plan?: string; receipts?: number; renews?: string }>({})
  useEffect(() => {
    if (!slow) return
    let tries = 0
    const timer = setInterval(() => {
      tries += 1
      void qc.invalidateQueries({ queryKey: billingKey(workspace) })
      if (tries >= 12) clearInterval(timer)
    }, 5000)
    return () => clearInterval(timer)
  }, [slow, qc, workspace])
  useEffect(() => {
    if (!slow || !planNow) return
    if (planNow !== before.current.plan || receiptsNow !== before.current.receipts) {
      setSlow(false)
      setDone(`You’re on ${NAME[planNow]}. Thank you.`)
      void qc.invalidateQueries()
    } else if (renewsNow && renewsNow !== before.current.renews) {
      // A monthly plan picked again: nothing was paid today, auto-renew is simply on again.
      setSlow(false)
      setDone(backOn(renewsNow))
    }
  }, [slow, planNow, receiptsNow, renewsNow, qc])

  // Came from "Choose Pro" on the website or a lock in the account: bring that plan into view.
  useEffect(() => {
    if (data?.on && isPlan(picked)) pickedCard.current?.scrollIntoView({ block: 'center' })
  }, [data?.on, picked])

  const free = data?.plan === 'free' ? (event.data?.free ?? null) : null

  if (billing.isLoading) return <Loading />
  if (billing.error || !data) return <ErrorState error={billing.error} retry={() => void billing.refetch()} />
  // Payments are not open: this screen is not there, as before.
  if (!data.on) return <Navigate to="/more" replace />

  const autoRenews = Boolean(data.renewsOn)
  const end = data.renewsOn ?? data.endsOn

  async function choose(plan: PaidPlan) {
    setBusy(plan)
    setError(null)
    setDone(null)
    before.current = { plan: data!.plan, receipts: data!.invoices.length, renews: data!.renewsOn }
    try {
      const answer = await pay({
        item: plan,
        period: shown,
        ...(usedCode ? { coupon: usedCode } : {}),
        ...(workspace ? { workspace } : {}),
      })
      if (answer.result === 'paid') {
        setDone(answer.renewsOn ? backOn(answer.renewsOn) : `You’re on ${NAME[answer.plan]}. Thank you.`)
        await qc.invalidateQueries()
      } else if (answer.result === 'slow') setSlow(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  function applyCode(e: FormEvent) {
    e.preventDefault()
    setCode(typed.trim().toUpperCase())
  }

  async function stop() {
    setStopBusy(true)
    setStopError(null)
    try {
      await api('/v1/billing/cancel', { method: 'POST', json: workspace ? { workspace } : {} })
      await qc.invalidateQueries({ queryKey: billingKey(workspace) })
      setStopping(false)
    } catch (err) {
      setStopError(errorMessage(err))
    } finally {
      setStopBusy(false)
    }
  }

  const couponError = usedCode ? quotes.data?.find((q) => q.couponError)?.couponError?.message : undefined
  const codeWorks = Boolean(usedCode) && quotes.data?.some((q) => q.from === 'coupon')

  return (
    <div className="screen settings-screen plan-screen">
      <Link className="link-btn back-link" to="/more">
        More
      </Link>
      <h1>Plan and billing</h1>

      {done && (
        <p className="plan-done" role="status">
          {done}
        </p>
      )}
      {slow && (
        <p className="plan-done plan-wait" role="status">
          Your payment went through. Your plan will show here in a minute.
        </p>
      )}

      <section
        className="card plan-now"
        aria-labelledby="plan-now-h"
        data-free={data.plan === 'free' && !data.memory ? '' : undefined}
      >
        <h2 id="plan-now-h" className="plan-label">
          Your plan
        </h2>
        <p className="plan-name">
          <strong>{NAME[data.plan]}</strong>
          {data.plan !== 'free' && data.status === 'past_due' ? (
            <span className="pill pill-waiting">Payment needed</span>
          ) : data.plan !== 'free' ? (
            <span className="pill pill-coming">Active</span>
          ) : free ? (
            <span className="pill plan-days">
              {free.paused
                ? 'Paused for guests'
                : `${free.daysLeft} ${free.daysLeft === 1 ? 'day' : 'days'} left`}
            </span>
          ) : null}
        </p>
        {free && (
          <div
            className="progress plan-bar"
            role="img"
            aria-label={`${FREE_OPEN_DAYS - Math.max(0, free.daysLeft)} of ${FREE_OPEN_DAYS} days used`}
          >
            <i style={{ width: `${free.paused ? 100 : freeDaysUsed(free.daysLeft, FREE_OPEN_DAYS)}%` }} />
          </div>
        )}
        <p className="muted">
          <YourPlanLine data={data} />
        </p>
        {free && (
          <p className="small plan-free-until">
            {free.paused
              ? `Guests see that your page is paused since ${dayWords(free.until)}. Nothing is deleted. A plan opens it again.`
              : `Guests can open your page until ${dayWords(free.until)}. After that it is paused, not deleted. A plan opens it again.`}
          </p>
        )}
        {data.status === 'past_due' && data.graceUntil && (
          <p className="plan-warn" role="status">
            We could not take this month’s payment. Razorpay will try again. Your plan stays until{' '}
            {dayWords(data.graceUntil)}.
          </p>
        )}
        {data.canPay && autoRenews && (
          <button type="button" className="btn btn-secondary plan-stop" onClick={() => setStopping(true)}>
            Stop auto-renew
          </button>
        )}
      </section>

      {data.memory && (
        <section className="card plan-memory" aria-labelledby="plan-memory-h">
          <h2 id="plan-memory-h">What happens now</h2>
          <ul>
            <li>Your page stays online for your guests, as a memory.</li>
            <li>Nothing is lost: your photos, guests and replies are kept.</li>
            <li>Choose a plan again and everything opens up as it was.</li>
          </ul>
        </section>
      )}

      {data.canPay ? (
        <section className="plan-choose" aria-labelledby="plan-choose-h">
          <h2 id="plan-choose-h">Choose a plan</h2>
          {data.offer && shown === 'yearly' && (
            <p className="plan-offer">
              {data.offer.name}: until {dayWords(data.offer.endsAt)}.
            </p>
          )}
          {monthly && (
            <fieldset className="plan-period">
              <legend className="sr-only">Pay every month or every year</legend>
              {(['yearly', 'monthly'] as const).map((p) => (
                <label key={p}>
                  <input
                    type="radio"
                    name="plan-period"
                    value={p}
                    checked={shown === p}
                    onChange={() => setPeriod(p)}
                  />
                  <span>{p === 'yearly' ? 'Yearly' : 'Monthly'}</span>
                </label>
              ))}
            </fieldset>
          )}
          <div className="plan-cards">
            {plans.map((p, i) => {
              const quote = quotes.data?.[i]
              const list = data.prices[p.id][shown]
              const payPaise = quote?.payPaise ?? (shown === 'yearly' ? data.prices[p.id].yearlyNow : list)
              const mine = data.plan === p.id
              const action = cardAction(data, p.id, shown, quote?.creditPaise ?? 0, new Date())
              const credit = quote ? creditLine(quote) : null
              return (
                <article
                  key={p.id}
                  ref={picked === p.id ? pickedCard : undefined}
                  className={picked === p.id || mine ? 'card plan-card plan-card-on' : 'card plan-card'}
                  data-plan={p.id}
                >
                  <div className="plan-card-top">
                    <h3>{p.name}</h3>
                    <p className="pill plan-who">{p.who}</p>
                  </div>
                  <p className="plan-price">
                    {payPaise < list && <s>{rupees(list)}</s>}
                    {payPaise === 0 ? (
                      <strong>Nothing to pay</strong>
                    ) : (
                      <>
                        <strong>{rupees(payPaise)}</strong>
                        <span className="muted">{shown === 'yearly' ? 'for one year' : 'every month'}</span>
                      </>
                    )}
                  </p>
                  {credit && <p className="small plan-credit">{credit}</p>}
                  <ul className="plan-items">
                    {p.items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                  {(action.kind === 'pay' || action.kind === 'yearly') && action.note && (
                    <p className="small plan-note">{action.note}</p>
                  )}
                  {action.kind === 'pay' ? (
                    <button
                      type="button"
                      className={`btn ${p.id === 'pro' ? 'btn-dark' : 'btn-primary'} btn-lg btn-block`}
                      disabled={busy !== null || priceNotReady(data, p.id, shown, Boolean(quote))}
                      onClick={() => void choose(p.id)}
                    >
                      {busy === p.id ? busyWords(p.id, payPaise) : action.label}
                    </button>
                  ) : action.kind === 'yearly' ? (
                    <button
                      type="button"
                      className="btn btn-secondary btn-lg btn-block"
                      onClick={() => setPeriod('yearly')}
                    >
                      Show yearly
                    </button>
                  ) : action.kind === 'mine' ? (
                    <p className="plan-mine">Your plan</p>
                  ) : (
                    <p className="plan-mine">Included in your Pro plan</p>
                  )}
                </article>
              )
            })}
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <p className="small muted plan-once">
            {shown === 'monthly'
              ? 'Monthly plans renew by themselves each month. You can stop auto-renew any time, here.'
              : 'A yearly plan is paid once. It does not renew by itself; we email you before it ends.'}
          </p>

          {shown === 'yearly' &&
            (codeOpen ? (
              <form className="plan-code" onSubmit={applyCode} noValidate>
                <TextField
                  label="Your code"
                  autoComplete="off"
                  autoCapitalize="characters"
                  maxLength={40}
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  error={couponError}
                />
                <button type="submit" className="btn btn-secondary" disabled={!typed.trim()}>
                  Use this code
                </button>
                {codeWorks && (
                  <p className="small" role="status">
                    {usedCode} is in. The prices above show it.
                  </p>
                )}
              </form>
            ) : (
              <button
                type="button"
                className="card list-row plan-code-open"
                onClick={() => setCodeOpen(true)}
              >
                <span className="more-icon" style={{ background: '#FCE6CC' }} aria-hidden="true">
                  <Icon name="star" size={20} />
                </span>
                <span className="grow">
                  <strong>Have a code?</strong>
                  <span className="xs muted">Add it before you pay</span>
                </span>
                <Icon name="right" size={18} />
              </button>
            ))}
        </section>
      ) : (
        <p className="muted">Only the owner of this account can change the plan or pay.</p>
      )}

      {data.invoices.length > 0 && (
        <section className="card plan-receipts" aria-labelledby="plan-receipts-h">
          <h2 id="plan-receipts-h">Receipts</h2>
          <ul>
            {data.invoices.map((r) => (
              <li key={r.id}>
                <span className="plan-receipt-what">
                  <strong>{r.line}</strong>
                  <span className="small muted">
                    {dayWords(r.date)}, {r.number}
                  </span>
                </span>
                <span className="plan-receipt-amount">
                  {receiptAmount(r.amountPaise)}
                  {r.refunded && <span className="pill pill-not_coming">Refunded</span>}
                </span>
                <a
                  className="btn btn-secondary btn-sm"
                  href={`${API_URL}/v1/billing/invoices/${r.id}`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open receipt ${r.number}`}
                >
                  Open
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="small muted">
        Payments are handled by Razorpay. We never see your card or UPI details.
        <br />
        Questions about a payment? Write to <a href="mailto:hello@linksmyevent.com">hello@linksmyevent.com</a>
        .
      </p>

      <Sheet open={stopping} title="Stop auto-renew?" onClose={() => setStopping(false)}>
        <div className="stack">
          <p>
            Your plan stays until {end ? dayWords(end) : 'the end of this month'}. After that your page stays
            as a memory.
          </p>
          {stopError && (
            <p className="error" role="alert">
              {stopError}
            </p>
          )}
          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            disabled={stopBusy}
            onClick={() => void stop()}
          >
            {stopBusy ? 'Stopping…' : 'Stop auto-renew'}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-lg btn-block"
            onClick={() => setStopping(false)}
          >
            Keep it on
          </button>
        </div>
      </Sheet>
    </div>
  )
}

function YourPlanLine({ data }: { data: BillingView }) {
  if (data.memory) return <>Your plan ended. Your page stays as a memory.</>
  if (data.plan === 'free') return <>Free. One live page, 2 functions and 50 replies.</>
  if (data.renewsOn) return <>Renews on {dayWords(data.renewsOn)}.</>
  if (data.endsOn) return <>Ends on {dayWords(data.endsOn)}.</>
  return <>Active.</>
}
