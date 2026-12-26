import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { SECTION_LABELS, type EventContent, type Section, type SectionType } from '@linksmyevent/content'
import { ErrorState, errorMessage, Icon, Loading, useToast } from '@linksmyevent/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Preview } from '../components/Preview'
import { useCurrentEventId, useEvent, useEditContent, useShows } from '../lib/queries'
import { isBuilder } from '../lib/role'
import { draws, hasWords, isOn, movable, moveTo, turn } from '../lib/sections'
import type { EventView } from '../lib/types'
import { useWide } from '../lib/use-wide'

function Row({
  section,
  content,
  first,
  last,
  locked,
  onMove,
  onTurn,
}: {
  section: Section
  content: EventContent
  first: boolean
  last: boolean
  /** The couple's own choice: our team's builder moves the part, and only they show or hide it. */
  locked: boolean
  onMove: (by: -1 | 1) => void
  onTurn: (on: boolean) => void
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: section.type })
  const { name } = SECTION_LABELS[section.type]
  const on = isOn(content, section.type)
  const words = locked
    ? 'The couple decide if this shows'
    : !on
      ? 'Hidden'
      : hasWords(content, section.type)
        ? 'Shown'
        : 'Empty, not shown yet'
  return (
    <li
      ref={setNodeRef}
      className="arrange-row"
      data-part={section.type}
      data-dragging={isDragging || undefined}
      data-off={!on || undefined}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        className="drag"
        {...attributes}
        {...listeners}
        aria-label={`Drag ${name}. Or press space, then use the arrow keys.`}
      >
        <Icon name="drag" />
      </button>
      <span className="arrange-name">
        <strong>{name}</strong>
        <span className="xs muted">{words}</span>
      </span>
      <span className="arrange-moves">
        <button
          type="button"
          className="arrange-move"
          aria-label={`Move ${name} up`}
          disabled={first}
          onClick={() => onMove(-1)}
        >
          <Icon name="up" size={20} />
        </button>
        <button
          type="button"
          className="arrange-move"
          aria-label={`Move ${name} down`}
          disabled={last}
          onClick={() => onMove(1)}
        >
          <Icon name="down" size={20} />
        </button>
      </span>
      <input
        type="checkbox"
        role="switch"
        className="toggle"
        aria-label={`Show ${name} on my page`}
        checked={on}
        disabled={locked}
        onChange={(e) => onTurn(e.target.checked)}
      />
    </li>
  )
}

/**
 * "Order of your page" (owner, 26 Dec 2026: arranging must never open something else). Only two things happen
 * here: a part moves, or it is shown or hidden. Each is saved straight away.
 */
export default function Arrange() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const { edit } = useEditContent(id)
  const qc = useQueryClient()
  const toast = useToast()
  const wide = useWide()
  const [draft, setDraft] = useState<EventContent | null>(null)
  const [said, setSaid] = useState('')
  /** Changes shown here and not yet stored. */
  const waiting = useRef(0)
  const shows = useShows(event.data?.content.look.templateId)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  useEffect(() => {
    if (event.data && !draft) setDraft(event.data.content)
  }, [event.data, draft])

  if (event.isLoading || !draft)
    return event.error ? <ErrorState error={event.error} retry={() => event.refetch()} /> : <Loading />

  const stored = () => qc.getQueryData<EventView>(['event', id])?.content
  const done = (c: EventContent, fn: (c: EventContent) => void) => {
    const next = structuredClone(c)
    fn(next)
    return next
  }
  /**
   * Shown at once; saved one after another, each on what is stored by then, so quick taps never overtake each
   * other and a photo that arrives meanwhile stays. When the last one is in, this list shows what is stored.
   */
  function change(fn: (c: EventContent) => void) {
    setDraft((d) => done(d!, fn))
    waiting.current++
    void edit(fn)
      .catch((e: unknown) => toast(errorMessage(e), 'error'))
      .finally(() => {
        waiting.current--
        const now = stored()
        if (!waiting.current && now) setDraft(now)
      })
  }

  // A part this design has no place for is left out here (and kept, for a design that has).
  const rows = movable(draft.sections).filter((s) => draws(shows, s.type))
  function move(type: SectionType, over: SectionType | undefined) {
    if (!over || type === over) return
    change((c) => moveTo(c, type, over))
    const to = rows.findIndex((s) => s.type === over)
    setSaid(`${SECTION_LABELS[type].name} is now number ${to + 1} of ${rows.length}`)
  }
  /** The names are always first and the thank-you line always last; hidden long ago, they can come back. */
  const fixed = (type: SectionType, words: string) => {
    const off = !isOn(draft, type)
    return (
      <div className="arrange-row arrange-fixed" data-part={type}>
        <span className="arrange-pin" aria-hidden="true">
          <Icon name="lock" size={18} />
        </span>
        <span className="arrange-name">
          <strong>{SECTION_LABELS[type].name}</strong>
          <span className="xs muted">{off ? 'Hidden' : words}</span>
        </span>
        {off && (
          <input
            type="checkbox"
            role="switch"
            className="toggle"
            aria-label={`Show ${SECTION_LABELS[type].name} on my page`}
            checked={false}
            onChange={() => change((c) => turn(c, type, true))}
          />
        )}
      </div>
    )
  }

  return (
    <div className="screen edit-layout">
      <div className="edit-form stack">
        <header className="edit-head">
          <Link to="/page" className="edit-back">
            <Icon name="back" size={20} /> My page
          </Link>
          <h1>Order of your page</h1>
          <p className="muted">
            Guests see this from top to bottom. Use the arrows to move a part. Turn the switch off to hide it.
          </p>
        </header>
        <section className="card arrange-card" aria-label="Parts of your page">
          {fixed('cover', 'Always first')}
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={({ active, over }) => over && move(active.id as SectionType, over.id as SectionType)}
          >
            <SortableContext items={rows.map((s) => s.type)} strategy={verticalListSortingStrategy}>
              <ul>
                {rows.map((s, i) => (
                  <Row
                    key={s.type}
                    section={s}
                    content={draft}
                    first={i === 0}
                    last={i === rows.length - 1}
                    locked={isBuilder(event.data?.role) && (s.type === 'rsvp' || s.type === 'countdown')}
                    onMove={(by) => move(s.type, rows[i + by]?.type)}
                    onTurn={(on) => change((c) => turn(c, s.type, on))}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
          {fixed('footer', 'Always last')}
        </section>
        <p className="sr-only" role="status">
          {said}
        </p>
        <div className="save-bar">
          <Link to="/page" className="btn btn-primary btn-lg btn-block">
            Done
          </Link>
        </div>
      </div>
      {wide && (
        <aside className="edit-preview" aria-label="Live preview">
          <p className="small muted">Live preview</p>
          <Preview eventId={id!} content={draft} />
        </aside>
      )}
    </div>
  )
}
