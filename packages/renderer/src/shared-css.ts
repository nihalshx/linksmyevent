/**
 * Styles for what Linksmyevent adds to every design's page (plan 2026-12-02-page-features): the
 * "Bigger text" button and the photo viewer. They use the palette's --bg, --ink and --accent.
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
  '.lme-viewer figure{position:relative;flex:1;min-height:0;margin:0;display:grid;place-items:center;padding:12px}',
  '.lme-viewer figure img{max-width:100%;max-height:100%;object-fit:contain;cursor:default}',
  '.lme-viewer .lme-line{position:absolute;right:16px;bottom:16px;font:500 13px system-ui,sans-serif;text-shadow:0 1px 3px rgba(0,0,0,.7)}',
  '.lme-viewer .lme-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;padding:12px 16px calc(16px + env(safe-area-inset-bottom))}',
  '.lme-viewer .lme-bar button,.lme-viewer .lme-bar a{display:inline-flex;align-items:center;min-height:48px;padding:0 18px;border:1px solid rgba(255,255,255,.45);border-radius:999px;background:transparent;color:#fff;font:600 16px system-ui,sans-serif;text-decoration:none;cursor:pointer}',
  '.lme-viewer .lme-count{min-width:72px;text-align:center;font:500 15px system-ui,sans-serif}',
].join('\n')
