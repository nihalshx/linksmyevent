import type { PageSettings } from '@linksmyevent/content'
import { useQueryClient } from '@tanstack/react-query'
import { api } from './api'
import type { EventView } from './types'

/** Page settings reach the draft and a live page at once (PUT /v1/events/:id/settings). */
export function useSaveSettings(id: string | null) {
  const qc = useQueryClient()
  return async (settings: PageSettings) => {
    const res = await api<{ event: EventView }>(`/v1/events/${id}/settings`, {
      method: 'PUT',
      json: settings,
    })
    qc.setQueryData(['event', id], res.event)
    return res.event
  }
}
