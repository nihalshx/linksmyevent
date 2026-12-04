import { publishProblems, type EventContent, type Section, type SectionType } from '@linksmyevent/content'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import {
  DesignCard,
  firstFreeDesign,
  isLocked,
  PaletteDots,
  PlusNotice,
  sortForOccasion,
} from '../components/DesignPicker'
import { errorMessage, ErrorState, Icon, Loading, Sheet, useToast } from '@linksmyevent/ui'
import { Preview } from '../components/Preview'
import { SectionList, useWide } from '../components/SectionList'
import { useCurrentEventId, useEvent, usePublish, useSaveContent, useTemplates } from '../lib/queries'
import { isBuilder } from '../lib/role'
import { names } from '../lib/words'

const shortDate = (date: string) =>
  new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`))

export default function MyPage() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const templates = useTemplates()
  const save = useSaveContent(id)
  const publish = usePublish(id)
  const toast = useToast()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [sections, setSections] = useState<Section[]>([])
  const designOpen = params.has('design')
  const setDesignOpen = (open: boolean) => setParams(open ? { design: '1' } : {}, { replace: true })
  const [previewOpen, setPreviewOpen] = useState(false)
  const wide = useWide()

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

  function reorder(next: Section[]) {
    setSections(next)
    void store({ ...content, sections: next })
  }

  function toggle(type: SectionType, enabled: boolean) {
    const next = sections.map((s) => (s.type === type ? { ...s, enabled } : s))
    setSections(next)
    void store({ ...content, sections: next })
  }

  async function goLive() {
    // The server refuses it too; say why here instead of trying (the design sheet offers a free one).
    if (template && isLocked(template, e)) {
      toast(
        `${template.name} is a premium design. Pick a free design to go live now, or upgrade to Plus to use it.`,
        'error',
      )
      setDesignOpen(true)
      return
    }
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
  // Our team's builder gets the page ready; making it live stays with the couple (Built for you).
  const builder = isBuilder(e.role)
  const needsPublish = !builder && (e.status !== 'live' || e.hasUnpublishedChanges)
  const current = { ...content, sections }

  const v = palette?.vars ?? {}

  return (
    <div className="screen editor">
      <div className="stack mypage">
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
          <button
            type="button"
            className="btn btn-secondary btn-sm preview-btn"
            onClick={() => setPreviewOpen(true)}
          >
            <Icon name="eye" /> Preview
          </button>
        </header>

        {needsPublish && (
          <section className="card card-warn publish-card">
            <p className="small">
              {e.status === 'live'
                ? 'You have changes that aren’t on your page yet.'
                : 'Your page isn’t live yet. Guests can’t open your link.'}
            </p>
            <button type="button" className="btn btn-primary" onClick={goLive} disabled={publish.isPending}>
              {publish.isPending ? 'Publishing…' : e.status === 'live' ? 'Publish changes' : 'Make it live'}
            </button>
          </section>
        )}

        <section className="card design-card-row" aria-labelledby="design-h">
          <span className="mini-phone" aria-hidden="true">
            <span className="mini-screen" style={{ background: v['--bg'], color: v['--ink'] }}>
              <span className="mini-kicker">Together with our families</span>
              <span className="mini-names">{names(content)}</span>
              <span className="mini-line" style={{ background: v['--accent'] }} />
              <span className="mini-date">{shortDate(content.mainDate)}</span>
            </span>
          </span>
          <div className="design-text">
            <p id="design-h" className="xs muted">
              Design
            </p>
            <p className="design-name">{template?.name ?? content.look.templateId}</p>
            {palette && <p className="small muted">{palette.name}</p>}
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDesignOpen(true)}>
              Change design
            </button>
            {!builder && (
              <>
                <Link className="design-more" to="/page/look">
                  Colours, fonts and opening
                </Link>
                <Link className="design-more" to="/page/settings">
                  Page settings
                </Link>
                <Link className="design-more" to="/page/music">
                  Music
                </Link>
                <Link className="design-more" to="/page/history">
                  Page history
                </Link>
                <Link className="design-more" to="/page/domain">
                  Your own domain
                </Link>
              </>
            )}
          </div>
        </section>

        <section aria-labelledby="sections-h" className="sections-block">
          <h2 id="sections-h">Sections</h2>
          <p className="small muted">Turn a section off to hide it. Drag to change the order.</p>
          <div className="card sections-card">
            <SectionList sections={sections} content={current} onToggle={toggle} onReorder={reorder} />
          </div>
        </section>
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
              locked={isLocked(t, e)}
              onSelect={() =>
                void store(
                  { ...current, look: { ...content.look, templateId: t.id, palette: t.palettes[0]!.id } },
                  `Design changed to ${t.name}`,
                )
              }
            />
          ))}
        </div>
        {template && isLocked(template, e) && (
          <PlusNotice
            name={template.name}
            onUseFree={() => {
              const free = firstFreeDesign(templates.data ?? [], content.occasion)
              if (free)
                void store(
                  {
                    ...current,
                    look: { ...content.look, templateId: free.id, palette: free.palettes[0]!.id },
                  },
                  `Design changed to ${free.name}`,
                )
            }}
          />
        )}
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
