import type { EventContent } from '@linksmyevent/content'
import type { TemplateInfo } from '../lib/types'
import { names } from '../lib/words'
import { Icon } from '@linksmyevent/ui'

/** A small drawing of a design's cover in its own colours, with the couple's names on it. */
export function DesignCard({
  template,
  palette,
  content,
  selected,
  onSelect,
}: {
  template: TemplateInfo
  palette: string
  content: EventContent
  selected: boolean
  onSelect: () => void
}) {
  const p = template.palettes.find((x) => x.id === palette) ?? template.palettes[0]!
  const v = p.vars
  const serif = template.id !== 'starter'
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
      <span className="design-mini" aria-hidden="true">
        {serif && <span className="design-arch" />}
        <span className="design-kicker">You’re invited</span>
        <span className={serif ? 'design-names accent' : 'design-names'}>{names(content)}</span>
        <span className="design-date">{content.mainDate.split('-').reverse().join(' · ')}</span>
        <span className="design-btn">RSVP</span>
      </span>
      <span className="design-meta">
        <span>
          <strong>{template.name}</strong>
          {template.tier === 'premium' && (
            <span className="pill pill-draft" style={{ marginLeft: 8 }}>
              Premium
            </span>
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

/** Designs that suit this occasion first, then the rest. */
export function sortForOccasion(templates: TemplateInfo[], occasion: string) {
  return [...templates].sort(
    (a, b) => Number(b.occasions.includes(occasion)) - Number(a.occasions.includes(occasion)),
  )
}
