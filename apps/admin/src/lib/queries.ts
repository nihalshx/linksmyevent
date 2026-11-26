import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useToast } from '@linksmyevent/ui'
import { api } from './api'
import type {
  AuditEntry,
  EventDetail,
  EventRow,
  Me,
  ReportRow,
  ReportStatus,
  Stats,
  TemplateRow,
  UserDetail,
  UserRow,
  ViewAs,
} from './types'

const qs = (params: Record<string, string | undefined>) => {
  const s = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1])))
  return s.size ? `?${s}` : ''
}

export const useMe = () =>
  useQuery({ queryKey: ['me'], queryFn: () => api<Me>('/v1/admin/me'), retry: false, staleTime: 60_000 })

export const useOverview = (enabled = true) =>
  useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: () =>
      api<{ stats: Stats; recentUsers: UserRow[]; openReports: ReportRow[] }>('/v1/admin/overview'),
    enabled,
  })

export const useUsers = (q: string) =>
  useQuery({
    queryKey: ['admin', 'users', q],
    queryFn: () => api<{ users: UserRow[] }>(`/v1/admin/users${qs({ q })}`),
    placeholderData: keepPreviousData,
  })

export const useUser = (id: string | null) =>
  useQuery({
    queryKey: ['admin', 'user', id],
    queryFn: () => api<UserDetail>(`/v1/admin/users/${id}`),
    enabled: Boolean(id),
  })

/** Every load is written to the audit log, so it only runs when staff ask for it. */
export const useViewAs = (id: string | null) =>
  useQuery({
    queryKey: ['admin', 'view-as', id],
    queryFn: () => api<ViewAs>(`/v1/admin/users/${id}/view`),
    enabled: Boolean(id),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })

export const useEvents = (q: string, status: string) =>
  useQuery({
    queryKey: ['admin', 'events', q, status],
    queryFn: () => api<{ events: EventRow[] }>(`/v1/admin/events${qs({ q, status })}`),
    placeholderData: keepPreviousData,
  })

export const useEvent = (id: string | null) =>
  useQuery({
    queryKey: ['admin', 'event', id],
    queryFn: () => api<EventDetail>(`/v1/admin/events/${id}`),
    enabled: Boolean(id),
  })

export const useTemplates = () =>
  useQuery({
    queryKey: ['admin', 'templates'],
    queryFn: () => api<{ templates: TemplateRow[] }>('/v1/admin/templates'),
  })

export const useReports = (status: ReportStatus, enabled = true) =>
  useQuery({
    queryKey: ['admin', 'reports', status],
    queryFn: () => api<{ reports: ReportRow[] }>(`/v1/admin/reports${qs({ status })}`),
    enabled,
  })

export const useAudit = (targetType: string) =>
  useQuery({
    queryKey: ['admin', 'audit', targetType],
    queryFn: () => api<{ entries: AuditEntry[] }>(`/v1/admin/audit${qs({ targetType })}`),
    placeholderData: keepPreviousData,
  })

/** A staff action (POST). Refreshes every admin list and says what happened. */
export function useAction() {
  const qc = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationFn: ({ path, body }: { path: string; body?: Record<string, unknown>; done: string }) =>
      api<{ ok: true }>(path, { method: 'POST', json: body ?? {} }),
    onSuccess: async (_d, v) => {
      toast(v.done)
      await qc.invalidateQueries({ queryKey: ['admin'] })
    },
  })
}
