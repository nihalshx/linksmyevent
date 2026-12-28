import {
  DEFAULT_LOOK,
  FUNCTION_SUGGESTIONS,
  MAKE_FUNCTION_LIMIT,
  OCCASION_LABELS,
  isOpenOccasion,
  type OpenOccasion,
  MARRIED_AFTER_MESSAGE,
  MARRIED_YEAR_MESSAGE,
  MarriedYearSchema,
  ReadyDraftSchema,
  isGoogleMapsUrl,
  suggestSlugs,
  marriedAfter,
  type MakeDraft,
  type Occasion,
} from '@linksmyevent/content'

/**
 * The page a visitor makes at /make before they have an account (plan 2026-12-02-try-first). It lives
 * only in this browser (localStorage), so they can leave and come back; nothing reaches our side until they
 * sign in and press "Make my page live". If storage is blocked, the page keeps it for this visit only.
 */
const KEY = 'lme.make'
/** The draft for this visit when storage is blocked (kept across sign-in by email code, which stays in the app). */
let memory: DraftInProgress | null = null

export type MakeStep = 'design' | 'names' | 'when' | 'extras' | 'publish'

/**
 * Design first (owner, 4 Dec 2026), then four named steps a first-time user can follow (owner, 28 Dec 2026):
 * Couple (the names), Details (when and where), Extras (a line, more functions, a song; all optional) and
 * Publish (what is left, the link, then sign in). Each function's own time and place is set later in My page.
 */
export const MAKE_STEPS: readonly { id: MakeStep; name: string; path: string }[] = [
  { id: 'design', name: 'Design', path: '/make' },
  { id: 'names', name: 'Couple', path: '/make/names' },
  { id: 'when', name: 'Details', path: '/make/when' },
  { id: 'extras', name: 'Extras', path: '/make/extras' },
  { id: 'publish', name: 'Publish', path: '/make/publish' },
]

/** The main button on each step names the step that comes next. */
export function nextLabel(step: MakeStep): string {
  const i = MAKE_STEPS.findIndex((s) => s.id === step)
  const next = MAKE_STEPS[i + 1]
  return next ? `Next: ${next.name}` : 'Make my page live'
}

export const stepPath = (id: MakeStep) => MAKE_STEPS.find((s) => s.id === id)!.path

/** Occasions with two names on the page. */
export const PAIRS: ReadonlySet<Occasion> = new Set(['wedding', 'engagement', 'anniversary'])

/** The word for the day in "Whose wedding is it?" and "When and where is the wedding?". */
export const KIND: Record<Occasion, string> = {
  wedding: 'wedding',
  engagement: 'engagement',
  birthday: 'birthday',
  baby_shower: 'baby shower',
  anniversary: 'anniversary',
  other: 'celebration',
}

export interface DraftInProgress {
  occasion: OpenOccasion
  primary: string
  secondary: string
  /** Anniversaries: the year they married as typed ('' when not given); the page counts the years. */
  marriedYear: string
  functions: string[]
  /** YYYY-MM-DD, or '' */
  date: string
  /** HH:MM, or '' */
  time: string
  place: string
  mapsUrl: string
  look: { templateId: string; palette: string }
  /** The line under the names ('' when none). */
  tagline: string
  /** A song from our library for "Play our song", or null for no music. */
  song: { id: string; title: string } | null
  /** The link name they typed ('' while they keep the one made from their names). */
  slug: string
}

/** The function picked to start with: the one named like the occasion (Wedding), else the first idea. */
export function mainFunction(occasion: Occasion): string {
  const ideas = FUNCTION_SUGGESTIONS[occasion]
  return ideas.find((f) => f === OCCASION_LABELS[occasion]) ?? ideas[0] ?? OCCASION_LABELS[occasion]
}

export function newDraft(occasion: OpenOccasion = 'wedding'): DraftInProgress {
  return {
    occasion,
    primary: '',
    secondary: '',
    marriedYear: '',
    functions: [mainFunction(occasion)],
    date: '',
    time: '',
    place: '',
    mapsUrl: '',
    look: { ...DEFAULT_LOOK[occasion] },
    tagline: '',
    song: null,
    slug: '',
  }
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')

/** The functions a saved draft holds; with none, the main one (no step asks for functions any more). */
function savedFunctions(value: unknown, occasion: Occasion): string[] {
  const kept = Array.isArray(value)
    ? value
        .filter((f): f is string => typeof f === 'string' && f.trim() !== '')
        .map((f) => f.slice(0, 60))
        .slice(0, MAKE_FUNCTION_LIMIT)
    : []
  return kept.length ? kept : [mainFunction(occasion)]
}

function savedSong(value: unknown): DraftInProgress['song'] {
  const s = (value ?? {}) as Record<string, unknown>
  const id = str(s.id, 44)
  const title = str(s.title, 60).trim()
  return /^med_[A-Za-z0-9_-]{8,40}$/.test(id) && title ? { id, title } : null
}

/** The link name the page asks for: the one they typed, else the first idea from their names ('' before names). */
export function wantedSlug(d: DraftInProgress): string {
  if (d.slug) return d.slug
  if (!d.primary.trim()) return ''
  const pair = PAIRS.has(d.occasion)
  const year = d.date ? Number(d.date.slice(0, 4)) : undefined
  return suggestSlugs({ primary: d.primary, secondary: pair ? d.secondary : undefined }, year)[0] ?? ''
}

/** The saved draft, or null when there is none or it can't be read (an old or broken one starts fresh). */
export function loadDraft(): DraftInProgress | null {
  let raw: unknown
  try {
    const text = localStorage.getItem(KEY)
    if (!text) return memory
    raw = JSON.parse(text)
  } catch {
    return memory
  }
  if (!raw || typeof raw !== 'object') return null
  const d = raw as Record<string, unknown>
  // Also a draft for a celebration that is hidden for now.
  if (!isOpenOccasion(d.occasion)) return null
  const occasion = d.occasion
  const look = (d.look ?? {}) as Record<string, unknown>
  const templateId = str(look.templateId, 40)
  const palette = str(look.palette, 40)
  return {
    occasion,
    primary: str(d.primary, 80),
    secondary: str(d.secondary, 80),
    marriedYear: /^\d{0,4}$/.test(str(d.marriedYear, 5)) ? str(d.marriedYear, 4) : '',
    functions: savedFunctions(d.functions, occasion),
    date: /^\d{4}-\d{2}-\d{2}$/.test(str(d.date, 10)) ? str(d.date, 10) : '',
    time: /^\d{2}:\d{2}$/.test(str(d.time, 5)) ? str(d.time, 5) : '',
    place: str(d.place, 120),
    mapsUrl: str(d.mapsUrl, 500),
    look: templateId && palette ? { templateId, palette } : { ...DEFAULT_LOOK[occasion] },
    tagline: str(d.tagline, 160),
    song: savedSong(d.song),
    slug: /^[a-z0-9-]{0,40}$/.test(str(d.slug, 41)) ? str(d.slug, 40) : '',
  }
}

/** Saves the draft; false when the browser blocks storage (the page then says nothing about saving). */
export function storeDraft(d: DraftInProgress): boolean {
  memory = d
  try {
    localStorage.setItem(KEY, JSON.stringify(d))
    return true
  } catch {
    return false
  }
}

export function forgetDraft() {
  memory = null
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* nothing saved */
  }
}

const inSixMonths = () => new Date(Date.now() + 180 * 86_400_000).toISOString().slice(0, 10)

/**
 * The design picked on a design's page ("Use it"): `?design=` in the address, or else the one an older "Use it"
 * link (/signup?design=) kept through sign-in. Only a design's name, never anything else.
 */
export function arrivingDesign(param: string | null, kept: string | null): string | null {
  const ok = (id: string | null) => (id && /^[a-z0-9-]{2,40}$/.test(id) ? id : null)
  return ok(param) ?? ok(kept)
}

/** The married year as a number when it is a real year (anniversaries only); otherwise a problem, or nothing. */
function marriedYearOf(d: DraftInProgress): { year?: number; problem?: string } {
  const typed = d.marriedYear.trim()
  if (d.occasion !== 'anniversary' || !typed) return {}
  const year = /^\d{4}$/.test(typed) ? Number(typed) : NaN
  if (!MarriedYearSchema.safeParse(year).success) return { problem: MARRIED_YEAR_MESSAGE }
  if (d.date && marriedAfter(year, d.date)) return { problem: MARRIED_AFTER_MESSAGE }
  return { year }
}

/** What the preview draws: the draft so far, with stand-ins only for names and a date not given yet. */
export function previewDraft(d: DraftInProgress): MakeDraft {
  const pair = PAIRS.has(d.occasion)
  const date = d.date || inSixMonths()
  const { year } = marriedYearOf(d)
  return {
    occasion: d.occasion,
    primary: d.primary.trim() || 'Your name',
    ...(pair ? { secondary: d.secondary.trim() || 'Partner’s name' } : {}),
    ...(year !== undefined && !marriedAfter(year, date) ? { marriedYear: year } : {}),
    date,
    ...(/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time) ? { time: d.time } : {}),
    ...(d.place.trim() ? { place: d.place.trim() } : {}),
    ...(d.mapsUrl.trim() && isGoogleMapsUrl(d.mapsUrl) ? { mapsUrl: d.mapsUrl.trim() } : {}),
    functions: d.functions.slice(0, MAKE_FUNCTION_LIMIT),
    look: d.look,
    ...extras(d),
  }
}

/** The optional parts, left out when empty. */
function extras(d: DraftInProgress) {
  return {
    ...(d.tagline.trim() ? { tagline: d.tagline.trim() } : {}),
    ...(d.song ? { song: d.song } : {}),
  }
}

const STEP_OF: Record<string, MakeStep> = {
  occasion: 'design',
  primary: 'names',
  secondary: 'names',
  marriedYear: 'names',
  functions: 'design',
  date: 'when',
  time: 'when',
  place: 'when',
  mapsUrl: 'when',
  look: 'design',
  tagline: 'extras',
  song: 'extras',
  slug: 'publish',
}

const MAPS_HELP = 'Please paste a Google Maps link (open the place in Google Maps and tap Share).'

/** What a step still needs before Next, in plain words; null when it is done. */
export function stepProblem(step: MakeStep, d: DraftInProgress): string | null {
  switch (step) {
    case 'names':
      if (!d.primary.trim()) return 'Please add a name.'
      if (PAIRS.has(d.occasion) && !d.secondary.trim()) return 'Please add the second name.'
      return marriedYearOf(d).problem ?? null
    case 'when':
      if (!d.date) return 'Please pick the date.'
      if (!d.time) return 'Please pick the time.'
      if (!d.place.trim()) return 'Please add the place.'
      if (d.mapsUrl.trim() && !isGoogleMapsUrl(d.mapsUrl)) return MAPS_HELP
      return null
    default:
      return null
  }
}

/** The finished draft for "Make my page live", or the first step that still needs something. */
export function readyDraft(
  d: DraftInProgress,
): { ok: true; draft: MakeDraft } | { ok: false; step: MakeStep; message: string } {
  for (const { id } of MAKE_STEPS) {
    const message = stepProblem(id, d)
    if (message) return { ok: false, step: id, message }
  }
  const { year } = marriedYearOf(d)
  const parsed = ReadyDraftSchema.safeParse({
    occasion: d.occasion,
    primary: d.primary,
    // A second name typed for a wedding stays out of a birthday page, where it can't be seen or changed;
    // the married year likewise stays with anniversaries.
    ...(PAIRS.has(d.occasion) && d.secondary.trim() ? { secondary: d.secondary } : {}),
    ...(year !== undefined ? { marriedYear: year } : {}),
    date: d.date,
    ...(d.time ? { time: d.time } : {}),
    ...(d.place.trim() ? { place: d.place } : {}),
    ...(d.mapsUrl.trim() ? { mapsUrl: d.mapsUrl } : {}),
    functions: d.functions,
    look: d.look,
    ...extras(d),
    ...(wantedSlug(d) ? { slug: wantedSlug(d) } : {}),
  })
  if (parsed.success) return { ok: true, draft: parsed.data }
  const issue = parsed.error.issues[0]!
  return { ok: false, step: STEP_OF[String(issue.path[0])] ?? 'design', message: issue.message }
}
