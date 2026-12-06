import { liveOffer, POPUP_KINDS, type Popup, type PopupKind } from '@linksmyevent/content'
import { TextField } from '@linksmyevent/ui'
import { useState } from 'react'
import { useOffers, type SiteMedia } from '../../lib/website'

const KINDS: Record<PopupKind, { label: string; note: string }> = {
  free: {
    label: 'Free to start',
    note: 'Says the page is free to start, with a button to make one. No price is shown.',
  },
  offer: {
    label: 'The offer',
    note: 'The running offer’s own pop-up, with its prices and timer. Its words are in Offers.',
  },
  none: { label: 'No pop-up', note: 'New visitors see the website straight away.' },
}
const POINTS = 4

/** What can be saved: a title and a button, and no empty lines. Null while something is missing. */
export function popupToSave(p: Popup): Popup | null {
  if (!p.title.trim() || !p.button.trim()) return null
  return { ...p, points: p.points.map((x) => x.trim()).filter(Boolean) }
}

/**
 * Website → Pop-up (owner, 6 Dec 2026): which pop-up a new visitor sees once, and the words of the free
 * one. What is typed stays here until it can be shown (a title and a button), then it is saved.
 */
export function FirstPopup({
  value,
  media,
  onChange,
}: {
  value: Popup
  media: SiteMedia[]
  onChange: (next: Popup) => void
}) {
  const offers = useOffers()
  const [now] = useState(() => new Date())
  // What is on screen, with the empty lines still there for typing into.
  const [typed, setTyped] = useState<Popup>(() => ({
    ...value,
    points: [...value.points, ...Array<string>(POINTS).fill('')].slice(0, POINTS),
  }))
  const offer = liveOffer(offers.data ?? [], now)
  const photos = media.filter((m) => m.kind === 'photo')

  function set(patch: Partial<Popup>) {
    const next = { ...typed, ...patch }
    setTyped(next)
    const ok = popupToSave(next)
    if (ok) onChange(ok)
  }

  return (
    <section className="panel stack" aria-labelledby="popup-h">
      <h2 id="popup-h">Pop-up for new visitors</h2>
      <p className="muted small">
        Opens once, a moment after someone’s first visit to the home page or the plans. Closing it keeps it
        closed on that phone or computer.
      </p>
      <fieldset className="choices">
        <legend className="label">Which pop-up do new visitors see?</legend>
        {POPUP_KINDS.map((kind) => (
          <label key={kind} className="choice-row">
            <input
              type="radio"
              name="first-popup"
              value={kind}
              checked={typed.show === kind}
              onChange={() => set({ show: kind })}
            />
            <span>
              <strong>{KINDS[kind].label}</strong>
              <span className="muted small"> {KINDS[kind].note}</span>
            </span>
          </label>
        ))}
        {typed.show === 'offer' && !offer?.show.popup && (
          <span className="hint">No offer is running now, so visitors see no pop-up.</span>
        )}
      </fieldset>

      <h3>Words of the free pop-up</h3>
      <TextField
        label="Big line"
        maxLength={60}
        error={typed.title.trim() ? null : 'Write a big line. Until then, nothing here is saved.'}
        value={typed.title}
        onChange={(e) => set({ title: e.target.value })}
      />
      <TextField
        label="Words under it"
        maxLength={200}
        hint={`${typed.words.length} of 200 letters`}
        value={typed.words}
        onChange={(e) => set({ words: e.target.value })}
      />
      <div className="field-pair">
        {typed.points.map((point, i) => (
          <TextField
            key={i}
            label={`Line with a tick ${i + 1}`}
            maxLength={60}
            placeholder="Leave empty to hide"
            value={point}
            onChange={(e) => set({ points: typed.points.map((x, j) => (j === i ? e.target.value : x)) })}
          />
        ))}
      </div>
      <div className="field-pair">
        <TextField
          label="Words on the button"
          maxLength={30}
          hint="The button opens “Make your page”."
          error={typed.button.trim() ? null : 'Write the button’s words.'}
          value={typed.button}
          onChange={(e) => set({ button: e.target.value })}
        />
        <label className="field">
          <span>Picture</span>
          <select value={typed.picture ?? ''} onChange={(e) => set({ picture: e.target.value || null })}>
            <option value="">A design’s cover</option>
            {photos.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="muted small">
        A small line under the button always says what the Free plan includes, so nobody is surprised later.
      </p>
    </section>
  )
}
