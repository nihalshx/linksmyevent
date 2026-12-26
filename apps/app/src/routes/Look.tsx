import { errorMessage, ErrorState, Loading, useToast } from '@linksmyevent/ui'
import { useEffect, useState } from 'react'
import { PaletteDots } from '../components/DesignPicker'
import { Preview } from '../components/Preview'
import { useCurrentEventId, useEvent, usePublish, useEditContent, useTemplates } from '../lib/queries'

/**
 * Colours, fonts and opening (board LookPicker; plan 2026-12-02-page-features): what the page's design
 * offers, with the real page shown as it would look. The opening shows only for designs that offer more
 * than one; none does yet.
 */
interface Choice {
  palette: string
  fonts: string | undefined
  intro: string | undefined
}

/** A radio button with a name and an optional line under it. */
function Option({
  name,
  hint,
  checked,
  onPick,
}: {
  name: string
  hint?: string
  checked: boolean
  onPick: () => void
}) {
  return (
    <button type="button" role="radio" aria-checked={checked} className="look-option" onClick={onPick}>
      <span className="look-name">{name}</span>
      {hint && <span className="small muted">{hint}</span>}
    </button>
  )
}

const OPENING_NAMES: Record<string, string> = { none: 'Guests see your cover at once' }

export default function Look() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const templates = useTemplates()
  const { edit, isPending } = useEditContent(id)
  const publish = usePublish(id)
  const toast = useToast()
  const [choice, setChoice] = useState<Choice | null>(null)

  useEffect(() => {
    const look = event.data?.content.look
    if (look && !choice) setChoice({ palette: look.palette, fonts: look.fonts, intro: look.introAnimation })
  }, [event.data, choice])

  if (event.isLoading || templates.isLoading || (event.data && !choice)) return <Loading />
  if (!event.data || !templates.data || !choice)
    return <ErrorState error={event.error ?? templates.error} retry={() => void event.refetch()} />
  const e = event.data
  const design = templates.data.find((t) => t.id === e.content.look.templateId)
  if (!design) return <ErrorState error={new Error('That design is not available right now.')} />
  const fonts = design.fontChoices ?? []
  const fontChoice = fonts.some((f) => f.id === choice.fonts) ? choice.fonts : undefined
  const openings = design.editable?.introAnimation ? design.introAnimations : []
  const busy = isPending || publish.isPending

  // The page with the choices on it: the preview shows it, Save keeps it.
  const look = { ...e.content.look, palette: choice.palette }
  if (fontChoice) look.fonts = fontChoice
  else delete look.fonts
  if (openings.length > 1 && choice.intro) look.introAnimation = choice.intro
  const chosen = { ...e.content, look }

  async function store() {
    try {
      await edit((c) => (c.look = { ...look, templateId: c.look.templateId }))
      if (e.status === 'live') await publish.mutateAsync()
      toast('Your page has the new look.')
    } catch (err) {
      toast(errorMessage(err), 'error')
    }
  }

  return (
    <div className="screen settings-screen">
      <div className="stack" style={{ gap: 6 }}>
        <h1>{openings.length > 1 ? 'Colours, fonts and opening' : 'Colours and fonts'}</h1>
        <p className="muted">{design.name} offers these. Every design offers its own.</p>
      </div>
      <Preview eventId={e.id} content={chosen} showModes={false} />

      <section className="card settings-group" aria-labelledby="look-colours">
        <h2 id="look-colours">Colours</h2>
        {design.palettes.length > 1 ? (
          <PaletteDots
            template={design}
            value={choice.palette}
            onChange={(palette) => setChoice({ ...choice, palette })}
          />
        ) : (
          <p className="muted">{design.name} comes in one set of colours.</p>
        )}
      </section>

      {fonts.length > 0 && (
        <section className="card settings-group" aria-labelledby="look-fonts">
          <h2 id="look-fonts">Fonts</h2>
          <div className="look-options" role="radiogroup" aria-labelledby="look-fonts">
            <Option
              name="As designed"
              checked={!fontChoice}
              onPick={() => setChoice({ ...choice, fonts: undefined })}
            />
            {fonts.map((f) => (
              <Option
                key={f.id}
                name={f.name}
                hint={f.hint}
                checked={fontChoice === f.id}
                onPick={() => setChoice({ ...choice, fonts: f.id })}
              />
            ))}
          </div>
        </section>
      )}

      {openings.length > 1 && (
        <section className="card settings-group" aria-labelledby="look-opening">
          <h2 id="look-opening">Opening</h2>
          <div className="look-options" role="radiogroup" aria-labelledby="look-opening">
            {openings.map((o) => (
              <Option
                key={o}
                name={OPENING_NAMES[o] ?? o.replace(/-/g, ' ')}
                checked={(choice.intro ?? 'none') === o}
                onPick={() => setChoice({ ...choice, intro: o })}
              />
            ))}
          </div>
          <p className="hint">
            Guests who ask their phone for less motion always see the page without the opening.
          </p>
        </section>
      )}

      <div className="settings-save">
        {e.status === 'live' && (
          <p className="small muted">
            Guests see the new look as soon as you save.
            {e.hasUnpublishedChanges && ' Your other changes go live with it.'}
          </p>
        )}
        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          disabled={busy}
          onClick={() => void store()}
        >
          {busy ? 'Saving…' : e.status === 'live' ? 'Save and publish' : 'Save'}
        </button>
      </div>
    </div>
  )
}
