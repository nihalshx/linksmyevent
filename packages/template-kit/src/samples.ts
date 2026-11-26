import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { EventContentSchema, type EventContent } from '@linksmyevent/content'

export const SAMPLES_DIR = join(import.meta.dirname, '..', '..', 'content', 'samples')
export const PHOTOS_DIR = join(import.meta.dirname, '..', 'sample-photos')

export function sampleNames(): string[] {
  return readdirSync(SAMPLES_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort()
}

export function loadSample(name: string): EventContent {
  return EventContentSchema.parse(JSON.parse(readFileSync(join(SAMPLES_DIR, name), 'utf8')))
}
