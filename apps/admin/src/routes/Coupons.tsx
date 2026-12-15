import {
  bestDiscount,
  BUILD_PRICE_PAISE,
  COUPON_ITEMS,
  PLAN_PRICES,
  rupees,
  type CouponItem,
} from '@linksmyevent/content'
import { Empty, errorMessage, ErrorState, Loading, TextField, useToast } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useOutletContext } from 'react-router'
import { Locked, Pill, Sum } from '../components/bits'
import { couponSummary } from '../lib/summaries'
import { Confirm } from '../components/Confirm'
import { api } from '../lib/api'
import type { Me } from '../lib/types'

/**
 * Coupons (build roadmap Part 9; plan 2026-12-03-payments, Task 8; board AdminCoupons): codes our team makes
 * for a percentage or an amount off a yearly plan or Built for you. One account uses a code once. The server
 * works out every price; the line under the form uses the same sum, so it says what a couple will see.
 */
interface Coupon {
  id: string
  code: string
  pct: number | null
  offPaise: number | null
  plans: CouponItem[]
  startsAt: string
  endsAt: string
  endedAt: string | null
  maxUses: number | null
  used: number
}
interface Draft {
  id: string | null
  code: string
  kind: 'pct' | 'amount'
  pct: string
  rupeesOff: string
  plans: CouponItem[]
  startsAt: string
  endsAt: string
  maxUses: string
}

const IST = 5.5 * 3_600_000
/** A UTC ISO time as the value of a datetime-local box, in India time. */
const toIst = (iso: string) => new Date(Date.parse(iso) + IST).toISOString().slice(0, 16)
const fromIst = (local: string) => new Date(Date.parse(`${local}:00+05:30`)).toISOString()
const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

const ITEM: Record<CouponItem, { label: string; name: string; listPaise: number }> = {
  plus: { label: 'Plus, yearly', name: 'Plus yearly', listPaise: PLAN_PRICES.plus.yearly },
  pro: { label: 'Pro, yearly', name: 'Pro yearly', listPaise: PLAN_PRICES.pro.yearly },
  build: { label: 'Built for you', name: 'Built for you', listPaise: BUILD_PRICE_PAISE },
}

function blank(): Draft {
  const start = new Date(Math.floor(Date.now() / 60_000) * 60_000)
  return {
    id: null,
    code: '',
    kind: 'pct',
    pct: '',
    rupeesOff: '',
    plans: ['plus', 'pro'],
    startsAt: start.toISOString(),
    endsAt: new Date(start.getTime() + 30 * 86_400_000).toISOString(),
    maxUses: '',
  }
}
const edit = (c: Coupon): Draft => ({
  id: c.id,
  code: c.code,
  kind: c.pct === null ? 'amount' : 'pct',
  pct: c.pct === null ? '' : String(c.pct),
  rupeesOff: c.offPaise === null ? '' : String(c.offPaise / 100),
  plans: c.plans,
  startsAt: c.startsAt,
  endsAt: c.endsAt,
  maxUses: c.maxUses === null ? '' : String(c.maxUses),
})
const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : null)
/** What the form holds, as the server takes it. */
const body = (d: Draft) => ({
  code: d.code.trim().toUpperCase(),
  pct: d.kind === 'pct' ? whole(d.pct) : null,
  offPaise: d.kind === 'amount' && whole(d.rupeesOff) !== null ? whole(d.rupeesOff)! * 100 : null,
  plans: d.plans,
  startsAt: d.startsAt,
  endsAt: d.endsAt,
  maxUses: whole(d.maxUses),
})

function state(c: Coupon, now: number): { label: string; tone: string } {
  if (c.endedAt) return { label: 'Ended', tone: 'draft' }
  if (now >= Date.parse(c.endsAt)) return { label: 'Over', tone: 'draft' }
  if (c.maxUses !== null && c.used >= c.maxUses) return { label: 'All used', tone: 'draft' }
  if (now < Date.parse(c.startsAt)) return { label: 'Not started', tone: 'warn' }
  return { label: 'Running', tone: 'live' }
}

/** "PLUS50 takes ₹199 off Plus yearly", one line for each thing the code is for. */
function liveLines(d: Draft): string[] {
  const sent = body(d)
  if (!sent.code || (sent.pct === null && sent.offPaise === null)) return []
  return d.plans.map((item) => {
    const { offPaise, payPaise } = bestDiscount({
      item,
      period: item === 'build' ? null : 'yearly',
      listPaise: ITEM[item].listPaise,
      offer: null,
      // As if it were running now, whatever its dates.
      coupon: {
        ...sent,
        plans: [item],
        startsAt: new Date(0).toISOString(),
        endsAt: new Date(8.64e15).toISOString(),
        endedAt: null,
      },
      now: new Date(),
    })
    return `${sent.code} takes ${rupees(offPaise)} off ${ITEM[item].name}: the couple pays ${rupees(payPaise)}.`
  })
}

export default function Coupons() {
  const me = useOutletContext<Me>()
  const qc = useQueryClient()
  const toast = useToast()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [ending, setEnding] = useState<Coupon | null>(null)
  const { data, error, refetch, isPending } = useQuery({
    queryKey: ['admin', 'coupons'],
    queryFn: () => api<{ coupons: Coupon[] }>('/v1/admin/coupons'),
    enabled: me.can['payments.read'],
  })

  if (!me.can['payments.read']) return <Locked>Coupons are for finance and the super admin.</Locked>
  const canWrite = me.can['coupons.write']
  const set = (change: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...change } : d))
  const now = Date.now()

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!draft) return
    setBusy(true)
    setFormError(null)
    try {
      await api(draft.id ? `/v1/admin/coupons/${draft.id}` : '/v1/admin/coupons', {
        method: draft.id ? 'PUT' : 'POST',
        json: body(draft),
      })
      toast(draft.id ? 'Saved' : `${body(draft).code} is made`)
      setDraft(null)
      await qc.invalidateQueries({ queryKey: ['admin', 'coupons'] })
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen stack-lg">
      <header className="page-head">
        <div>
          <h1>Coupons</h1>
          <p className="muted">
            Codes for money off a yearly plan or Built for you. One account uses a code once. When an offer is
            running too, the couple gets the bigger of the two, never both.
          </p>
        </div>
        {canWrite && !draft && (
          <button type="button" className="btn btn-primary" onClick={() => setDraft(blank())}>
            New code
          </button>
        )}
      </header>
      {data && (
        <section className="sum-row" aria-label="Codes at a glance">
          <Sum label="Codes that work today" value={String(couponSummary(data.coupons).live)} tone="money" />
          <Sum
            label="Times used"
            value={couponSummary(data.coupons).uses.toLocaleString('en-IN')}
            sub="All codes, so far"
          />
          <Sum label="Used up" value={String(couponSummary(data.coupons).usedUp)} sub="No uses left" />
        </section>
      )}

      {draft && (
        <form className="card stack coupon-form" onSubmit={save} noValidate>
          <h2>{draft.id ? `Change ${draft.code}` : 'New code'}</h2>
          <TextField
            label="The code"
            hint={
              draft.id
                ? 'A code cannot be renamed: couples may already have it.'
                : '4 to 20 letters and numbers. Small letters become capitals.'
            }
            autoComplete="off"
            maxLength={20}
            disabled={draft.id !== null}
            value={draft.code}
            onChange={(e) => set({ code: e.target.value.toUpperCase() })}
          />
          <fieldset className="choices">
            <legend className="label">What it takes off</legend>
            <label className="choice-row">
              <input
                type="radio"
                name="coupon-kind"
                checked={draft.kind === 'pct'}
                onChange={() => set({ kind: 'pct' })}
              />
              <span>A percentage</span>
            </label>
            <label className="choice-row">
              <input
                type="radio"
                name="coupon-kind"
                checked={draft.kind === 'amount'}
                onChange={() => set({ kind: 'amount' })}
              />
              <span>An amount in rupees</span>
            </label>
          </fieldset>
          {draft.kind === 'pct' ? (
            <TextField
              label="Percent off (1 to 90)"
              inputMode="numeric"
              value={draft.pct}
              onChange={(e) => set({ pct: e.target.value })}
            />
          ) : (
            <TextField
              label="Rupees off"
              inputMode="numeric"
              value={draft.rupeesOff}
              onChange={(e) => set({ rupeesOff: e.target.value })}
            />
          )}
          <fieldset className="stack-sm">
            <legend>What it is for</legend>
            {COUPON_ITEMS.map((item) => (
              <label key={item} className="check-row">
                <input
                  type="checkbox"
                  checked={draft.plans.includes(item)}
                  onChange={(e) =>
                    set({
                      plans: COUPON_ITEMS.filter((i) =>
                        i === item ? e.target.checked : draft.plans.includes(i),
                      ),
                    })
                  }
                />
                {ITEM[item].label}
              </label>
            ))}
          </fieldset>
          <div className="row">
            <TextField
              label="Starts (India time)"
              type="datetime-local"
              value={toIst(draft.startsAt)}
              onChange={(e) => e.target.value && set({ startsAt: fromIst(e.target.value) })}
            />
            <TextField
              label="Ends (India time)"
              type="datetime-local"
              value={toIst(draft.endsAt)}
              onChange={(e) => e.target.value && set({ endsAt: fromIst(e.target.value) })}
            />
          </div>
          <TextField
            label="How many accounts can use it"
            hint="Leave empty for no limit."
            inputMode="numeric"
            value={draft.maxUses}
            onChange={(e) => set({ maxUses: e.target.value })}
          />
          <div className="coupon-live" role="status" aria-live="polite">
            {liveLines(draft).map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          {formError && (
            <p className="error" role="alert">
              {formError}
            </p>
          )}
          <div className="confirm-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setDraft(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'One moment…' : draft.id ? 'Save' : 'Make the code'}
            </button>
          </div>
        </form>
      )}

      {isPending ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} retry={refetch} />
      ) : data.coupons.length === 0 ? (
        <Empty icon="star" title="No codes yet" />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <caption className="sr-only">Coupon codes, newest first</caption>
            <thead>
              <tr>
                <th scope="col">Code</th>
                <th scope="col">Takes off</th>
                <th scope="col">Runs</th>
                <th scope="col">Used</th>
                <th scope="col">Status</th>
                {canWrite && (
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {data.coupons.map((c) => {
                const s = state(c, now)
                return (
                  <tr key={c.id}>
                    <td>
                      <span className="cell-main">
                        <strong>{c.code}</strong>
                        <span className="muted small">{c.plans.map((p) => ITEM[p].label).join(' · ')}</span>
                      </span>
                    </td>
                    <td data-label="Takes off">{c.pct !== null ? `${c.pct}%` : rupees(c.offPaise ?? 0)}</td>
                    <td data-label="Runs">
                      {day(c.startsAt)} to {day(c.endedAt ?? c.endsAt)}
                    </td>
                    <td data-label="Used">
                      {c.used}
                      {c.maxUses !== null ? ` of ${c.maxUses}` : ''}
                    </td>
                    <td data-label="Status">
                      <Pill tone={s.tone}>{s.label}</Pill>
                    </td>
                    {canWrite && (
                      <td className="actions">
                        {!c.endedAt && (
                          <>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => (setFormError(null), setDraft(edit(c)))}
                            >
                              Change
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => setEnding(c)}
                            >
                              End now
                            </button>
                          </>
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <Confirm
        open={ending !== null}
        title={`End ${ending?.code ?? ''} now?`}
        action="End the code"
        onConfirm={async () => {
          await api(`/v1/admin/coupons/${ending!.id}/end`, { method: 'POST', json: {} })
          toast(`${ending!.code} has ended`)
          await qc.invalidateQueries({ queryKey: ['admin', 'coupons'] })
        }}
        onClose={() => setEnding(null)}
      >
        <p>
          Nobody can use it from this moment. People who already paid with it keep what they paid for. An
          ended code cannot be started again.
        </p>
      </Confirm>
    </div>
  )
}
