import { ApiError, Icon, Loading, Logo, Sheet } from '@linksmyevent/ui'
import { DEFAULT_LOOK, isOpenOccasion, type Occasion } from '@linksmyevent/content'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router'
import { designsFor } from '../../components/DesignPicker'
import { PreviewFrame, useOpening } from '../../components/Preview'
import { RequireAuth } from '../../components/Shell'
import {
  MAKE_STEPS,
  arrivingDesign,
  loadDraft,
  mainFunction,
  newDraft,
  nextLabel,
  previewDraft,
  readyDraft,
  stepPath,
  stepProblem,
  storeDraft,
  type DraftInProgress,
  type MakeStep,
} from '../../lib/draft'
import { useDraftPreview, useMakeDesigns, useMakePass } from '../../lib/make-api'
import { forgetPickedDesign, pickedDesign } from '../../lib/picked-design'
import { ownPageOf, rememberEvent, useEvents, useMe, useRememberedEvent } from '../../lib/queries'
import { SITE_URL } from '../../lib/site'
import type { TemplateInfo } from '../../lib/types'
import { GoLive, ImportDraft, MakeLink, Ready } from './Live'
import { SoFar, StepBody, Summary } from './steps'

/** The celebration's own starting design if it is offered, else the first made for it. */
function startingDesign(all: TemplateInfo[], occasion: Occasion) {
  const made = designsFor(all, occasion)
  return made.find((t) => t.id === DEFAULT_LOOK[occasion].templateId) ?? made[0]
}

/**
 * Try first (build roadmap Part 4; boards MakePage, MakePagePhone): a visitor makes their whole page here
 * without an account. The draft stays in this browser; the preview is the real design, drawn by the API
 * without storing anything. "Make my page live" asks them to sign in, then the draft becomes their page.
 */
export default function Make() {
  return (
    <Routes>
      <Route element={<RequireAuth />}>
        <Route path="live" element={<ImportDraft />} />
        <Route path="link" element={<MakeLink />} />
        <Route path="go-live" element={<GoLive />} />
        <Route path="ready" element={<Ready />} />
      </Route>
      <Route path=":step?" element={<OnePage />} />
    </Routes>
  )
}

/**
 * One account has one page (owner, 26 Dec 2026). Someone signed in who has theirs doesn't make another: a design
 * they picked opens on their page to try, and "Make my page" is their page.
 */
function OnePage() {
  const me = useMe()
  const events = useEvents(Boolean(me.data))
  const open = useRememberedEvent()
  const [params] = useSearchParams()
  const [design] = useState(() => arrivingDesign(params.get('design'), pickedDesign()))
  // `isFetched`, not `isLoading`: asking again who is signed in (the steps do) must not take the steps away.
  if (!me.isFetched || (me.data && !events.isFetched)) return <Loading />
  const own = me.data && ownPageOf(events.data, open)
  if (own) return <ToMyPage id={own.id} design={design} />
  return <MakeSteps />
}

function ToMyPage({ id, design }: { id: string; design: string | null }) {
  const navigate = useNavigate()
  useEffect(() => {
    forgetPickedDesign()
    // Their own page, even when a relative's page they help with was open last.
    rememberEvent(id)
    // Names they typed before signing in: say plainly what happens to them, instead of dropping them.
    const typed = !design && loadDraft()?.primary.trim()
    navigate(design ? `/page?design=${encodeURIComponent(design)}` : typed ? '/make/live' : '/', {
      replace: true,
    })
  }, [id, design, navigate])
  return <Loading />
}

/** Computers get the preview beside the steps; phones open it with "See my page". */
function useWide(query = '(min-width: 1100px)') {
  const [wide, setWide] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [query])
  return wide
}

function MakeSteps() {
  const { step: param } = useParams()
  const idx = param === undefined ? 0 : MAKE_STEPS.findIndex((s) => s.path === `/make/${param}`)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const me = useMe()
  const wide = useWide()
  // "Use it" (?design=, or an older /signup?design= link kept through sign-in) goes into the draft at once, so
  // moving on before the designs arrive can't lose it; its colour is settled when they arrive (an unknown
  // design falls back below).
  const [arrived] = useState(() => arrivingDesign(params.get('design'), pickedDesign()))
  const [draft, setDraft] = useState<DraftInProgress>(() => {
    const d = loadDraft() ?? newDraft()
    return arrived && arrived !== d.look.templateId
      ? { ...d, look: { templateId: arrived, palette: 'default' } }
      : d
  })
  // The kept one is used once: it is in the draft now.
  useEffect(() => forgetPickedDesign(), [])
  const [saved, setSaved] = useState(false)
  const [problem, setProblem] = useState<{ step: MakeStep; message: string } | null>(null)
  const [seeing, setSeeing] = useState(false)
  useEffect(() => setSaved(storeDraft(draft)), [draft])

  const designs = useMakeDesigns()
  const update = (patch: Partial<DraftInProgress>) =>
    setDraft((d) => {
      const next = { ...d, ...patch }
      // Another celebration chosen: a design not made for it gives way to one that is.
      const current = designs.data?.find((t) => t.id === next.look.templateId)
      if (patch.occasion && current && !current.occasions.includes(next.occasion)) {
        const to = startingDesign(designs.data ?? [], next.occasion)
        if (to?.occasions.includes(next.occasion))
          next.look = { templateId: to.id, palette: to.palettes[0]!.id }
      }
      return next
    })
  const sorted = useMemo(
    () => (designs.data ? designsFor(designs.data, draft.occasion) : []),
    [designs.data, draft.occasion],
  )

  // They already chose on the website ("Use it"), so don't show the designs again: straight to their names
  // (owner, 4 Dec 2026). The Design step stays one tap back.
  const cameWithDesign = arrived !== null
  useEffect(() => {
    if (cameWithDesign && idx === 0) navigate(stepPath('names'), { replace: true })
    // Only on arrival: going back to Design later must stay there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // "Use it" on the website (?design=), or a saved design that is gone or a colour it no longer offers.
  const wanted = params.get('design')
  useEffect(() => {
    if (!designs.data) return
    const picked = wanted ? designs.data.find((t) => t.id === wanted) : undefined
    setDraft((d) => {
      if (picked && d.look.templateId !== picked.id) {
        // A design made for another celebration brings that celebration with it (Balloon Post: a birthday).
        const made = picked.occasions.find(isOpenOccasion)
        const other = made && !picked.occasions.includes(d.occasion)
        return {
          ...d,
          ...(other ? { occasion: made, functions: [mainFunction(made)] } : {}),
          look: { templateId: picked.id, palette: picked.palettes[0]!.id },
        }
      }
      const current = designs.data.find((t) => t.id === d.look.templateId)
      const fallback = startingDesign(designs.data, d.occasion)
      // A design made for another celebration brings that celebration with it, also when "Use it" put it in
      // the draft before the designs arrived.
      const brings = current?.occasions.find(isOpenOccasion)
      if (current && brings && !current.occasions.includes(d.occasion)) {
        const palette = current.palettes.some((p) => p.id === d.look.palette)
          ? d.look.palette
          : current.palettes[0]!.id
        return {
          ...d,
          occasion: brings,
          functions: [mainFunction(brings)],
          look: { templateId: current.id, palette },
        }
      }
      if (!current)
        return fallback ? { ...d, look: { templateId: fallback.id, palette: fallback.palettes[0]!.id } } : d
      if (!current.palettes.some((p) => p.id === d.look.palette))
        return { ...d, look: { templateId: current.id, palette: current.palettes[0]!.id } }
      return d
    })
    // On arrival with "Use it" the jump to the names already drops ?design=; a second redirect here could
    // land first and send them back to the designs.
    if (wanted && !(cameWithDesign && idx === 0)) setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [designs.data, wanted, setParams])

  const box = useRef<HTMLDivElement>(null)
  const { pass, problem: passProblem, renew } = useMakePass(box)
  const shown = useMemo(() => previewDraft(draft), [draft])
  // Choosing a design plays its opening; from the names on, the page itself shows (the button plays it again).
  const settled = designs.data
    ?.find((t) => t.id === draft.look.templateId)
    ?.palettes.some((p) => p.id === draft.look.palette)
  const { opening, setOpening } = useOpening(
    idx === 0 && settled ? draft.look.templateId : undefined,
    JSON.stringify(shown),
  )
  const preview = useDraftPreview(shown, pass, renew, opening)
  // A refused pass is replaced quietly; other trouble shows only when there is no page to show.
  const previewError =
    preview.data || (preview.error instanceof ApiError && preview.error.status === 401) ? null : preview.error

  // The step's pill stays in view when the row is wider than the phone.
  const pills = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const row = pills.current
    const now = row?.querySelector<HTMLElement>('[data-now]')
    if (row && now) row.scrollLeft = now.offsetLeft - (row.clientWidth - now.offsetWidth) / 2
  }, [idx])

  if (idx < 0) return <Navigate to="/make" replace />
  const current = MAKE_STEPS[idx]!
  const last = idx === MAKE_STEPS.length - 1

  function go(i: number) {
    setProblem(null)
    navigate(MAKE_STEPS[i]!.path)
  }

  function next() {
    const message = stepProblem(current.id, draft)
    if (message) return setProblem({ step: current.id, message })
    go(idx + 1)
  }

  function goLive() {
    const ready = readyDraft(draft)
    if (!ready.ok) {
      setProblem({ step: ready.step, message: ready.message })
      if (ready.step !== current.id) navigate(stepPath(ready.step))
      return
    }
    navigate(me.data ? '/make/live' : `/signin?next=${encodeURIComponent('/make/live')}`)
  }

  const frame = (modes: boolean) => (
    <PreviewFrame
      html={preview.data}
      error={previewError}
      retry={() => void preview.refetch()}
      showModes={modes}
      opening={opening}
      onOpening={setOpening}
    />
  )

  return (
    <div className="make">
      <header className="make-top">
        <div className="make-bar">
          {idx > 0 ? (
            <button
              type="button"
              className="icon-btn make-back"
              aria-label="Back"
              onClick={() => go(idx - 1)}
            >
              <Icon name="back" />
            </button>
          ) : (
            <span className="make-back make-back-gap" aria-hidden="true" />
          )}
          <a href={`${SITE_URL}/`} className="make-home" aria-label="Linksmyevent home">
            <Logo size={28} wordmark />
          </a>
          <span className="make-actions">
            {saved && (
              <span className="make-saved">
                <Icon name="check" size={16} /> Saved<span className="make-saved-where"> on this phone</span>
              </span>
            )}
            <button type="button" className="btn btn-primary btn-sm make-live-top" onClick={goLive}>
              Make my page live
            </button>
          </span>
        </div>
      </header>
      <nav className="make-progress" aria-label="Steps">
        <p className="make-count">
          <span>
            Step {idx + 1} of {MAKE_STEPS.length}
          </span>
          <span>{Math.round(((idx + 1) / MAKE_STEPS.length) * 100)}%</span>
        </p>
        <div className="make-meter" aria-hidden="true">
          <span style={{ width: `${((idx + 1) / MAKE_STEPS.length) * 100}%` }} />
        </div>
        <ol className="make-steps" ref={pills}>
          {MAKE_STEPS.map((s, i) => (
            <li key={s.id} data-done={i < idx ? '' : undefined} data-now={i === idx ? '' : undefined}>
              <button
                type="button"
                aria-current={i === idx ? 'step' : undefined}
                disabled={i > idx}
                onClick={() => go(i)}
              >
                {i < idx ? <Icon name="check" size={16} /> : <span aria-hidden="true">{i + 1}</span>}
                {s.name}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <main className="make-main" id="main">
        <section className="make-col" aria-labelledby="make-title">
          <div className="make-card" key={current.id}>
            {current.id === 'names' && !wide && (
              <SoFar draft={draft} designs={sorted} html={preview.data} onSee={() => setSeeing(true)} />
            )}
            <StepBody
              step={current.id}
              draft={draft}
              update={update}
              designs={sorted}
              designsLoading={designs.isLoading}
              goTo={(step) => go(MAKE_STEPS.findIndex((m) => m.id === step))}
            />
            {last && <Summary draft={draft} designs={sorted} />}
            {problem?.step === current.id && (
              <p className="error" role="alert">
                {problem.message}
              </p>
            )}
            <div className="make-nav">
              {idx > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary make-nav-back"
                  aria-label="Back"
                  onClick={() => go(idx - 1)}
                >
                  <Icon name="back" size={18} />
                  <span>Back</span>
                </button>
              )}
              {!wide && (
                <button
                  type="button"
                  className="btn btn-secondary make-nav-see"
                  onClick={() => setSeeing(true)}
                >
                  <Icon name="eye" size={18} /> Preview
                </button>
              )}
              <button type="button" className="btn btn-primary" onClick={last ? goLive : next}>
                {nextLabel(current.id)}
                {!last && <Icon name="next" size={18} />}
              </button>
            </div>
          </div>
          <div ref={box} className="make-check" />
          {passProblem && <p className="hint">{passProblem}</p>}
          <p className="muted make-note">
            Nothing is shared until you make it live. You can leave and come back; your page waits on this
            phone or computer.
          </p>
        </section>
        {wide && (
          <aside className="make-aside" aria-label="Your page so far">
            <p className="pill pill-live make-aside-tag">Your page so far</p>
            {frame(false)}
            <p className="small muted make-aside-note">It changes as you choose.</p>
          </aside>
        )}
      </main>
      <Sheet open={seeing && !wide} title="Your page so far" onClose={() => setSeeing(false)} wide>
        {frame(true)}
      </Sheet>
    </div>
  )
}
