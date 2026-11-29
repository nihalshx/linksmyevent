/** Pages where a reply must never be sent: the website's sample pages and the editor preview. */
export function replyBlocked(runtime: { preview?: boolean; demo?: boolean }): string | null {
  if (runtime.demo) return 'This is a sample page. Replies work on your own page.'
  if (runtime.preview) return 'This is a preview. Replies work on your live page.'
  return null
}
