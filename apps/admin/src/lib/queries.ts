import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useToast } from '@linksmyevent/ui'
import { api } from './api'
import type {
  AuditEntry,
  EventDetail,
  EventRow,
  FeedbackRatings,
  FeedbackRow,
  Me,
  Money,
  Ops,
  OverviewExtras,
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
      api<
        {
          stats: Stats
          money: Money | null
          recentUsers: UserRow[]
          openReports: ReportRow[]
          ops: Ops
        } & OverviewExtras
      >('/v1/admin/overview'),
    enabled,
    // The sidebar's counts (open reports, new feedback) stay fresh while admin is left open.
    refetchInterval: 60_000,
  })

export const useUsers = (q: string, plan = '') =>
  useQuery({
    queryKey: ['admin', 'users', q, plan],
    queryFn: () => api<{ users: UserRow[] }>(`/v1/admin/users${qs({ q, plan })}`),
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

/** The audit log, newest first, 100 at a time; the next page loads when staff ask for older ones. */
export const useAudit = (targetType: string) =>
  useInfiniteQuery({
    queryKey: ['admin', 'audit', targetType],
    queryFn: ({ pageParam }) =>
      api<{ entries: AuditEntry[]; more: boolean }>(
        `/v1/admin/audit${qs({ targetType, page: pageParam ? String(pageParam) : '' })}`,
      ),
    initialPageParam: 0,
    getNextPageParam: (last, _all, page) => (last.more ? page + 1 : undefined),
    placeholderData: keepPreviousData,
  })

type ActionResult = { ok: true; emailed?: boolean; live?: boolean; moved?: number; left?: number }
type Done = string | ((r: ActionResult) => string)

export const useFeedback = (status: 'new' | 'done') =>
  useQuery({
    queryKey: ['admin', 'feedback', status],
    queryFn: () =>
      api<{ feedback: FeedbackRow[]; ratings: FeedbackRatings }>(`/v1/admin/feedback${qs({ status })}`),
  })

/** A staff action (POST). Refreshes every admin list and says what happened. */
export function useAction() {
  const qc = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationFn: ({ path, body }: { path: string; body?: Record<string, unknown>; done: Done }) =>
      api<ActionResult>(path, { method: 'POST', json: body ?? {} }),
    onSuccess: async (data, v) => {
      // An email that didn't send is worth a red toast: staff need to write to the couple themselves.
      toast(typeof v.done === 'function' ? v.done(data) : v.done, data.emailed === false ? 'error' : 'ok')
      await qc.invalidateQueries({ queryKey: ['admin'] })
    },
  })
}
