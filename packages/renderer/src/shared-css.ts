/**
 * Styles for what Linksmyevent adds to every design's page (plan 2026-12-02-page-features): the
 * "Bigger text" button, the photo viewer, and (Part 8) "Leave a wish" and the song button. They use the
 * palette's --bg, --ink and --accent.
 */
export const SHARED_CSS = [
  'html[data-easy="true"] body{zoom:1.2}',
  '.lme-easy{position:fixed;left:16px;bottom:16px;z-index:9000;display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:0 18px;border:0;border-radius:999px;background:var(--ink,#222);color:var(--bg,#fff);font:600 16px/1 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.2);cursor:pointer}',
  '.lme-easy[aria-pressed="true"]{background:var(--accent,#0e7a55)}',
  '.lme-easy b{font-size:20px}',
  '#album img{cursor:zoom-in}',
  '.lme-viewer{width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:rgba(0,0,0,.94);color:#fff}',
  '.lme-viewer::backdrop{background:rgba(0,0,0,.94)}',
  '.lme-viewer[open]{display:flex;flex-direction:column}',
  '.lme-viewer figure{position:relative;flex:1;min-height:0;margin:0;display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);place-items:center;padding:12px}',
  '.lme-viewer figure img{width:auto;height:auto;max-width:100%;max-height:100%;object-fit:contain;cursor:default}',
  '.lme-viewer .lme-line{position:absolute;right:16px;bottom:16px;font:500 13px system-ui,sans-serif;text-shadow:0 1px 3px rgba(0,0,0,.7)}',
  '.lme-viewer .lme-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;padding:12px 16px calc(16px + env(safe-area-inset-bottom))}',
  '.lme-viewer .lme-bar button,.lme-viewer .lme-bar a{display:inline-flex;align-items:center;min-height:48px;padding:0 18px;border:1px solid rgba(255,255,255,.45);border-radius:999px;background:transparent;color:#fff;font:600 16px system-ui,sans-serif;text-decoration:none;cursor:pointer}',
  '.lme-viewer .lme-count{min-width:72px;text-align:center;font:500 15px system-ui,sans-serif}',
  '.lme-wishes{box-sizing:border-box;max-width:560px;margin:0 auto;padding:48px 20px}',
  '.lme-wishes h2{margin:0 0 8px;text-align:center}',
  '.lme-wishes-intro{margin:0 0 18px;text-align:center}',
  '.lme-wish-form{display:grid;gap:8px;padding:20px;border-radius:22px;background:color-mix(in srgb,var(--accent,#222) 6%,var(--bg,#fff))}',
  '.lme-wish-form label{font-weight:600}',
  '.lme-wish-form input,.lme-wish-form textarea{box-sizing:border-box;width:100%;min-height:48px;padding:12px 14px;border:1.5px solid color-mix(in srgb,var(--ink,#222) 35%,transparent);border-radius:14px;background:var(--bg,#fff);color:var(--ink,#222);font:inherit}',
  '.lme-wish-form textarea{resize:vertical}',
  '.lme-wish-form button{justify-self:center;width:100%;max-width:320px;min-height:48px;margin-top:6px;padding:0 24px;border:0;border-radius:999px;background:var(--accent,var(--ink,#222));color:var(--on-accent,var(--bg,#fff));font:600 16px var(--font-body,system-ui),system-ui,sans-serif;cursor:pointer}',
  '.lme-wish-form button:disabled{opacity:.6;cursor:default}',
  '.lme-wish-note{margin:4px 0 0;font-size:14px}',
  '.lme-wish-note a{color:inherit}',
  '.lme-wish-status:empty{display:none}',
  '.lme-wish-status[data-state="error"]{font-weight:600}',
  '.lme-wish-list{display:grid;gap:12px;margin:24px 0 0;padding:0;list-style:none}',
  '.lme-wish{padding:14px 16px;border-left:3px solid var(--accent,#0e7a55);border-radius:4px 14px 14px 4px;background:color-mix(in srgb,var(--accent,#0e7a55) 8%,transparent)}',
  '.lme-wish-words{margin:0;white-space:pre-line;overflow-wrap:anywhere}',
  '.lme-wish-name{margin:6px 0 0;font-size:14px;font-weight:600}',
  '.lme-song{position:fixed;right:16px;bottom:16px;z-index:9000;display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:0 18px;border:0;border-radius:999px;background:var(--ink,#222);color:var(--bg,#fff);font:600 16px/1 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.2);cursor:pointer}',
  '.lme-song[aria-pressed="true"]{background:var(--accent,#0e7a55)}',
  '.lme-song-note{font-size:18px}',
  // The floating song button never covers the end of the page.
  'body:has(.lme-song:not([hidden])):not(:has(.lme-thanks)){padding-bottom:84px}',
].join('\n')
