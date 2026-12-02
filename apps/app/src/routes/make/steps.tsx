import {
  FUNCTION_SUGGESTIONS,
  MAKE_FUNCTION_LIMIT,
  OCCASION_LABELS,
  OCCASIONS,
  draftToContent,
} from '@linksmyevent/content'
import { Icon, Loading, TextField } from '@linksmyevent/ui'
import { useMemo, useState, type ReactNode } from 'react'
import { DesignCard, PaletteDots } from '../../components/DesignPicker'
import { KIND, PAIRS, mainFunction, previewDraft, type DraftInProgress, type MakeStep } from '../../lib/draft'
import { SITE_URL } from '../../lib/site'
import type { TemplateInfo } from '../../lib/types'

/** One question per screen (boards MakePage, MakePagePhone). The words are the boards'. */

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

function What({ draft, update }: StepProps) {
  return (
    <>
      <Head title="What are you celebrating?" sub="Pick one. You can make more pages later." />
      <div className="row-wrap make-chips">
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
    </>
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
      </div>
    </>
  )
}

function Functions({ draft, update }: StepProps) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const ideas = FUNCTION_SUGGESTIONS[draft.occasion]
  const own = draft.functions.filter((f) => !ideas.includes(f))
  const full = draft.functions.length >= MAKE_FUNCTION_LIMIT

  // Ideas keep their usual order (haldi before the wedding); their own ones follow, in the order added.
  function toggle(fn: string) {
    const on = new Set(draft.functions)
    if (on.has(fn)) on.delete(fn)
    else if (!full) on.add(fn)
    update({ functions: [...ideas.filter((i) => on.has(i)), ...own.filter((o) => on.has(o))] })
  }

  function add() {
    const clean = name.trim().replace(/\s+/g, ' ')
    if (!clean) return setProblem('Please add a name for this function.')
    if (draft.functions.some((f) => f.toLowerCase() === clean.toLowerCase()))
      return setProblem('That one is already on your page.')
    update({ functions: [...draft.functions, clean] })
    setName('')
    setProblem(null)
    setAdding(false)
  }

  return (
    <>
      <Head
        title="Which functions are you having?"
        sub="Pick all that apply. Add times and places for each one later."
      />
      <div className="row-wrap make-chips">
        {[...ideas, ...own].map((fn) => {
          const on = draft.functions.includes(fn)
          return (
            <button
              key={fn}
              type="button"
              className="chip"
              aria-pressed={on}
              disabled={!on && full}
              onClick={() => toggle(fn)}
            >
              <Icon name={on ? 'check' : 'plus'} size={16} />
              {fn}
            </button>
          )
        })}
        {!full && (
          <button
            type="button"
            className="chip chip-add"
            aria-expanded={adding}
            onClick={() => setAdding((a) => !a)}
          >
            <Icon name="plus" size={16} />
            Something else
          </button>
        )}
      </div>
      {adding && (
        <div className="make-add">
          <TextField
            label="Function name"
            placeholder="Mehendi night"
            value={name}
            maxLength={60}
            error={problem}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add()
              }
            }}
            autoFocus
          />
          <button type="button" className="btn btn-secondary" onClick={add}>
            Add
          </button>
        </div>
      )}
      {full && <p className="hint">That’s {MAKE_FUNCTION_LIMIT} for now. You can add more later.</p>}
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
  return (
    <>
      <Head
        title="Pick a design"
        sub="Try any design with your names. Change it any time; your words stay."
      />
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
      <a className="make-more" href={`${SITE_URL}/templates`}>
        See all designs
      </a>
    </>
  )
}

function Colours({ draft, update, designs, designsLoading }: StepProps) {
  const current = designs.find((t) => t.id === draft.look.templateId)
  return (
    <>
      <Head title="Pick your colours" sub="Each design offers its own." />
      {designsLoading || !current ? (
        <Loading />
      ) : current.palettes.length > 1 ? (
        <PaletteDots
          template={current}
          value={draft.look.palette}
          onChange={(palette) => update({ look: { templateId: current.id, palette } })}
        />
      ) : (
        <p className="muted">{current.name} comes in one set of colours.</p>
      )}
    </>
  )
}

const BODIES: Record<MakeStep, (p: StepProps) => ReactNode> = {
  what: What,
  names: Names,
  functions: Functions,
  when: When,
  design: Design,
  colours: Colours,
}

export function StepBody({ step, ...props }: StepProps & { step: MakeStep }) {
  const Body = BODIES[step]
  return <Body {...props} />
}
