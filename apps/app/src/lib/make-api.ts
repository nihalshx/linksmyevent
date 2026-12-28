import type { MakeDraft } from '@linksmyevent/content'
import { useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useState, type RefObject } from 'react'
import { api, ApiError } from './api'
import { loadTurnstile, TURNSTILE_FAILED, TURNSTILE_SITE_KEY, turnstileErrors } from './turnstile'
import type { TemplateInfo } from './types'

/** The public routes behind /make (plan 2026-12-02-try-first): no account needed. */

export function useMakeDesigns() {
  return useQuery({
    queryKey: ['make-designs'],
    queryFn: () => api<{ designs: TemplateInfo[] }>('/v1/public/make/designs').then((r) => r.designs),
    staleTime: 300_000,
  })
}

/** Our song library, for the Extras step. */
export function useMakeSongs() {
  return useQuery({
    queryKey: ['make-songs'],
    queryFn: () =>
      api<{ songs: { id: string; title: string }[] }>('/v1/public/make/songs').then((r) => r.songs),
    staleTime: 300_000,
  })
}

export interface LinkCheck {
  slug: string
  available: boolean
  message: string
  url: string | null
}

/** Is this link name free right now? (Nothing is held: the page gets it when it is made.) */
export function useLinkCheck(slug: string) {
  return useQuery({
    queryKey: ['make-link', slug],
    queryFn: () => api<LinkCheck>(`/v1/public/make/link/${encodeURIComponent(slug)}`),
    enabled: slug.length > 0,
    staleTime: 30_000,
    retry: false,
  })
}

const PASS_KEY = 'lme.makepass'

interface StoredPass {
  pass: string
  expiresAt: number
}

function storedPass(): string | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(PASS_KEY) ?? 'null') as StoredPass | null
    // A minute's margin, so a pass never runs out between asking and drawing.
    return p && typeof p.pass === 'string' && p.expiresAt > Date.now() / 1000 + 60 ? p.pass : null
  } catch {
    return null
  }
}

function keepPass(p: StoredPass) {
  try {
    sessionStorage.setItem(PASS_KEY, JSON.stringify(p))
  } catch {
    /* kept in memory for this visit */
  }
}

function dropPass() {
  try {
    sessionStorage.removeItem(PASS_KEY)
  } catch {
    /* nothing kept */
  }
}

/**
 * A 30-minute pass for the preview: one Turnstile check (shown in `box`), then the API's signed pass.
 * Without a site key (local), the API gives a pass without a check. `renew()` drops a pass the API
 * refused and asks again.
 */
export function useMakePass(box: RefObject<HTMLDivElement | null>) {
  const [pass, setPass] = useState<string | null>(storedPass)
  const [problem, setProblem] = useState<string | null>(null)
  const [round, setRound] = useState(0)

  useEffect(() => {
    if (pass) return
    let cancelled = false
    let widget: string | undefined
    const ask = (turnstileToken?: string) =>
      api<StoredPass>('/v1/public/make/pass', {
        method: 'POST',
        json: turnstileToken ? { turnstileToken } : {},
      }).then(
        (p) => {
          if (cancelled) return
          keepPass(p)
          setProblem(null)
          setPass(p.pass)
        },
        (e: unknown) => {
          if (!cancelled) setProblem(e instanceof ApiError ? e.message : TURNSTILE_FAILED)
        },
      )
    if (!TURNSTILE_SITE_KEY) {
      void ask()
    } else {
      loadTurnstile()
        .then(() => {
          if (cancelled || !box.current) return
          const errors = turnstileErrors(() => setProblem(TURNSTILE_FAILED))
          widget = window.turnstile?.render(box.current, {
            sitekey: TURNSTILE_SITE_KEY,
            callback: (token) => {
              errors.passed()
              void ask(token)
            },
            'error-callback': errors,
          })
        })
        .catch(() => setProblem('We couldn’t load the spam check. Please check your connection.'))
    }
    return () => {
      cancelled = true
      if (widget) window.turnstile?.remove(widget)
    }
  }, [pass, round, box])

  const renew = useCallback(() => {
    dropPass()
    setPass(null)
    setRound((r) => r + 1)
  }, [])

  return { pass, problem, renew }
}

/**
 * The draft drawn by the real renderer, redrawn 600 ms after the visitor stops typing; with `opening` it starts on the
 * design's opening, as guests see it.
 */
export function useDraftPreview(draft: MakeDraft, pass: string | null, renew: () => void, opening: boolean) {
  const key = JSON.stringify(draft)
  const [settled, setSettled] = useState(key)
  useEffect(() => {
    const t = setTimeout(() => setSettled(key), 600)
    return () => clearTimeout(t)
  }, [key])
  return useQuery({
    queryKey: ['make-preview', settled, pass, opening],
    enabled: pass !== null,
    queryFn: async () => {
      try {
        return await api<string>('/v1/public/make/preview', {
          method: 'POST',
          json: { pass, draft: JSON.parse(settled) as MakeDraft, opening },
        })
      } catch (e) {
        // The pass ran out or was refused: get a new one quietly and keep showing the last page.
        if (e instanceof ApiError && e.status === 401) renew()
        throw e
      }
    },
    placeholderData: (prev) => prev,
    staleTime: 60_000,
    retry: false,
  })
}
