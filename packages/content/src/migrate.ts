import { CONTENT_VERSION, EventContentSchema, type EventContent } from './schema'

type Migration = (content: Record<string, unknown>) => Record<string, unknown>

/**
 * migrations[n] upgrades version n to n + 1. When CONTENT_VERSION becomes 2, add
 * `1: (c) => ({ ...c, version: 2, ...newFieldsWithDefaults })` and a test with an old snapshot.
 */
const migrations: Record<number, Migration> = {}

export class ContentVersionError extends Error {}

/** Bring any stored content (drafts, published snapshots) up to the current version and validate it. */
export function migrateContent(raw: unknown): EventContent {
  if (typeof raw !== 'object' || raw === null) throw new ContentVersionError('Content is not an object.')
  let content = raw as Record<string, unknown>
  let version = typeof content.version === 'number' ? content.version : 1
  if (version > CONTENT_VERSION) {
    throw new ContentVersionError(`Content version ${version} is newer than this code (${CONTENT_VERSION}).`)
  }
  while (version < CONTENT_VERSION) {
    const step = migrations[version]
    if (!step) throw new ContentVersionError(`No migration from version ${version}.`)
    content = step(content)
    version += 1
  }
  return EventContentSchema.parse({ ...content, version })
}
