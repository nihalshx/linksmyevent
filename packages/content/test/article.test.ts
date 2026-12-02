import { describe, expect, it } from 'vitest'
import { ArticleInputSchema, articleExcerpt, articleHtml, readMinutes, TOPIC_NAMES } from '../src'

/** Blog articles (plan 2026-12-02-website-pages-and-blog, Task 1). */

const html = (body: string) => articleHtml(body, { mediaUrl: (id) => `https://api.test/m/${id}/800.webp` })

describe('articleHtml', () => {
  it('draws headings, paragraphs, bold, italic and lists', () => {
    expect(html('## Ask one small question')).toBe(
      '<h2 id="ask-one-small-question">Ask one small question</h2>',
    )
    expect(html('### Then remind once')).toBe('<h3 id="then-remind-once">Then remind once</h3>')
    expect(html('One **small** _question_.\nSame paragraph.\n\nNext one.')).toBe(
      '<p>One <strong>small</strong> <em>question</em>.\nSame paragraph.</p>\n<p>Next one.</p>',
    )
    expect(html('- a\n- b')).toBe('<ul><li>a</li><li>b</li></ul>')
  })

  it('keeps links to our pages and the web, and nothing else', () => {
    expect(html('See [plans](/pricing).')).toBe('<p>See <a href="/pricing">plans</a>.</p>')
    expect(html('[Maps](https://maps.google.com/x)')).toBe(
      '<p><a href="https://maps.google.com/x" rel="noopener">Maps</a></p>',
    )
    expect(html('[x](javascript:alert(1))')).toBe('<p>x</p>')
    expect(html('[x](data:text/html,hi)')).toBe('<p>x</p>')
    expect(html('[x](//evil.example)')).toBe('<p>x</p>')
  })

  it('never lets HTML through', () => {
    expect(html('<script>alert(1)</script>')).toBe('<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>')
    expect(html('<img src=x onerror=alert(1)>')).toBe('<p>&lt;img src=x onerror=alert(1)&gt;</p>')
    expect(html('[a"b](/x" onclick="y)')).not.toContain('onclick="')
    expect(html('## <b>x</b>')).toContain('&lt;b&gt;x&lt;/b&gt;')
  })

  it('shows site photos only, and the try box', () => {
    expect(html('![The haldi](med_abc123)')).toBe(
      '<figure><img src="https://api.test/m/med_abc123/800.webp" alt="The haldi" loading="lazy" decoding="async" width="800" height="600"></figure>',
    )
    expect(html('![x](https://evil.example/a.png)')).toBe('')
    expect(html('[[try]]')).toContain('href="/account/make"')
    expect(html('[[try]]')).toContain('Make your page, free')
  })
})

describe('reading time and excerpt', () => {
  it('counts 200 words a minute, at least one', () => {
    expect(readMinutes('one')).toBe(1)
    expect(readMinutes(Array(1000).fill('word').join(' '))).toBe(5)
    expect(readMinutes(Array(1001).fill('word').join(' '))).toBe(6)
  })
  it('takes the first paragraph as plain text', () => {
    expect(articleExcerpt('## Title\n\nMost **couples** send [the invitation](/x).\n\nMore.')).toBe(
      'Most couples send the invitation.',
    )
    expect(articleExcerpt(`${'word '.repeat(80)}`, 20).length).toBeLessThanOrEqual(20)
  })
})

describe('ArticleInputSchema', () => {
  const ok = {
    title: 'How to get your relatives to actually reply',
    slug: 'get-replies',
    topic: 'guests',
    body: 'Hello',
    seoTitle: '',
    seoDescription: '',
    coverMediaId: null,
  }
  it('takes a good article and names its topic', () => {
    expect(ArticleInputSchema.parse(ok).slug).toBe('get-replies')
    expect(TOPIC_NAMES.guests).toBe('Guests')
  })
  it('refuses bad links, topics, covers and long Google words', () => {
    for (const bad of [
      { slug: 'Get Replies' },
      { slug: 'a' },
      { slug: '-x-' },
      { topic: 'news' },
      { coverMediaId: 'https://x' },
      { seoTitle: 'x'.repeat(61) },
      { seoDescription: 'x'.repeat(156) },
      { title: '' },
    ])
      expect(ArticleInputSchema.safeParse({ ...ok, ...bad }).success).toBe(false)
  })
})
