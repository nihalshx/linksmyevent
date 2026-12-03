import type { EventContent } from '@linksmyevent/content'
import { formatDate } from './dates'
import { escapeHtml } from './render'

/**
 * The guests' photo album (build roadmap Part 8d, boards GuestAlbumPage and GuestAlbumDesk): after the day the
 * page's own link opens this instead of the invitation. White and quiet, the same for every design: a cover,
 * a bar that stays at the top, then one section per function. The page carries the first photos of each
 * section; the script (`/_lme/album.js`) fetches the rest when a guest asks for them.
 */

export interface AlbumPhoto {
  id: string
  w: number
  h: number
}
export interface AlbumFace {
  id: string
  /** How many photos show this person. */
  n: number
  photos: string[]
}
/** One ZIP file guests can download (only present when the couple allows downloads). */
export interface AlbumZip {
  /** The section's id, or "none" for "More photos". */
  section: string
  name: string
  part: number
  of: number
  photos: number
  bytes: number
}
/** What the API gives the page server about a published album. Never holds face numbers. */
export interface AlbumData {
  cover: AlbumPhoto | null
  total: number
  sections: { id: string | null; name: string; photos: AlbumPhoto[] }[]
  faces: AlbumFace[]
  zips?: AlbumZip[]
}

export interface AlbumRuntime {
  eventId: string
  pageUrl: string
  /** Linksmyevent's own page scripts, e.g. /_lme */
  runtimeBase: string
  /** Where the album's files are served from, e.g. /_al/evt_123 */
  base: string
  /** An absolute picture for link previews. */
  ogImageUrl?: string | undefined
}

/** How many photos of each section the page itself carries. */
export const ALBUM_FIRST = 12

const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='12.5' cy='16' r='6' fill='none' stroke='%230E7A55' stroke-width='2.8'/%3E%3Ccircle cx='19.5' cy='16' r='6' fill='none' stroke='%237FD9B0' stroke-width='2.8'/%3E%3C/svg%3E"
const FONTS =
  'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500;1,600&family=Inter+Tight:wght@400;600&display=swap'

const SERIF = "'Cormorant Garamond',Georgia,serif"
const CSS = [
  `html{scroll-behavior:smooth}body{margin:0;background:#fff;color:#231815;font:400 16px/1.5 'Inter Tight',system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-text-size-adjust:100%}`,
  'button{font:inherit;color:inherit}a{color:inherit}[hidden]{display:none!important}',
  'a:focus-visible,button:focus-visible{outline:2px solid #231815;outline-offset:2px}',
  '.al-muted{color:#6B625D}',
  '.al-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 18px;border-radius:999px;border:1px solid #E7E2DE;background:#fff;font-size:15px;font-weight:600;cursor:pointer;text-decoration:none;box-sizing:border-box;transition:background-color .25s ease,transform .25s ease}',
  '.al-btn:hover{background:#F7F4F1}.al-btn:active{transform:scale(.97)}',
  '.al-btn[aria-disabled="true"]{opacity:.45;pointer-events:none}',
  '.al-dark{background:#231815;border-color:#231815;color:#fff}.al-dark:hover{background:#3A2A24}',
  '.al-plain{border-color:transparent}.al-icon{width:44px;padding:0}',
  // cover
  '.al-cover{padding:44px 16px 40px;text-align:center}',
  '.al-kicker{margin:0;font-size:14px;letter-spacing:.02em}',
  '.al-cover-photo{width:min(300px,78vw);aspect-ratio:3/4;margin:22px auto 0;overflow:hidden;border-radius:4px;background:#F1ECE8}',
  '.al-cover-photo img{display:block;width:100%;height:100%;object-fit:cover}',
  `.al-cover h1{margin:30px 0 0;font:italic 500 clamp(40px,11vw,64px)/1 ${SERIF}}`,
  '.al-cover .al-meta{margin:12px 0 0;font-size:15px}.al-cover .al-btn{margin-top:26px}',
  // the bar that stays at the top
  '.al-bar{position:sticky;top:0;z-index:20;background:rgba(255,255,255,.94);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border-top:1px solid #EFEBE8;border-bottom:1px solid #EFEBE8;padding:0 16px}',
  '.al-bar-in{max-width:1200px;margin:0 auto}',
  '.al-bar-top{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:56px}',
  `.al-bar-names{margin:0;font:italic 600 22px/1.1 ${SERIF};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}`,
  '.al-bar-acts{display:flex;align-items:center;gap:6px;flex:0 0 auto}',
  '.al-tools{display:flex;align-items:center;gap:8px;padding:0 0 12px;flex-wrap:wrap}',
  '.al-find{flex:1 1 100%;display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:48px;padding:0 8px 0 16px;border-radius:999px;border:0;background:#F5F2EF;cursor:pointer;text-align:left;font-size:15px;color:#6B625D}',
  '.al-find span{display:inline-flex;align-items:center;gap:10px}',
  '.al-find i{display:inline-flex}.al-find i img{width:30px;height:30px;margin-left:-8px;border-radius:50%;border:2px solid #F5F2EF;object-fit:cover;background:#E7E2DE}',
  '.al-tabs{display:none;gap:22px;overflow-x:auto}',
  '.al-tab{display:inline-flex;align-items:center;min-height:44px;font-size:14px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:#6B625D;text-decoration:none;white-space:nowrap;border-bottom:2px solid transparent}',
  '.al-tab:hover,.al-tab[aria-current="true"]{color:#231815;border-bottom-color:#231815}',
  '.al-selbar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 0 12px}',
  '.al-selbar p{margin:0;font-size:15px;font-weight:600}.al-selbar div{display:flex;gap:8px}',
  // sections and photos
  '.al-main{max-width:1200px;margin:0 auto;padding:8px 16px 40px}',
  '.al-picked{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:18px 0 0;font-size:14px}',
  '.al-picked button.al-face{width:44px;height:44px;border-width:2px;border-color:#231815}',
  '.al-sec{padding-top:40px;scroll-margin-top:130px}',
  `.al-sec h2{margin:0;text-align:center;font:500 clamp(34px,6vw,44px)/1.1 ${SERIF}}`,
  '.al-count{margin:6px 0 22px;text-align:center;font-size:14px}',
  '.al-grid{column-count:2;column-gap:10px}',
  '.al-tile{position:relative;display:block;break-inside:avoid;margin:0 0 10px;border-radius:6px;overflow:hidden;background:#F1ECE8;transition:transform .45s cubic-bezier(.2,.7,.2,1),box-shadow .45s ease}',
  '.al-tile a{display:block}.al-tile img{display:block;width:100%;height:auto}',
  '.al-heart{position:absolute;right:0;bottom:0;width:44px;height:44px;border:0;background:transparent;display:flex;align-items:center;justify-content:center;cursor:pointer;color:#fff;filter:drop-shadow(0 1px 3px rgba(0,0,0,.45))}',
  '.al-heart[aria-pressed="true"] svg{fill:#fff}',
  '.al-pick{position:absolute;inset:0;border:0;padding:0;background:rgba(255,255,255,0);cursor:pointer}',
  '.al-pick::after{content:"";position:absolute;left:10px;top:10px;width:26px;height:26px;border-radius:50%;border:2px solid #fff;box-sizing:border-box;box-shadow:0 1px 4px rgba(0,0,0,.35)}',
  '.al-pick[aria-pressed="true"]{background:rgba(255,255,255,.35)}',
  `.al-pick[aria-pressed="true"]::after{background:#231815 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E") center/16px no-repeat}`,
  '.al-more{text-align:center;margin-top:8px}',
  '.al-foot{margin:56px 0 0;text-align:center;font-size:13px}',
  '.al-note{margin:10px 0 0;text-align:center;font-size:14px}',
  // sheets
  'dialog.al-sheet{width:min(370px,calc(100vw - 20px));max-height:calc(100dvh - 40px);margin:auto auto 10px;padding:22px;border:0;border-radius:26px;background:#fff;color:#231815;box-shadow:0 30px 80px rgba(35,24,21,.28);box-sizing:border-box;overflow:auto}',
  'dialog.al-sheet::backdrop{background:rgba(35,24,21,.38)}',
  '.al-sheet-head{display:flex;align-items:center;justify-content:space-between;gap:10px}',
  `.al-sheet-head h2{margin:0;font:600 30px/1.1 ${SERIF}}.al-sheet-head h2.al-plain-h{font:600 20px/1.2 inherit;font-family:inherit}`,
  '.al-faces{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:16px}',
  '.al-face{position:relative;aspect-ratio:1;padding:0;border:3px solid transparent;border-radius:50%;overflow:hidden;background:#F1ECE8;cursor:pointer;transition:transform .3s cubic-bezier(.3,1.4,.5,1)}',
  '.al-face img{display:block;width:100%;height:100%;object-fit:cover}',
  '.al-face[aria-pressed="true"]{border-color:#231815}',
  '.al-rows button,.al-rows a{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:52px;padding:0;border:0;border-bottom:1px solid #F1EDEA;background:transparent;font-size:17px;text-align:left;text-decoration:none;cursor:pointer;box-sizing:border-box}',
  '.al-rows small{font-size:13px;color:#6B625D}',
  '.al-wide{width:100%;margin-top:18px;min-height:52px}',
  // the photo viewer
  'dialog.al-view{width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#fff}',
  '.al-view-in{position:relative;display:flex;flex-direction:column;height:100%}',
  '.al-view-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px}',
  '.al-view-bar div{display:flex;gap:4px}',
  '.al-view-photo{flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;padding:0 8px 8px}',
  '.al-view-photo img{max-width:100%;max-height:100%;object-fit:contain;border-radius:4px}',
  '.al-nav{position:absolute;top:50%;margin-top:-22px;background:rgba(255,255,255,.9)}.al-prev{left:8px}.al-next{right:8px}',
  // computers
  '@media (min-width:900px){.al-cover{padding:64px 40px 56px}.al-cover-photo{width:360px}.al-bar{padding:0 40px}.al-main{padding:8px 40px 64px}.al-grid{column-count:4;column-gap:12px}.al-tile{margin-bottom:12px}.al-goto{display:none}.al-tabs{display:flex}.al-find{flex:0 1 340px}.al-tools{flex-wrap:nowrap;justify-content:space-between}dialog.al-sheet{margin:auto}.al-tile:hover{transform:translateY(-3px);box-shadow:0 14px 28px rgba(35,24,21,.14)}}',
  // gentle motion, and none of it for guests who ask for less
  '@keyframes alIn{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}',
  '@keyframes alZoom{from{transform:scale(1.14)}to{transform:scale(1)}}',
  '@keyframes alSheet{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:none}}',
  '@keyframes alBob{0%,100%{transform:translateY(0)}50%{transform:translateY(6px)}}',
  '.al-in{animation:alIn .9s cubic-bezier(.2,.7,.2,1) both}.al-cover-photo img{animation:alZoom 7s cubic-bezier(.2,.7,.2,1) both}',
  'dialog.al-sheet[open]{animation:alSheet .45s cubic-bezier(.2,.8,.2,1) both}.al-bob{display:inline-flex;animation:alBob 2s ease-in-out infinite}',
  '@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.al-in,.al-cover-photo img,dialog.al-sheet[open],.al-bob{animation:none}.al-tile,.al-face,.al-btn{transition:none}.al-tile:hover{transform:none}}',
].join('\n')

const ICON = {
  down: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  menu: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
  search:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  close:
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  heart:
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/></svg>',
  left: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  right:
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
}

export const photosWord = (n: number) => (n === 1 ? '1 photo' : `${n.toLocaleString('en-IN')} photos`)

/** One photo in a grid. The script builds the same markup for photos it fetches later. */
function tile(base: string, p: AlbumPhoto, alt: string, eager: boolean) {
  const src = `${base}/p/${p.id}`
  return (
    `<figure class="al-tile" data-id="${escapeHtml(p.id)}">` +
    `<a href="${escapeHtml(src)}/1600.webp"><img src="${escapeHtml(src)}/600.webp" alt="${escapeHtml(alt)}" width="${p.w}" height="${p.h}"${eager ? '' : ' loading="lazy"'} decoding="async"></a>` +
    `<button type="button" class="al-heart" aria-pressed="false" aria-label="Add to your favourites">${ICON.heart}</button>` +
    '</figure>'
  )
}

const sheetHead = (id: string, title: string, plain = false) =>
  `<div class="al-sheet-head"><h2 id="${id}"${plain ? ' class="al-plain-h"' : ''}>${escapeHtml(title)}</h2>` +
  `<button type="button" class="al-btn al-plain al-icon" data-al="close" aria-label="Close">${ICON.close}</button></div>`

export function renderAlbumPage({
  content,
  album,
  runtime,
}: {
  content: EventContent
  album: AlbumData
  runtime: AlbumRuntime
}): string {
  const names = [content.people.primary, content.people.secondary].filter(Boolean).join(' & ')
  const day = formatDate(content.mainDate, content.timeZone, 'day')
  const meta = [day, content.city].filter(Boolean).join(' · ')
  const download = content.album.allowDownload
  const sections = album.sections.filter((s) => s.photos.length > 0)
  const title = `${names} · Photo album`
  const base = runtime.base
  const faces = album.faces

  const forScript = JSON.stringify({
    eventId: runtime.eventId,
    base,
    pageUrl: runtime.pageUrl,
    names,
    download,
    total: album.total,
    first: ALBUM_FIRST,
    sections: sections.map((s) => ({ id: s.id ?? 'none', name: s.name, count: s.photos.length })),
    faces: faces.map((f) => ({ id: f.id, n: f.n })),
  }).replace(/</g, '\\u003c')

  const head = [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta)}">`,
    // An album is for the people who were given the link: never for search engines.
    '<meta name="robots" content="noindex, nofollow">',
    '<meta name="theme-color" content="#ffffff">',
    `<link rel="icon" href="${FAVICON}">`,
    `<meta property="og:title" content="${escapeHtml(title)}">`,
    `<meta property="og:description" content="${escapeHtml(meta)}">`,
    `<meta property="og:url" content="${escapeHtml(runtime.pageUrl)}">`,
    runtime.ogImageUrl ? `<meta property="og:image" content="${escapeHtml(runtime.ogImageUrl)}">` : '',
    '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
    `<link rel="stylesheet" href="${escapeHtml(FONTS)}">`,
    `<style>${CSS}</style>`,
    `<script type="application/json" id="lme-album">${forScript}</script>`,
  ]
    .filter(Boolean)
    .join('\n')

  const cover = album.cover
    ? `<div class="al-cover-photo al-in"><img src="${escapeHtml(`${base}/p/${album.cover.id}/1600.webp`)}" alt="${escapeHtml(names)}" width="${album.cover.w}" height="${album.cover.h}" fetchpriority="high" decoding="async"></div>`
    : ''
  const kicker = content.occasion === 'wedding' ? 'Our wedding album' : 'Our photo album'

  const bar = [
    '<div id="album" class="al-bar"><div class="al-bar-in">',
    `<div class="al-bar-top"><p class="al-bar-names">${escapeHtml(names)}</p><div class="al-bar-acts">`,
    download
      ? '<button type="button" class="al-btn al-plain" data-al="select" aria-pressed="false">Select</button>'
      : '',
    `<button type="button" class="al-btn al-plain al-icon" data-al="menu" aria-label="Menu">${ICON.menu}</button>`,
    '</div></div>',
    '<div class="al-tools" data-al-tools>',
    faces.length
      ? `<button type="button" class="al-find" data-al="faces"><span>${ICON.search}Find yourself and others</span><i aria-hidden="true">${faces
          .slice(0, 3)
          .map((f) => `<img src="${escapeHtml(`${base}/f/${f.id}.webp`)}" alt="" width="30" height="30">`)
          .join('')}</i></button>`
      : '',
    sections.length > 1
      ? `<button type="button" class="al-btn al-plain al-goto" data-al="goto">Go to: <span data-al-here>${escapeHtml(sections[0]!.name)}</span> ${ICON.down}</button>`
      : '',
    sections.length > 1
      ? `<nav class="al-tabs" aria-label="Functions">${sections
          .map((s, i) => `<a class="al-tab" href="#al-s-${i}">${escapeHtml(s.name)}</a>`)
          .join('')}</nav>`
      : '',
    '</div>',
    download
      ? '<div class="al-selbar" data-al-selbar hidden><p aria-live="polite"><span data-al-chosen>0</span> selected</p><div><button type="button" class="al-btn al-dark" data-al="download-chosen" aria-disabled="true">Download</button><button type="button" class="al-btn" data-al="select">Done</button></div></div>'
      : '',
    '</div></div>',
  ]
    .filter(Boolean)
    .join('')

  const body = sections
    .map((s, i) => {
      const first = s.photos.slice(0, ALBUM_FIRST)
      const more =
        s.photos.length > ALBUM_FIRST
          ? `<div class="al-more"><button type="button" class="al-btn" data-al="all" data-section="${i}">See all ${photosWord(s.photos.length)}</button></div>`
          : ''
      return (
        `<section class="al-sec" id="al-s-${i}" aria-label="${escapeHtml(s.name)}" data-section="${i}">` +
        `<h2>${escapeHtml(s.name)}</h2><p class="al-count al-muted">${photosWord(s.photos.length)}</p>` +
        `<div class="al-grid">${first.map((p, j) => tile(base, p, `${s.name}, photo ${j + 1}`, i === 0 && j < 2)).join('')}</div>` +
        more +
        '</section>'
      )
    })
    .join('\n')

  const sheets = [
    faces.length
      ? `<dialog class="al-sheet" id="al-faces" aria-labelledby="al-faces-t">${sheetHead('al-faces-t', 'Find yourself and others')}` +
        '<p class="al-muted" style="margin:4px 0 0;font-size:14px">Tap one or more faces. Faces are matched only inside this album.</p>' +
        `<div class="al-faces" role="group" aria-label="People">${faces
          .map(
            (f, i) =>
              `<button type="button" class="al-face" data-face="${escapeHtml(f.id)}" aria-pressed="false" aria-label="Person ${i + 1}, in ${photosWord(f.n)}"><img src="${escapeHtml(`${base}/f/${f.id}.webp`)}" alt="" width="96" height="96" loading="lazy"></button>`,
          )
          .join('')}</div>` +
        '<button type="button" class="al-btn al-dark al-wide" data-al="apply-faces" aria-disabled="true">Pick a face</button></dialog>'
      : '',
    sections.length > 1
      ? `<dialog class="al-sheet" id="al-goto" aria-labelledby="al-goto-t">${sheetHead('al-goto-t', 'Go to', true)}<div class="al-rows">${sections
          .map(
            (s, i) =>
              `<a href="#al-s-${i}" data-al="jump">${escapeHtml(s.name)}<small>${photosWord(s.photos.length)}</small></a>`,
          )
          .join('')}</div></dialog>`
      : '',
    `<dialog class="al-sheet" id="al-menu" aria-labelledby="al-menu-t">${sheetHead('al-menu-t', names, true)}<div class="al-rows">` +
      '<button type="button" data-al="share">Share the album</button>' +
      (download ? '<button type="button" data-al="zips">Download all photos</button>' : '') +
      '<button type="button" data-al="favourites">Your favourites (<span data-al-favs>0</span>)</button>' +
      `</div><p class="al-muted" style="margin:14px 0 0;font-size:13px" data-al-status aria-live="polite">Favourites stay on this phone.${download ? ' Downloads are full size.' : ''}</p></dialog>`,
    download
      ? `<dialog class="al-sheet" id="al-zips" aria-labelledby="al-zips-t">${sheetHead('al-zips-t', 'Download all photos', true)}<p class="al-muted" style="margin:4px 0 0;font-size:14px">Full size, as ZIP files. On a phone, use Wi-Fi.</p><div class="al-rows" data-al-zips></div></dialog>`
      : '',
    '<dialog class="al-view" id="al-view" aria-label="Photo"><div class="al-view-in">' +
      `<div class="al-view-bar"><button type="button" class="al-btn al-plain al-icon" data-al="close" aria-label="Close">${ICON.close}</button><div>` +
      `<button type="button" class="al-btn al-plain al-icon" data-al="view-heart" aria-pressed="false" aria-label="Add to your favourites">${ICON.heart}</button>` +
      (download ? '<a class="al-btn" data-al-full download>Download</a>' : '') +
      '</div></div>' +
      '<div class="al-view-photo"><img alt="" data-al-photo></div>' +
      `<button type="button" class="al-btn al-icon al-nav al-prev" data-al="prev" aria-label="The photo before">${ICON.left}</button>` +
      `<button type="button" class="al-btn al-icon al-nav al-next" data-al="next" aria-label="The next photo">${ICON.right}</button>` +
      '</div></dialog>',
  ]
    .filter(Boolean)
    .join('\n')

  return [
    '<!doctype html><html lang="en-IN" data-album="true">',
    `<head>${head}</head>`,
    '<body>',
    `<header class="al-cover"><p class="al-kicker al-muted al-in">${kicker}</p>${cover}`,
    `<h1 class="al-in">${escapeHtml(names)}</h1><p class="al-meta al-muted al-in">${escapeHtml(meta)}</p>`,
    `<a href="#album" class="al-btn al-in">View the photos <span class="al-bob">${ICON.down}</span></a></header>`,
    bar,
    '<main class="al-main">',
    '<div class="al-picked" data-al-picked hidden></div>',
    '<section class="al-sec" data-al-results aria-live="polite" hidden><h2></h2><p class="al-count al-muted"></p><div class="al-grid"></div><p class="al-note al-muted" hidden></p></section>',
    `<div data-al-sections>${body}</div>`,
    `<p class="al-foot al-muted">${escapeHtml([names, day].join(' · '))} · Shared with love</p>`,
    '</main>',
    sheets,
    `<script type="module" src="${escapeHtml(runtime.runtimeBase)}/album.js"></script>`,
    '</body></html>',
  ].join('\n')
}
