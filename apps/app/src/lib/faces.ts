import { FACES_PER_PHOTO } from '@linksmyevent/content'
import type * as FaceApiModule from '@vladmandic/face-api'
import { api, API_URL } from './api'

/**
 * "Find yourself by face" (build roadmap Part 8d): faces are found here, on the couple's own phone or computer,
 * while photos upload. The library and its models (about 13 MB) load only when face search is on, from this
 * website; no photo and no face goes to another service. Only each face's numbers and a small picture of it
 * go to our API, which groups them into people.
 */

type FaceApi = typeof FaceApiModule
let loading: Promise<FaceApi> | null = null

function load(): Promise<FaceApi> {
  loading ??= (async () => {
    const faceapi = await import('@vladmandic/face-api')
    const models = `${import.meta.env.BASE_URL}face-models`
    await Promise.all([
      faceapi.nets.ssdMobilenetv1.loadFromUri(models),
      faceapi.nets.faceLandmark68Net.loadFromUri(models),
      faceapi.nets.faceRecognitionNet.loadFromUri(models),
    ])
    return faceapi
  })().catch((e: unknown) => {
    loading = null
    throw e
  })
  return loading
}

export interface FoundFace {
  d: number[]
  picture: Blob
}

/** Faces too small to tell apart (a crowd far away) are left out. */
const MIN_FACE = 56
const PICTURE = 96

function toBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.8))
}

/** The faces in one photo (its 1600 px copy), the largest first. */
export async function findFaces(photo: Blob): Promise<FoundFace[]> {
  const faceapi = await load()
  const bitmap = await createImageBitmap(photo)
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0)
  bitmap.close()
  const found = await faceapi
    .detectAllFaces(canvas, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.6 }))
    .withFaceLandmarks()
    .withFaceDescriptors()
  const faces = found
    .filter((f) => Math.min(f.detection.box.width, f.detection.box.height) >= MIN_FACE)
    .sort((a, b) => b.detection.box.area - a.detection.box.area)
    .slice(0, FACES_PER_PHOTO)
  const out: FoundFace[] = []
  const small = document.createElement('canvas')
  small.width = PICTURE
  small.height = PICTURE
  const ctx = small.getContext('2d')!
  for (const f of faces) {
    // A square around the face with a little room, kept inside the photo.
    const { x, y, width, height } = f.detection.box
    const side = Math.min(Math.max(width, height) * 1.4, canvas.width, canvas.height)
    const left = Math.min(Math.max(0, x + width / 2 - side / 2), canvas.width - side)
    const top = Math.min(Math.max(0, y + height / 2 - side / 2), canvas.height - side)
    ctx.drawImage(canvas, left, top, side, side, 0, 0, PICTURE, PICTURE)
    const picture = await toBlob(small)
    // Older Safari cannot make WebP: this face is left out rather than sent in a form we would refuse.
    if (!picture || picture.type !== 'image/webp') continue
    out.push({ d: Array.from(f.descriptor, (v) => Math.max(-1, Math.min(1, v))), picture })
  }
  return out
}

/** Look for faces in one album photo and tell the API. Throws when it cannot be done here. */
export async function sendFaces(eventId: string, photoId: string, photo: Blob) {
  const faces = await findFaces(photo)
  const form = new FormData()
  form.set('faces', JSON.stringify(faces.map((f) => ({ d: f.d }))))
  faces.forEach((f, i) => form.set(`face${i}`, f.picture, 'face.webp'))
  const res = await fetch(`${API_URL}/v1/events/${eventId}/album/photos/${photoId}/faces`, {
    method: 'POST',
    body: form,
    credentials: 'include',
  })
  if (!res.ok) throw new Error('faces')
  return faces.length
}

/** A photo already in the album, for "Find faces in the photos already here". */
export async function sendFacesOfStored(eventId: string, photoId: string) {
  const res = await fetch(`${API_URL}/v1/events/${eventId}/album/photos/${photoId}/1600.webp`, {
    credentials: 'include',
  })
  if (!res.ok) throw new Error('photo')
  return sendFaces(eventId, photoId, await res.blob())
}

/** One person found twice becomes one. */
export const tidyFaces = (eventId: string) =>
  api(`/v1/events/${eventId}/album/faces/tidy`, { method: 'POST', json: {} }).catch(() => undefined)

export interface FacesInfo {
  on: boolean
  faces: { id: string; photos: number; hidden: boolean }[]
  /** Photos nobody has looked for faces in yet, and the first of them. */
  waiting: number
  next: string[]
}
export const faceUrl = (eventId: string, faceId: string) =>
  `${API_URL}/v1/events/${eventId}/album/faces/${faceId}.webp`
