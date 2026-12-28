import {
  FUNCTION_SUGGESTIONS,
  MAKE_FUNCTION_LIMIT,
  OCCASION_LABELS,
  OPEN_OCCASIONS,
  checkSlug,
  draftToContent,
} from '@linksmyevent/content'
import { Icon, Loading, TextArea, TextField } from '@linksmyevent/ui'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { DesignCard, PaletteDots } from '../../components/DesignPicker'
import { MiniPhone } from '../../components/MiniPhone'
import { names } from '../../lib/words'
import { API_URL } from '../../lib/api'
import {
  KIND,
  MAKE_STEPS,
  PAIRS,
  mainFunction,
  previewDraft,
  stepProblem,
  wantedSlug,
  type DraftInProgress,
  type MakeStep,
} from '../../lib/draft'
import { useLinkCheck, useMakeSongs } from '../../lib/make-api'
import { SITE_URL } from '../../lib/site'
import type { TemplateInfo } from '../../lib/types'

/**
 * Design first (owner, 4 Dec 2026), then Couple, Details, Extras and Publish (owner, 28 Dec 2026): each step is
 * one short screen of cards with a plain title, and only the names and the day are needed.
 */

interface StepProps {
  draft: DraftInProgress
  update: (patch: Partial<DraftInProgress>) => void
  /** Published designs, best for the occasion first. */
  designs: TemplateInfo[]
  designsLoading: boolean
  /** Opens another step (the Publish step's list of what is left). */
  goTo: (step: MakeStep) => void
}

/** One titled card inside a step. */
function Part({ title, tag, children }: { title: string; tag?: string; children: ReactNode }) {
  return (
    <section className="make-part">
      <div className="make-part-head">
        <h2>{title}</h2>
        {tag && <span className="make-tag">{tag}</span>}
      </div>
      {children}
    </section>
  )
}

function Head({ title, sub }: { title: ReactNode; sub: ReactNode }) {
  return (
    <div className="stack" style={{ gap: 8 }}>
      <h1 id="make-title">{title}</h1>
      <p className="muted">{sub}</p>
    </div>
  )
}

function Names({ draft, update }: StepProps) {
  const pair = PAIRS.has(draft.occasion)
  return (
    <>
      <Head
        title={pair ? 'The couple' : `Whose ${KIND[draft.occasion]} is it?`}
        sub="Your names, as your guests will read them. First names are enough."
      />
      <Part title={pair ? 'Your names' : 'The name'}>
        <TextField
          label={pair ? 'First partner’s name' : 'Name'}
          value={draft.primary}
          onChange={(e) => update({ primary: e.target.value })}
          autoComplete="off"
          maxLength={80}
          autoFocus
        />
        {pair && (
          <TextField
            label="Second partner’s name"
            value={draft.secondary}
            onChange={(e) => update({ secondary: e.target.value })}
            autoComplete="off"
            maxLength={80}
          />
        )}
        {draft.occasion === 'anniversary' && (
          <TextField
            label="Which year did you marry? (optional)"
            hint="Your page will say how many years you have been together."
            placeholder="2002"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={draft.marriedYear}
            onChange={(e) => update({ marriedYear: e.target.value })}
          />
        )}
      </Part>
    </>
  )
}

function When({ draft, update }: StepProps) {
  return (
    <>
      <Head
        title={`When and where is the ${KIND[draft.occasion]}?`}
        sub="The main day, and how guests get there. Other functions get their own times later."
      />
      <Part title="Date, time and place">
        <div className="make-two">
          <TextField
            label="Date"
            type="date"
            value={draft.date}
            onChange={(e) => update({ date: e.target.value })}
          />
          <TextField
            label="Time"
            type="time"
            value={draft.time}
            onChange={(e) => update({ time: e.target.value })}
          />
        </div>
        <TextField
          label="Place"
          placeholder="Temple Hall, Kochi"
          value={draft.place}
          maxLength={120}
          onChange={(e) => update({ place: e.target.value })}
        />
        <TextField
          label="Google Maps link (optional)"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={draft.mapsUrl}
          maxLength={500}
          hint="In Google Maps, tap Share on the place and copy the link. Guests get one-tap directions."
          onChange={(e) => update({ mapsUrl: e.target.value })}
        />
      </Part>
    </>
  )
}

/** Our songs: tap play to listen, tap the name to choose. One plays at a time; nothing plays by itself. */
function Songs({ draft, update }: StepProps) {
  const songs = useMakeSongs()
  const player = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState<string | null>(null)
  useEffect(() => () => player.current?.pause(), [])
  function play(id: string) {
    player.current?.pause()
    if (playing === id) return setPlaying(null)
    const audio = new Audio(`${API_URL}/v1/public/site-media/${id}/song.mp3`)
    audio.onended = () => setPlaying(null)
    player.current = audio
    setPlaying(id)
    void audio.play().catch(() => setPlaying(null))
  }
  const list = songs.data ?? []
  return (
    <Part title="Music" tag="Optional">
      <p className="small muted">
        A “Play our song” button on your page. Guests tap it; music never starts by itself.
      </p>
      {songs.isLoading ? (
        <Loading />
      ) : (
        <ul className="make-songs" aria-label="Songs">
          <li data-on={draft.song ? undefined : ''}>
            <span className="make-song-play make-song-none" aria-hidden="true">
              <Icon name="close" size={18} />
            </span>
            <button
              type="button"
              className="make-song-pick"
              aria-pressed={!draft.song}
              onClick={() => update({ song: null })}
            >
              No music
            </button>
          </li>
          {list.map((song) => {
            const on = draft.song?.id === song.id
            return (
              <li key={song.id} data-on={on ? '' : undefined}>
                <button
                  type="button"
                  className="make-song-play"
                  aria-label={playing === song.id ? `Stop ${song.title}` : `Listen to ${song.title}`}
                  onClick={() => play(song.id)}
                >
                  {playing === song.id ? (
                    <span className="make-song-stop" aria-hidden="true" />
                  ) : (
                    <span className="make-song-go" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  className="make-song-pick"
                  aria-pressed={on}
                  onClick={() => update({ song: { id: song.id, title: song.title } })}
                >
                  {song.title}
                  {on && <Icon name="check" size={18} />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <p className="xs muted">
        {list.length === 0 && !songs.isLoading ? 'Our songs are on their way. ' : ''}
        You can also add your own song later, in your account.
      </p>
    </Part>
  )
}

function Extras(props: StepProps) {
  const { draft, update } = props
  const main = mainFunction(draft.occasion)
  const ideas = FUNCTION_SUGGESTIONS[draft.occasion].filter((f) => f !== main)
  const full = draft.functions.length >= MAKE_FUNCTION_LIMIT
  function toggle(name: string) {
    const has = draft.functions.includes(name)
    // Kept in the order of the list, the main one always there.
    const chosen = new Set(has ? draft.functions.filter((f) => f !== name) : [...draft.functions, name])
    update({ functions: FUNCTION_SUGGESTIONS[draft.occasion].filter((f) => f === main || chosen.has(f)) })
  }
  return (
    <>
      <Head title="Make it yours" sub="All of this is optional. Skip what you don’t need." />
      <Part title="A line under your names" tag="Optional">
        <TextArea
          label="Your line"
          rows={3}
          maxLength={160}
          placeholder="Together with our families, we invite you to celebrate with us."
          value={draft.tagline}
          onChange={(e) => update({ tagline: e.target.value })}
        />
      </Part>
      {ideas.length > 0 && (
        <Part title="Other functions" tag="Optional">
          <p className="small muted">
            {main} is on your page. Tap the others you are having; each gets its own time and place later.
          </p>
          <div className="make-fns" role="group" aria-label="Other functions">
            {ideas.map((f) => {
              const on = draft.functions.includes(f)
              return (
                <button
                  key={f}
                  type="button"
                  className="chip"
                  aria-pressed={on}
                  disabled={!on && full}
                  onClick={() => toggle(f)}
                >
                  {on && <Icon name="check" size={16} />}
                  {f}
                </button>
              )
            })}
          </div>
        </Part>
      )}
      <Songs {...props} />
    </>
  )
}

/** "Your page link": the one made from their names, and a box to change it with a live check. */
function LinkPart({ draft, update }: StepProps) {
  const slug = wantedSlug(draft)
  const [editing, setEditing] = useState(false)
  const [typed, setTyped] = useState(slug)
  const local = typed ? checkSlug(typed) : null
  // Ask only for names that could be a link, a moment after typing stops.
  const [asked, setAsked] = useState(slug)
  useEffect(() => {
    const t = setTimeout(() => setAsked(editing ? (local?.ok ? local.slug : '') : slug), 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed, editing, slug])
  const check = useLinkCheck(asked)
  const settled = check.data && check.data.slug === asked ? check.data : null
  const shownUrl = settled?.url?.replace(/^https?:\/\//, '').replace(/\/$/, '') ?? null
  if (!slug && !editing)
    return (
      <Part title="Your page link">
        <p className="small muted">Add your names first: your link is made from them.</p>
      </Part>
    )
  return (
    <Part title="Your page link">
      <p className="small muted">This is the link you share with your guests.</p>
      {editing ? (
        <>
          <TextField
            label="Link name"
            value={typed}
            maxLength={40}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoComplete="off"
            hint="Small letters, numbers and hyphens. Short is best."
            error={
              local && !local.ok ? local.message : settled && !settled.available ? settled.message : null
            }
            onChange={(e) =>
              setTyped(
                e.target.value
                  .toLowerCase()
                  .replace(/\s+/g, '-')
                  .replace(/[^a-z0-9-]/g, ''),
              )
            }
          />
          <div className="make-link-row">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!local?.ok || !settled?.available}
              onClick={() => {
                if (local?.ok) update({ slug: local.slug })
                setEditing(false)
              }}
            >
              Use this link
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setTyped(slug)
                setEditing(false)
              }}
            >
              Cancel
            </button>
            {settled?.available && local?.ok && <span className="make-link-ok">That link is free.</span>}
          </div>
        </>
      ) : (
        <>
          <div className="make-link">
            <span className="make-link-url">{shownUrl ?? slug}</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setTyped(slug)
                setEditing(true)
              }}
            >
              <Icon name="edit" size={16} /> Change
            </button>
          </div>
          {settled && !settled.available ? (
            <p className="small make-link-taken" role="status">
              Someone already has this link name. Tap Change to choose another, or we will give you the
              closest free one.
            </p>
          ) : (
            <p className="xs muted">You can change it later too. Your old link keeps working.</p>
          )}
        </>
      )}
    </Part>
  )
}

function Publish(props: StepProps) {
  const { draft, goTo } = props
  const left = MAKE_STEPS.map((s) => ({ ...s, message: stepProblem(s.id, draft) })).filter((s) => s.message)
  return (
    <>
      <Head title="Review and publish" sub="Check what is left, see your link, then make your page live." />
      {left.length === 0 ? (
        <div className="make-review" data-ok="">
          <span className="make-review-mark" aria-hidden="true">
            <Icon name="check" size={18} />
          </span>
          <div>
            <p className="make-review-title">Everything needed is filled in</p>
            <p className="small muted">You can still go back and change anything, now or after it is live.</p>
          </div>
        </div>
      ) : (
        <div className="make-review">
          <div>
            <p className="make-review-title">A little is left</p>
            <ul className="make-left">
              {left.map((s) => (
                <li key={s.id}>
                  <span>{s.message}</span>
                  <button type="button" className="link-btn" onClick={() => goTo(s.id)}>
                    Open {s.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <LinkPart {...props} />
      <p className="make-next-note">
        Next, sign in or make a free account to put your page live. Your page stays saved on this phone, so
        nothing you added is lost.
      </p>
    </>
  )
}

function Design({ draft, update, designs, designsLoading }: StepProps) {
  // The cards show their names and date on each design.
  const content = useMemo(() => draftToContent(previewDraft(draft)), [draft])
  const current = designs.find((t) => t.id === draft.look.templateId)
  // On a phone the designs swipe sideways: bring the picked one into view.
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const strip = row.current
    const picked = strip?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!strip || !picked || strip.scrollWidth <= strip.clientWidth) return
    strip.scrollLeft += picked.getBoundingClientRect().left - strip.getBoundingClientRect().left - 16
  }, [draft.look.templateId, designs.length])
  return (
    <>
      <Head title="Pick a design" sub="Try any design, free. Change it any time; your words stay." />
      <div className="stack" style={{ gap: 8 }}>
        <p className="label" id="make-for">
          It’s for a
        </p>
        <div className="make-chips" role="group" aria-labelledby="make-for">
          {OPEN_OCCASIONS.map((o) => (
            <button
              key={o}
              type="button"
              className="chip"
              aria-pressed={draft.occasion === o}
              onClick={() => o !== draft.occasion && update({ occasion: o, functions: [mainFunction(o)] })}
            >
              {OCCASION_LABELS[o]}
            </button>
          ))}
        </div>
      </div>
      {designsLoading ? (
        <Loading />
      ) : (
        <div className="designs make-designs" role="group" aria-label="Design" ref={row}>
          {designs.map((t) => (
            <DesignCard
              key={t.id}
              template={t}
              content={content}
              palette={draft.look.templateId === t.id ? draft.look.palette : t.palettes[0]!.id}
              selected={draft.look.templateId === t.id}
              onSelect={() => update({ look: { templateId: t.id, palette: t.palettes[0]!.id } })}
            />
          ))}
        </div>
      )}
      {!designsLoading && designs.length > 1 && (
        <p className="xs muted make-swipe">
          {current ? `${current.name} is picked. ` : ''}Swipe to see more designs.
        </p>
      )}
      {current && current.palettes.length > 1 && (
        <div className="stack" style={{ gap: 8 }}>
          <p className="label">Colours</p>
          <PaletteDots
            template={current}
            value={draft.look.palette}
            onChange={(palette) => update({ look: { templateId: current.id, palette } })}
          />
        </div>
      )}
      <a className="make-more" href={`${SITE_URL}/templates`}>
        See all designs
      </a>
    </>
  )
}

const BODIES: Record<MakeStep, (p: StepProps) => ReactNode> = {
  design: Design,
  names: Names,
  when: When,
  extras: Extras,
  publish: Publish,
}

export function StepBody({ step, ...props }: StepProps & { step: MakeStep }) {
  const Body = BODIES[step]
  return <Body {...props} />
}

/** Step 2 on a phone: the page so far, small, beside the names (new look, 18 Dec 2026). */
export function SoFar({
  draft,
  designs,
  html,
  onSee,
}: {
  draft: DraftInProgress
  designs: TemplateInfo[]
  /** The page so far, as the big preview shows it. */
  html?: string | undefined
  onSee: () => void
}) {
  const content = useMemo(() => draftToContent(previewDraft(draft)), [draft])
  const template = designs.find((t) => t.id === draft.look.templateId)
  return (
    <div className="make-sofar">
      <MiniPhone content={content} template={template} html={html} width={92} />
      <div>
        <p className="make-sofar-title">Your page so far</p>
        <p className="small muted">
          {template ? `${template.name}, with your names on it.` : 'With your names on it.'}
        </p>
        <button type="button" className="link-btn" onClick={onSee}>
          See it full size
        </button>
      </div>
    </div>
  )
}

/** Step 3: what they are about to get, in three short lines. */
export function Summary({ draft, designs }: { draft: DraftInProgress; designs: TemplateInfo[] }) {
  const content = useMemo(() => draftToContent(previewDraft(draft)), [draft])
  const template = designs.find((t) => t.id === draft.look.templateId)
  const who = draft.primary.trim() ? names(content) : ''
  const lines = [
    template ? (who ? `${template.name}, for ${who}` : `${template.name} design`) : '',
    'Free to start. No card needed.',
    'You can change every word later.',
  ].filter(Boolean)
  return (
    <ul className="make-summary">
      {lines.map((l) => (
        <li key={l}>
          <Icon name="check" size={18} />
          <span>{l}</span>
        </li>
      ))}
    </ul>
  )
}
