import { wishesOn, type EventContent } from '@linksmyevent/content'
import { formatDate } from './dates'
import { songButtonHtml, wishListHtml } from './extras'
import { displayFont } from './gate'
import type { TemplateBundle } from './manifest'
import { escapeHtml, headHtml, pickPalette, type RenderRuntime } from './render'

/**
 * The thank-you page (build roadmap Part 8, board GuestThanks): after the day the page says thank you, with the
 * couple's favourite photos, their song and the wishes they chose to show. Drawn for every design in its
 * colours and display font; it wins over the save-the-date, and has no reply form. The words are fixed.
 */

const FIRST_PHOTOS = 6

function css(bundle: TemplateBundle) {
  const display = displayFont(bundle)
  return [
    'body{margin:0;background:var(--bg);color:var(--ink);font:400 17px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}',
    '.lme-thanks{box-sizing:border-box;max-width:560px;margin:0 auto;padding:56px 20px 48px;text-align:center}',
    '.lme-thanks-date{margin:0;font-size:15px;font-weight:600;color:var(--accent)}',
    `.lme-thanks-title{margin:12px 0 0;font:500 clamp(32px,9vw,46px)/1.1 ${display}}`,
    `.lme-thanks-names{margin:14px 0 0;font:500 clamp(26px,7vw,34px)/1.2 ${display};color:var(--accent)}`,
    '.lme-thanks-line{max-width:34ch;margin:14px auto 0;font-size:18px}',
    '.lme-thanks-photos{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:28px}',
    '.lme-thanks-photo{display:block;width:100%;height:auto;aspect-ratio:1;object-fit:cover;border-radius:14px;cursor:zoom-in}',
    '.lme-thanks details{margin-top:14px}',
    '.lme-thanks summary{display:inline-flex;align-items:center;min-height:48px;padding:0 20px;border:1.5px solid var(--ink);border-radius:999px;font-weight:600;cursor:pointer;list-style:none}',
    '.lme-thanks summary::-webkit-details-marker{display:none}',
    '.lme-thanks details .lme-thanks-photos{margin-top:14px}',
    '.lme-thanks .lme-song{position:static;margin-top:28px}',
    '.lme-thanks-wishes{margin-top:36px}',
    `.lme-thanks-wishes h2{margin:0;font:500 24px/1.25 ${display}}`,
    '.lme-thanks-wishes .lme-wish-list{text-align:left}',
    '.lme-thanks .badge{display:inline-block;margin-top:36px;font-size:13px;color:inherit}',
  ].join('\n')
}

function photoHtml(content: EventContent, runtime: RenderRuntime, from: number, to: number) {
  return content.album.photos
    .slice(from, to)
    .map(
      (p, i) =>
        `<img class="lme-thanks-photo" src="${escapeHtml(runtime.mediaUrl(p, 800))}" alt="${escapeHtml(p.alt ?? '')}" width="${p.w}" height="${p.h}"${from + i < 2 ? '' : ' loading="lazy"'} decoding="async">`,
    )
    .join('')
}

export function renderThankYou({
  bundle,
  content,
  runtime,
}: {
  bundle: TemplateBundle
  content: EventContent
  runtime: RenderRuntime
}): string {
  const palette = pickPalette(bundle, content.look.palette)
  const names = [content.people.primary, content.people.secondary].filter(Boolean).join(' & ')
  const photos = content.album.photos
  // "Show wishes on my page" off hides them here too.
  const wishes = wishesOn(content) ? (runtime.wishes ?? []) : []
  const count = wishes.length
  const body = [
    // id="album": the page script's photo viewer opens these photos too.
    '<main class="lme-thanks" id="album">',
    `<p class="lme-thanks-date">${escapeHtml(formatDate(content.mainDate, content.timeZone, 'day'))}</p>`,
    '<h1 class="lme-thanks-title">Thank you for celebrating with us</h1>',
    `<p class="lme-thanks-names">${escapeHtml(names)}</p>`,
    photos.length
      ? '<p class="lme-thanks-line">Your blessings made our day. Here are some of our favourite moments.</p>'
      : '<p class="lme-thanks-line">Your blessings made our day.</p>',
    photos.length
      ? `<div class="lme-thanks-photos">${photoHtml(content, runtime, 0, FIRST_PHOTOS)}</div>`
      : '',
    photos.length > FIRST_PHOTOS
      ? `<details><summary>See all ${photos.length} photos</summary><div class="lme-thanks-photos">${photoHtml(content, runtime, FIRST_PHOTOS, photos.length)}</div></details>`
      : '',
    songButtonHtml(content, runtime),
    count
      ? `<section class="lme-thanks-wishes"><h2>${count} ${count === 1 ? 'wish' : 'wishes'} from family and friends</h2><details><summary>Read them</summary>${wishListHtml(wishes)}</details></section>`
      : '',
    runtime.showBadge
      ? '<a class="badge" href="https://linksmyevent.com" rel="nofollow noopener">Made with Linksmyevent</a>'
      : '',
    '</main>',
  ]
    .filter(Boolean)
    .join('\n')
  return [
    `<!doctype html><html lang="en-IN" data-template="${escapeHtml(bundle.manifest.id)}" data-thank-you="true">`,
    `<head>${headHtml(bundle, content, palette, runtime, null)}\n<style>${css(bundle)}</style></head>`,
    `<body>${body}`,
    `<script type="module" src="${escapeHtml(runtime.runtimeBase)}/page.js"></script>`,
    '</body></html>',
  ].join('\n')
}
