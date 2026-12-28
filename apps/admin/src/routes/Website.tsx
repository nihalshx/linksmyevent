import {
  BADGE_STYLES,
  BRAND_COLOURS,
  type BadgeStyle,
  type SectionId,
  type SiteSettings,
} from '@linksmyevent/content'
import { ErrorState, Loading, TextArea, TextField, useToast } from '@linksmyevent/ui'
import { useState } from 'react'
import { Confirm } from '../components/Confirm'
import { BrandPicture } from '../components/website/BrandPicture'
import { FeaturedDesigns } from '../components/website/FeaturedDesigns'
import { HeroDesign } from '../components/website/HeroDesign'
import { SectionEditor } from '../components/website/SectionEditor'
import { SectionList } from '../components/website/SectionList'
import { FirstPopup } from '../components/website/FirstPopup'
import { TopLine } from '../components/website/TopLine'
import { ApiError, SITE_HOST } from '../lib/api'
import {
  useSite,
  useSiteAction,
  useSiteDraft,
  useSiteMedia,
  useSiteVersions,
  type SaveState,
  type SiteVersion,
} from '../lib/website'

const BADGE_WORDS: Record<BadgeStyle, { name: string; hint: string }> = {
  simple: { name: 'Simple', hint: 'A small white pill with the logo.' },
  quiet: { name: 'Quiet', hint: 'One soft line of text, the least noticeable.' },
  bold: { name: 'Bold', hint: 'A large pill with a ring of light moving round it.' },
}

type Tab = 'home' | 'top' | 'popup' | 'colour' | 'pages' | 'google'
const TABS: [Tab, string][] = [
  ['home', 'Home page'],
  ['top', 'Designs and top line'],
  ['popup', 'Pop-up'],
  ['colour', 'Logo, colour and badge'],
  ['pages', 'Other pages'],
  ['google', 'Google'],
]
const SAVE_WORDS: Record<SaveState, string> = {
  idle: '',
  saving: 'Saving…',
  saved: 'Saved',
  stale: '',
  error: 'Couldn’t save. Check your connection.',
}

/** Website: the home page's words, order, pictures, video, stickers, reviews and couples (board AdminWebsite). */
export default function Website() {
  const site = useSite()
  const media = useSiteMedia()
  const versions = useSiteVersions()
  const draft = useSiteDraft(site.data)
  const action = useSiteAction()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('home')
  const [current, setCurrent] = useState<SectionId>('hero')
  const [confirm, setConfirm] = useState<null | { kind: 'publish' } | { kind: 'back'; number: number }>(null)

  if (site.error) return <ErrorState error={site.error} retry={() => void site.refetch()} />
  if (site.isPending || !draft.settings) return <Loading />
  const s = draft.settings
  const live = versions.data?.find((v) => v.status === 'published')
  const section = s.home.sections.find((x) => x.id === current) ?? s.home.sections[0]!

  async function run(path: string, done: (r: { number?: number; url?: string }) => void) {
    try {
      done(await action.mutateAsync({ path }))
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'That didn’t work. Please try again.', 'error')
    }
  }

  async function openPreview() {
    // Open the tab first (browsers allow it only straight after the click), then point it at the link.
    const tabWindow = window.open('', '_blank')
    let opened = false
    await run('/v1/admin/site/preview', (r) => {
      if (!r.url) return
      opened = true
      if (tabWindow) tabWindow.location.href = r.url
      else window.location.assign(r.url)
    })
    // Nothing to preview (no changes yet) or it failed: the message shows here, so close the empty tab.
    if (!opened) tabWindow?.close()
  }

  const seo = (page: keyof SiteSettings['seo'], label: string) => (
    <div className="panel stack" key={page}>
      <h2>{label}</h2>
      <TextField
        label="Title in Google"
        maxLength={70}
        hint={`${s.seo[page].title.length} of 60 letters shown`}
        value={s.seo[page].title}
        onChange={(e) =>
          draft.change({ ...s, seo: { ...s.seo, [page]: { ...s.seo[page], title: e.target.value } } })
        }
      />
      <TextArea
        label="Description in Google"
        rows={3}
        maxLength={160}
        hint={`${s.seo[page].description.length} of 155 letters shown`}
        value={s.seo[page].description}
        onChange={(e) =>
          draft.change({ ...s, seo: { ...s.seo, [page]: { ...s.seo[page], description: e.target.value } } })
        }
      />
    </div>
  )

  return (
    <div className="screen stack-lg">
      <header className="page-head">
        <div>
          <h1>Website: home page</h1>
          <p className="muted">
            Everything on the home page: words, order, pictures, videos, stickers, reviews and real couples;
            and the logo, the designs it shows and the line at the top. Layout and animations stay in code, so
            nothing here can break the page or slow it down.
          </p>
        </div>
        <div className="row-wrap page-head-acts">
          <span className="muted small" role="status">
            {SAVE_WORDS[draft.state]}
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={openPreview}
            disabled={action.isPending}
          >
            Open a preview link
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setConfirm({ kind: 'publish' })}
            disabled={draft.state === 'saving' || action.isPending}
          >
            Publish
          </button>
        </div>
      </header>

      {draft.state === 'stale' && (
        <div className="card card-warn row" role="alert">
          <span>Someone else changed the website. Reload to see their changes.</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void draft.reset()}>
            Reload
          </button>
        </div>
      )}

      <div className="tabs" role="tablist" aria-label="Website parts">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'home' && (
        <div className="site-editor">
          <section className="panel stack-sm" aria-labelledby="order-h">
            <h2 id="order-h">Sections, in order</h2>
            <SectionList
              sections={s.home.sections}
              current={section.id}
              onPick={setCurrent}
              onChange={(sections) => draft.change({ ...s, home: { sections } })}
            />
          </section>
          <SectionEditor settings={s} section={section} media={media.data ?? []} onChange={draft.change} />
          <Versions
            list={versions.data ?? []}
            liveNumber={live?.number}
            onBack={(number) => setConfirm({ kind: 'back', number })}
          />
        </div>
      )}

      {tab === 'top' && [
        <HeroDesign
          key="hero"
          value={s.heroDesign}
          onChange={(heroDesign) => draft.update((now) => ({ ...now, heroDesign }))}
        />,
        <FeaturedDesigns
          key="featured"
          value={s.featuredDesigns}
          onChange={(featuredDesigns) => draft.update((now) => ({ ...now, featuredDesigns }))}
        />,
        <TopLine
          key="line"
          value={s.announcement}
          onChange={(announcement) => draft.update((now) => ({ ...now, announcement }))}
        />,
      ]}
      {tab === 'popup' && (
        <FirstPopup
          value={s.popup}
          media={media.data ?? []}
          onChange={(popup) => draft.update((now) => ({ ...now, popup }))}
        />
      )}
      {tab === 'colour' &&
        (['logo', 'favicon'] as const).map((kind) => (
          <BrandPicture
            key={kind}
            kind={kind}
            value={s.brand[kind]}
            media={media.data ?? []}
            // An upload takes a moment: change the settings as they are when it finishes.
            onChange={(id) => draft.update((now) => ({ ...now, brand: { ...now.brand, [kind]: id } }))}
          />
        ))}
      {tab === 'colour' && (
        <section className="panel stack" aria-labelledby="colour-h">
          <h2 id="colour-h">Brand colour</h2>
          <p className="muted small">Each colour keeps white button text easy to read.</p>
          <div className="row" role="radiogroup" aria-label="Brand colour">
            {BRAND_COLOURS.map((c) => (
              <label key={c} className="colour-pick">
                <input
                  type="radio"
                  name="brand-colour"
                  checked={s.brand.colour === c}
                  onChange={() => draft.change({ ...s, brand: { ...s.brand, colour: c } })}
                />
                <span style={{ background: c }} aria-hidden="true" />
                <span className="sr-only">{c}</span>
              </label>
            ))}
          </div>
          <h2 id="badge-h">Badge on Free pages</h2>
          <p className="muted small">
            “Made with linksmyevent” at the very end of a live Free page. Plus pages carry the quiet line
            until the couple turns it off. A page that is only being tried shows no badge.
          </p>
          <div className="stack-sm" role="radiogroup" aria-labelledby="badge-h">
            {BADGE_STYLES.map((b) => (
              <label key={b} className="badge-pick">
                <input
                  type="radio"
                  name="brand-badge"
                  checked={s.brand.badge === b}
                  onChange={() => draft.change({ ...s, brand: { ...s.brand, badge: b } })}
                />
                <span>
                  <strong>{BADGE_WORDS[b].name}</strong>
                  <span className="muted small"> {BADGE_WORDS[b].hint}</span>
                </span>
              </label>
            ))}
          </div>
        </section>
      )}
      {tab === 'pages' && [
        <StoryEditor key="story" story={s.story} onChange={(story) => draft.change({ ...s, story })} />,
        seo('pricing', 'Pricing page'),
        seo('templates', 'Designs page'),
      ]}
      {tab === 'google' && seo('home', 'Home page in Google')}

      <Confirm
        open={confirm?.kind === 'publish'}
        title="Publish the website?"
        action="Publish"
        tone="primary"
        onClose={() => setConfirm(null)}
        onConfirm={() =>
          run('/v1/admin/site/publish', () => {
            toast('Published. The website shows it within a minute.')
            void draft.reset()
          })
        }
      >
        <p>Everyone sees these changes on {SITE_HOST} within a minute. You can go back to any version.</p>
      </Confirm>
      <Confirm
        open={confirm?.kind === 'back'}
        title={`Go back to version ${confirm?.kind === 'back' ? confirm.number : ''}?`}
        action="Go back"
        tone="primary"
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          const number = confirm?.kind === 'back' ? confirm.number : 0
          return run(`/v1/admin/site/versions/${number}/republish`, () => {
            toast(`Back to version ${number}.`)
            void draft.reset()
          })
        }}
      >
        <p>The website shows that version again within a minute. Unpublished changes are dropped.</p>
      </Confirm>
    </div>
  )
}

function Versions({
  list,
  liveNumber,
  onBack,
}: {
  list: SiteVersion[]
  liveNumber: number | undefined
  onBack: (n: number) => void
}) {
  const when = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''
  return (
    <section className="panel stack-sm" aria-labelledby="versions-h">
      <h2 id="versions-h">Versions</h2>
      {liveNumber !== undefined && (
        <p className="small">
          Live: version <span data-testid="live-version">{liveNumber}</span>
        </p>
      )}
      {list.length === 0 && <p className="muted small">Nothing published yet.</p>}
      <ul className="stack-sm">
        {list.map((v) => (
          <li key={v.number} className="spread">
            <span>
              {v.status === 'draft' ? 'Draft, not published' : `Version ${v.number}`}
              <span className="muted small">
                {' '}
                {v.status === 'published'
                  ? `· live since ${when(v.publishedAt)}`
                  : v.status === 'old'
                    ? `· ${when(v.publishedAt ?? v.createdAt)}`
                    : ''}
              </span>
            </span>
            {v.status === 'old' && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label={`Go back to version ${v.number}`}
                onClick={() => onBack(v.number)}
              >
                Go back
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Our story (board WebStory; build roadmap Part 7): the owner's words. Parts without text stay hidden. */
function StoryEditor({
  story,
  onChange,
}: {
  story: SiteSettings['story']
  onChange: (next: SiteSettings['story']) => void
}) {
  const setPart = (i: number, patch: Partial<SiteSettings['story']['parts'][number]>) =>
    onChange({ ...story, parts: story.parts.map((p, j) => (j === i ? { ...p, ...patch } : p)) })
  return (
    <section className="panel stack" aria-labelledby="story-h">
      <h2 id="story-h">Our story</h2>
      <p className="muted small">
        The page at {SITE_HOST}/our-story. Parts without text stay hidden on the website.
      </p>
      <TextArea
        label="The line under the title"
        rows={2}
        maxLength={300}
        value={story.line}
        onChange={(e) => onChange({ ...story, line: e.target.value })}
      />
      {story.parts.map((p, i) => (
        <div key={i} className="card stack-sm">
          <TextField
            label={`Part ${i + 1}: title`}
            maxLength={60}
            value={p.title}
            onChange={(e) => setPart(i, { title: e.target.value })}
          />
          <TextArea
            label={`Part ${i + 1}: words`}
            rows={3}
            maxLength={600}
            value={p.text}
            onChange={(e) => setPart(i, { text: e.target.value })}
          />
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onChange({ ...story, parts: story.parts.filter((_, j) => j !== i) })}
          >
            Remove this part
          </button>
        </div>
      ))}
      {story.parts.length < 6 && (
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onChange({ ...story, parts: [...story.parts, { title: 'New part', text: '' }] })}
        >
          Add a part
        </button>
      )}
    </section>
  )
}
