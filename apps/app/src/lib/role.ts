import type { Role } from './types'

/** What a helper may do (build roadmap Part 6): owners and editors change the page; viewers only look. Our team's
 * builder (Built for you, Part 8d) changes the page's words, design and photos, and nothing else. */
export const canEdit = (role: Role | undefined) => role === 'owner' || role === 'editor' || role === 'builder'
export const isOwner = (role: Role | undefined) => role === 'owner'
export const isBuilder = (role: Role | undefined) => role === 'builder'

/** The screens open to a builder: My page, one section at a time, and Photos. */
const BUILDER_CLOSED = ['rsvp', 'settings', 'save-the-date', 'look', 'music', 'history', 'stats', 'domain']
export const builderMayOpen = (pathname: string) => {
  if (pathname === '/photos' || pathname === '/page') return true
  const section = /^\/page\/([^/]+)$/.exec(pathname)?.[1]
  return !!section && !BUILDER_CLOSED.includes(section)
}
