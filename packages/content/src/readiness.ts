import type { EventContent } from './schema'

export interface ReadinessProblem {
  path: string
  message: string
}

/**
 * A draft can be saved half-done; a page can only go live when guests would understand it.
 * Returns an empty list when the page is ready to publish.
 */
export function publishProblems(content: EventContent): ReadinessProblem[] {
  const problems: ReadinessProblem[] = []
  if (content.functions.length === 0) {
    problems.push({ path: 'functions', message: 'Add at least one function so guests know when and where.' })
  }
  if (content.rsvp.enabled && !content.functions.some((f) => f.rsvpEnabled)) {
    problems.push({ path: 'rsvp', message: 'RSVP is on, but no function asks for replies.' })
  }
  const enabled = (t: string) => content.sections.some((s) => s.type === t && s.enabled)
  if (enabled('livestream') && !content.livestream) {
    problems.push({ path: 'livestream', message: 'Add the live stream link, or hide that section.' })
  }
  if (enabled('faq') && !content.faq?.length) {
    problems.push({ path: 'faq', message: 'Add a question, or hide that section.' })
  }
  return problems
}

/** Sections a template should actually draw: enabled, in order, and with something to show. */
export function visibleSections(content: EventContent) {
  return content.sections.filter((s) => {
    if (!s.enabled) return false
    switch (s.type) {
      case 'story':
        return Boolean(content.story?.text)
      case 'countdown':
        return content.settings.showCountdown
      case 'rsvp':
        return content.rsvp.enabled
      case 'album':
        return content.album.photos.length > 0
      case 'livestream':
        return Boolean(content.livestream)
      case 'links':
        return content.links.length > 0
      case 'faq':
        return Boolean(content.faq?.length)
      default:
        return true
    }
  })
}
