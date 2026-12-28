import {
  DEFAULT_PHOTO_SPOTS,
  fitToSpots,
  directionsUrl,
  embedQuery,
  saveTheDateOf,
  thankYouOf,
  visibleSections,
  wishesOn,
  withCurrentOccasion,
  type BadgeStyle,
  type EventContent,
  type EventFunction,
  type MediaRef,
} from '@linksmyevent/content'
import { Liquid } from 'liquidjs'
import { googleCalendarUrl } from './calendar'
import {
  countdownLabel,
  countdownTarget,
  dayCount,
  daysUntil,
  formatDate,
  formatTime,
  numberWords,
  ordinal,
  watermarkLine,
  yearsTogether,
} from './dates'
import type { FontChoice, Palette, TemplateBundle } from './manifest'
import { IMPORT_MAP } from './security'
import { withBadge } from './badge'
import { songButtonHtml, wishesHtml } from './extras'
import { renderSaveTheDate } from './save-the-date'
import { SHARED_CSS } from './shared-css'
import { renderThankYou } from './thank-you'
import { thanksCardHtml } from './thanks-scene'

import { lookAnims, lookCss, lookFontQuery, readLook } from './look'
/** What the host (render worker, app preview, starter kit) tells the renderer about this request. */
export interface RenderRuntime {
  eventId: string
  /** The page's public URL, used for sharing and Open Graph. */
  pageUrl: string
  /** Where the RSVP form posts (same origin: /_rsvp). */
  rsvpUrl: string
  turnstileSiteKey?: string | undefined
  mapsEmbedKey?: string | undefined
  /** The "Made with Linksmyevent" badge (free plan). */
  showBadge: boolean
  /** How the badge looks when it shows: admin's choice on Free, the quiet line on a paid page. */
  badge?: BadgeStyle | undefined
  now: Date
  /** URL prefix for this template's assets, e.g. /_t/royal@1.0.0 */
  assetBase: string
  /** URL prefix for Linksmyevent's own page scripts, e.g. /_lme */
  runtimeBase: string
  /** URL prefix for calendar files, e.g. /_ics/evt_123 */
  icsBase: string
  reportUrl: string
  mediaUrl: (ref: MediaRef, width: number) => string
  ogImageUrl?: string | undefined
  /** Editor preview: no animations that cover the page, links open nothing. */
  preview?: boolean | undefined
  /** With `preview`: show the design's opening too, as a guest first sees it (picking a design in the account). */
  opening?: boolean | undefined
  /** The website's "Try it live" sample: the page as guests see it, but replies are never sent. */
  demo?: boolean | undefined
  /** Keep the page out of search engines whatever the couple chose (a password page, a sample page). */
  hidden?: boolean | undefined
  /** The wishes the couple chose to show, newest first (Part 8, from the published snapshot). */
  wishes?: readonly { name: string; message: string }[] | undefined
  /** Where the page's song plays from (/_a/<eventId>/song.mp3) when music is on. */
  songUrl?: string | undefined
}

export interface RenderInput {
  bundle: TemplateBundle
  content: EventContent
  runtime: RenderRuntime
}

const IMAGE_WIDTHS = [400, 800, 1600] as const

const INTRO_COVER_CSS =
  '@media (prefers-reduced-motion:no-preference){body[data-intro]::before{content:"";position:fixed;inset:0;z-index:9998;' +
  'background:var(--curtain,var(--accent));animation:lme-unveil 0s 2.5s forwards}body.lme-ready::before{display:none}}' +
  '@keyframes lme-unveil{to{visibility:hidden}}'

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** The palette the couple chose, or the template's first one. Never a value from the couple. */
export function pickPalette(bundle: TemplateBundle, id: string): Palette {
  return bundle.manifest.palettes.find((p) => p.id === id) ?? bundle.manifest.palettes[0]!
}

// One parsed engine per template version per isolate.
const engines = new Map<string, Liquid>()

/** `fresh`: parse this bundle's own files, never a cached copy (a design being checked at upload). */
function engineFor(bundle: TemplateBundle, { fresh = false }: { fresh?: boolean } = {}): Liquid {
  const key = `${bundle.manifest.id}@${bundle.manifest.version}`
  const cached = fresh ? undefined : engines.get(key)
  if (cached) return cached

  const templates: Record<string, string> = {}
  for (const [path, body] of Object.entries(bundle.files)) {
    if (path.endsWith('.liquid')) templates[path.replace(/\.liquid$/, '')] = body
  }
  const engine = new Liquid({
    templates,
    // Couples type their own text: escape every {{ output }} unless a template says `| raw`.
    outputEscape: 'escape',
    strictFilters: true,
    ownPropertyOnly: true,
    cache: true,
  })
  registerFilters(engine)
  if (!fresh) engines.set(key, engine)
  return engine
}

/** Test helper: forget parsed templates (the kit's preview server uses it for hot reload). */
export function clearTemplateCache() {
  engines.clear()
}

type Ctx = { runtime: RenderRuntime; content: EventContent }

function registerFilters(engine: Liquid) {
  const ctx = (self: { context: { getSync(p: PropertyKey[]): unknown } }) =>
    ({
      runtime: self.context.getSync(['__runtime']) as RenderRuntime,
      content: self.context.getSync(['content']) as EventContent,
    }) satisfies Ctx

  engine.registerFilter('date_local', function (value: string, style: 'long' | 'short' | 'day' = 'long') {
    return value ? formatDate(value, ctx(this).content.timeZone, style) : ''
  })
  engine.registerFilter('time_local', function (value: string) {
    return value ? formatTime(value, ctx(this).content.timeZone) : ''
  })
  engine.registerFilter('countdown', function (value: string) {
    const { content, runtime } = ctx(this)
    return value ? daysUntil(value, content.timeZone, runtime.now) : 0
  })
  engine.registerFilter('countdown_label', function (value: string) {
    const { content, runtime } = ctx(this)
    return value ? countdownLabel(daysUntil(value, content.timeZone, runtime.now)) : ''
  })
  // The new designs (Phase C): live countdown target, "two days, five functions".
  engine.registerFilter('countdown_target', (content: EventContent) =>
    content ? countdownTarget(content) : '',
  )
  engine.registerFilter('day_count', function (functions: EventFunction[] | undefined) {
    const { content } = ctx(this)
    return functions ? dayCount(functions, content.timeZone) : 0
  })
  engine.registerFilter('number_words', (n: number) => numberWords(Number(n)))
  // Forever (anniversaries): "25 years", "25th anniversary".
  engine.registerFilter('years_together', (content: EventContent) => (content ? yearsTogether(content) : 0))
  engine.registerFilter('ordinal', (n: number) => ordinal(Number(n)))
  engine.registerFilter('img', function (ref: MediaRef | undefined, width = 800) {
    if (!ref?.id) return ''
    const w = IMAGE_WIDTHS.find((x) => x >= Number(width)) ?? 1600
    return ctx(this).runtime.mediaUrl(ref, w)
  })
  engine.registerFilter('img_srcset', function (ref: MediaRef | undefined) {
    if (!ref?.id) return ''
    const { runtime } = ctx(this)
    return IMAGE_WIDTHS.filter((w) => w <= ref.w || w === 400)
      .map((w) => `${runtime.mediaUrl(ref, w)} ${w}w`)
      .join(', ')
  })
  engine.registerFilter('maps_embed', function (fn: EventFunction) {
    const { runtime } = ctx(this)
    const q = fn ? embedQuery(fn) : null
    if (!q || !runtime.mapsEmbedKey) return ''
    return `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(runtime.mapsEmbedKey)}&q=${encodeURIComponent(q)}`
  })
  engine.registerFilter('maps_directions', (fn: EventFunction) => (fn ? directionsUrl(fn) : ''))
  engine.registerFilter('gcal_url', function (fn: EventFunction) {
    const { content, runtime } = ctx(this)
    return fn ? googleCalendarUrl(content, fn, runtime.pageUrl) : ''
  })
  engine.registerFilter('ics_url', function (fn: EventFunction) {
    return fn ? `${ctx(this).runtime.icsBase}/${fn.id}.ics` : ''
  })
  engine.registerFilter('wa_share', function (text?: string) {
    const { content, runtime } = ctx(this)
    const message = `${text || content.title}\n${runtime.pageUrl}`
    return `https://wa.me/?text=${encodeURIComponent(message)}`
  })
  engine.registerFilter('asset_url', function (path: string) {
    return `${ctx(this).runtime.assetBase}/${String(path).replace(/^\/+/, '')}`
  })
}

/** The couple's font choice when this design offers it; otherwise "As designed" (undefined). */
export function pickFontChoice(bundle: TemplateBundle, id: string | undefined): FontChoice | undefined {
  // Designs stored before font choices existed have none.
  return id ? (bundle.manifest.fontChoices ?? []).find((f) => f.id === id) : undefined
}

/** "Let Google show my page": only when the couple allows it and nothing keeps the page hidden. */
export function searchable(content: EventContent, runtime: RenderRuntime): boolean {
  return content.settings.indexable === true && !runtime.hidden && !runtime.preview && !runtime.demo
}

/** Does the design start with an opening the guest taps (its `envelope` part)? */
const hasOpening = (bundle: TemplateBundle) =>
  (bundle.files['layout.liquid'] ?? '').includes('data-part="envelope"')

/** The album as the page script needs it: the photo viewer, Download and the names line. */
function albumForScript(content: EventContent, runtime: RenderRuntime) {
  return {
    allowDownload: content.album.allowDownload,
    watermark: content.album.watermark,
    line: watermarkLine(content),
    photos: content.album.photos.map((p) => ({
      id: p.id,
      src: runtime.mediaUrl(p, 1600),
      alt: p.alt ?? '',
      w: p.w,
      h: p.h,
    })),
  }
}

export function headHtml(
  bundle: TemplateBundle,
  content: EventContent,
  palette: Palette,
  runtime: RenderRuntime,
  intro: string | null,
) {
  // What a shared link says under its picture: an invitation, the day and the place.
  const description = `You’re invited. ${[formatDate(content.mainDate, content.timeZone, 'day'), content.city]
    .filter(Boolean)
    .join(', ')}. Open the invitation for the functions, the way there and to reply.`
  const choice = pickFontChoice(bundle, content.look.fonts)
  const own = bundle.manifest.fontQuery
    ? bundle.manifest.fontQuery
    : bundle.manifest.fonts.map((f) => `family=${f.replace(/ /g, '+')}`).join('&')
  // The studio's look (build roadmap Part 8): its fonts give way to a font the couple chose.
  const look = readLook(bundle)
  const lookFonts = look && !choice ? lookFontQuery(look) : ''
  const fonts = [own, choice?.query, lookFonts].filter(Boolean).join('&')
  const lookStyle = look ? lookCss(look, { fonts: !choice }) : ''
  const anims = look ? lookAnims(look) : []
  const vars = [...Object.entries(palette.vars), ...Object.entries(choice?.vars ?? {})]
    .map(([k, v]) => `${k}:${v}`)
    .join(';')
  const runtimeJson = JSON.stringify({
    eventId: runtime.eventId,
    rsvpUrl: runtime.rsvpUrl,
    turnstileSiteKey: runtime.turnstileSiteKey ?? null,
    pageUrl: runtime.pageUrl,
    preview: Boolean(runtime.preview),
    ...(runtime.demo ? { demo: true } : {}),
    easyButton: content.settings.easyMode,
    album: albumForScript(content, runtime),
  }).replace(/</g, '\\u003c')
  const og = runtime.ogImageUrl
    ? `<meta property="og:image" content="${escapeHtml(runtime.ogImageUrl)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${escapeHtml(content.title)}">`
    : ''
  return [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    `<title>${escapeHtml(content.title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}">`,
    // Hidden from search engines unless the couple turns on "Let Google show my page" (Part 5).
    `<meta name="robots" content="${searchable(content, runtime) ? 'index, follow' : 'noindex, nofollow'}">`,
    `<meta name="theme-color" content="${escapeHtml(palette.vars['--bg'] ?? '#ffffff')}">`,
    // Our own icon file, so browsers never ask the event host for /favicon.ico.
    `<link rel="icon" type="image/svg+xml" href="${escapeHtml(runtime.runtimeBase)}/icon.svg">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Linksmyevent">',
    `<meta property="og:title" content="${escapeHtml(content.title)}">`,
    `<meta property="og:description" content="${escapeHtml(description)}">`,
    `<meta property="og:url" content="${escapeHtml(runtime.pageUrl)}">`,
    og,
    '<meta name="twitter:card" content="summary_large_image">',
    fonts
      ? `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${escapeHtml(fonts)}&amp;display=swap">`
      : '',
    `<style>:root{${vars}}\n${bundle.files['styles.css'] ?? ''}</style>`,
    `<style id="lme-shared">${SHARED_CSS}</style>`,
    lookStyle ? `<style id="lme-look">${lookStyle}</style>` : '',
    anims.length
      ? `<script type="application/json" id="lme-look-anim">${JSON.stringify(anims).replace(/</g, '\\u003c')}</script>`
      : '',
    // Opening animation: cover the page until the script starts the preset. If the script never
    // runs, the cover lifts by itself after 2.5 s, so the page is never stuck hidden.
    intro ? `<style>${INTRO_COVER_CSS}</style>` : '',
    `<script type="application/json" id="lme-runtime">${runtimeJson}</script>`,
    `<script type="importmap">${IMPORT_MAP}</script>`,
  ]
    .filter(Boolean)
    .join('\n')
}

/**
 * Render an event page. Every section type is rendered by the template's own file; only
 * enabled sections with something to show are drawn, in the couple's order.
 */
/**
 * Sections drawn alone, each with the page's scope, with one fresh engine (what a design shows, build roadmap
 * Part 7). Not for pages: `renderEventPage` draws sections in the couple's order. A section that fails to
 * draw gives ''.
 */
export function renderSectionsAlone(
  bundle: TemplateBundle,
  content: EventContent,
  runtime: RenderRuntime,
  types: readonly string[],
): Record<string, string> {
  const engine = engineFor(bundle, { fresh: true })
  const palette = pickPalette(bundle, content.look.palette)
  const scope = {
    content,
    sections: content.sections,
    palette: { id: palette.id, name: palette.name },
    guest: null,
    runtime: {
      rsvpUrl: runtime.rsvpUrl,
      turnstileSiteKey: runtime.turnstileSiteKey ?? '',
      showBadge: runtime.showBadge,
      mapsEmbedKey: runtime.mapsEmbedKey ?? '',
      now: runtime.now.toISOString(),
      pageUrl: runtime.pageUrl,
      reportUrl: runtime.reportUrl,
      preview: true,
    },
    __runtime: runtime,
  }
  const out: Record<string, string> = {}
  for (const type of types) {
    if (!bundle.files[`sections/${type}.liquid`]) {
      out[type] = ''
      continue
    }
    const index = Math.max(
      0,
      content.sections.findIndex((x) => x.type === type),
    )
    const section = content.sections[index] ?? { type, enabled: true }
    try {
      out[type] = engine.renderFileSync(`sections/${type}`, { ...scope, section: { ...section, index } })
    } catch {
      out[type] = ''
    }
  }
  return out
}

/** One of the design's own files outside the sections (its thank-you scene), with the page's scope and `extra`. */
export function renderDesignFile(
  bundle: TemplateBundle,
  content: EventContent,
  runtime: RenderRuntime,
  file: string,
  extra: Record<string, unknown>,
): string {
  const palette = pickPalette(bundle, content.look.palette)
  return engineFor(bundle).renderFileSync(file, {
    content,
    palette: { id: palette.id, name: palette.name },
    ...extra,
    __runtime: runtime,
  }) as string
}

export function renderEventPage(input: RenderInput): string {
  const page = drawEventPage(input)
  return input.runtime.showBadge ? withBadge(page, input.runtime.badge) : page
}

function drawEventPage({ bundle, content: stored, runtime }: RenderInput): string {
  // A design draws only the photos it has room for; the stored content keeps them all (Part 8d).
  // A snapshot published before festivals went still opens, as "something else".
  const content = fitToSpots(withCurrentOccasion(stored), bundle.manifest.photoSpots ?? DEFAULT_PHOTO_SPOTS)
  // After the day the page says thank you; it wins over the save-the-date (Part 8).
  if (thankYouOf(content).on) return renderThankYou({ bundle, content, runtime })
  // A save-the-date shows only names, date and the couple's chosen parts, on the same link (Part 5).
  if (saveTheDateOf(content).on) return renderSaveTheDate({ bundle, content, runtime })
  const engine = engineFor(bundle)
  const palette = pickPalette(bundle, content.look.palette)
  const sections = visibleSections(content)
  // The couple's preview starts on the cover, unless they are looking at the opening.
  const noOpening = Boolean(runtime.preview && !runtime.opening)
  const intro =
    !noOpening &&
    content.look.introAnimation &&
    content.look.introAnimation !== 'none' &&
    (bundle.manifest.introAnimations as readonly string[]).includes(content.look.introAnimation)
      ? content.look.introAnimation
      : null

  const scope = {
    content,
    sections,
    palette: { id: palette.id, name: palette.name },
    guest: null,
    runtime: {
      rsvpUrl: runtime.rsvpUrl,
      turnstileSiteKey: runtime.turnstileSiteKey ?? '',
      showBadge: runtime.showBadge,
      mapsEmbedKey: runtime.mapsEmbedKey ?? '',
      now: runtime.now.toISOString(),
      pageUrl: runtime.pageUrl,
      reportUrl: runtime.reportUrl,
      // To a design, "preview" means one thing: leave the opening out.
      preview: noOpening,
    },
    // Filters read the full runtime from here; templates never see it.
    __runtime: runtime,
  }

  const drawn = sections.map((section, index) =>
    engine.renderFileSync(`sections/${section.type}`, { ...scope, section: { ...section, index } }),
  )
  // "Leave a wish" goes right after the album, or before the footer when there is no album (Part 8).
  if (wishesOn(content)) {
    const types = sections.map((s) => s.type)
    const album = types.indexOf('album')
    const footer = types.indexOf('footer')
    const at = album >= 0 ? album + 1 : footer >= 0 ? footer : drawn.length
    drawn.splice(at, 0, wishesHtml(content, runtime))
  }
  const main = drawn.join('\n')
  // The design's own thank-you, shown after a guest replies or leaves a wish.
  const asks = main.includes('data-rsvp') || main.includes('data-wish')
  const body =
    main + songButtonHtml(content, runtime) + (asks ? thanksCardHtml(bundle, content, runtime) : '')

  const scripts = [
    `<script type="module" src="${escapeHtml(runtime.runtimeBase)}/page.js"></script>`,
    bundle.files['script.js']
      ? `<script type="module" src="${escapeHtml(runtime.assetBase)}/script.js"></script>`
      : '',
  ]
    .filter(Boolean)
    .join('\n')

  const htmlAttrs = [
    'lang="en-IN"',
    `data-template="${escapeHtml(bundle.manifest.id)}"`,
    // The guest's own tap turns on data-easy (page.js); the couple only shows the button.
    content.settings.easyMode ? 'data-easy-button="true"' : '',
    // Designs rest on their page when they read this; with the opening they behave as for a guest.
    noOpening ? 'data-preview="true"' : '',
    // The account offers "Play the opening" only when the design has one.
    runtime.preview && hasOpening(bundle) ? 'data-has-opening="true"' : '',
  ]
    .filter(Boolean)
    .join(' ')
  const bodyAttrs = intro ? `data-intro="${escapeHtml(intro)}"` : ''

  return engine.renderFileSync('layout', {
    ...scope,
    page: {
      head: headHtml(bundle, content, palette, runtime, intro),
      sections: body,
      scripts,
      html_attrs: htmlAttrs,
      body_attrs: bodyAttrs,
    },
  }) as string
}
