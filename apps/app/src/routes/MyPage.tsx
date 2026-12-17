import { publishProblems, type EventContent, type Section, type SectionType } from '@linksmyevent/content'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import {
  DesignCard,
  firstFreeDesign,
  isLocked,
  PlusNotice,
  sortForOccasion,
} from '../components/DesignPicker'
import { errorMessage, ErrorState, Icon, type IconName, Loading, Sheet, useToast } from '@linksmyevent/ui'
import { MiniPhone } from '../components/MiniPhone'
import { Preview } from '../components/Preview'
import { TryDesign, type TryOn } from '../components/TryDesign'
import { SectionList, useWide } from '../components/SectionList'
import { useCurrentEventId, useEvent, usePublish, useSaveContent, useTemplates } from '../lib/queries'
import { isBuilder, isOwner } from '../lib/role'
import type { TemplateInfo } from '../lib/types'

/** The page's tools, as tiles under the sections (new look, 17 Dec 2026). */
const TILES: { to: string; icon: IconName; tint: string; label: string; hint: string; owner?: boolean }[] = [
  {
    to: '/page/look',
    icon: 'designs',
    tint: '#EAE2FA',
    label: 'Colours and fonts',
    hint: 'What your design offers',
  },
  { to: '/page/music', icon: 'star', tint: '#FCE6CC', label: 'Music', hint: 'A song for your page' },
  {
    to: '/page/settings',
    icon: 'settings',
    tint: '#D7ECF0',
    label: 'Page settings',
    hint: 'Password, bigger text',
  },
  { to: '/more/link', icon: 'edit', tint: '#DDF0E3', label: 'Link name', hint: 'Change my link name' },
  {
    to: '/page/domain',
    icon: 'external',
    tint: '#FFF0D1',
    label: 'Your own domain',
    hint: 'Use an address you own',
    owner: true,
  },
  {
    to: '/page/history',
    icon: 'clock',
    tint: '#F4EEE9',
    label: 'Page history',
    hint: 'Go back to an older save',
  },
]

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
  // Change design: the design being tried on before it is used (preview first, 5 Dec 2026).
  const [trying, setTrying] = useState<TryOn | null>(null)
  const [using, setUsing] = useState(false)
  const wide = useWide()
  const roomy = useWide('(min-width: 900px)')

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

  /** Use this design: saved, and on a live page put on the page in the same tap. */
  async function applyDesign(t: TemplateInfo, palette: string) {
    setUsing(true)
    try {
      await save.mutateAsync({ ...current, look: { ...content.look, templateId: t.id, palette } })
    } catch (err) {
      toast(errorMessage(err), 'error')
      setUsing(false)
      return
    }
    closeDesigns()
    if (willPublish) {
      try {
        await publish.mutateAsync()
        toast(`${t.name} is on your page now. Guests see it within a minute.`)
      } catch (err) {
        // The design is saved; the "Publish changes" card stays until the problem is fixed.
        toast(errorMessage(err), 'error')
      }
    } else toast(`Design changed to ${t.name}`)
    setUsing(false)
  }

  function closeDesigns() {
    setTrying(null)
    setDesignOpen(false)
  }

  const template = templates.data?.find((t) => t.id === content.look.templateId)
  const palette = template?.palettes.find((p) => p.id === content.look.palette) ?? template?.palettes[0]
  // Our team's builder gets the page ready; making it live stays with the couple (Built for you).
  const builder = isBuilder(e.role)
  const needsPublish = !builder && (e.status !== 'live' || e.hasUnpublishedChanges)
  const current = { ...content, sections }
  const willPublish = e.status === 'live' && !builder
  const tryTemplate = trying && templates.data?.find((t) => t.id === trying.templateId)
  const tryFree = () => {
    const free = firstFreeDesign(templates.data ?? [], content.occasion)
    if (free) setTrying({ templateId: free.id, palette: free.palettes[0]!.id })
  }

  return (
    <div className="screen editor">
      <div className="stack mypage">
        <header className="head">
          <div>
            <h1>My page</h1>
            <p className="page-state">
              <span className={`pill ${e.status === 'live' ? 'pill-live' : 'pill-draft'}`}>
                {e.status === 'live' && <i className="live-dot" aria-hidden="true" />}
                {e.status === 'live' ? 'Live' : 'Not live yet'}
              </span>
              <span className="small muted">
                {e.status === 'live'
                  ? e.hasUnpublishedChanges
                    ? 'Your last changes are not on your page yet'
                    : 'Guests see this now'
                  : 'Guests can’t open your link yet'}
              </span>
            </p>
          </div>
        </header>
        <button
          type="button"
          className="btn btn-primary btn-block preview-btn"
          onClick={() => setPreviewOpen(true)}
        >
          <Icon name="eye" /> See my page
        </button>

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
          <MiniPhone content={content} template={template} />
          <div className="design-text">
            <p id="design-h" className="xs muted">
              Your design
            </p>
            <p className="design-name">{template?.name ?? content.look.templateId}</p>
            <p className="small muted">Your words and photos stay when you change it.</p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDesignOpen(true)}>
              Change design
            </button>
          </div>
        </section>

        <section aria-labelledby="sections-h" className="sections-block">
          <h2 id="sections-h">What guests see</h2>
          <p className="small muted">
            Top to bottom. Tap a part to change its words and photos. Drag to change the order.
          </p>
          <div className="card sections-card">
            <SectionList sections={sections} content={current} onToggle={toggle} onReorder={reorder} />
          </div>
        </section>

        {!builder && (
          <section aria-labelledby="yours-h" className="yours-block">
            <h2 id="yours-h">Make it yours</h2>
            <ul className="tiles">
              {TILES.filter((t) => !t.owner || isOwner(e.role)).map((t) => (
                <li key={t.to}>
                  <Link className="tile" to={t.to}>
                    <span className="more-icon" style={{ background: t.tint }} aria-hidden="true">
                      <Icon name={t.icon} size={20} />
                    </span>
                    <span>
                      <strong>{t.label}</strong>
                      <span className="xs muted">
                        {t.to === '/page/look' && palette
                          ? palette.name
                          : t.to === '/more/link'
                            ? e.slug
                            : t.hint}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {wide && (
        <aside className="editor-preview" aria-label="Preview">
          <Preview eventId={e.id} content={current} />
        </aside>
      )}

      <Sheet open={previewOpen} onClose={() => setPreviewOpen(false)} title="Preview" wide>
        <Preview eventId={e.id} content={current} />
      </Sheet>

      <Sheet
        open={designOpen}
        onClose={closeDesigns}
        title={tryTemplate ? tryTemplate.name : 'Change design'}
        wide={Boolean(tryTemplate) && roomy}
      >
        {tryTemplate ? (
          <TryDesign
            event={e}
            content={current}
            template={tryTemplate}
            palette={trying.palette}
            onPalette={(p) => setTrying({ ...trying, palette: p })}
            onBack={() => setTrying(null)}
            onUse={() => void applyDesign(tryTemplate, trying.palette)}
            onTryFree={tryFree}
            using={using}
            willPublish={willPublish}
            roomy={roomy}
          />
        ) : (
          <>
            <p className="small muted">
              Tap a design to see your page in it. Your names, functions and photos stay exactly as they are.
            </p>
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
                    setTrying({
                      templateId: t.id,
                      palette: t.id === content.look.templateId ? content.look.palette : t.palettes[0]!.id,
                    })
                  }
                />
              ))}
            </div>
            {template && isLocked(template, e) && <PlusNotice name={template.name} onUseFree={tryFree} />}
            <button type="button" className="btn btn-primary btn-block" onClick={closeDesigns}>
              Done
            </button>
          </>
        )}
      </Sheet>
    </div>
  )
}
