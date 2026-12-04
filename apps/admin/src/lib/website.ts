import type { Offer, REVIEW_OCCASIONS, SectionId, SiteSettings } from '@linksmyevent/content'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { api, ApiError } from './api'

/** Admin's view of the website settings (build roadmap Part 2; board AdminWebsite). */
export type SiteView = {
  draft: { number: number; settings: SiteSettings } | null
  published: { number: number; settings: SiteSettings } | null
  defaults: SiteSettings
}
export type SiteVersion = {
  number: number
  status: 'draft' | 'published' | 'old'
  createdAt: string
  publishedAt: string | null
}
export type SiteMedia = {
  id: string
  kind: 'photo' | 'video' | 'sticker' | 'song' | 'logo' | 'favicon'
  name: string
  bytes: number
  width: number
  height: number
  seconds: number | null
  createdAt: string
  usedIn: string[]
}

/** Plain names for the home page's sections (board AdminWebsite). */
export const SECTION_NAMES: Record<SectionId, string> = {
  hero: 'Top of the page',
  strip: 'Strip',
  designs: 'Designs',
  how: 'How it works',
  includes: 'What your page includes',
  numbers: 'Numbers',
  quote: 'Big sentence',
  photos: 'Photos',
  demo: 'Try it live',
  team: 'Design team',
  reviews: 'Reviews',
  couples: 'Real couples',
  celebrations: 'Celebrations',
  promise: 'Promise',
  pricing: 'Plans',
  faq: 'Questions',
  seo: 'Text for search',
}

/** Field labels for each word key (SECTION_WORDS in packages/content). */
export const WORD_LABELS: Record<string, string> = {
  label: 'Small label',
  headline: 'Headline',
  sub: 'Words under the title',
  button: 'Button',
  line: 'Line under it',
  title: 'Title',
  line1: 'Line 1',
  line2: 'Line 2',
  line3: 'Line 3',
}

/** Where the API serves website media (admin reaches the API at /api). */
export const mediaUrl = (m: Pick<SiteMedia, 'id' | 'kind'>) =>
  `/api/v1/public/site-media/${m.id}/${FILE[m.kind]}`
const FILE: Record<SiteMedia['kind'], string> = {
  photo: '400.webp',
  sticker: 'sticker.webp',
  video: 'video.mp4',
  song: 'song.mp3',
  logo: 'logo.webp',
  favicon: 'favicon.png',
}

const SITE = ['admin', 'site'] as const

export const useSite = () => useQuery({ queryKey: SITE, queryFn: () => api<SiteView>('/v1/admin/site') })
export const useSiteVersions = () =>
  useQuery({
    queryKey: [...SITE, 'versions'],
    queryFn: async () => (await api<{ versions: SiteVersion[] }>('/v1/admin/site/versions')).versions,
  })
export const useSiteMedia = () =>
  useQuery({
    queryKey: ['admin', 'site-media'],
    queryFn: async () => (await api<{ media: SiteMedia[] }>('/v1/admin/site-media')).media,
  })
export const useOffers = () =>
  useQuery({
    queryKey: ['admin', 'offers'],
    queryFn: async () => (await api<{ offers: Offer[] }>('/v1/admin/offers')).offers,
  })

export type SaveState = 'idle' | 'saving' | 'saved' | 'stale' | 'error'

/**
 * The settings being edited, saved to the draft 800 ms after the last change. `base` is the version the
 * edit started from; a 409 means someone else changed the website meanwhile.
 */
export function useSiteDraft(view: SiteView | undefined) {
  const [settings, setSettings] = useState<SiteSettings | null>(null)
  const [state, setState] = useState<SaveState>('idle')
  const base = useRef<number | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // The newest settings, for a change that finishes later (an upload): see `update`.
  const latest = useRef<SiteSettings | null>(null)
  const qc = useQueryClient()

  useEffect(() => {
    if (!view || settings) return
    const from = view.draft ?? view.published
    latest.current = from?.settings ?? view.defaults
    setSettings(latest.current)
    base.current = from?.number ?? null
  }, [view, settings])

  async function save(next: SiteSettings) {
    setState('saving')
    try {
      const r = await api<{ number: number }>('/v1/admin/site/draft', {
        method: 'PUT',
        json: { settings: next, base: base.current },
      })
      base.current = r.number
      setState('saved')
      await qc.invalidateQueries({ queryKey: [...SITE, 'versions'] })
    } catch (e) {
      setState(e instanceof ApiError && e.status === 409 ? 'stale' : 'error')
    }
  }

  function change(next: SiteSettings) {
    latest.current = next
    setSettings(next)
    setState('saving')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => void save(next), 800)
  }

  /** After a publish, a go-back or a stale save the server holds a newer version: start again from it.
   * Fetch it first, so the editor never restarts from the old cached copy. */
  async function reset() {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    await qc.refetchQueries({ queryKey: SITE, exact: true })
    await qc.invalidateQueries({ queryKey: ['admin'] })
    setSettings(null)
    setState('idle')
  }

  /** Change the settings as they are now, not as they were when the screen was last drawn. */
  function update(fn: (now: SiteSettings) => SiteSettings) {
    if (latest.current) change(fn(latest.current))
  }

  return {
    settings,
    change,
    update,
    state,
    reset,
    pending: () => Boolean(timer.current) && state === 'saving',
  }
}

export function useSiteAction() {
  return useMutation({
    mutationFn: ({ path }: { path: string }) =>
      api<{ number?: number; url?: string }>(path, { method: 'POST', json: {} }),
  })
}

type ReviewOccasion = (typeof REVIEW_OCCASIONS)[number]

/** How each occasion is named on the Reviews page's filters and cards. */
export const OCCASION_WORDS: Record<ReviewOccasion, string> = {
  wedding: 'Wedding',
  engagement: 'Engagement',
  birthday: 'Birthday',
  baby_shower: 'Baby shower',
  anniversary: 'Anniversary',
}
