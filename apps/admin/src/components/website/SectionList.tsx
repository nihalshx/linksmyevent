import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { HomeSection, SectionId } from '@linksmyevent/content'
import { Icon } from '@linksmyevent/ui'
import { SECTION_NAMES } from '../../lib/website'

/** "Sections, in order" (board AdminWebsite): drag a row, or use its arrows; the switch shows or hides it. */
export function SectionList({
  sections,
  current,
  onPick,
  onChange,
}: {
  sections: HomeSection[]
  current: SectionId
  onPick: (id: SectionId) => void
  onChange: (next: HomeSection[]) => void
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const move = (from: number, to: number) => {
    if (to < 0 || to >= sections.length) return
    onChange(arrayMove(sections, from, to))
  }
  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    move(
      sections.findIndex((s) => s.id === active.id),
      sections.findIndex((s) => s.id === over.id),
    )
  }
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
        <ul className="site-sections" aria-label="Sections, in order">
          {sections.map((s, i) => (
            <Row
              key={s.id}
              section={s}
              picked={s.id === current}
              first={i === 0}
              last={i === sections.length - 1}
              onPick={() => onPick(s.id)}
              onUp={() => move(i, i - 1)}
              onDown={() => move(i, i + 1)}
              onShown={(shown) => onChange(sections.map((x) => (x.id === s.id ? { ...x, shown } : x)))}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}

function Row({
  section,
  picked,
  first,
  last,
  onPick,
  onUp,
  onDown,
  onShown,
}: {
  section: HomeSection
  picked: boolean
  first: boolean
  last: boolean
  onPick: () => void
  onUp: () => void
  onDown: () => void
  onShown: (shown: boolean) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section.id,
  })
  const name = SECTION_NAMES[section.id]
  return (
    <li
      ref={setNodeRef}
      data-id={section.id}
      className="site-section-row"
      data-picked={picked ? '' : undefined}
      data-dragging={isDragging ? '' : undefined}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button type="button" className="drag" aria-label={`Drag ${name}`} {...attributes} {...listeners}>
        <Icon name="drag" size={18} />
      </button>
      <button
        type="button"
        className="site-section-pick"
        aria-current={picked ? 'true' : undefined}
        onClick={onPick}
      >
        <strong>{name}</strong>
        <span className="muted small">{section.shown ? 'Shown' : 'Hidden'}</span>
      </button>
      <span className="site-section-moves">
        <button
          type="button"
          className="icon-btn"
          aria-label={`Move ${name} up`}
          disabled={first}
          onClick={onUp}
        >
          ↑
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label={`Move ${name} down`}
          disabled={last}
          onClick={onDown}
        >
          ↓
        </button>
      </span>
      <input
        type="checkbox"
        role="switch"
        className="toggle"
        aria-label={`Show ${name}`}
        checked={section.shown}
        onChange={(e) => onShown(e.target.checked)}
      />
    </li>
  )
}
