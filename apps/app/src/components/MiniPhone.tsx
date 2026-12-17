import type { EventContent } from '@linksmyevent/content'
import type { TemplateInfo } from '../lib/types'
import { names } from '../lib/words'

const longDate = (date: string) =>
  new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`))

/** A small phone wearing the page's own colours, names and date (Home and My page). */
export function MiniPhone({ content, template }: { content: EventContent; template?: TemplateInfo }) {
  const palette = template?.palettes.find((p) => p.id === content.look.palette) ?? template?.palettes[0]
  const v = palette?.vars ?? {}
  return (
    <span className="mini-phone" aria-hidden="true">
      <span className="mini-screen" style={{ background: v['--bg'], color: v['--ink'] }}>
        <span className="mini-kicker">Together with our families</span>
        <span className="mini-names">{names(content)}</span>
        <span className="mini-line" style={{ background: v['--accent'] }} />
        <span className="mini-date">{longDate(content.mainDate)}</span>
      </span>
    </span>
  )
}
