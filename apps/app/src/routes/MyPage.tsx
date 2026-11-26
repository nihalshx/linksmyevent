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
import { SECTION_LABELS, publishProblems, type EventContent, type Section } from '@linksmyevent/content'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Link, useNavigate } from 'react-router'
import { DesignCard, PaletteDots, sortForOccasion } from '../components/DesignPicker'
import { Icon } from '../components/Icon'
import { Preview } from '../components/Preview'
import { Sheet } from '../components/Sheet'
import { ErrorState, Loading, errorMessage } from '../components/States'
import { useToast } from '../components/Toast'
import { useCurrentEventId, useEvent, usePublish, useSaveContent, useTemplates } from '../lib/queries'

/** True on screens wide enough to show the preview beside the list (matches .editor-preview CSS). */
function useWide() {
  const query = '(min-width: 1180px)'
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => matchMedia(query).matches,
  )
}

function SectionRow({ section, onToggle }: { section: Section; onToggle: (on: boolean) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section.type,
  })
  const label = SECTION_LABELS[section.type]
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
        <strong>{label.name}</strong>
        <span className="xs muted">{label.hint}</span>
      </Link>
      <input
        type="checkbox"
        role="switch"
        className="toggle"
        aria-label={`Show ${label.name} on my page`}
        checked={section.enabled}
        onChange={(e) => onToggle(e.target.checked)}
      />
    </li>
  )
}

export default function MyPage() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const templates = useTemplates()
  const save = useSaveContent(id)
  const publish = usePublish(id)
  const toast = useToast()
  const navigate = useNavigate()
  const [sections, setSections] = useState<Section[]>([])
  const [designOpen, setDesignOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const wide = useWide()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  useEffect(() => {
    if (event.data) setSections(event.data.content.sections)
  }, [event.data])

  if (event.isLoading) return <Loading />
  if (event.error || !event.data) return <ErrorState error={event.error} retry={() => event.refetch()} />
  const e = event.data
  const content = e.content

  async function store(next: EventContent, message?: string) {
    try {
      await save.mutateAsync(next)
      if (message) toast(message)
    } catch (err) {
      toast(errorMessage(err), 'error')
      setSections(content.sections)
    }
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const from = sections.findIndex((s) => s.type === active.id)
    const to = sections.findIndex((s) => s.type === over.id)
    const next = arrayMove(sections, from, to)
    setSections(next)
    void store({ ...content, sections: next })
  }

  function toggle(type: Section['type'], enabled: boolean) {
    const next = sections.map((s) => (s.type === type ? { ...s, enabled } : s))
    setSections(next)
    void store({ ...content, sections: next })
  }

  async function goLive() {
    const problems = publishProblems(content)
    if (problems.length) {
      toast(problems[0]!.message, 'error')
      if (problems[0]!.path === 'functions') navigate('/page/functions')
      return
    }
    try {
      await publish.mutateAsync()
      toast(
        e.status === 'live' ? 'Published. Everyone sees the changes within a minute.' : 'Your page is live!',
      )
    } catch (err) {
      toast(errorMessage(err), 'error')
    }
  }

  const template = templates.data?.find((t) => t.id === content.look.templateId)
  const palette = template?.palettes.find((p) => p.id === content.look.palette) ?? template?.palettes[0]
  const needsPublish = e.status !== 'live' || e.hasUnpublishedChanges
  const current = { ...content, sections }

  return (
    <div className="screen editor">
      <div className="stack">
        <header className="head">
          <div>
            <h1>My page</h1>
            <p className="muted small">
              {e.status === 'live'
                ? e.hasUnpublishedChanges
                  ? 'Live, with changes not shown yet'
                  : 'Live: guests see this now'
                : 'Not live yet'}
            </p>
          </div>
          {needsPublish && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={goLive}
              disabled={publish.isPending}
            >
              {publish.isPending ? 'Publishing…' : e.status === 'live' ? 'Publish changes' : 'Make it live'}
            </button>
          )}
        </header>

        <section className="card design-row" aria-labelledby="design-h">
          {template && palette && (
            <span
              className="design-swatch"
              style={{ background: palette.vars['--bg'], borderColor: palette.vars['--accent'] }}
              aria-hidden="true"
            />
          )}
          <div className="grow">
            <h2 id="design-h">Design</h2>
            <p className="small muted">
              {template
                ? `${template.name}${palette ? `, ${palette.name.toLowerCase()}` : ''}`
                : content.look.templateId}
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDesignOpen(true)}>
            Change design
          </button>
        </section>

        <section className="card" style={{ padding: '8px 12px' }} aria-labelledby="sections-h">
          <div className="spread" style={{ padding: '8px 4px 4px' }}>
            <h2 id="sections-h">Sections</h2>
            <span className="xs muted">Drag to reorder · tap to change</span>
          </div>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={sections.map((s) => s.type)} strategy={verticalListSortingStrategy}>
              <ul className="sections">
                {sections.map((s) => (
                  <SectionRow key={s.type} section={s} onToggle={(on) => toggle(s.type, on)} />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        </section>

        <button type="button" className="btn btn-dark preview-btn" onClick={() => setPreviewOpen(true)}>
          <Icon name="eye" /> Preview my page
        </button>
      </div>

      {wide && (
        <aside className="editor-preview" aria-label="Preview">
          <Preview eventId={e.id} content={current} />
        </aside>
      )}

      <Sheet open={previewOpen} onClose={() => setPreviewOpen(false)} title="Preview" wide>
        <Preview eventId={e.id} content={current} />
      </Sheet>

      <Sheet open={designOpen} onClose={() => setDesignOpen(false)} title="Change design">
        <p className="small muted">Your names, functions and photos stay exactly as they are.</p>
        <div className="designs">
          {sortForOccasion(templates.data ?? [], content.occasion).map((t) => (
            <DesignCard
              key={t.id}
              template={t}
              content={content}
              palette={t.id === content.look.templateId ? content.look.palette : t.palettes[0]!.id}
              selected={t.id === content.look.templateId}
              onSelect={() =>
                void store(
                  { ...current, look: { ...content.look, templateId: t.id, palette: t.palettes[0]!.id } },
                  `Design changed to ${t.name}`,
                )
              }
            />
          ))}
        </div>
        {template && (
          <div className="stack" style={{ gap: 8 }}>
            <p className="label">Colours</p>
            <PaletteDots
              template={template}
              value={palette?.id ?? ''}
              onChange={(p) => void store({ ...current, look: { ...content.look, palette: p } })}
            />
          </div>
        )}
        <button type="button" className="btn btn-primary btn-block" onClick={() => setDesignOpen(false)}>
          Done
        </button>
      </Sheet>
    </div>
  )
}
