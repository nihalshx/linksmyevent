/**
 * Pictures admin uploads for the website (build roadmap Part 2) are served by the API at
 * /v1/public/site-media/<med_id>/<file>: 400.webp, 800.webp, 1600.webp, sticker.webp or video.mp4.
 */
export type SiteMediaFile = '400.webp' | '800.webp' | '1600.webp' | 'sticker.webp' | 'video.mp4'

export const siteMediaUrl = (apiOrigin: string, id: string, file: SiteMediaFile) =>
  `${apiOrigin}/v1/public/site-media/${encodeURIComponent(id)}/${file}`
