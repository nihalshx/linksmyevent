/** A picture that takes no download: what a waiting picture shows until its own arrives. */
export const NOTHING = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='

/**
 * The same `<img>` with its picture held back in data-src and data-srcset, and the plain one for no JavaScript.
 * scripts/later-pictures.ts fills it in when the visitor gets near.
 */
export function waiting(img: string): string {
  const held = img
    .replace(/(\s)srcset=/g, '$1data-srcset=')
    .replace(/(\s)src=/g, `$1src="${NOTHING}" data-src=`)
  return `${held}<noscript>${img}</noscript>`
}
