import { saveTheDateOf, type EventContent, type Occasion } from '@linksmyevent/content'
import { clockStart, countdownTarget } from './dates'
import { displayFont } from './gate'
import type { TemplateBundle } from './manifest'
import { escapeHtml, headHtml, pickPalette, type RenderRuntime } from './render'

/**
 * The save-the-date (build roadmap Part 5, boards GuestSaveDate and AccountSaveDate): the names, the
 * date and a few parts the couple chooses, in the design's colours and fonts. Linksmyevent draws it for
 * every design, so designs need nothing new. Replies open when the couple turns it into the invitation.
 */
export const SAVE_THE_DATE_LINE: Record<Occasion, string> = {
  wedding: 'are getting married',
  engagement: 'are getting engaged',
  anniversary: 'are celebrating their anniversary',
  birthday: 'is celebrating a birthday',
  baby_shower: 'is having a baby shower',
  other: 'invite you to celebrate',
}

/** "2027-02-14" → "14 · 02 · 2027" */
const dottedDate = (day: string) => day.split('-').reverse().join(' · ')

function weekday(day: string) {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'long', timeZone: 'UTC' }).format(
    new Date(`${day}T12:00:00Z`),
  )
}

function css(bundle: TemplateBundle) {
  return [
    'body{margin:0;background:var(--bg);color:var(--ink);font:400 17px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}',
    '.lme-std{box-sizing:border-box;min-height:100dvh;max-width:520px;margin:0 auto;padding:56px 20px 40px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:14px}',
    '.lme-std-kicker{margin:0;font-size:14px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--accent)}',
    `.lme-std-names{margin:0;max-width:100%;overflow-wrap:anywhere;font:500 clamp(44px,13vw,72px)/1.05 ${displayFont(bundle)}}`,
    '.lme-std-line{margin:0;font-size:19px}',
    '.lme-scratch{position:relative;width:100%;max-width:340px;margin-top:10px;padding:26px 16px;border-radius:22px;border:1.5px solid var(--accent);overflow:hidden}',
    `.lme-std-date{margin:0;font:500 clamp(30px,9vw,44px)/1.1 ${displayFont(bundle)};letter-spacing:.02em}`,
    '.lme-std-day{margin:6px 0 0;font-size:16px}',
    '.lme-scratch canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab;border-radius:inherit}',
    '.lme-std-again{min-height:44px;padding:0 18px;border:1.5px solid var(--ink);border-radius:999px;background:transparent;color:var(--ink);font:600 15px system-ui,sans-serif;cursor:pointer}',
    '.lme-std-clock{display:flex;gap:10px;margin-top:6px}',
    '.lme-std-clock span{display:grid;min-width:64px;padding:10px 6px;border-radius:16px;background:color-mix(in srgb,var(--accent) 14%,transparent);font-size:13px}',
    '.lme-std-clock b{font-size:26px;font-weight:600;font-variant-numeric:tabular-nums}',
    '.lme-strip{display:grid;gap:8px;width:min(180px,50%);margin-top:10px;padding:10px;border-radius:6px;background:#fff;box-shadow:0 12px 30px rgba(0,0,0,.15);transform:rotate(-2deg)}',
    '.lme-strip img{display:block;width:100%;height:auto;aspect-ratio:4/3;object-fit:cover}',
    '.lme-std-note{margin:10px 0 0;font-size:17px}',
    '.lme-std-link{margin:0;font-size:14px;word-break:break-word}',
    '.lme-std .badge{margin-top:16px;font-size:13px;color:inherit}',
  ].join('\n')
}

export function renderSaveTheDate({
  bundle,
  content,
  runtime,
}: {
  bundle: TemplateBundle
  content: EventContent
  runtime: RenderRuntime
}): string {
  const std = saveTheDateOf(content)
  const palette = pickPalette(bundle, content.look.palette)
  const names = [content.people.primary, content.people.secondary].filter(Boolean).join(' & ')
  const day = [weekday(content.mainDate), content.city].filter(Boolean).join(' · ')
  const dateBlock = `<p class="lme-std-date">${escapeHtml(dottedDate(content.mainDate))}</p><p class="lme-std-day">${escapeHtml(day)}</p>`
  const target = countdownTarget(content)
  const start = clockStart(target, runtime.now)
  const clock = std.countdown
    ? `<div class="lme-std-clock" data-countdown-clock="${escapeHtml(target)}" aria-label="Countdown">` +
      [
        ['days', String(start.days), 'days'],
        ['hours', String(start.hours).padStart(2, '0'), 'hours'],
        ['mins', String(start.mins).padStart(2, '0'), 'min'],
        ['secs', '00', 'sec'],
      ]
        .map(([unit, value, label]) => `<span><b data-unit="${unit}">${value}</b>${label}</span>`)
        .join('') +
      '</div>'
    : ''
  const photos = std.photoStrip ? content.album.photos.slice(0, 4) : []
  const strip = photos.length
    ? `<div class="lme-strip" aria-label="Photos of ${escapeHtml(names)}">` +
      photos
        .map(
          (p) =>
            `<img class="lme-strip-photo" src="${escapeHtml(runtime.mediaUrl(p, 400))}" alt="${escapeHtml(p.alt ?? '')}" width="${p.w}" height="${p.h}" loading="lazy" decoding="async">`,
        )
        .join('') +
      '</div>'
    : ''
  const link = runtime.pageUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')
  const body = [
    '<main class="lme-std">',
    '<p class="lme-std-kicker">Save the date</p>',
    `<h1 class="lme-std-names">${escapeHtml(names)}</h1>`,
    `<p class="lme-std-line">${escapeHtml(SAVE_THE_DATE_LINE[content.occasion])}</p>`,
    std.scratch
      ? `<div class="lme-scratch" data-lme-scratch>${dateBlock}</div><button type="button" class="lme-std-again" data-lme-cover hidden>Cover it again</button>`
      : `<div class="lme-scratch">${dateBlock}</div>`,
    clock,
    strip,
    '<p class="lme-std-note">The full invitation, with every function, is on its way.</p>',
    `<p class="lme-std-link">${escapeHtml(link)} · the same link will show the full invitation</p>`,
    runtime.showBadge
      ? '<a class="badge" href="https://linksmyevent.com" rel="nofollow noopener">Made with Linksmyevent</a>'
      : '',
    '</main>',
  ]
    .filter(Boolean)
    .join('\n')
  return [
    `<!doctype html><html lang="en-IN" data-template="${escapeHtml(bundle.manifest.id)}" data-save-the-date="true">`,
    `<head>${headHtml(bundle, content, palette, runtime, null)}\n<style>${css(bundle)}</style></head>`,
    `<body>${body}`,
    `<script type="module" src="${escapeHtml(runtime.runtimeBase)}/page.js"></script>`,
    '</body></html>',
  ].join('\n')
}
