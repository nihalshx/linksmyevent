import { rupees } from '@linksmyevent/content'
import { Empty, errorMessage, ErrorState, Loading, TextField, useToast } from '@linksmyevent/ui'
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useOutletContext } from 'react-router'
import { Locked, Pill, SearchBox, Sum, useSearch } from '../components/bits'
import { Confirm } from '../components/Confirm'
import { api } from '../lib/api'
import { monthChange, wholeRupees } from '../lib/money'
import type { Me } from '../lib/types'
import { paymentNote, plural, refundWords } from '../lib/words'

/**
 * Payments (build roadmap Part 9; plan 2026-12-03-payments, Task 8; board AdminPayments). Finance and super
 * admins refund a payment and give a plan; support reads the list with emails half hidden. Nothing about
 * how someone paid is ever shown: Razorpay keeps that.
 */
type Filter = '' | 'paid' | 'refunded' | 'created' | 'failed' | 'needs_look'
interface PaymentRow {
  id: string
  date: string
  email: string | null
  what: string
  amountPaise: number
  /** The price before anything was taken off. */
  listPaise: number
  /** Unused days of the old plan taken off: this payment was an upgrade. */
  creditPaise: number
  status: 'created' | 'paid' | 'failed' | 'refunded'
  invoiceNumber: string | null
  needsLook: boolean
  workspaceId: string | null
  /** The plan it took over, still with days left: a refund puts the account back on it. */
  backTo: { plan: 'plus' | 'pro'; until: string } | null
}
interface Account {
  workspaceId: string
  email: string
  plan: string
  period: string | null
  endsOn: string | null
}

const FILTERS: [Filter, string][] = [
  ['', 'All'],
  ['paid', 'Paid'],
  ['needs_look', 'Needs a look'],
  ['refunded', 'Refunded'],
  ['created', 'Not paid yet'],
  ['failed', 'Given up'],
]
const STATUS: Record<PaymentRow['status'], { label: string; tone: string }> = {
  paid: { label: 'Paid', tone: 'live' },
  refunded: { label: 'Refunded', tone: 'danger' },
  created: { label: 'Not paid yet', tone: 'warn' },
  failed: { label: 'Given up', tone: 'draft' },
}
const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const PLAN_NAMES: Record<string, string> = { free: 'Free', plus: 'Plus', pro: 'Pro' }

export default function Payments() {
  const me = useOutletContext<Me>()
  const qc = useQueryClient()
  const toast = useToast()
  const [text, q, setText] = useSearch()
  const [status, setStatus] = useState<Filter>('')
  const [refunding, setRefunding] = useState<PaymentRow | null>(null)
  const { data, error, refetch, isPending, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: ['admin', 'payments', status, q],
      queryFn: ({ pageParam }) =>
        api<{ payments: PaymentRow[]; more: boolean }>(
          `/v1/admin/payments?${new URLSearchParams({ ...(status ? { status } : {}), ...(q ? { q } : {}), page: String(pageParam) })}`,
        ),
      initialPageParam: 0,
      getNextPageParam: (last, _all, page) => (last.more ? page + 1 : undefined),
      enabled: me.can['payments.read'],
    })
  const payments = data?.pages.flatMap((p) => p.payments) ?? []
  // This month in four numbers (the new look, 15 Dec 2026).
  const summary = useQuery({
    queryKey: ['admin', 'payments', 'summary'],
    queryFn: () =>
      api<{
        monthPaise: number
        lastMonthPaise: number
        refundedPaise: number
        refunds: number
        failed: number
        needsLook: number
      }>('/v1/admin/payments/summary'),
    enabled: me.can['payments.read'],
  })

  if (!me.can['payments.read']) return <Locked>Payments are for finance, support and the super admin.</Locked>
  const canRefund = me.can['payments.refund']

  return (
    <div className="screen stack-lg">
      <header className="page-head">
        <div>
          <h1>Payments</h1>
          <p className="muted">
            Every payment for a plan or Built for you, newest first. How someone paid is kept by Razorpay,
            never here.
          </p>
        </div>
      </header>
      {summary.data && (
        <section className="sum-row" aria-label="This month">
          <Sum
            label="Money this month"
            value={wholeRupees(summary.data.monthPaise)}
            sub={
              monthChange(summary.data.monthPaise, summary.data.lastMonthPaise)?.words ??
              'Paid, not paid back'
            }
            tone="money"
          />
          <Sum
            label="Paid back"
            value={wholeRupees(summary.data.refundedPaise)}
            sub={`${plural(summary.data.refunds, 'refund')} of this month’s payments`}
          />
          <Sum
            label="Did not go through"
            value={String(summary.data.failed)}
            sub="This month. The couple can try again."
          />
          <Sum
            label="Needs a look"
            value={String(summary.data.needsLook)}
            sub={summary.data.needsLook ? 'Paid, but the plan did not start' : 'Nothing waits'}
            tone={summary.data.needsLook ? 'warn' : undefined}
          />
        </section>
      )}
      <div className="toolbar">
        <SearchBox value={text} onChange={setText} label="Search by email or receipt number" />
        <div className="filter-chips" role="group" aria-label="Show">
          {FILTERS.map(([f, label]) => (
            <button
              key={f || 'all'}
              type="button"
              className="chip chip-sm"
              aria-pressed={status === f}
              onClick={() => setStatus(f)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {isPending ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} retry={refetch} />
      ) : payments.length === 0 ? (
        <Empty icon="search" title={q || status ? 'No payments match' : 'No payments yet'} />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <caption className="sr-only">Payments, newest first</caption>
            <thead>
              <tr>
                <th scope="col">Who and what</th>
                <th scope="col">Date</th>
                <th scope="col">Amount</th>
                <th scope="col">Status</th>
                <th scope="col">Receipt</th>
                {canRefund && (
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td>
                    <span className="cell-main">
                      <strong>{p.email ?? 'Account deleted'}</strong>
                      <span className="muted small">{p.what}</span>
                    </span>
                  </td>
                  <td data-label="Date">{day(p.date)}</td>
                  <td data-label="Amount">
                    <span className="cell-main">
                      {rupees(p.amountPaise)}
                      {paymentNote(p) && <span className="muted small">{paymentNote(p)}</span>}
                    </span>
                  </td>
                  <td data-label="Status">
                    {p.needsLook ? (
                      <Pill tone="danger">Needs a look</Pill>
                    ) : (
                      <Pill tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Pill>
                    )}
                  </td>
                  <td data-label="Receipt">{p.invoiceNumber ?? <span className="muted">None</span>}</td>
                  {canRefund && (
                    <td className="actions">
                      {p.status === 'paid' && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => setRefunding(p)}
                        >
                          {refundWords(p).button}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {hasNextPage && (
            <button
              type="button"
              className="btn btn-secondary table-more"
              disabled={isFetchingNextPage}
              onClick={() => void fetchNextPage()}
            >
              {isFetchingNextPage ? 'Loading…' : 'Show older payments'}
            </button>
          )}
        </div>
      )}
      <p className="muted small">
        “Needs a look”: Razorpay took money that does not match what we asked for, or a plan we had already
        replaced was charged. Nothing was started. Check it in the Razorpay dashboard and refund it there if
        it should not have been taken.
      </p>

      {me.can['payments.extend'] && <GivePlan />}

      <Confirm
        open={refunding !== null}
        title={refunding ? refundWords(refunding).title : ''}
        action={refunding ? refundWords(refunding).action : ''}
        reason={{
          hint: 'Saved in the audit log with your name. The couple does not see it.',
          placeholder: refunding ? refundWords(refunding).example : undefined,
        }}
        onConfirm={async (reason) => {
          await api(`/v1/admin/payments/${refunding!.id}/refund`, { method: 'POST', json: { reason } })
          toast(refundWords(refunding!).done)
          await qc.invalidateQueries({ queryKey: ['admin', 'payments'] })
        }}
        onClose={() => setRefunding(null)}
      >
        <p>
          {refunding?.what} for {refunding?.email ?? 'a deleted account'}.{' '}
          {refunding?.amountPaise === 0
            ? 'Nothing was paid: the days they had not used of their old plan covered it, so no money moves.'
            : 'The full amount goes back the way it was paid, through Razorpay.'}{' '}
          {refunding?.backTo
            ? `If this payment bought the plan they have now, it ends at once and they go back to the plan they had before: ${PLAN_NAMES[refunding.backTo.plan]} until ${day(refunding.backTo.until)}.`
            : 'If this payment bought the plan they have now, the plan ends at once and their page stays as a memory.'}
        </p>
      </Confirm>
    </div>
  )
}

/** Give Plus or Pro to an account until a day, with no payment (a thank-you, or to put something right). */
function GivePlan() {
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [account, setAccount] = useState<Account | null>(null)
  const [plan, setPlan] = useState<'plus' | 'pro'>('plus')
  const [until, setUntil] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function find(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setAccount(null)
    try {
      setAccount(await api<Account>(`/v1/admin/billing/account?email=${encodeURIComponent(email.trim())}`))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function give(e: FormEvent) {
    e.preventDefault()
    if (!account) return
    if (!until) return setError('Choose the day the plan runs until.')
    if (!reason.trim()) return setError('Write why. It goes in the audit log.')
    setBusy(true)
    setError(null)
    try {
      await api(`/v1/admin/workspaces/${account.workspaceId}/plan`, {
        method: 'POST',
        json: { plan, until, reason: reason.trim() },
      })
      toast(`${account.email} has ${PLAN_NAMES[plan]} until ${day(until)}`)
      setAccount(null)
      setEmail('')
      setUntil('')
      setReason('')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card stack give-plan" aria-labelledby="give-plan-h">
      <div>
        <h2 id="give-plan-h">Give a plan</h2>
        <p className="muted">
          Plus or Pro for an account until a day you choose, with no payment. It ends by itself on that day.
        </p>
      </div>
      <form className="row row-wrap give-plan-find" onSubmit={find} noValidate>
        <TextField
          label="The account’s email"
          type="email"
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button type="submit" className="btn btn-secondary" disabled={busy || !email.trim()}>
          Find the account
        </button>
      </form>
      {account && (
        <form className="stack" onSubmit={give} noValidate>
          <p>
            <strong>{account.email}</strong> is on {PLAN_NAMES[account.plan] ?? account.plan}
            {account.endsOn ? ` until ${day(account.endsOn)}` : ''}
            {account.period === 'monthly' ? ' (pays monthly)' : ''}.
          </p>
          <fieldset className="choices">
            <legend className="label">Plan</legend>
            {(['plus', 'pro'] as const).map((p) => (
              <label key={p} className="choice-row">
                <input type="radio" name="give-plan" checked={plan === p} onChange={() => setPlan(p)} />
                <span>{PLAN_NAMES[p]}</span>
              </label>
            ))}
          </fieldset>
          <TextField
            label="Until (the end of this day, India time)"
            type="date"
            value={until}
            onChange={(e) => setUntil(e.target.value)}
          />
          <label className="field">
            <span>Why?</span>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
            <span className="hint">Saved in the audit log with your name.</span>
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'One moment…' : `Give ${PLAN_NAMES[plan]}`}
          </button>
        </form>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
