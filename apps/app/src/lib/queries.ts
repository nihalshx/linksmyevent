import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import type { EventContent } from '@linksmyevent/content'
import { noteSignedIn } from '@linksmyevent/ui'
import { ApiError, api } from './api'
import type { EventSummaryRow, EventView, GuestsResponse, Me, TemplateInfo, WishesResponse } from './types'

const CURRENT = 'lme:event'
// The page the couple works on, kept in the browser; a switch re-renders the whole app (task 2.13).
const listeners = new Set<() => void>()
let inMemory: string | null = null

export function rememberEvent(id: string) {
  inMemory = id
  try {
    localStorage.setItem(CURRENT, id)
  } catch {
    /* private mode: kept in memory for this visit */
  }
  listeners.forEach((l) => l())
}
function rememberedEvent() {
  try {
    return localStorage.getItem(CURRENT) ?? inMemory
  } catch {
    return inMemory
  }
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
/** The remembered page id, updated the moment the couple switches. */
export const useRememberedEvent = () => useSyncExternalStore(subscribe, rememberedEvent, () => null)

/** Who is signed in. Each answer also updates the note the website's header reads ("My account" or "Sign in"). */
async function fetchMe(): Promise<Me> {
  try {
    const me = await api<Me>('/v1/me')
    noteSignedIn(true)
    return me
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) noteSignedIn(false)
    throw e
  }
}

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: fetchMe, retry: false, staleTime: 60_000 })

export const useEvents = () =>
  useQuery({
    queryKey: ['events'],
    queryFn: async () => (await api<{ events: EventSummaryRow[] }>('/v1/events')).events,
  })

/** The page the couple is working on: the one they last opened, or their most recent. */
export function useCurrentEventId(): { id: string | null; loading: boolean } {
  const events = useEvents()
  const remembered = useRememberedEvent()
  const list = events.data ?? []
  // An empty list from before their first page may be cached; wait for the refresh rather than send them
  // back to /make.
  if (events.isLoading || (events.isFetching && list.length === 0)) return { id: null, loading: true }
  const id = list.find((e) => e.id === remembered)?.id ?? list[0]?.id ?? null
  return { id, loading: false }
}

export const useEvent = (id: string | null) =>
  useQuery({
    queryKey: ['event', id],
    queryFn: async () => (await api<{ event: EventView }>(`/v1/events/${id}`)).event,
    enabled: Boolean(id),
  })

export const useTemplates = () =>
  useQuery({
    queryKey: ['templates'],
    queryFn: async () => (await api<{ templates: TemplateInfo[] }>('/v1/templates')).templates,
    staleTime: 10 * 60_000,
  })

export const useGuests = (id: string | null) =>
  useQuery({
    queryKey: ['guests', id],
    queryFn: () => api<GuestsResponse>(`/v1/events/${id}/guests`),
    enabled: Boolean(id),
  })

/** Guests' wishes for the page (build roadmap Part 8). */
export const useWishes = (id: string | null, enabled = true) =>
  useQuery({
    queryKey: ['wishes', id],
    queryFn: () => api<WishesResponse>(`/v1/events/${id}/wishes`),
    enabled: Boolean(id) && enabled,
  })

/** Save the whole draft. The server validates it with the shared schema. */
export function useSaveContent(id: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (content: EventContent) =>
      (await api<{ event: EventView }>(`/v1/events/${id}/content`, { method: 'PUT', json: { content } }))
        .event,
    // Show the change at once, so a screen opened right after (e.g. editing a section just switched
    // on) starts from it. Put the old page back if the save fails.
    onMutate: async (content) => {
      await qc.cancelQueries({ queryKey: ['event', id] })
      const before = qc.getQueryData<EventView>(['event', id])
      if (before) qc.setQueryData<EventView>(['event', id], { ...before, content })
      return { before }
    },
    onError: (_err, _content, ctx) => {
      if (ctx?.before) qc.setQueryData(['event', id], ctx.before)
    },
    onSuccess: (event) => {
      qc.setQueryData(['event', event.id], event)
      qc.invalidateQueries({ queryKey: ['events'] })
    },
  })
}

export function usePublish(id: string | null) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () =>
      (await api<{ event: EventView }>(`/v1/events/${id}/publish`, { method: 'POST', json: {} })).event,
    onSuccess: (event) => {
      qc.setQueryData(['event', event.id], event)
      qc.invalidateQueries({ queryKey: ['events'] })
    },
  })
}
