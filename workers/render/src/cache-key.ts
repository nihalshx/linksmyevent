import type { PublishedSnapshot } from '@linksmyevent/renderer'

/**
 * The edge cache key for a guest page: a new deploy, a new publish or staff moving the page to a fixed design
 * version (docs/03-template-spec.md, Publishing) never serves an old page.
 */
export function pageCacheKey(
  deploy: string,
  page: Pick<PublishedSnapshot, 'eventId' | 'publishedAt' | 'templateId' | 'templateVersion'>,
  pageUrl: string,
  /** The badge the page carries: admin changing it must not serve an old page. */
  badge = '',
) {
  const design = `${page.templateId}@${page.templateVersion}`
  return `https://render.cache/${deploy}/${page.eventId}/${encodeURIComponent(page.publishedAt)}/${encodeURIComponent(design)}/${encodeURIComponent(pageUrl)}${badge ? `/${badge}` : ''}`
}
