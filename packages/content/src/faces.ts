import { z } from 'zod'

/**
 * "Find yourself by face" in the Pro album (build roadmap Part 8d). A face is 128 numbers, worked out on the
 * couple's own phone or computer while photos upload. The numbers are personal data: they stay with the album,
 * never reach guests, logs or exports, and are deleted with the album or when the couple turns faces off.
 */

export const FACE_DIMS = 128
/** Two faces this close are the same person. */
export const FACE_MATCH = 0.5
/** Two groups whose middles are this close are merged by "tidy". */
export const FACE_MERGE = 0.4
/** Guests see a person only when they are in at least this many photos. */
export const FACE_MIN_PHOTOS = 2
export const FACES_PER_PHOTO = 20

export const FaceSchema = z
  .object({ d: z.array(z.number().finite().min(-1).max(1)).length(FACE_DIMS) })
  .strict()
/** The faces found in one photo. */
export const FacesSchema = z.array(FaceSchema).max(FACES_PER_PHOTO)
export type Face = z.infer<typeof FaceSchema>

export function faceDistance(a: number[], b: number[]): number {
  let sum = 0
  for (let i = 0; i < FACE_DIMS; i++) sum += ((a[i] ?? 0) - (b[i] ?? 0)) ** 2
  return Math.sqrt(sum)
}

/** The group this face belongs to: the nearest one within FACE_MATCH, or null for a new person. */
export function nearestGroup(d: number[], groups: { id: string; centre: number[] }[]): string | null {
  let best: string | null = null
  let nearest = FACE_MATCH
  for (const g of groups) {
    const far = faceDistance(d, g.centre)
    if (far <= nearest) {
      nearest = far
      best = g.id
    }
  }
  return best
}

/** A group's middle after one more face joins the `n` it was made of. */
export function addToCentre(centre: number[], n: number, d: number[]): number[] {
  return centre.map((c, i) => (c * n + (d[i] ?? 0)) / (n + 1))
}
