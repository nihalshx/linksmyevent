import { describe, expect, it } from 'vitest'
import {
  addToCentre,
  FACE_DIMS,
  FACE_MATCH,
  FACES_PER_PHOTO,
  faceDistance,
  FacesSchema,
  nearestGroup,
} from '../src'

/** Face search's maths (plan 2026-12-03-pro-album-faces, Task 6). */

const face = (first: number, rest = 0) => [first, ...Array.from({ length: FACE_DIMS - 1 }, () => rest)]

describe('face numbers', () => {
  it('measures how far apart two faces are', () => {
    expect(faceDistance(face(0), face(0))).toBe(0)
    expect(faceDistance(face(0.3), face(0))).toBeCloseTo(0.3)
    expect(faceDistance(face(0.3), face(-0.1))).toBeCloseTo(0.4)
  })

  it('finds the nearest group within the match distance, or none', () => {
    const groups = [
      { id: 'fce_a', centre: face(0) },
      { id: 'fce_b', centre: face(0.9) },
    ]
    expect(nearestGroup(face(0.1), groups)).toBe('fce_a')
    expect(nearestGroup(face(0.8), groups)).toBe('fce_b')
    expect(nearestGroup(face(0.42), groups)).toBe('fce_a') // closer of the two it could be
    expect(nearestGroup(face(0, 0.2), groups)).toBeNull() // far from both
    expect(nearestGroup(face(FACE_MATCH + 0.01), [groups[0]!])).toBeNull()
    expect(nearestGroup(face(0), [])).toBeNull()
  })

  it('keeps a running middle of a group’s faces', () => {
    const centre = addToCentre(face(0), 1, face(0.4))
    expect(centre[0]).toBeCloseTo(0.2)
    expect(addToCentre(centre, 2, face(0.8))[0]).toBeCloseTo(0.4)
    expect(centre).toHaveLength(FACE_DIMS)
  })

  it('accepts only whole sets of sensible numbers', () => {
    expect(FacesSchema.safeParse([{ d: face(0.1) }]).success).toBe(true)
    expect(FacesSchema.safeParse([]).success).toBe(true)
    expect(FacesSchema.safeParse([{ d: face(0.1).slice(1) }]).success).toBe(false)
    expect(FacesSchema.safeParse([{ d: face(2) }]).success).toBe(false)
    expect(FacesSchema.safeParse([{ d: face(Number.NaN) }]).success).toBe(false)
    expect(FacesSchema.safeParse([{ d: face(0), name: 'Anu' }]).success).toBe(false)
    const many = Array.from({ length: FACES_PER_PHOTO + 1 }, () => ({ d: face(0) }))
    expect(FacesSchema.safeParse(many).success).toBe(false)
  })
})
