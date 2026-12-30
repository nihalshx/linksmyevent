import { spotCount, type EventContent } from '@linksmyevent/content'
import type { EventView, TemplateInfo } from '../lib/types'
import { names } from '../lib/words'
import { Icon } from '@linksmyevent/ui'
import { watchFilm } from '@linksmyevent/ui/films'
import { useEffect, useRef, useState } from 'react'
import { PlansLink } from './PlansLink'

/** A premium design this page can't go live with: Plus is locked, and the live page isn't already on it. */
export function isLocked(template: TemplateInfo, event: Pick<EventView, 'plusOpen' | 'liveTemplateId'>) {
  return template.tier === 'premium' && !event.plusOpen && template.id !== event.liveTemplateId
}

/** The first free design, best for the occasion first. */
export function firstFreeDesign(templates: TemplateInfo[], occasion: string) {
  return sortForOccasion(
    templates.filter((t) => t.tier !== 'premium'),
    occasion,
  )[0]
}

/** Shown under the designs when a locked premium design is picked. */
export function PlusNotice({ name, onUseFree }: { name: string; onUseFree: () => void }) {
  return (
    <div className="card card-lilac plus-notice" role="status">
      <p className="plus-notice-title">{name} is a premium design</p>
      <p className="small muted">Pick a free design to go live now, or upgrade to Plus to use it.</p>
      <div className="plus-notice-actions">
        <PlansLink className="btn btn-secondary btn-sm" plan="plus" newTab />
        <button type="button" className="btn btn-primary btn-sm" onClick={onUseFree}>
          Use a free design
        </button>
      </div>
    </div>
  )
}

/** "6 photos" or "No photos": how many photos a design shows (Part 8d). */
export const photosLine = (n: number) => (n === 0 ? 'No photos' : n === 1 ? '1 photo' : `${n} photos`)

/**
 * The website's pictures of each design's cover (apps/site/public/designs, made by the site's design-shots
 * script). A design with a picture shows it on its card, so the couple sees the real design; one without
 * (a design new from the studio) is drawn in its own colours instead.
 */
const COVER_PICTURES: Record<string, string> = {
  celeste: 'celeste',
  'rose-swan': 'rose-swan',
  nacre: 'nacre',
  ruby: 'ruby',
  'blue-florence': 'blue-florence',
  pearl: 'pearl',
  peony: 'peony',
  bordeaux: 'bordeaux',
  calla: 'calla',
  'midnight-lace': 'midnight-lace',
  'photo-booth': 'photo-booth',
  'riviera-garden': 'riviera-garden',
  'candlelit-garden': 'candlelit-garden',
  thirumanam: 'thirumanam',
  'kesar-mahal': 'kesar-mahal',
  'raj-bagh': 'raj-bagh',
  'jacaranda-house': 'jacaranda-house',
  'shikara-lake': 'shikara-lake',
  'kingfisher-courtyard': 'kingfisher-courtyard',
  'peony-cake': 'peony-cake',
  'the-ring-box': 'the-ring-box',
  'garden-gate': 'garden-gate',
  'orchard-lights': 'orchard-lights',
  'ink-and-petal': 'ink-and-petal',
  'sakura-drive': 'sakura-drive',
  'wisteria-court': 'wisteria-court',
  'willow-river': 'willow-river',
  moonrise: 'moonrise',
  'balloon-post': 'balloon-post',
  'silk-peacocks': 'silk-peacocks',
  'paper-palace': 'paper-palace',
  'silver-locket': 'silver-locket',
  'velvet-hour': 'velvet-hour',
  'the-garden-walk': 'the-garden-walk',
  'painted-lotus': 'painted-lotus',
  'white-curtains': 'white-curtains',
  'kavad-nights': 'kavad-nights',
}

/**
 * A small picture of a design's cover: its real cover from the website, or, for a design without one or a
 * colour set the picture doesn't show, a drawing in its own colours with the couple's names on it.
 */
export function DesignCard({
  template,
  palette,
  content,
  selected,
  locked = false,
  onSelect,
}: {
  template: TemplateInfo
  palette: string
  content: EventContent
  selected: boolean
  /** A premium design this page can't go live with yet (see isLocked). */
  locked?: boolean
  onSelect: () => void
}) {
  const p = template.palettes.find((x) => x.id === palette) ?? template.palettes[0]!
  const v = p.vars
  const [pictureFailed, setPictureFailed] = useState(false)
  // the picture shows the design's first colours; another colour set is drawn so the choice shows
  const picture =
    p.id === template.palettes[0]?.id && !pictureFailed ? COVER_PICTURES[template.id] : undefined
  // Over the picture plays the film of the design's real opening, while the card is on screen.
  const film = useRef<HTMLSpanElement>(null)
  useEffect(() => (film.current && picture ? watchFilm(film.current, { id: picture }) : undefined), [picture])
  return (
    <button
      type="button"
      className="design-card"
      aria-pressed={selected}
      onClick={onSelect}
      style={{
        ['--bg' as string]: v['--bg'],
        ['--ink' as string]: v['--ink'],
        ['--ac' as string]: v['--accent'],
      }}
    >
      {picture ? (
        <span className="design-mini design-picture" aria-hidden="true" ref={film}>
          <img
            src={`/designs/${picture}-300.webp`}
            alt=""
            width={300}
            height={650}
            loading="lazy"
            decoding="async"
            onError={() => setPictureFailed(true)}
          />
        </span>
      ) : (
        <span className="design-mini" aria-hidden="true">
          <span className="design-arch" />
          <span className="design-kicker">You’re invited</span>
          <span className="design-names accent">{names(content)}</span>
          <span className="design-date">{content.mainDate.split('-').reverse().join(' · ')}</span>
          <span className="design-btn">RSVP</span>
        </span>
      )}
      <span className="design-meta">
        <span>
          <strong>{template.name}</strong>
          {template.tier === 'premium' && (
            <span className="pill pill-draft" style={{ marginLeft: 8 }}>
              {locked && (
                <span className="lock" aria-hidden="true">
                  <Icon name="lock" size={12} />
                </span>
              )}
              Premium
              {locked && <span className="sr-only"> (locked)</span>}
            </span>
          )}
          {template.isNew && (
            <span className="pill pill-coming" style={{ marginLeft: 8 }}>
              New
            </span>
          )}
          {template.photoSpots && (
            <span className="design-photos">{photosLine(spotCount(template.photoSpots))}</span>
          )}
        </span>
        {selected && (
          <span className="design-tick">
            <Icon name="check" size={18} />
          </span>
        )}
      </span>
    </button>
  )
}

export function PaletteDots({
  template,
  value,
  onChange,
}: {
  template: TemplateInfo
  value: string
  onChange: (id: string) => void
}) {
  if (template.palettes.length < 2) return null
  return (
    <div className="palettes" role="radiogroup" aria-label="Colours">
      {template.palettes.map((p) => (
        <button
          key={p.id}
          type="button"
          role="radio"
          aria-checked={p.id === value}
          className="palette"
          onClick={() => onChange(p.id)}
        >
          <span
            className="swatch"
            style={{ background: p.vars['--bg'], borderColor: p.vars['--accent'] }}
            aria-hidden="true"
          >
            <i style={{ background: p.vars['--accent'] }} />
          </span>
          {p.name}
        </button>
      ))}
    </div>
  )
}

/**
 * The designs made for this occasion: a child's birthday design is not offered for a wedding, nor a wedding design
 * for a birthday. If none is made for it, every design is offered, so the list is never empty.
 */
export function designsFor(templates: TemplateInfo[], occasion: string) {
  const made = templates.filter((t) => t.occasions.includes(occasion))
  return made.length ? made : templates
}

/** Designs that suit this occasion first, then the rest. */
export function sortForOccasion(templates: TemplateInfo[], occasion: string) {
  return [...templates].sort(
    (a, b) => Number(b.occasions.includes(occasion)) - Number(a.occasions.includes(occasion)),
  )
}
