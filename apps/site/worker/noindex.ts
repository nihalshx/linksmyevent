/**
 * Staging is open to people the owner sends the link to (owner, 31 Dec 2026), so nothing in front of it
 * keeps Google out any more. Every answer from staging says "do not list me": the same pages on two
 * addresses would count against the real website. Production never sets NOINDEX.
 */
export const NOINDEX = 'noindex, nofollow'

export function hideFromSearch(res: Response): Response {
  const out = new Response(res.body, res)
  out.headers.set('X-Robots-Tag', NOINDEX)
  return out
}
