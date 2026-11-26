/**
 * The public URL path for a page. Pages build to /pricing.html but are served at /pricing,
 * so canonical links and "current page" checks must use the clean path.
 */
export function cleanPath(pathname: string): string {
  const p = pathname
    .replace(/\.html$/, '')
    .replace(/\/index$/, '/')
    .replace(/\/+$/, '')
  return p === '' ? '/' : p
}
