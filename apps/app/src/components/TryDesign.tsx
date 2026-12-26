import type { EventContent } from '@linksmyevent/content'
import { Icon } from '@linksmyevent/ui'
import { useEffect, useRef } from 'react'
import type { EventView, TemplateInfo } from '../lib/types'
import { isLocked, PaletteDots, PlusNotice } from './DesignPicker'
import { Preview } from './Preview'

/** The design being tried on: which one, and in which colours. */
export interface TryOn {
  templateId: string
  palette: string
}

/**
 * Change design, step two (easy design change, 5 Dec 2026): the couple's own page in the design they tapped,
 * with its colours, before anything changes. "Use this design" makes it theirs; on a live page it goes live
 * in the same tap. A premium design this page can't use yet is shown, with the Plus notice instead.
 */
export function TryDesign({
  event,
  content,
  template,
  palette,
  onPalette,
  onBack,
  onUse,
  onTryFree,
  using,
  willPublish,
  roomy,
}: {
  event: EventView
  /** The page as it is now (sections included); the design and colours are swapped in for the preview. */
  content: EventContent
  template: TemplateInfo
  palette: string
  onPalette: (id: string) => void
  onBack: () => void
  onUse: () => void
  /** Locked premium design: try the first free one instead. */
  onTryFree: () => void
  using: boolean
  /** The page is live and this person may publish: Use this design also puts it on the page. */
  willPublish: boolean
  /** A computer-sized screen: the preview sits beside the choices and can switch to the computer view. */
  roomy: boolean
}) {
  const locked = isLocked(template, event)
  const unchanged = template.id === content.look.templateId && palette === content.look.palette
  const tried: EventContent = { ...content, look: { ...content.look, templateId: template.id, palette } }
  const top = useRef<HTMLDivElement>(null)
  // Opened from further down the list of designs: start at the top, with the design's name in view.
  useEffect(() => {
    for (let el = top.current?.parentElement; el; el = el.parentElement) {
      el.scrollTop = 0
      if (el.tagName === 'DIALOG') break
    }
  }, [template.id])
  return (
    <div className="tryon" ref={top}>
      <div className="tryon-top">
        <button type="button" className="btn btn-secondary btn-sm tryon-back" onClick={onBack}>
          <Icon name="back" size={18} /> Back to designs
        </button>
        <p className="small muted">This is your page in {template.name}. Nothing changes until you choose.</p>
        {template.palettes.length > 1 && (
          <div className="stack" style={{ gap: 8 }}>
            <p className="label">Colours</p>
            <PaletteDots template={template} value={palette} onChange={onPalette} />
          </div>
        )}
      </div>
      <div className="tryon-view">
        <Preview eventId={event.id} content={tried} showModes={roomy} openingFor={template.id} />
      </div>
      <div className="tryon-actions">
        {locked ? (
          <PlusNotice name={template.name} onUseFree={onTryFree} />
        ) : unchanged ? (
          <button type="button" className="btn btn-primary btn-block" onClick={onBack}>
            Keep this design
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-primary btn-block" onClick={onUse} disabled={using}>
              {using ? 'Changing…' : 'Use this design'}
            </button>
            {willPublish && (
              <p className="small muted tryon-note">
                Your page is live, so guests see the new design within a minute.
                {event.hasUnpublishedChanges && ' Your other changes go live with it.'}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
