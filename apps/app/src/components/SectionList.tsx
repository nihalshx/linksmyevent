import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { SECTION_LABELS, type EventContent, type Section, type SectionType } from '@linksmyevent/content'
import { useSyncExternalStore, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon } from '@linksmyevent/ui'
import { daysUntil } from '../lib/time'

/** True on screens wide enough for the live preview beside the editor (matches the CSS at 1180 px). */
export function useWide(query = '(min-width: 1180px)') {
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => matchMedia(query).matches,
  )
}

const TINT: Record<SectionType, string> = {
  cover: '#FCE6CC',
  countdown: '#FFF1B8',
  story: '#EAE2FA',
  functions: '#DDF0E3',
  rsvp: '#E3F1DF',
  album: '#D7ECF0',
  livestream: '#EAE2FA',
  links: '#FCE6CC',
  faq: '#FFF1B8',
  footer: '#F4EEE9',
}

/** What the little tile shows (a count where there is one) and the one-line status (board AppMyPage). */
function detail(
  type: SectionType,
  c: EventContent,
  on: boolean,
): { tile: ReactNode; status: string; empty?: boolean } {
  const hint = SECTION_LABELS[type].hint
  const status = (text: string) => (on ? text : 'Hidden from guests')
  switch (type) {
    case 'cover':
      return { tile: 'Aa', status: status(hint) }
    case 'countdown': {
      const days = daysUntil(c.mainDate)
      return {
        tile: days > 0 ? String(Math.min(days, 999)) : <Icon name="clock" size={18} />,
        status: status(hint),
      }
    }
    case 'functions': {
      const n = c.functions.length
      return { tile: String(n), status: status(n === 1 ? '1 function' : `${n} functions`) }
    }
    case 'album': {
      const n = c.album.photos.length
      return { tile: String(n), status: status(n === 1 ? '1 photo' : `${n} photos`) }
    }
    case 'story':
      // Shown but empty: say so, so the couple knows what to do (new look, 17 Dec 2026).
      return {
        tile: <Icon name="heart" size={18} />,
        status: status(c.story?.text ? hint : 'Empty. Add a few lines'),
        empty: on && !c.story?.text,
      }
    case 'rsvp':
      return { tile: <Icon name="check" size={18} />, status: status(hint) }
    case 'livestream':
      return { tile: <Icon name="eye" size={18} />, status: status(hint) }
    case 'links':
      return { tile: <Icon name="external" size={18} />, status: status(hint) }
    case 'faq':
      return { tile: '?', status: status(hint) }
    case 'footer':
      return { tile: <Icon name="star" size={18} />, status: status(hint) }
  }
}

function Row({
  section,
  content,
  onToggle,
}: {
  section: Section
  content: EventContent
  onToggle: (on: boolean) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section.type,
  })
  const label = SECTION_LABELS[section.type]
  const { tile, status, empty } = detail(section.type, content, section.enabled)
  return (
    <li
      ref={setNodeRef}
      className="section-row"
      data-dragging={isDragging || undefined}
      data-off={!section.enabled || undefined}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button
        type="button"
        className="drag"
        aria-label={`Move ${label.name}. Use arrow keys after pressing space.`}
        {...attributes}
        {...listeners}
      >
        <Icon name="drag" />
      </button>
      <Link to={`/page/${section.type}`} className="section-link">
        <span className="section-tile" style={{ background: TINT[section.type] }} aria-hidden="true">
          {tile}
        </span>
        <span className="section-text">
          <strong>{label.name}</strong>
          <span data-empty={empty || undefined}>{status}</span>
        </span>
      </Link>
      <span className="toggle-wrap">
        <input
          type="checkbox"
          role="switch"
          className="toggle"
          aria-label={`Show ${label.name} on my page`}
          checked={section.enabled}
          onChange={(e) => onToggle(e.target.checked)}
        />
        <span className="toggle-word" aria-hidden="true">
          {section.enabled ? 'Shown' : 'Hidden'}
        </span>
      </span>
    </li>
  )
}

/** The page's sections in order: turn each on or off, drag to reorder, tap to change. */
export function SectionList({
  sections,
  content,
  onToggle,
  onReorder,
}: {
  sections: Section[]
  content: EventContent
  onToggle: (type: SectionType, on: boolean) => void
  onReorder: (next: Section[]) => void
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const from = sections.findIndex((s) => s.type === active.id)
    const to = sections.findIndex((s) => s.type === over.id)
    onReorder(arrayMove(sections, from, to))
  }
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={sections.map((s) => s.type)} strategy={verticalListSortingStrategy}>
        <ul className="sections">
          {sections.map((s) => (
            <Row key={s.type} section={s} content={content} onToggle={(on) => onToggle(s.type, on)} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}

/** The computer editor's left column: every section with On/Off, the one being edited marked. */
export function SectionNav({ sections, current }: { sections: Section[]; current: SectionType }) {
  return (
    <nav className="edit-sections" aria-label="Sections">
      <h2>My page</h2>
      <p className="small muted">Pick a section to change it.</p>
      <ul>
        {sections.map((s) => (
          <li key={s.type}>
            <Link
              to={`/page/${s.type}`}
              className="edit-section-link"
              aria-current={s.type === current ? 'page' : undefined}
            >
              {SECTION_LABELS[s.type].name}
              <span className={`pill ${s.enabled ? 'pill-live' : 'pill-off'}`}>
                {s.enabled ? 'On' : 'Off'}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link className="btn btn-secondary btn-block" to="/page?design=1">
        Change design
      </Link>
    </nav>
  )
}
