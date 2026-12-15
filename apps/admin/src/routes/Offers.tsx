import { PLAN_PRICES, offerPricePaise, type Offer } from '@linksmyevent/content'
import { ErrorState, Loading, TextArea, TextField, useToast } from '@linksmyevent/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Sum } from '../components/bits'
import { offerSummary } from '../lib/summaries'
import { Confirm } from '../components/Confirm'
import { api, ApiError } from '../lib/api'
import { useOffers, useSiteMedia } from '../lib/website'

/** Yearly prices, from the one shared place (`packages/content/src/prices.ts`). */
const PRICES = { plus: PLAN_PRICES.plus.yearly, pro: PLAN_PRICES.pro.yearly }
const IST = 5.5 * 3_600_000
const rupees = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN')}`
/** A UTC ISO time as the value of a datetime-local box, in India time. */
const toIst = (iso: string) => new Date(Date.parse(iso) + IST).toISOString().slice(0, 16)
const fromIst = (local: string) => new Date(Date.parse(`${local}:00+05:30`)).toISOString()

type Draft = Omit<Offer, 'id' | 'endedAt'> & { id: string | null; endedAt: string | null }

function blank(): Draft {
  const start = new Date(Math.floor(Date.now() / 60_000) * 60_000)
  return {
    id: null,
    name: '',
    barLine: '',
    popupTitle: '',
    popupWords: '',
    popupMediaId: null,
    plusPct: 30,
    proPct: 30,
    startsAt: start.toISOString(),
    endsAt: new Date(start.getTime() + 5 * 86_400_000).toISOString(),
    endedAt: null,
    show: { bar: true, popup: true, plans: true },
  }
}

const status = (o: Pick<Offer, 'startsAt' | 'endsAt' | 'endedAt'>, now = Date.now()) =>
  Date.parse(o.startsAt) > now ? 'Scheduled' : now < Date.parse(o.endedAt ?? o.endsAt) ? 'Live' : 'Ended'

/** Offers (board AdminOffer): one offer drives the top bar, the pop-up and the plans. */
export default function Offers() {
  const offers = useOffers()
  const media = useSiteMedia()
  const qc = useQueryClient()
  const toast = useToast()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [preview, setPreview] = useState<'bar' | 'popup' | 'plans'>('bar')
  const [ending, setEnding] = useState(false)
  const [busy, setBusy] = useState(false)

  if (offers.error) return <ErrorState error={offers.error} retry={() => void offers.refetch()} />
  if (offers.isPending) return <Loading />
  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d))
  const photos = (media.data ?? []).filter((m) => m.kind === 'photo')

  async function save() {
    if (!draft) return
    setBusy(true)
    try {
      const { id, ...body } = draft
      const r = await api<{ offer: Offer }>(id ? `/v1/admin/offers/${id}` : '/v1/admin/offers', {
        method: id ? 'PUT' : 'POST',
        json: body,
      })
      setDraft({ ...r.offer })
      toast('Offer saved.')
      await qc.invalidateQueries({ queryKey: ['admin', 'offers'] })
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'That didn’t work. Please try again.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen stack-lg">
      <header className="page-head">
        <div>
          <h1>Offers</h1>
          <p className="muted">One offer drives the top bar, the pop-up and the plans.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => setDraft(blank())}>
          New offer
        </button>
      </header>
      <OfferSums offers={offers.data} />

      <div className="site-editor">
        <section className="panel stack-sm" aria-labelledby="offers-h">
          <h2 id="offers-h">All offers</h2>
          {offers.data.length ? (
            <ul className="stack-sm">
              {offers.data.map((o) => (
                <li key={o.id}>
                  <button
                    type="button"
                    className="site-section-pick"
                    aria-current={draft?.id === o.id ? 'true' : undefined}
                    onClick={() => setDraft({ ...o })}
                  >
                    <strong>{o.name}</strong>
                    <span className="muted small">
                      {status(o)} · {toIst(o.startsAt).replace('T', ' ')} –{' '}
                      {toIst(o.endedAt ?? o.endsAt).replace('T', ' ')}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted small">No offers yet.</p>
          )}
        </section>

        {draft ? (
          <section className="panel stack" aria-labelledby="offer-h">
            <h2 id="offer-h">{draft.id ? draft.name : 'New offer'}</h2>
            <TextField
              label="Name"
              maxLength={60}
              value={draft.name}
              onChange={(e) => set({ name: e.target.value })}
            />
            <TextField
              label="Line in the top bar"
              maxLength={90}
              value={draft.barLine}
              onChange={(e) => set({ barLine: e.target.value })}
            />
            <TextField
              label="Pop-up title"
              maxLength={60}
              value={draft.popupTitle}
              onChange={(e) => set({ popupTitle: e.target.value })}
            />
            <TextArea
              label="Pop-up words"
              rows={3}
              maxLength={200}
              value={draft.popupWords}
              onChange={(e) => set({ popupWords: e.target.value })}
            />
            <label className="field">
              <span>Pop-up picture</span>
              <select
                value={draft.popupMediaId ?? ''}
                onChange={(e) => set({ popupMediaId: e.target.value || null })}
              >
                <option value="">No picture</option>
                {photos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            {(['plus', 'pro'] as const).map((plan) => {
              const key = plan === 'plus' ? 'plusPct' : 'proPct'
              return (
                <div key={plan} className="field-pair">
                  <TextField
                    label={`${plan === 'plus' ? 'Plus' : 'Pro'}, % off`}
                    type="number"
                    min={1}
                    max={90}
                    value={draft[key]}
                    onChange={(e) => set({ [key]: Number(e.target.value) } as Partial<Draft>)}
                  />
                  <p className="small">
                    Normal price {rupees(PRICES[plan])} · Offer price{' '}
                    <strong>{rupees(offerPricePaise(PRICES[plan], draft[key] || 0))}</strong>
                  </p>
                </div>
              )
            })}
            <div className="field-pair">
              <TextField
                label="Starts (India time)"
                type="datetime-local"
                value={toIst(draft.startsAt)}
                onChange={(e) => e.target.value && set({ startsAt: fromIst(e.target.value) })}
              />
              <TextField
                label="Ends (India time)"
                type="datetime-local"
                hint="The countdown always ends here."
                value={toIst(draft.endsAt)}
                onChange={(e) => e.target.value && set({ endsAt: fromIst(e.target.value) })}
              />
            </div>
            <fieldset className="stack-sm">
              <legend>Show it in</legend>
              {(
                [
                  ['bar', 'Top bar'],
                  ['popup', 'Pop-up on the first visit'],
                  ['plans', 'Plans on the home and pricing pages'],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="check-row">
                  <input
                    type="checkbox"
                    checked={draft.show[k]}
                    onChange={(e) => set({ show: { ...draft.show, [k]: e.target.checked } })}
                  />
                  {label}
                </label>
              ))}
            </fieldset>

            <div className="tabs" role="tablist" aria-label="Preview">
              {(
                [
                  ['bar', 'Top bar'],
                  ['popup', 'Pop-up'],
                  ['plans', 'Plans'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  className="tab-btn"
                  aria-selected={preview === k}
                  onClick={() => setPreview(k)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="card offer-preview">
              {preview === 'bar' && (
                <p>
                  <strong>{draft.name || 'Offer name'}</strong> · {draft.barLine || 'Line in the top bar'}
                </p>
              )}
              {preview === 'popup' && (
                <div className="stack-sm">
                  <strong>{draft.popupTitle || 'Pop-up title'}</strong>
                  <p className="small">{draft.popupWords}</p>
                </div>
              )}
              {preview === 'plans' && (
                <div className="row">
                  {(['plus', 'pro'] as const).map((plan) => {
                    const pct = plan === 'plus' ? draft.plusPct : draft.proPct
                    const now = offerPricePaise(PRICES[plan], pct || 0)
                    return (
                      <p key={plan}>
                        <strong>{plan === 'plus' ? 'Plus' : 'Pro'}</strong> <s>{rupees(PRICES[plan])}</s>{' '}
                        {rupees(now)} / year · Save {rupees(PRICES[plan] - now)}
                      </p>
                    )
                  })}
                </div>
              )}
            </div>
            <p className="muted small">
              Visitors see the pop-up once. It never appears on couples’ pages. When the offer ends, all three
              stop by themselves.
            </p>
            <div className="row-wrap">
              <button type="button" className="btn btn-primary" onClick={save} disabled={busy}>
                Publish changes
              </button>
              {!draft.id && (
                <button type="button" className="btn btn-secondary" onClick={() => setDraft(null)}>
                  Cancel
                </button>
              )}
              {draft.id && status(draft) !== 'Ended' && (
                <button type="button" className="btn btn-secondary" onClick={() => setEnding(true)}>
                  End now
                </button>
              )}
            </div>
          </section>
        ) : (
          <p className="muted">Pick an offer, or make a new one.</p>
        )}
      </div>

      <Confirm
        open={ending}
        title="End this offer now?"
        action="End now"
        onClose={() => setEnding(false)}
        onConfirm={async () => {
          if (!draft?.id) return
          try {
            const r = await api<{ offer: Offer }>(`/v1/admin/offers/${draft.id}/end`, {
              method: 'POST',
              json: {},
            })
            setDraft({ ...r.offer })
            toast('Offer ended.')
            await qc.invalidateQueries({ queryKey: ['admin', 'offers'] })
          } catch (e) {
            toast(e instanceof ApiError ? e.message : 'That didn’t work. Please try again.', 'error')
          }
        }}
      >
        <p>The top bar, the pop-up and the plans stop showing it within a minute.</p>
      </Confirm>
    </div>
  )
}

/** The summary on top: the offer running now, the ones to come and the ones that are over. */
function OfferSums({ offers }: { offers: Offer[] }) {
  const sum = offerSummary(offers)
  return (
    <section className="sum-row" aria-label="Offers at a glance">
      <Sum
        label="Running now"
        value={sum.live ?? 'None'}
        sub={
          sum.liveEnds
            ? `Ends ${new Date(sum.liveEnds).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' })}`
            : 'Plans are at full price'
        }
        tone={sum.live ? 'money' : undefined}
      />
      <Sum label="Still to start" value={String(sum.coming)} />
      <Sum label="Over" value={String(sum.over)} />
    </section>
  )
}
