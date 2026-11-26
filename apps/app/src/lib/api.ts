import { createApi } from '@linksmyevent/ui'

/** Talks to workers/api with the session cookie. Errors carry the API's plain-word message. */
export const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8787'

export { ApiError } from '@linksmyevent/ui'
export const api = createApi(API_URL)

export const mediaUrl = (eventId: string, mediaId: string, w: 400 | 800 | 1600 = 400) =>
  `${API_URL}/v1/events/${eventId}/media/${mediaId}/${w}.webp`
