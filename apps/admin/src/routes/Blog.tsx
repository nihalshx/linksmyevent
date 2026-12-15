import {
  ARTICLE_TOPICS,
  articleHtml,
  readMinutes,
  TOPIC_NAMES,
  type ArticleInput,
  type Topic,
} from '@linksmyevent/content'
import { Empty, ErrorState, Loading, TextArea, TextField, useToast } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useOutletContext } from 'react-router'
import { Locked, Pill, Sum } from '../components/bits'
import { articleSummary } from '../lib/summaries'
import { Confirm } from '../components/Confirm'
import { api, ApiError, SITE_HOST } from '../lib/api'
import type { Me } from '../lib/types'
import { useSiteMedia } from '../lib/website'

/** The blog for the "Ideas" pages (board AdminBlog; build roadmap Part 7). */
interface ArticleRow {
  id: string
  slug: string
  title: string
  topic: Topic
  status: 'draft' | 'published'
  publishedAt: string | null
  updatedAt: string
}
type Article = ArticleRow & ArticleInput

const EMPTY: ArticleInput = {
  title: '',
  slug: '',
  topic: 'planning',
  body: '',
  seoTitle: '',
  seoDescription: '',
  coverMediaId: null,
}

const slugOf = (title: string) =>
  title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)

const photoUrl = (id: string) => `/api/v1/public/site-media/${id}/800.webp`

export default function Blog() {
  const me = useOutletContext<Me>()
  const qc = useQueryClient()
  const toast = useToast()
  const list = useQuery({
    queryKey: ['admin', 'articles'],
    queryFn: async () => (await api<{ articles: ArticleRow[] }>('/v1/admin/articles')).articles,
    enabled: me.can['site.edit'],
  })
  const media = useSiteMedia()
  const photos = (media.data ?? []).filter((m) => m.kind === 'photo')
  const [openId, setOpenId] = useState<string | 'new' | null>(null)
  const [form, setForm] = useState<ArticleInput>(EMPTY)
  const [status, setStatus] = useState<'draft' | 'published'>('draft')
  const [slugEdited, setSlugEdited] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const words = useRef<HTMLTextAreaElement>(null)

  if (!me.can['site.edit']) return <Locked>The blog is for the super admin.</Locked>
  if (list.isPending) return <Loading />
  if (list.error) return <ErrorState error={list.error} retry={() => void list.refetch()} />

  async function open(id: string | 'new') {
    setError(null)
    setPreview(false)
    if (id === 'new') {
      setForm(EMPTY)
      setStatus('draft')
      setSlugEdited(false)
    } else {
      const { article } = await api<{ article: Article }>(`/v1/admin/articles/${id}`)
      setForm({
        title: article.title,
        slug: article.slug,
        topic: article.topic,
        body: article.body,
        seoTitle: article.seoTitle,
        seoDescription: article.seoDescription,
        coverMediaId: article.coverMediaId,
      })
      setStatus(article.status)
      setSlugEdited(true)
    }
    setOpenId(id)
  }

  const set = (patch: Partial<ArticleInput>) => setForm((f) => ({ ...f, ...patch }))

  /** Puts Markdown around the selected words, or at the cursor. */
  function insert(before: string, after = '', fallback = '') {
    const el = words.current
    if (!el) return
    const { selectionStart: a, selectionEnd: b, value } = el
    const chosen = value.slice(a, b) || fallback
    const next = value.slice(0, a) + before + chosen + after + value.slice(b)
    set({ body: next })
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(a + before.length, a + before.length + chosen.length)
    })
  }

  async function save(then?: 'publish' | 'unpublish') {
    setBusy(true)
    setError(null)
    try {
      const { article } =
        openId === 'new'
          ? await api<{ article: Article }>('/v1/admin/articles', { method: 'POST', json: form })
          : await api<{ article: Article }>(`/v1/admin/articles/${openId}`, { method: 'PUT', json: form })
      let current = article
      if (then)
        current = (
          await api<{ article: Article }>(`/v1/admin/articles/${article.id}/${then}`, {
            method: 'POST',
            json: {},
          })
        ).article
      setOpenId(current.id)
      setStatus(current.status)
      toast(
        then === 'publish'
          ? 'Published. It shows on the website within a minute.'
          : then === 'unpublish'
            ? 'Taken off the website. It stays here as a draft.'
            : status === 'published'
              ? 'Saved. The website shows the changes within a minute.'
              : 'Saved as a draft. Only staff can see it.',
      )
      await qc.invalidateQueries({ queryKey: ['admin', 'articles'] })
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : 'That didn’t work.')
    } finally {
      setBusy(false)
    }
  }

  const articles = list.data

  return (
    <div className="screen stack-lg">
      <header className="page-head">
        <div>
          <h1>Blog</h1>
          <p className="muted">Articles for the Ideas pages.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => void open('new')}>
          New article
        </button>
      </header>
      {list.data && (
        <section className="sum-row" aria-label="Articles at a glance">
          <Sum label="On the website" value={String(articleSummary(list.data).published)} tone="money" />
          <Sum label="Drafts" value={String(articleSummary(list.data).drafts)} sub="Not published yet" />
        </section>
      )}

      <div className="blog-admin">
        <section className="panel" aria-label="Articles">
          {articles.length === 0 ? (
            <Empty icon="page" title="No articles yet" />
          ) : (
            <ul className="list">
              {articles.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    className="list-row"
                    aria-current={openId === a.id || undefined}
                    onClick={() => void open(a.id)}
                  >
                    <span className="grow">{a.title}</span>
                    <Pill tone={a.status === 'published' ? 'live' : 'draft'}>
                      {a.status === 'published' ? 'Published' : 'Draft'}
                    </Pill>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {openId && (
          <section className="panel stack" aria-label="Article">
            <TextField
              label="Title"
              maxLength={120}
              value={form.title}
              onChange={(e) =>
                set({ title: e.target.value, ...(slugEdited ? {} : { slug: slugOf(e.target.value) }) })
              }
            />
            <TextField
              label="Link"
              hint={`${SITE_HOST}/ideas/${form.slug || '…'}`}
              maxLength={80}
              value={form.slug}
              onChange={(e) => {
                setSlugEdited(true)
                set({ slug: e.target.value.toLowerCase() })
              }}
            />
            <label className="field">
              <span>Topic</span>
              <select value={form.topic} onChange={(e) => set({ topic: e.target.value as Topic })}>
                {ARTICLE_TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {TOPIC_NAMES[t]}
                  </option>
                ))}
              </select>
            </label>
            <div className="stack-sm">
              <div className="row-wrap" role="toolbar" aria-label="Formatting">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  aria-label="Heading"
                  onClick={() => insert('\n\n## ', '\n\n', 'Heading')}
                >
                  H
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  aria-label="Bold"
                  onClick={() => insert('**', '**', 'bold words')}
                >
                  B
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  aria-label="Link"
                  onClick={() => insert('[', '](https://)', 'link words')}
                >
                  Link
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  aria-label="List"
                  onClick={() => insert('\n\n- ', '\n- \n\n', 'first point')}
                >
                  List
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  aria-label="Try it box"
                  onClick={() => insert('\n\n[[try]]\n\n')}
                >
                  Try box
                </button>
                {photos.length > 0 && (
                  <select
                    aria-label="Photo"
                    value=""
                    onChange={(e) => {
                      const m = photos.find((p) => p.id === e.target.value)
                      if (m) insert(`\n\n![${m.name}](${m.id})\n\n`)
                    }}
                  >
                    <option value="">Photo…</option>
                    {photos.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <label className="field">
                <span>Words</span>
                <textarea
                  ref={words}
                  rows={18}
                  value={form.body}
                  onChange={(e) => set({ body: e.target.value })}
                />
                <span className="hint">
                  {readMinutes(form.body)} min read. A blank line starts a new paragraph; “## ” starts a
                  heading.
                </span>
              </label>
            </div>

            <h2>Google and sharing</h2>
            <TextField
              label="Title on Google"
              maxLength={60}
              hint={`${form.seoTitle.length} of 60 letters`}
              value={form.seoTitle}
              onChange={(e) => set({ seoTitle: e.target.value })}
            />
            <TextArea
              label="Description on Google"
              rows={3}
              maxLength={155}
              hint={`${form.seoDescription.length} of 155 letters`}
              value={form.seoDescription}
              onChange={(e) => set({ seoDescription: e.target.value })}
            />
            <label className="field">
              <span>Cover picture</span>
              <select
                value={form.coverMediaId ?? ''}
                onChange={(e) => set({ coverMediaId: e.target.value || null })}
              >
                <option value="">No cover</option>
                {photos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>

            {error && (
              <p className="field-error" role="alert">
                {error}
              </p>
            )}
            <div className="row-wrap">
              <button type="button" className="btn btn-secondary" onClick={() => setPreview((p) => !p)}>
                {preview ? 'Hide preview' : 'Preview'}
              </button>
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void save()}>
                {status === 'published' ? 'Save changes' : 'Save draft'}
              </button>
              {status === 'published' ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={busy}
                  onClick={() => void save('unpublish')}
                >
                  Unpublish
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy}
                  onClick={() => void save('publish')}
                >
                  Publish
                </button>
              )}
              {openId !== 'new' && (
                <button type="button" className="btn btn-danger" onClick={() => setDeleting(true)}>
                  Delete
                </button>
              )}
            </div>
            {preview && (
              <article
                className="panel article-preview"
                aria-label="Preview"
                // articleHtml escapes everything typed, then adds only its own tags.
                dangerouslySetInnerHTML={{
                  __html: `<h1>${form.title.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)}</h1>${articleHtml(form.body, { mediaUrl: photoUrl })}`,
                }}
              />
            )}
          </section>
        )}
      </div>

      <Confirm
        open={deleting}
        title={`Delete “${form.title}”?`}
        action="Delete article"
        onClose={() => setDeleting(false)}
        onConfirm={async () => {
          await api(`/v1/admin/articles/${openId}`, { method: 'DELETE' })
          qc.setQueryData<ArticleRow[]>(['admin', 'articles'], (l) => l?.filter((a) => a.id !== openId))
          toast('Article deleted')
          setOpenId(null)
          void qc.invalidateQueries({ queryKey: ['admin', 'articles'] })
        }}
      >
        <p>It leaves the website at once and can’t be brought back.</p>
      </Confirm>
    </div>
  )
}
