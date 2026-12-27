import { MARK, WORDS } from './brand-mark'

/**
 * The "Made with Linksmyevent" badge of the Free plan (owner, 27 Dec 2026: "very visible", with motion). One badge
 * for every design: a white pill with the logo, a ring of light running round it and a soft shine. It floats over
 * the page once the opening is done (page.js shows it) and stands again, larger, where the design's footer has its
 * badge link. Designs only say where the last one goes; a design published earlier gets the new badge too.
 */

const HREF = 'https://linksmyevent.com/?ref=badge'

export type BadgeKind = 'float' | 'end'

export function badgeHtml(kind: BadgeKind): string {
  return [
    `<a class="lme-badge" data-lme-badge="${kind}" href="${HREF}" target="_blank" rel="nofollow noopener" aria-label="Made with Linksmyevent">`,
    `<svg class="lme-badge-mark" viewBox="${MARK.viewBox}" aria-hidden="true"><use href="#lme-mark"/></svg>`,
    '<span class="lme-badge-words" aria-hidden="true"><small>Made with</small>',
    `<svg viewBox="${WORDS.viewBox}"><use href="#lme-words"/></svg></span></a>`,
  ].join('')
}

/** The drawings both badges use, once per page. */
export function badgeSprite(): string {
  return [
    '<svg class="lme-badge-art" width="0" height="0" aria-hidden="true"><defs>',
    '<linearGradient id="lme-mark-ink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF9A2E"/><stop offset=".55" stop-color="#FF6600"/><stop offset="1" stop-color="#E04500"/></linearGradient>',
    `<path id="lme-mark" fill="url(#lme-mark-ink)" d="${MARK.path}"/>`,
    `<g id="lme-words"><path fill="#5A2A10" d="${WORDS.links}"/><path fill="#E04500" d="${WORDS.my}"/><path fill="#5A2A10" d="${WORDS.event}"/></g>`,
    '</defs></svg>',
  ].join('')
}

/** The badge link a design's footer draws when `runtime.showBadge`, with the dot after it. */
const FOOTER_BADGE =
  /<a class="badge"[^>]*>\s*Made with Linksmyevent\s*<\/a>(?:\s*<span aria-hidden="true">\s*·\s*<\/span>)?/g

/** Swaps the design's small badge link for the badge, and adds the floating one. */
export function withBadge(page: string): string {
  const swapped = page.replace(FOOTER_BADGE, badgeHtml('end'))
  const at = swapped.lastIndexOf('</body>')
  const extra = `${badgeSprite()}${badgeHtml('float')}<style>${BADGE_CSS}</style>`
  return at < 0 ? swapped + extra : swapped.slice(0, at) + extra + swapped.slice(at)
}

// The class three times: a design's own rules for links in its footer never reach the badge.
const B = '.lme-badge.lme-badge.lme-badge'
export const BADGE_CSS = [
  '.lme-badge-art{position:absolute}',
  `${B}{all:unset;box-sizing:border-box;position:relative;display:flex;align-items:center;gap:10px;width:max-content;height:56px;padding:0 20px 0 14px;overflow:hidden;border:2.5px solid transparent;border-radius:999px;background:linear-gradient(#fff,#fff) padding-box,linear-gradient(100deg,#FF9A2E,#FF6600 22%,#FFE0BD 38%,#E04500 55%,#FF9A2E 78%,#FF6600) 0 0/300% 100% border-box;box-shadow:0 10px 28px rgba(60,20,0,.26),0 2px 6px rgba(60,20,0,.16);cursor:pointer;isolation:isolate;-webkit-tap-highlight-color:transparent}`,
  `${B}:focus-visible{outline:3px solid #C2410C;outline-offset:3px}`,
  `${B} svg{display:block;flex:none;overflow:visible}`,
  `${B} .lme-badge-mark{width:49px;height:28px}`,
  `${B} .lme-badge-words{display:grid;gap:3px;justify-items:start}`,
  `${B} small{font:600 11px/1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:0;text-transform:none;color:#5F534D}`,
  `${B} .lme-badge-words svg{width:116px;height:19px}`,
  // A design may lay its last line out in a row: the badge always has a line of its own.
  `${B}[data-lme-badge="end"]{height:66px;margin:0 max(0px,50% - 131px) 14px;padding:0 26px 0 18px;gap:12px}`,
  `${B}[data-lme-badge="end"] .lme-badge-mark{width:60px;height:34px}`,
  `${B}[data-lme-badge="end"] small{font-size:12.5px}`,
  `${B}[data-lme-badge="end"] .lme-badge-words svg{width:140px;height:23px}`,
  `.lme-thanks ${B}[data-lme-badge="end"]{margin-top:44px}`,
  ':has(>.lme-badge[data-lme-badge="end"]){flex-wrap:wrap;grid-auto-flow:row}',
  // The floating one waits below the edge until page.js says the opening is done.
  `${B}[data-lme-badge="float"]{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));z-index:8990;visibility:hidden;opacity:0;transform:translate(-50%,160%)}`,
  `${B}[data-lme-badge="float"][data-on="true"]{visibility:visible;opacity:1;transform:translate(-50%,0)}`,
  // Without scripts there is no opening to wait for.
  `@media (scripting:none){${B}[data-lme-badge="float"]{visibility:visible;opacity:1;transform:translate(-50%,0)}}`,
  // "Bigger text" and "Play our song" keep their corners on a phone.
  `@media (max-width:640px){body:has(.lme-easy,.lme-song:not([hidden])) ${B}[data-lme-badge="float"]{bottom:calc(76px + env(safe-area-inset-bottom))}}`,
  '@media (prefers-reduced-motion:no-preference){',
  `${B}{animation:lme-badge-ring 5s linear infinite}`,
  `${B}[data-lme-badge="float"]{transition:transform .7s cubic-bezier(.2,1.25,.35,1),opacity .3s,visibility 0s .7s}`,
  `${B}[data-lme-badge="float"][data-on="true"]{transition-delay:0s}`,
  // Out of sight, it rests.
  `${B}[data-lme-badge="float"]:not([data-on="true"]),${B}[data-lme-badge="float"]:not([data-on="true"]) *,${B}[data-lme-badge="float"]:not([data-on="true"])::after{animation-play-state:paused}`,
  `${B}::after{content:"";position:absolute;inset:-20% auto -20% 0;width:44px;background:linear-gradient(90deg,transparent,rgba(255,154,46,.42),transparent);transform:translateX(-90px) skewX(-18deg);animation:lme-badge-shine 5s ease-in-out infinite}`,
  `${B} .lme-badge-mark{transform-origin:50% 80%;animation:lme-badge-wave 5s ease-in-out infinite}`,
  '@keyframes lme-badge-ring{to{background-position:0 0,-300% 0}}',
  '@keyframes lme-badge-shine{0%,55%{transform:translateX(-90px) skewX(-18deg)}85%,100%{transform:translateX(280px) skewX(-18deg)}}',
  '@keyframes lme-badge-wave{0%,60%,100%{transform:none}66%{transform:scale(1.14) rotate(-7deg)}74%{transform:scale(1.14) rotate(6deg)}82%{transform:scale(1.05) rotate(-3deg)}}',
  '}',
].join('\n')
