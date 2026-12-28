import { wishesOn, type EventContent } from '@linksmyevent/content'
import { badgeHtml } from './badge'
import { songButtonHtml, wishListHtml } from './extras'
import { displayFont } from './gate'
import type { TemplateBundle } from './manifest'
import { escapeHtml, headHtml, pickPalette, type RenderRuntime } from './render'
import { thanksCss, thanksSceneHtml } from './thanks-scene'

/**
 * The thank-you page (build roadmap Part 8, board GuestThanks): after the day the page says thank you, with the
 * couple's favourite photos, their song and the wishes they chose to show. It opens on the design's own
 * thank-you scene (thanks-scene.ts); it wins over the save-the-date, and has no reply form. The words are fixed.
 */

const FIRST_PHOTOS = 7 // one big, six beside each other

// A design may dress these in its thank-you.css (its own frame, corners and spacing).
function css(bundle: TemplateBundle) {
  const display = displayFont(bundle)
  return [
    'body{margin:0;background:var(--bg);color:var(--ink);font:400 17px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}',
    '.lme-thanks{--ty-corner:16px;--ty-edge:0;box-sizing:border-box;width:100%;max-width:560px;margin:0 auto;padding:0 0 48px;text-align:center}',
    '.lme-thanks-title{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}',
    '.lme-thanks-rest{padding:0 20px}',
    `.lme-thanks-line{max-width:26ch;margin:34px auto 0;font:500 clamp(21px,5.8vw,26px)/1.35 var(--ty-line,${display});text-wrap:balance}`,
    '.lme-thanks-photos{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:28px}',
    '.lme-thanks-photo{display:block;box-sizing:border-box;width:100%;height:auto;aspect-ratio:1;object-fit:cover;border:var(--ty-edge) solid var(--ty-edge-ink,transparent);border-radius:var(--ty-corner);cursor:zoom-in}',
    // The first photo is the big one; an odd last one is never left alone beside a gap.
    '.lme-thanks-photo:first-child{grid-column:1/-1;aspect-ratio:4/5}',
    '.lme-thanks-photo:nth-child(even):last-child{grid-column:1/-1;aspect-ratio:3/2}',
    '.lme-thanks details{margin-top:14px}',
    '.lme-thanks summary{display:inline-flex;align-items:center;min-height:48px;padding:0 22px;border:1.5px solid currentColor;border-radius:999px;font:600 16px/1 system-ui,-apple-system,"Segoe UI",sans-serif;cursor:pointer;list-style:none}',
    '.lme-thanks summary::-webkit-details-marker{display:none}',
    '.lme-thanks details .lme-thanks-photos{margin-top:14px}',
    '.lme-thanks .lme-song{position:static;margin-top:28px}',
    '.lme-thanks-wishes{margin-top:44px}',
    `.lme-thanks-wishes h2{margin:0;font:500 26px/1.25 var(--ty-line,${display});letter-spacing:0;text-transform:none;color:inherit}`,
    '.lme-thanks-wishes .lme-wish-list{text-align:left}',
    '@media (min-width:600px){.lme-thanks{padding-top:28px}.lme-thanks .lme-ty{height:min(88vh,880px);border-radius:28px}}',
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
    // The scene is a picture with words in it; people who listen to the page get the same words here.
    `<h1 class="lme-thanks-title">Thank you for celebrating with us. ${escapeHtml(names)}</h1>`,
    `<div aria-hidden="true">${thanksSceneHtml(bundle, content, runtime, 'page')}</div>`,
    '<div class="lme-thanks-rest">',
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
    runtime.showBadge ? badgeHtml(runtime.badge) : '',
    '</div>',
    '</main>',
  ]
    .filter(Boolean)
    .join('\n')
  return [
    `<!doctype html><html lang="en-IN" data-template="${escapeHtml(bundle.manifest.id)}" data-thank-you="true">`,
    `<head>${headHtml(bundle, content, palette, runtime, null)}\n<style>${css(bundle)}\n${thanksCss(bundle)}</style></head>`,
    `<body>${body}`,
    `<script type="module" src="${escapeHtml(runtime.runtimeBase)}/page.js"></script>`,
    '</body></html>',
  ].join('\n')
}
