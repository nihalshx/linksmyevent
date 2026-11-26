/** Linksmyevent's own pages for links that don't lead to a live event. Plain, fast, noindex. */

const shell = (title: string, body: string) => `<!doctype html>
<html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>${title}</title>
<style>
body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#F6F7F6;color:#0B0F0D;font:400 17px/1.6 system-ui,sans-serif}
main{max-width:440px;padding:32px 20px}h1{font-size:30px;line-height:1.15;letter-spacing:-.03em;margin:0 0 12px}
p{margin:0 0 20px;color:#56605B}a{display:inline-flex;align-items:center;min-height:48px;padding:0 20px;border-radius:14px;background:#0E7A55;color:#fff;font-weight:700;text-decoration:none}
</style></head><body><main>${body}</main></body></html>`

export const notFoundHtml = shell(
  'Page not found',
  `<h1>This link doesn’t go anywhere</h1>
<p>Check the spelling with the person who sent it. Link names use only small letters, numbers and hyphens.</p>
<a href="https://linksmyevent.com/">Go to Linksmyevent</a>`,
)

export const takenDownHtml = shell(
  'Page removed',
  `<h1>This page has been removed</h1>
<p>It broke our rules for event pages. If you think this is a mistake, write to hello@linksmyevent.com.</p>
<a href="https://linksmyevent.com/">Go to Linksmyevent</a>`,
)
