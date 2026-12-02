import { z } from 'zod'

/**
 * Articles for the "Ideas" pages (build roadmap Part 7, boards WebBlog, WebArticle, AdminBlog). Staff write them
 * in admin in a small Markdown subset; the site and admin's preview draw them with `articleHtml`, which escapes
 * everything first, so no HTML typed into an article can ever reach the page.
 */

export const ARTICLE_TOPICS = ['planning', 'invitations', 'guests', 'functions', 'photos'] as const
export type Topic = (typeof ARTICLE_TOPICS)[number]
export const TOPIC_NAMES: Record<Topic, string> = {
  planning: 'Planning',
  invitations: 'Invitations',
  guests: 'Guests',
  functions: 'Functions',
  photos: 'Photos',
}

const MEDIA_ID = /^med_[A-Za-z0-9_-]{1,40}$/

export const ArticleInputSchema = z.object({
  title: z.string().trim().min(1, 'Please add a title.').max(120),
  slug: z
    .string()
    .trim()
    .min(3, 'Use at least three letters for the link.')
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use small letters, numbers and dashes for the link.'),
  topic: z.enum(ARTICLE_TOPICS, { error: 'Please choose a topic.' }),
  body: z.string().min(1, 'Please write the article.').max(40_000),
  seoTitle: z.string().trim().max(60, 'Keep the title on Google to 60 letters.'),
  seoDescription: z.string().trim().max(155, 'Keep the description on Google to 155 letters.'),
  coverMediaId: z.string().regex(MEDIA_ID).nullable(),
})
export type ArticleInput = z.infer<typeof ArticleInputSchema>

/** What publishing writes to KV for one article (blog:post:<slug>). */
export interface PublishedArticle {
  slug: string
  title: string
  topic: Topic
  body: string
  seoTitle: string
  seoDescription: string
  coverMediaId: string | null
  minutes: number
  publishedAt: string
  updatedAt: string
}
/** An article in the list (blog:index). */
export type ArticleCard = Omit<PublishedArticle, 'body'>

const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!,
  )

const headingId = (text: string) =>
  text
    .toLowerCase()
    .replace(/&[a-z0-9#]+;/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)

/** A link we allow: our own pages (/path) or the web (https). Never another scheme, never //host. */
const safeHref = (href: string) => /^\/(?!\/)[^\s]*$/.test(href) || /^https:\/\/[^\s]+$/i.test(href)

/** Bold, italic and links inside one line that is already escaped. */
function inline(text: string): string {
  return (
    text
      // One level of brackets inside the address is allowed: some map links have them.
      .replace(/\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g, (_, label: string, href: string) => {
        // The text was escaped, so an href with quotes holds &quot; and fails the check below.
        const raw = href.replace(/&amp;/g, '&')
        if (!safeHref(raw) || /&quot;|&#39;|&lt;|&gt;/.test(href)) return label
        return href.startsWith('/')
          ? `<a href="${href}">${label}</a>`
          : `<a href="${href}" rel="noopener">${label}</a>`
      })
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[\s(])_([^_]+)_(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>')
  )
}

const TRY_BOX =
  '<aside class="article-try"><p class="article-try-title">Try it with your own names</p><p>Make a page with a reply button for every function. Free to start.</p><a class="btn btn-primary" href="/account/make">Make your page, free</a></aside>'

export function articleHtml(body: string, opts: { mediaUrl: (id: string) => string }): string {
  const blocks = body.replace(/\r\n?/g, '\n').split(/\n{2,}/)
  const out: string[] = []
  for (const block of blocks) {
    const text = block.trim()
    if (!text) continue
    if (text === '[[try]]') {
      out.push(TRY_BOX)
      continue
    }
    const photo = text.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/)
    if (photo) {
      const [, alt = '', id = ''] = photo
      if (MEDIA_ID.test(id))
        out.push(
          `<figure><img src="${escape(opts.mediaUrl(id))}" alt="${escape(alt)}" loading="lazy" decoding="async" width="800" height="600"></figure>`,
        )
      continue
    }
    const safe = escape(text)
    const heading = safe.match(/^(#{2,3}) (.+)$/)
    if (heading && !safe.includes('\n')) {
      const level = heading[1]!.length
      out.push(`<h${level} id="${headingId(heading[2]!)}">${inline(heading[2]!)}</h${level}>`)
      continue
    }
    const lines = safe.split('\n')
    if (lines.every((l) => /^- /.test(l))) {
      out.push(`<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`)
      continue
    }
    out.push(`<p>${inline(safe)}</p>`)
  }
  return out.join('\n')
}

/** 200 words a minute, at least one. */
export function readMinutes(body: string): number {
  const words = body.split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(words / 200))
}

/** The first paragraph as plain text, for Google when no description was written. */
export function articleExcerpt(body: string, max = 155): string {
  const first =
    body
      .replace(/\r\n?/g, '\n')
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .find((b) => b && !/^(#{2,3} |!\[|\[\[try\]\])/.test(b)) ?? ''
  const plain = first
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|\s)_([^_]+)_/g, '$1$2')
    .replace(/^- /gm, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (plain.length <= max) return plain
  return `${plain.slice(0, max - 1).replace(/\s+\S*$/, '')}…`
}
