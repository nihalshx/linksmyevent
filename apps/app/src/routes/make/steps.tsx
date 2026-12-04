import { OCCASION_LABELS, OCCASIONS, draftToContent } from '@linksmyevent/content'
import { Loading, TextField } from '@linksmyevent/ui'
import { useMemo, type ReactNode } from 'react'
import { DesignCard, PaletteDots } from '../../components/DesignPicker'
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
  return (
    <>
      <Head title="Pick a design" sub="Try any design, free. Change it any time; your words stay." />
      <div className="stack" style={{ gap: 8 }}>
        <p className="label" id="make-for">
          It’s for a
        </p>
        <div className="row-wrap make-chips" role="group" aria-labelledby="make-for">
          {OCCASIONS.map((o) => (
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
        <div className="designs" role="group" aria-label="Design">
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
