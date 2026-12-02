import type { EventContent } from '@linksmyevent/content'
import { formatDate } from './dates'
import { displayFont, fontsLink } from './gate'
import type { TemplateBundle } from './manifest'
import type { PublishedSnapshot } from './publish'
import { escapeHtml, pickPalette } from './render'

/**
 * Free is open to guests for 30 days (spec 2026-12-03 section 7). After the snapshot's `freeUntil` a Free
 * page is paused: guests see the names and the date only. A paid page never pauses.
 */
export function isPaused(snapshot: Pick<PublishedSnapshot, 'plan' | 'freeUntil'>, now = new Date()) {
  return (
    snapshot.plan === 'free' &&
    Boolean(snapshot.freeUntil) &&
    now.getTime() > new Date(snapshot.freeUntil!).getTime()
  )
}

/**
 * What guests see on a paused page (board GuestPaused): the date, the city, the names and one sentence, in
 * the design's colours and fonts. No venue, no photos, no form and no script.
 */
export function renderPausedPage({
  bundle,
  content,
  hideCity = false,
}: {
  bundle: TemplateBundle
  content: EventContent
  /** A page with a password shows people without it the names and the date only. */
  hideCity?: boolean
}) {
  const palette = pickPalette(bundle, content.look.palette)
  const vars = Object.entries(palette.vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(';')
  const names = [content.people.primary, content.people.secondary].filter(Boolean) as string[]
  const when = [formatDate(content.mainDate, content.timeZone, 'long'), hideCity ? undefined : content.city]
    .filter(Boolean)
    .join(' · ')
  const css = [
    `:root{${vars}}`,
    '*{box-sizing:border-box}',
    'body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:24px 16px;background:var(--bg);color:var(--ink);font:400 17px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}',
    'main{width:min(420px,100%);text-align:center}',
    '.date{margin:0;font-size:15px}',
    `h1{margin:8px 0 28px;font:500 clamp(36px,10vw,52px)/1.1 ${displayFont(bundle)}}`,
    'h2{margin:0;font-size:20px;font-weight:600}',
    '.sub{margin:8px 0 0}',
    '.made{margin:36px 0 0;font-size:14px}',
    '.made a{color:inherit}',
  ].join('\n')
  return [
    '<!doctype html><html lang="en-IN"><head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    `<title>${escapeHtml(content.title)}</title>`,
    '<meta name="robots" content="noindex, nofollow">',
    `<meta name="theme-color" content="${escapeHtml(palette.vars['--bg'] ?? '#ffffff')}">`,
    fontsLink(bundle),
    `<style>${css}</style>`,
    '</head><body><main>',
    `<p class="date">${escapeHtml(when)}</p>`,
    `<h1>${escapeHtml(names.join(' & '))}</h1>`,
    '<h2>This invitation is paused</h2>',
    `<p class="sub">Please ask ${escapeHtml(names.join(' and '))} for the details. When they open it again, this same link shows the whole invitation.</p>`,
    '<p class="made"><a href="https://linksmyevent.com/" rel="nofollow noopener">Made with Linksmyevent</a></p>',
    '</main></body></html>',
  ]
    .filter(Boolean)
    .join('\n')
}
