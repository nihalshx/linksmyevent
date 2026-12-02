/** Pages where a reply or a wish must never be sent: the website's sample pages and the editor preview. */
export function replyBlocked(
  runtime: { preview?: boolean; demo?: boolean },
  what: 'Replies' | 'Wishes' = 'Replies',
): string | null {
  if (runtime.demo) return `This is a sample page. ${what} work on your own page.`
  if (runtime.preview) return `This is a preview. ${what} work on your live page.`
  return null
}
