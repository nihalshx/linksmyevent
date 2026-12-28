import {
  DESIGN_STICKERS,
  ratingLine,
  REVIEW_OCCASIONS,
  isOpenOccasion,
  REVIEWS_MAX,
  SECTION_WORDS,
  SECTIONS_WITH_LIVE_WORDS,
  STICKER_SECTIONS,
  type Couple,
  type DesignStickerId,
  type HomeSection,
  type Review,
  type SiteSettings,
} from '@linksmyevent/content'
import { TextArea, TextField } from '@linksmyevent/ui'
import { designStickerSrc } from '../../lib/design-stickers'
import { mediaUrl, OCCASION_WORDS, SECTION_NAMES, WORD_LABELS, type SiteMedia } from '../../lib/website'

const newId = () => Math.random().toString(36).slice(2, 10)
const LONG = new Set(['sub', 'headline'])

/** One section's words, pictures, video and stickers; reviews, couples and questions where they belong. */
export function SectionEditor({
  settings,
  section,
  media,
  onChange,
}: {
  settings: SiteSettings
  section: HomeSection
  media: SiteMedia[]
  onChange: (next: SiteSettings) => void
}) {
  const name = SECTION_NAMES[section.id]
  const setSection = (patch: Partial<HomeSection>) =>
    onChange({
      ...settings,
      home: { sections: settings.home.sections.map((s) => (s.id === section.id ? { ...s, ...patch } : s)) },
    })
  const photos = media.filter((m) => m.kind === 'photo')
  const videos = media.filter((m) => m.kind === 'video')
  // The Quran sticker belongs on Nikah pages only, never on the home page (owner, 30 Nov 2026).
  const uploaded = media.filter((m) => m.kind === 'sticker' && !/quran/i.test(m.name))
  // Ours, cut from our designs, come first; then the ones uploaded in Photos and videos.
  const stickers = [
    ...(Object.keys(DESIGN_STICKERS) as DesignStickerId[]).map((id) => ({
      id,
      name: DESIGN_STICKERS[id],
      src: designStickerSrc(id),
    })),
    ...uploaded.map((m) => ({ id: m.id, name: m.name, src: mediaUrl(m) })),
  ]
  const rating = section.id === 'hero' ? ratingLine(settings.reviews) : null

  return (
    <section className="panel stack" aria-labelledby="editing-h">
      <p className="muted small">Editing</p>
      <h2 id="editing-h">{name}</h2>
      {!SECTIONS_WITH_LIVE_WORDS.includes(section.id) && (
        <p className="muted small">The website shows these words when the new home page goes live.</p>
      )}
      {SECTION_WORDS[section.id].map((key) =>
        LONG.has(key) ? (
          <TextArea
            key={key}
            label={WORD_LABELS[key] ?? key}
            rows={key === 'headline' ? 2 : 3}
            maxLength={300}
            value={section.words[key] ?? ''}
            onChange={(e) => setSection({ words: { ...section.words, [key]: e.target.value } })}
          />
        ) : (
          <TextField
            key={key}
            label={WORD_LABELS[key] ?? key}
            maxLength={300}
            value={section.words[key] ?? ''}
            onChange={(e) => setSection({ words: { ...section.words, [key]: e.target.value } })}
          />
        ),
      )}

      {section.id === 'hero' && (
        <p className="small">
          <strong>Rating line: </strong>
          {rating
            ? `Shows ${rating.average.toFixed(1)} from ${rating.count} review${rating.count === 1 ? '' : 's'}, worked out from the real reviews.`
            : 'Hidden until there are real reviews.'}
        </p>
      )}

      {section.id === 'hero' && (
        <TextField
          label="Couples who made a page"
          type="number"
          min={0}
          hint="A real number, shown by the hero and on Our story. The website hides it while this is empty."
          value={settings.stats.couples ?? ''}
          onChange={(e) =>
            onChange({
              ...settings,
              stats: {
                couples: e.target.value === '' ? null : Math.max(0, Math.floor(Number(e.target.value))),
              },
            })
          }
        />
      )}

      {STICKER_SECTIONS.includes(section.id) && (
        <fieldset className="stack-sm">
          <legend>Stickers</legend>
          <p className="muted small">
            Tap to add or remove, up to 8. They sit in the order you tap, and the first 5 and the 7th show on
            phones. They float gently and stop for visitors who ask for less motion.
          </p>
          <div className="sticker-grid">
            {stickers.map((m) => {
              const on = section.stickers.includes(m.id)
              return (
                <button
                  key={m.id}
                  type="button"
                  className="sticker-pick"
                  aria-pressed={on}
                  onClick={() =>
                    setSection({
                      stickers: on ? section.stickers.filter((x) => x !== m.id) : [...section.stickers, m.id],
                    })
                  }
                >
                  <img src={m.src} alt="" width={56} height={56} loading="lazy" />
                  <span className="small">{m.name}</span>
                </button>
              )
            })}
          </div>
        </fieldset>
      )}

      {['team', 'hero'].includes(section.id) && photos.length > 0 && (
        <fieldset className="stack-sm">
          <legend>Photos</legend>
          <div className="sticker-grid">
            {photos.map((m) => {
              const on = section.photos.includes(m.id)
              return (
                <button
                  key={m.id}
                  type="button"
                  className="sticker-pick"
                  aria-pressed={on}
                  onClick={() =>
                    setSection({
                      photos: on ? section.photos.filter((x) => x !== m.id) : [...section.photos, m.id],
                    })
                  }
                >
                  <img src={mediaUrl(m)} alt="" width={72} height={54} loading="lazy" />
                  <span className="small">{m.name}</span>
                </button>
              )
            })}
          </div>
        </fieldset>
      )}

      {['team', 'how'].includes(section.id) && (
        <label className="field">
          <span>Video</span>
          <select value={section.video ?? ''} onChange={(e) => setSection({ video: e.target.value || null })}>
            <option value="">No video</option>
            {videos.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {m.seconds} s · {(m.bytes / 1024 / 1024).toFixed(1)} MB
              </option>
            ))}
          </select>
          <span className="hint">Plays muted, only when on screen.</span>
        </label>
      )}

      {section.id === 'reviews' && (
        <Reviews list={settings.reviews} onChange={(reviews) => onChange({ ...settings, reviews })} />
      )}
      {section.id === 'couples' && (
        <Couples
          list={settings.couples}
          videos={videos}
          onChange={(couples) => onChange({ ...settings, couples })}
        />
      )}
      {section.id === 'faq' && <Faq list={settings.faq} onChange={(faq) => onChange({ ...settings, faq })} />}
    </section>
  )
}

function Reviews({ list, onChange }: { list: Review[]; onChange: (next: Review[]) => void }) {
  const set = (i: number, patch: Partial<Review>) =>
    onChange(list.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  return (
    <div className="stack">
      <p className="muted small">
        Each review is linked to a page that was really made. The rating line and numbers are worked out from
        the verified ones. The home page shows the first few; the Reviews page shows them all, filtered by
        occasion.
      </p>
      {list.map((r, i) => (
        <div key={r.id} className="card stack-sm">
          <TextField
            label="Names"
            maxLength={80}
            value={r.names}
            onChange={(e) => set(i, { names: e.target.value })}
          />
          <label className="field">
            <span>Stars</span>
            <select
              value={r.stars}
              onChange={(e) => set(i, { stars: Number(e.target.value) as Review['stars'] })}
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <TextArea
            label="What they said"
            rows={3}
            maxLength={400}
            value={r.quote}
            onChange={(e) => set(i, { quote: e.target.value })}
          />
          <TextField
            label="Their page (link)"
            type="url"
            value={r.pageUrl ?? ''}
            onChange={(e) => set(i, { pageUrl: e.target.value || null })}
          />
          <div className="row-wrap">
            <label className="field">
              <span>Occasion (optional)</span>
              <select
                value={r.occasion ?? ''}
                onChange={(e) => set(i, { occasion: (e.target.value || undefined) as Review['occasion'] })}
              >
                <option value="">Not set</option>
                {REVIEW_OCCASIONS.filter((o) => isOpenOccasion(o) || o === r.occasion).map((o) => (
                  <option key={o} value={o}>
                    {OCCASION_WORDS[o]}
                  </option>
                ))}
              </select>
            </label>
            <TextField
              label="City (optional)"
              maxLength={60}
              value={r.city ?? ''}
              onChange={(e) => set(i, { city: e.target.value || undefined })}
            />
            <TextField
              label="Month (optional)"
              type="month"
              value={r.month ?? ''}
              onChange={(e) => set(i, { month: e.target.value || undefined })}
            />
          </div>
          <label className="check-row">
            <input
              type="checkbox"
              checked={r.verified}
              onChange={(e) => set(i, { verified: e.target.checked })}
            />
            Verified (we checked this page and this review are real)
          </label>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onChange(list.filter((_, j) => j !== i))}
          >
            Remove this review
          </button>
        </div>
      ))}
      {list.length < REVIEWS_MAX && (
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() =>
            onChange([
              ...list,
              { id: newId(), names: '', stars: 5, quote: '', pageUrl: null, verified: false },
            ])
          }
        >
          Add a review
        </button>
      )}
    </div>
  )
}

function Couples({
  list,
  videos,
  onChange,
}: {
  list: Couple[]
  videos: SiteMedia[]
  onChange: (next: Couple[]) => void
}) {
  const set = (i: number, patch: Partial<Couple>) =>
    onChange(list.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  return (
    <div className="stack">
      <p className="muted small">
        Only couples who said yes in writing. The section stays hidden until at least three are shown.
      </p>
      {list.map((c, i) => (
        <div key={c.id} className="card stack-sm">
          <TextField
            label="Names"
            maxLength={80}
            value={c.names}
            onChange={(e) => set(i, { names: e.target.value })}
          />
          <TextField
            label="City"
            maxLength={60}
            value={c.city}
            onChange={(e) => set(i, { city: e.target.value })}
          />
          <label className="field">
            <span>Show</span>
            <select value={c.kind} onChange={(e) => set(i, { kind: e.target.value as Couple['kind'] })}>
              <option value="video">Their video</option>
              <option value="page">Their page</option>
            </select>
          </label>
          {c.kind === 'video' ? (
            <label className="field">
              <span>Video</span>
              <select value={c.mediaId ?? ''} onChange={(e) => set(i, { mediaId: e.target.value || null })}>
                <option value="">Choose a video</option>
                {videos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <TextField
              label="Their page (link)"
              type="url"
              value={c.pageUrl ?? ''}
              onChange={(e) => set(i, { pageUrl: e.target.value || null })}
            />
          )}
          <label className="check-row">
            <input
              type="checkbox"
              checked={c.permission}
              onChange={(e) => set(i, { permission: e.target.checked })}
            />
            Permission given in writing
          </label>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onChange(list.filter((_, j) => j !== i))}
          >
            Remove
          </button>
        </div>
      ))}
      {list.length < REVIEWS_MAX && (
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() =>
            onChange([
              ...list,
              {
                id: newId(),
                names: '',
                city: '',
                kind: 'video',
                mediaId: null,
                pageUrl: null,
                permission: false,
              },
            ])
          }
        >
          Add a couple
        </button>
      )}
    </div>
  )
}

function Faq({
  list,
  onChange,
}: {
  list: SiteSettings['faq']
  onChange: (next: SiteSettings['faq']) => void
}) {
  const set = (i: number, patch: Partial<SiteSettings['faq'][number]>) =>
    onChange(list.map((q, j) => (j === i ? { ...q, ...patch } : q)))
  return (
    <div className="stack">
      {list.map((q, i) => (
        <div key={i} className="card stack-sm">
          <TextField
            label={`Question ${i + 1}`}
            maxLength={200}
            value={q.q}
            onChange={(e) => set(i, { q: e.target.value })}
          />
          <TextArea
            label="Answer"
            rows={3}
            maxLength={600}
            value={q.a}
            onChange={(e) => set(i, { a: e.target.value })}
          />
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onChange(list.filter((_, j) => j !== i))}
          >
            Remove this question
          </button>
        </div>
      ))}
      {list.length < REVIEWS_MAX && (
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onChange([...list, { q: '', a: '' }])}
        >
          Add a question
        </button>
      )}
    </div>
  )
}
