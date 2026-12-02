import type { Role } from './types'

/** What a helper may do (build roadmap Part 6): owners and editors change the page; viewers only look. */
export const canEdit = (role: Role | undefined) => role === 'owner' || role === 'editor'
export const isOwner = (role: Role | undefined) => role === 'owner'
