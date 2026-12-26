import { SECTION_LABELS, photoInSpot, spotList, type SectionType } from '@linksmyevent/content'
import { Icon, type IconName } from '@linksmyevent/ui'
import { Link } from 'react-router'
import { useShows } from '../lib/queries'
import { builderMayOpen, isBuilder } from '../lib/role'
import { draws, hasWords, isOn, onPage } from '../lib/sections'
import type { EventView } from '../lib/types'

const LOOK: Partial<Record<SectionType, { icon: IconName; tint: string }>> = {
  cover: { icon: 'edit', tint: '#FCE6CC' },
  functions: { icon: 'calendar', tint: '#DDF0E3' },
  album: { icon: 'photos', tint: '#D7ECF0' },
  story: { icon: 'heart', tint: '#EAE2FA' },
  rsvp: { icon: 'check', tint: '#DDF0E3' },
  livestream: { icon: 'eye', tint: '#EAE2FA' },
  links: { icon: 'external', tint: '#FCE6CC' },
  faq: { icon: 'question', tint: '#FFF0D1' },
}
const ALWAYS: SectionType[] = ['cover', 'functions', 'album', 'story', 'rsvp']
const EXTRA: SectionType[] = ['faq', 'livestream', 'links']
const count = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`)

/** One line on what is in the part now, so nobody has to open it to know. `ask` marks something still to do. */
function now(e: EventView, type: SectionType, shows: string[] | null): { text: string; ask?: boolean } {
  const c = e.content
  const hidden = !isOn(c, type)
  if (type === 'cover') {
    const names = [c.people.primary, c.people.secondary].filter(Boolean).join(' & ')
    const day = new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    })
    return { text: `${names}, ${day.format(new Date(`${c.mainDate}T12:00:00Z`))}` }
  }
  if (type === 'album') {
    const spots = spotList(e.photoSpots)
    if (!spots.length) return { text: 'Your design shows no photos' }
    const added = spots.filter((s) => photoInSpot(c, s.key)).length
    if (hidden && hasWords(c, type) && e.photoSpots.gallery > 0) return { text: 'Gallery hidden from guests' }
    return { text: `${added} of ${count(spots.length, 'photo', 'photos')} added`, ask: added === 0 }
  }
  if (!draws(shows, type)) return { text: 'Your design does not show this' }
  if (type === 'functions' && !c.functions.length) return { text: 'Add your first function', ask: true }
  if (type === 'story' && !c.story?.text) return { text: 'Add a few lines about you', ask: true }
  if (type === 'rsvp') return { text: hidden ? 'Off. Guests can’t reply' : 'On. Guests can reply' }
  if (hidden) return { text: 'Hidden from guests' }
  if (type === 'functions') return { text: count(c.functions.length, 'function', 'functions') }
  if (type === 'faq') return { text: count(c.faq?.length ?? 0, 'question', 'questions') }
  if (type === 'links') return { text: count(c.links.length, 'link', 'links') }
  return { text: 'On your page' }
}

function Row({
  e,
  type,
  shows,
  add,
}: {
  e: EventView
  type: SectionType
  shows: string[] | null
  add?: boolean
}) {
  const { icon, tint } = LOOK[type]!
  const { name, hint } = SECTION_LABELS[type]
  const line = add ? { text: hint } : now(e, type, shows)
  return (
    <li>
      <Link to={type === 'album' ? '/photos' : `/page/${type}`} className="part-row" data-part={type}>
        <span className="part-icon" style={{ background: tint }} aria-hidden="true">
          <Icon name={icon} size={20} />
        </span>
        <span className="part-text">
          <strong>{name}</strong>
          <span data-ask={line.ask || undefined}>{line.text}</span>
        </span>
        {add ? (
          <span className="part-add">
            <Icon name="plus" size={16} /> Add
          </span>
        ) : (
          <Icon name="next" size={20} />
        )}
      </Link>
    </li>
  )
}

/** My page's list: one row for each thing to change, and a tap does one thing: it opens it. */
export function PartList({ event }: { event: EventView }) {
  const shows = useShows(event.content.look.templateId)
  const used = EXTRA.filter((t) => hasWords(event.content, t))
  // Nothing to add where the design has no place for it.
  const more = EXTRA.filter((t) => !hasWords(event.content, t) && draws(shows, t))
  // Our team's builder has no say in how guests reply (Built for you).
  const rows = [...ALWAYS, ...used].filter(
    (t) => t === 'album' || !isBuilder(event.role) || builderMayOpen(`/page/${t}`),
  )
  return (
    <>
      <ul className="card part-list">
        {rows.map((t) => (
          <Row key={t} e={event} type={t} shows={shows} />
        ))}
      </ul>
      {more.length > 0 && (
        <>
          <h3 className="parts-more">You can also add</h3>
          <ul className="card part-list">
            {more.map((t) => (
              <Row key={t} e={event} type={t} shows={shows} add />
            ))}
          </ul>
        </>
      )}
    </>
  )
}

/** "Names and date, Countdown, Functions": what guests see now, top to bottom. */
export const orderWords = (e: EventView, shows: string[] | null) =>
  e.content.sections
    .filter((s) => s.type !== 'footer' && onPage(e.content, s.type) && draws(shows, s.type))
    .map((s) => SECTION_LABELS[s.type].name)
    .join(', ')
