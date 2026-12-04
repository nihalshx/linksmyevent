/** Linksmyevent's own pages for links that don't lead to a live event. Plain, fast, noindex. */

const shell = (title: string, body: string) => `<!doctype html>
<html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>${title}</title>
<style>
body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#FBF8F5;color:#231815;font:400 17px/1.6 system-ui,sans-serif}
main{max-width:440px;padding:32px 20px}h1{font-size:30px;line-height:1.15;letter-spacing:-.03em;margin:0 0 12px}
p{margin:0 0 20px;color:#5F534D}a{display:inline-flex;align-items:center;min-height:48px;padding:0 20px;border-radius:999px;background:#C2410C;color:#fff;font-weight:700;text-decoration:none}
</style></head><body><main>${body}</main></body></html>`

export const notFoundHtml = shell(
  'Page not found',
  `<h1>This link doesn’t go anywhere</h1>
<p>Check the spelling with the person who sent it. Link names use only small letters, numbers and hyphens.</p>
<a href="https://linksmyevent.com/">Go to Linksmyevent</a>`,
)

export const errorHtml = shell(
  'Something went wrong',
  `<h1>This page didn’t load</h1>
<p>Something went wrong on our side. Please try again in a minute.</p>
<a href="/">Try again</a>`,
)

export const takenDownHtml = shell(
  'Page removed',
  `<h1>This page has been removed</h1>
<p>It broke our rules for event pages. If you think this is a mistake, write to hello@linksmyevent.com.</p>
<a href="https://linksmyevent.com/">Go to Linksmyevent</a>`,
)

// ---------------------------------------------------------------- "Report this page"

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`)

/** Reasons a guest can pick. Keys match the API (packages/db REPORT_REASONS). */
export const REPORT_CHOICES = [
  ['scam', 'It asks for money or looks like a scam'],
  ['impersonation', 'It pretends to be someone else'],
  ['harmful', 'It has hateful, violent or adult content'],
  ['spam', 'It is spam or advertising'],
  ['other', 'Something else'],
] as const

/** Only the Turnstile script, nothing else, may run on the report page. */
export const REPORT_PAGE_CSP = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  'script-src https://challenges.cloudflare.com',
  'frame-src https://challenges.cloudflare.com',
  'connect-src https://challenges.cloudflare.com',
  "img-src 'self' data:",
  "form-action 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join('; ')

const reportShell = (title: string, body: string, head = '') => `<!doctype html>
<html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>${title}</title>${head}
<style>
*{box-sizing:border-box}body{margin:0;min-height:100dvh;background:#FBF8F5;color:#231815;font:400 17px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:480px;margin:0 auto;padding:32px 16px 48px}
h1{font-size:28px;line-height:1.15;letter-spacing:-.03em;font-weight:800;margin:0 0 8px}
.lead{margin:0 0 24px;color:#5F534D}
fieldset{border:0;margin:0 0 20px;padding:0}legend{font-weight:700;margin-bottom:10px}
.choice{display:flex;gap:12px;align-items:center;min-height:56px;padding:12px 16px;margin-bottom:8px;background:#fff;border:1.5px solid #E4D9D3;border-radius:16px;cursor:pointer}
.choice:has(input:checked){border-color:#C2410C;background:#FFF1E6}
.choice input{width:22px;height:22px;margin:0;accent-color:#C2410C;flex:none}
label.field{display:block;font-weight:700;margin-bottom:8px}.hint{font-weight:400;color:#5F534D}
textarea{width:100%;min-height:110px;padding:12px 14px;border:1.5px solid #E4D9D3;border-radius:14px;font:inherit;background:#fff;color:inherit;resize:vertical}
textarea:focus,.choice:focus-within{outline:3px solid #7FD9B0;outline-offset:2px}
.ts{margin:20px 0 4px;min-height:65px}
button,.btn{display:inline-flex;justify-content:center;align-items:center;width:100%;min-height:54px;padding:0 20px;border:0;border-radius:999px;background:#C2410C;color:#fff;font:inherit;font-weight:700;line-height:1;text-decoration:none;cursor:pointer}
button:hover,.btn:hover{background:#0B5E41}
.error{padding:12px 16px;margin:0 0 20px;border-radius:14px;background:#FEF3E7;color:#7A3A06;font-weight:600}
.small{margin-top:20px;font-size:14px;color:#5F534D}
.small a{color:#0B5E41}
</style></head><body><main>${body}</main></body></html>`

export function reportFormHtml(input: {
  eventId: string
  title: string
  siteKey?: string
  error?: string
  reason?: string
  details?: string
}) {
  const choices = REPORT_CHOICES.map(
    ([value, text], i) =>
      `<label class="choice"><input type="radio" name="reason" value="${value}"${i === 0 ? ' required' : ''}${input.reason === value ? ' checked' : ''}><span>${text}</span></label>`,
  ).join('')
  const turnstile = input.siteKey
    ? `<div class="ts cf-turnstile" data-sitekey="${esc(input.siteKey)}" data-size="flexible"></div>`
    : ''
  return reportShell(
    'Report this page',
    `<h1>Report this page</h1>
<p class="lead">Tell us what is wrong with “${esc(input.title)}”. Our team checks every report. The people who made the page won’t see who sent it.</p>
${input.error ? `<p class="error" role="alert">${esc(input.error)}</p>` : ''}
<form method="post" action="/_report">
<input type="hidden" name="e" value="${esc(input.eventId)}">
<fieldset><legend>What is wrong?</legend>${choices}</fieldset>
<label class="field" for="details">Anything else we should know? <span class="hint">(optional)</span></label>
<textarea id="details" name="details" maxlength="1000">${esc(input.details ?? '')}</textarea>
${turnstile}
<button type="submit">Send report</button>
</form>
<p class="small">Is someone in danger? Call 112 first.</p>`,
    input.siteKey
      ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>'
      : '',
  )
}

export function reportDoneHtml(message: string, backUrl: string) {
  return reportShell(
    'Report sent',
    `<h1>Report sent</h1>
<p class="lead">${esc(message)}</p>
<a class="btn" href="${esc(backUrl)}">Back to the page</a>`,
  )
}
