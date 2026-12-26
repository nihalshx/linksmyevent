import type { EventContent } from '@linksmyevent/content'
import { renderEventPage, type TemplateBundle } from '@linksmyevent/renderer'

/** Render a page the way the render worker does, with local URLs for photos and files. */
export function renderLocal(
  bundle: TemplateBundle,
  content: EventContent,
  options: {
    origin: string
    palette?: string | undefined
    intro?: boolean
    showBadge?: boolean
    now?: Date
    /** The couple's preview in the account: on the page itself, or starting on the opening. */
    preview?: 'page' | 'opening'
  } = {
    origin: 'http://localhost',
  },
) {
  const id = bundle.manifest.id
  const version = bundle.manifest.version
  const look = { ...content.look, templateId: id, palette: options.palette ?? content.look.palette }
  if (!options.intro) look.introAnimation = 'none'
  return renderEventPage({
    bundle,
    content: { ...content, look },
    runtime: {
      eventId: 'evt_preview',
      pageUrl: `${options.origin}/`,
      rsvpUrl: '/_rsvp',
      showBadge: options.showBadge ?? true,
      now: options.now ?? new Date(),
      assetBase: `/_t/${id}@${version}`,
      runtimeBase: '/_lme',
      icsBase: '/_ics/evt_preview',
      preview: options.preview !== undefined,
      opening: options.preview === 'opening',
      reportUrl: 'https://linksmyevent.com/report',
      mediaUrl: (ref, w) => `/_m/evt_preview/${ref.id}/${w}.webp`,
    },
  })
}
