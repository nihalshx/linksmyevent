/** The photo viewer on event pages (plan 2026-12-02-page-features): which photo was tapped, and file names. */

/** Which album photo an image shows: its id sits between slashes in every photo address. */
export function photoIndexForSrc(photos: readonly { id: string }[], src: string): number {
  return photos.findIndex((p) => src.includes(`/${p.id}/`))
}

/** "Anu & Rahul · 14 Feb 2027", 2 → "anu-rahul-3.jpg" */
export function downloadName(line: string, index: number): string {
  const who = (line.split(' · ')[0] ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${who || 'photo'}-${index + 1}.jpg`
}
