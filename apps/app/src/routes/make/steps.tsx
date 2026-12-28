import { OCCASION_LABELS, OPEN_OCCASIONS, draftToContent } from '@linksmyevent/content'
import { Icon, Loading, TextField } from '@linksmyevent/ui'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { DesignCard, PaletteDots } from '../../components/DesignPicker'
import { MiniPhone } from '../../components/MiniPhone'
import { names } from '../../lib/words'
import { KIND, PAIRS, mainFunction, previewDraft, type DraftInProgress, type MakeStep } from '../../lib/draft'
import { SITE_URL } from '../../lib/site'
import type { TemplateInfo } from '../../lib/types'

/** Design first, then names, then the day (owner, 4 Dec 2026). One thing to do on each screen. */

interface StepProps {
  draft: DraftInProgress
  update: (patch: Partial<DraftInProgress>) => void
  /** Published designs, best for the occasion first. */
  designs: TemplateInfo[]
  designsLoading: boolean
}

function Head({ title, sub }: { title: ReactNode; sub: ReactNode }) {
  return (
    <div className="stack" style={{ gap: 8 }}>
      <h1 id="make-title">{title}</h1>
      <p className="muted">{sub}</p>
    </div>
  )
}

function Names({ draft, update }: StepProps) {
  return (
    <>
      <Head title={`Whose ${KIND[draft.occasion]} is it?`} sub="First names are enough." />
      <div className="stack">
        <TextField
          label="First name"
          value={draft.primary}
          onChange={(e) => update({ primary: e.target.value })}
          autoComplete="off"
          maxLength={80}
          autoFocus
        />
        {PAIRS.has(draft.occasion) && (
          <TextField
            label="Second name"
            value={draft.secondary}
            onChange={(e) => update({ secondary: e.target.value })}
            autoComplete="off"
            maxLength={80}
          />
        )}
        {draft.occasion === 'anniversary' && (
          <TextField
            label="Which year did you marry? (optional)"
            hint="Your page will say how many years you have been together."
            placeholder="2002"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={draft.marriedYear}
            onChange={(e) => update({ marriedYear: e.target.value })}
          />
        )}
      </div>
    </>
  )
}

function When({ draft, update }: StepProps) {
  return (
    <>
      <Head
        title={`When and where is the ${KIND[draft.occasion]}?`}
        sub="The main day. Other functions get their own times later."
      />
      <div className="make-two">
        <TextField
          label="Date"
          type="date"
          value={draft.date}
          onChange={(e) => update({ date: e.target.value })}
        />
        <TextField
          label="Time"
          type="time"
          value={draft.time}
          onChange={(e) => update({ time: e.target.value })}
        />
      </div>
      <TextField
        label="Place"
        placeholder="Temple Hall, Kochi"
        value={draft.place}
        maxLength={120}
        onChange={(e) => update({ place: e.target.value })}
      />
      <TextField
        label="Google Maps link (optional)"
        inputMode="url"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        value={draft.mapsUrl}
        maxLength={500}
        hint="In Google Maps, tap Share on the place and copy the link. Guests get one-tap directions."
        onChange={(e) => update({ mapsUrl: e.target.value })}
      />
    </>
  )
}

function Design({ draft, update, designs, designsLoading }: StepProps) {
  // The cards show their names and date on each design.
  const content = useMemo(() => draftToContent(previewDraft(draft)), [draft])
  const current = designs.find((t) => t.id === draft.look.templateId)
  // On a phone the designs swipe sideways: bring the picked one into view.
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const strip = row.current
    const picked = strip?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!strip || !picked || strip.scrollWidth <= strip.clientWidth) return
    strip.scrollLeft += picked.getBoundingClientRect().left - strip.getBoundingClientRect().left - 16
  }, [draft.look.templateId, designs.length])
  return (
    <>
      <Head title="Pick a design" sub="Try any design, free. Change it any time; your words stay." />
      <div className="stack" style={{ gap: 8 }}>
        <p className="label" id="make-for">
          It’s for a
        </p>
        <div className="make-chips" role="group" aria-labelledby="make-for">
          {OPEN_OCCASIONS.map((o) => (
            <button
              key={o}
              type="button"
              className="chip"
              aria-pressed={draft.occasion === o}
              onClick={() => o !== draft.occasion && update({ occasion: o, functions: [mainFunction(o)] })}
            >
              {OCCASION_LABELS[o]}
            </button>
          ))}
        </div>
      </div>
      {designsLoading ? (
        <Loading />
      ) : (
        <div className="designs make-designs" role="group" aria-label="Design" ref={row}>
          {designs.map((t) => (
            <DesignCard
              key={t.id}
              template={t}
              content={content}
              palette={draft.look.templateId === t.id ? draft.look.palette : t.palettes[0]!.id}
              selected={draft.look.templateId === t.id}
              onSelect={() => update({ look: { templateId: t.id, palette: t.palettes[0]!.id } })}
            />
          ))}
        </div>
      )}
      {!designsLoading && designs.length > 1 && (
        <p className="xs muted make-swipe">
          {current ? `${current.name} is picked. ` : ''}Swipe to see more designs.
        </p>
      )}
      {current && current.palettes.length > 1 && (
        <div className="stack" style={{ gap: 8 }}>
          <p className="label">Colours</p>
          <PaletteDots
            template={current}
            value={draft.look.palette}
            onChange={(palette) => update({ look: { templateId: current.id, palette } })}
          />
        </div>
      )}
      <a className="make-more" href={`${SITE_URL}/templates`}>
        See all designs
      </a>
    </>
  )
}

const BODIES: Record<MakeStep, (p: StepProps) => ReactNode> = {
  design: Design,
  names: Names,
  when: When,
}

export function StepBody({ step, ...props }: StepProps & { step: MakeStep }) {
  const Body = BODIES[step]
  return <Body {...props} />
}

/** Step 2 on a phone: the page so far, small, beside the names (new look, 18 Dec 2026). */
export function SoFar({
  draft,
  designs,
  html,
  onSee,
}: {
  draft: DraftInProgress
  designs: TemplateInfo[]
  /** The page so far, as the big preview shows it. */
  html?: string | undefined
  onSee: () => void
}) {
  const content = useMemo(() => draftToContent(previewDraft(draft)), [draft])
  const template = designs.find((t) => t.id === draft.look.templateId)
  return (
    <div className="make-sofar">
      <MiniPhone content={content} template={template} html={html} width={92} />
      <div>
        <p className="make-sofar-title">Your page so far</p>
        <p className="small muted">
          {template ? `${template.name}, with your names on it.` : 'With your names on it.'}
        </p>
        <button type="button" className="link-btn" onClick={onSee}>
          See it full size
        </button>
      </div>
    </div>
  )
}

/** Step 3: what they are about to get, in three short lines. */
export function Summary({ draft, designs }: { draft: DraftInProgress; designs: TemplateInfo[] }) {
  const content = useMemo(() => draftToContent(previewDraft(draft)), [draft])
  const template = designs.find((t) => t.id === draft.look.templateId)
  const who = draft.primary.trim() ? names(content) : ''
  const lines = [
    template ? (who ? `${template.name}, for ${who}` : `${template.name} design`) : '',
    'Free to start. No card needed.',
    'You can change every word later.',
  ].filter(Boolean)
  return (
    <ul className="make-summary">
      {lines.map((l) => (
        <li key={l}>
          <Icon name="check" size={18} />
          <span>{l}</span>
        </li>
      ))}
    </ul>
  )
}
