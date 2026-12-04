/**
 * The old step-by-step setup (`/setup`: occasion, names, functions, link, design, ready) was retired on 4 Dec
 * 2026: making a page is design first at /make. Its links and bookmarks still go somewhere useful: the ready
 * screen and the link screen to their new places, everything else to Home (with the page they were working on),
 * which sends someone without a page to /make.
 */
export function oldSetupTarget(pathname: string, search: string): string {
  const step = pathname.replace(/^\/setup\/?/, '').split('/')[0]
  const raw = new URLSearchParams(search).get('e')
  const id = raw && /^[a-z]+_[A-Za-z0-9]{1,40}$/.test(raw) ? raw : null
  const open = id ? `?${new URLSearchParams({ open: id })}` : ''
  if (step === 'ready' && id) return `/make/ready?${new URLSearchParams({ e: id })}`
  if (step === 'link') return `/more/link${open}`
  return `/${open}`
}
