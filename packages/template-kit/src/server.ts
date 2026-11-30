/**
 * The checker for a Worker (design uploads in admin): checks 1–6 and 8 on a design's files in memory, with the
 * sample couples and photo sizes built in. No file system; `pnpm check` runs the same checks (check/core.ts).
 */
import { EventContentSchema, type EventContent } from '@linksmyevent/content'
import anniversary from '@linksmyevent/content/samples/anniversary.json'
import babyShower from '@linksmyevent/content/samples/baby-shower.json'
import birthday from '@linksmyevent/content/samples/birthday.json'
import christmas from '@linksmyevent/content/samples/christmas.json'
import engagement from '@linksmyevent/content/samples/engagement.json'
import longNames from '@linksmyevent/content/samples/long-names.json'
import malayalam from '@linksmyevent/content/samples/malayalam.json'
import noPhotos from '@linksmyevent/content/samples/no-photos.json'
import onam from '@linksmyevent/content/samples/onam.json'
import wedding from '@linksmyevent/content/samples/wedding-5-functions.json'
import photoSizes from '../sample-photos/sizes.json'
import type { DesignFiles } from './bundle-core'
import { checkFiles } from './check/core'

export { bundleFromFiles, ignoredPath, textOf, type DesignFiles } from './bundle-core'
export type { CheckReport, CheckResult } from './check/types'
export { uploadProblem, type Existing } from './upload-rules'

const RAW: Record<string, unknown> = {
  'anniversary.json': anniversary,
  'baby-shower.json': babyShower,
  'birthday.json': birthday,
  'christmas.json': christmas,
  'engagement.json': engagement,
  'long-names.json': longNames,
  'malayalam.json': malayalam,
  'no-photos.json': noPhotos,
  'onam.json': onam,
  'wedding-5-functions.json': wedding,
}

/** Every sample file, as `pnpm check` reads them (packages/content/samples). */
export const SERVER_SAMPLES: Record<string, EventContent> = Object.fromEntries(
  Object.entries(RAW).map(([name, json]) => [name, EventContentSchema.parse(json)]),
)

/**
 * The page script and motion presets after gzip, in bytes (what every page loads besides the design).
 * A test fails when the real scripts grow past this; then raise it.
 */
export const RUNTIME_GZIP = 34_400

const SIZES = photoSizes as Record<string, number>

/** Checks 1–6 and 8 for an uploaded design. Checks 7, 9 and 10 need a browser (the designer's report). */
export function checkUpload(files: DesignFiles) {
  return checkFiles(files, {
    samples: SERVER_SAMPLES,
    photoBytes: (id, width) => SIZES[`${id}/${width}`] ?? 0,
    runtimeGzip: RUNTIME_GZIP,
  })
}
