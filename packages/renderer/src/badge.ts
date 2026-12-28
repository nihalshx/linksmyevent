import { DEFAULT_BADGE, type BadgeStyle } from '@linksmyevent/content'
import { MARK, WORDS } from './brand-mark'

/**
 * The "Made with Linksmyevent" badge (owner, 28 Dec 2026). One badge for every design, once, at the very end of
 * the page, where the design's footer has its badge link: it never floats over the design. A design only says
 * where it goes. Admin chooses how it looks on Free pages (Website → Brand colour and badge):
 *   - `simple`: a small white pill with the logo.
 *   - `quiet`: one soft line in the page's own text colour. The one Free starts with (owner, 28 Dec 2026), and
 *     the one Plus pages always carry.
 *   - `bold`: the large pill with a ring of light running round it.
 * A page that is only being tried or previewed has no badge at all.
 */

const HREF = 'https://linksmyevent.com/?ref=badge'

export function badgeHtml(style: BadgeStyle = DEFAULT_BADGE): string {
  const open = `<a class="lme-badge" data-lme-badge="${style}" href="${HREF}" target="_blank" rel="nofollow noopener" aria-label="Made with Linksmyevent">`
  const mark = `<svg class="lme-badge-mark" viewBox="${MARK.viewBox}" aria-hidden="true"><use href="#lme-mark"/></svg>`
  if (style === 'quiet')
    return `${open}${mark}<span class="lme-badge-line" aria-hidden="true">Made with linksmyevent</span></a>`
  return [
    open,
    mark,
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

/** Swaps the design's small badge link for the badge. */
export function withBadge(page: string, style: BadgeStyle = DEFAULT_BADGE): string {
  const swapped = page.replace(FOOTER_BADGE, badgeHtml(style))
  const at = swapped.lastIndexOf('</body>')
  const extra = `${badgeSprite()}<style>${badgeCss(style)}</style>`
  return at < 0 ? swapped + extra : swapped.slice(0, at) + extra + swapped.slice(at)
}

// The class three times: a design's own rules for links in its footer never reach the badge.
const B = '.lme-badge.lme-badge.lme-badge'
// Each badge has a fixed width, and side margins that fill its line: it stands alone, in the middle, in any design.
const SHARED = [
  '.lme-badge-art{position:absolute}',
  `${B}:focus-visible{outline:3px solid #C2410C;outline-offset:3px}`,
  `${B} svg{display:block;flex:none;overflow:visible}`,
  `.lme-thanks ${B}{margin-top:44px}`,
  // A design may lay its last line out in a row: the badge always has a line of its own.
  ':has(>.lme-badge){flex-wrap:wrap!important;grid-auto-flow:row!important}',
  // In a design's grid the line is as wide as its widest link: the badge stays in the middle of it.
  `${B}{justify-self:center}`,
]
const SMALL = `${B} small{font:600 11px/1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:0;text-transform:none;color:#5F534D}`
const STYLE_CSS: Record<BadgeStyle, string[]> = {
  simple: [
    `${B}{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:8px;width:max-content;height:44px;margin:0 max(0px,50% - 85.5px) 14px;padding:0 16px 0 12px;border:1px solid rgba(90,42,16,.14);border-radius:999px;background:#fff;box-shadow:0 2px 8px rgba(60,20,0,.08);cursor:pointer;-webkit-tap-highlight-color:transparent}`,
    `${B} .lme-badge-mark{width:35px;height:20px}`,
    `${B} .lme-badge-words{display:grid;gap:2px;justify-items:start}`,
    SMALL.replace('11px', '9.5px'),
    `${B} .lme-badge-words svg{width:98px;height:16px}`,
  ],
  quiet: [
    `${B}{all:unset;box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:7px;width:210px;min-height:44px;margin:0 max(0px,50% - 105px) 10px;padding:0;color:inherit;opacity:.72;cursor:pointer;-webkit-tap-highlight-color:transparent}`,
    `${B} .lme-badge-mark{width:25px;height:14px}`,
    `${B} .lme-badge-line{font:500 12.5px/1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:0;text-transform:none;color:inherit;white-space:nowrap}`,
  ],
  bold: [
    `${B}{all:unset;box-sizing:border-box;position:relative;display:flex;align-items:center;gap:12px;width:max-content;height:66px;margin:0 max(0px,50% - 131px) 14px;padding:0 26px 0 18px;overflow:hidden;border:2.5px solid transparent;border-radius:999px;background:linear-gradient(#fff,#fff) padding-box,linear-gradient(100deg,#FF9A2E,#FF6600 22%,#FFE0BD 38%,#E04500 55%,#FF9A2E 78%,#FF6600) 0 0/300% 100% border-box;box-shadow:0 10px 28px rgba(60,20,0,.26),0 2px 6px rgba(60,20,0,.16);cursor:pointer;isolation:isolate;-webkit-tap-highlight-color:transparent}`,
    `${B} .lme-badge-mark{width:60px;height:34px}`,
    `${B} .lme-badge-words{display:grid;gap:3px;justify-items:start}`,
    SMALL.replace('11px', '12.5px'),
    `${B} .lme-badge-words svg{width:140px;height:23px}`,
    '@media (prefers-reduced-motion:no-preference){',
    `${B}{animation:lme-badge-ring 5s linear infinite}`,
    `${B}::after{content:"";position:absolute;inset:-20% auto -20% 0;width:44px;background:linear-gradient(90deg,transparent,rgba(255,154,46,.42),transparent);transform:translateX(-90px) skewX(-18deg);animation:lme-badge-shine 5s ease-in-out infinite}`,
    `${B} .lme-badge-mark{transform-origin:50% 80%;animation:lme-badge-wave 5s ease-in-out infinite}`,
    '@keyframes lme-badge-ring{to{background-position:0 0,-300% 0}}',
    '@keyframes lme-badge-shine{0%,55%{transform:translateX(-90px) skewX(-18deg)}85%,100%{transform:translateX(280px) skewX(-18deg)}}',
    '@keyframes lme-badge-wave{0%,60%,100%{transform:none}66%{transform:scale(1.14) rotate(-7deg)}74%{transform:scale(1.14) rotate(6deg)}82%{transform:scale(1.05) rotate(-3deg)}}',
    '}',
  ],
}

/** The badge's own look. `all:unset` comes first in each, so a design's rules for links never reach it. */
export function badgeCss(style: BadgeStyle = DEFAULT_BADGE): string {
  return [STYLE_CSS[style][0], ...SHARED, ...STYLE_CSS[style].slice(1)].join('\n')
}
