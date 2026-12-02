import type { EventContent } from '@linksmyevent/content'
import { formatDate } from './dates'
import type { TemplateBundle } from './manifest'
import { escapeHtml, pickPalette, type RenderRuntime } from './render'

/**
 * The page a guest sees before typing the password (board GuestPassword): the date, the names and the
 * form, in the design's colours and fonts, and nothing else of the page. No script: a plain form that
 * posts to /_pass on the page's own host.
 */
export interface PasswordPageInput {
  bundle: TemplateBundle
  content: EventContent
  runtime: RenderRuntime
  /** The guest typed the wrong password. */
  error?: boolean
  /** The guest typed it right, but their phone did not keep the cookie. */
  noCookie?: boolean
  /** Too many tries from this connection. */
  limited?: boolean
}

/** The design's own fonts (and a font choice's, when given) from Google Fonts. */
export function fontsLink(bundle: TemplateBundle, extra?: string) {
  const own = bundle.manifest.fontQuery
    ? bundle.manifest.fontQuery
    : bundle.manifest.fonts.map((f) => `family=${f.replace(/ /g, '+')}`).join('&')
  const query = [own, extra].filter(Boolean).join('&')
  return query
    ? `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${escapeHtml(query)}&amp;display=swap">`
    : ''
}

/** The design's first font for headings, then a plain serif. */
export const displayFont = (bundle: TemplateBundle) =>
  [bundle.manifest.fonts[0] && `'${bundle.manifest.fonts[0]}'`, 'Georgia', 'serif'].filter(Boolean).join(',')

export function renderPasswordPage({
  bundle,
  content,
  runtime,
  error,
  noCookie,
  limited,
}: PasswordPageInput): string {
  const palette = pickPalette(bundle, content.look.palette)
  const vars = Object.entries(palette.vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(';')
  const names = [content.people.primary, content.people.secondary].filter(Boolean) as string[]
  const message = limited
    ? 'Too many tries. Please wait a minute and try again.'
    : error
      ? `That’s not the password. Check your invitation, or ask ${names.join(' or ')}.`
      : noCookie
        ? 'Your phone didn’t keep the password. Allow cookies for this page, or type it each time.'
        : ''
  const css = [
    `:root{${vars}}`,
    '*{box-sizing:border-box}',
    'body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:24px 16px;background:var(--bg);color:var(--ink);font:400 17px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}',
    'main{width:min(420px,100%);text-align:center}',
    '.date{margin:0;font-size:15px}',
    `h1{margin:8px 0 28px;font:500 clamp(36px,10vw,52px)/1.1 ${displayFont(bundle)}}`,
    'h2{margin:0;font-size:20px;font-weight:600}',
    '.sub{margin:6px 0 22px}',
    'form{display:grid;gap:10px;text-align:left}',
    'label{font-weight:600;font-size:15px}',
    'input{width:100%;min-height:52px;padding:0 16px;border-radius:16px;border:1.5px solid #b8aca6;background:#fff;color:#231815;font:inherit}',
    'button{min-height:52px;margin-top:4px;border:0;border-radius:999px;background:var(--ink);color:var(--bg);font:600 17px/1 system-ui,sans-serif;cursor:pointer}',
    '.msg{margin:0;padding:10px 14px;border-radius:12px;background:#f7e3e3;color:#8a2b2b;font-size:15px}',
    '.note{margin:16px 0 0;font-size:14px}',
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
    `<p class="date">${escapeHtml(formatDate(content.mainDate, content.timeZone, 'long'))}</p>`,
    `<h1>${escapeHtml(names.join(' & '))}</h1>`,
    '<h2>This page has a password</h2>',
    '<p class="sub">It came with your invitation.</p>',
    '<form method="post" action="/_pass">',
    `<input type="hidden" name="e" value="${escapeHtml(runtime.eventId)}">`,
    '<label for="lme-pass">Password</label>',
    `<input id="lme-pass" name="password" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" required${message ? ' aria-describedby="lme-pass-msg" aria-invalid="true"' : ''}>`,
    message ? `<p class="msg" id="lme-pass-msg" role="alert">${escapeHtml(message)}</p>` : '',
    '<button type="submit">Open the page</button>',
    '</form>',
    '<p class="note">You type it once. This phone remembers it.</p>',
    '</main></body></html>',
  ]
    .filter(Boolean)
    .join('\n')
}
