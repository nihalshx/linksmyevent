import { ErrorState, Icon, Loading, useToast } from '@linksmyevent/ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'
import { Locked } from '../components/bits'
import { api, ApiError } from '../lib/api'
import type { Me } from '../lib/types'

/**
 * The studio's visual editor (build roadmap Part 8, board StudioEditor): change a design's parts without code.
 * The changes are a look file on top of the live version; "Save and check" runs the checks, "Send for review"
 * makes the next version, which a lead reviewer publishes in Designs.
 */
type Anim = {
  preset: 'fade-on-scroll' | 'rise-by-word' | 'float'
  delay: number
  strength: 'gentle' | 'normal' | 'bold'
}
interface LookPart {
  bg?: string
  ink?: string
  accent?: string
  line?: string
  font?: string
  size?: number
  space?: number
  align?: 'left' | 'center' | 'right'
  anim?: Anim
}
interface Look {
  v: 1
  parts: Record<string, LookPart>
}
interface Check {
  id: number
  name: string
  status: 'pass' | 'warn' | 'fail' | 'skip'
  messages: string[]
}
interface Report {
  passed: boolean
  checks: Check[]
  sentAs?: string
}
interface Opened {
  design: { slug: string; name: string; version: string }
  parts: { id: string; name: string }[]
  palettes: { id: string; name: string }[]
  fonts: { id: string; name: string }[]
  animations: boolean
  look: Look
  report: Report | null
  dropped: string[]
}

const COLOURS: [keyof LookPart & ('bg' | 'ink' | 'accent' | 'line'), string][] = [
  ['bg', 'Background'],
  ['ink', 'Words'],
  ['accent', 'Accent'],
  ['line', 'Lines'],
]
const ALIGN: [NonNullable<LookPart['align']>, string][] = [
  ['left', 'Left'],
  ['center', 'Centre'],
  ['right', 'Right'],
]
const ANIMS: [Anim['preset'] | 'none', string, string][] = [
  ['fade-on-scroll', 'Fade up', 'Rises gently into place'],
  ['rise-by-word', 'Words appear', 'One word after another'],
  ['float', 'Gentle float', 'Moves softly, all the time'],
  ['none', 'None', 'Stays still'],
]
const STRENGTHS: [Anim['strength'], string][] = [
  ['gentle', 'Soft'],
  ['normal', 'Medium'],
  ['bold', 'Strong'],
]
const DEVICES: [number, string][] = [
  [390, 'Phone'],
  [768, 'Tablet'],
  [1280, 'Computer'],
]

/** The look with one part changed; a part with nothing left is removed. */
function withPart(look: Look, id: string, patch: Partial<LookPart>): Look {
  const next: LookPart = { ...look.parts[id], ...patch }
  for (const k of Object.keys(next) as (keyof LookPart)[]) if (next[k] === undefined) delete next[k]
  const parts = { ...look.parts }
  if (Object.keys(next).length) parts[id] = next
  else delete parts[id]
  return { v: 1, parts }
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)))

function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: number | undefined
  min: number
  max: number
  onChange: (v: number | undefined) => void
}) {
  const shown = value ?? ''
  return (
    <div className="studio-row">
      <span className="studio-label">
        {label} {value !== undefined ? `${value} px` : '· as designed'}
      </span>
      <div className="studio-stepper">
        <button
          type="button"
          className="icon-btn"
          aria-label={`Smaller ${label.toLowerCase()}`}
          onClick={() => onChange(clamp((value ?? min) - 2, min, max))}
        >
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          aria-label={`${label} in pixels`}
          value={shown}
          onChange={(e) =>
            onChange(e.target.value === '' ? undefined : clamp(Number(e.target.value), min, max))
          }
        />
        <button
          type="button"
          className="icon-btn"
          aria-label={`Bigger ${label.toLowerCase()}`}
          onClick={() => onChange(clamp((value ?? min) + 2, min, max))}
        >
          +
        </button>
        {value !== undefined && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(undefined)}>
            Clear
          </button>
        )}
      </div>
    </div>
  )
}

export default function StudioEditor() {
  const me = useOutletContext<Me>()
  const { slug = '' } = useParams()
  const qc = useQueryClient()
  const toast = useToast()
  const opened = useQuery({
    queryKey: ['admin', 'look', slug],
    queryFn: () => api<Opened>(`/v1/admin/templates/${slug}/look`),
    enabled: me.can['templates.look'],
  })
  const [look, setLook] = useState<Look | null>(null)
  const [history, setHistory] = useState<Look[]>([])
  const [saved, setSaved] = useState('')
  const [report, setReport] = useState<Report | null>(null)
  const [part, setPart] = useState('')
  const [tab, setTab] = useState<'look' | 'animation'>('look')
  const [width, setWidth] = useState(390)
  const [palette, setPalette] = useState('')
  const [html, setHtml] = useState('')
  const [play, setPlay] = useState(0)
  const [busy, setBusy] = useState<'save' | 'send' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<string | null>(null)

  // Start from what the server has, once.
  useEffect(() => {
    if (!opened.data || look) return
    setLook(opened.data.look)
    setSaved(JSON.stringify(opened.data.look))
    setReport(opened.data.report)
    setPart(opened.data.parts[0]?.id ?? '')
    setPalette(opened.data.palettes[0]?.id ?? '')
  }, [opened.data, look])

  // The real page with the draft look, 300 ms after the last change.
  useEffect(() => {
    if (!look) return
    const timer = setTimeout(() => {
      api<string>(`/v1/admin/templates/${slug}/look/preview`, {
        method: 'POST',
        json: { look, palette, highlight: part },
      })
        .then((page) => setHtml(String(page)))
        .catch(() => {})
    }, 300)
    return () => clearTimeout(timer)
  }, [look, palette, part, slug, play])

  const dirty = useMemo(() => (look ? JSON.stringify(look) !== saved : false), [look, saved])

  if (!me.can['templates.look']) return <Locked>The studio is for the design team.</Locked>
  if (opened.isPending || (opened.data && !look)) return <Loading />
  if (opened.error || !opened.data || !look)
    return <ErrorState error={opened.error} retry={() => void opened.refetch()} />
  const d = opened.data
  const current = look.parts[part] ?? {}
  const partName = d.parts.find((p) => p.id === part)?.name ?? part
  const passedCount = report ? report.checks.filter((c) => c.status !== 'fail').length : 0

  const change = (patch: Partial<LookPart>) => {
    setHistory((h) => [...h.slice(-49), look])
    setLook(withPart(look, part, patch))
    setSent(null)
  }

  async function save() {
    setBusy('save')
    setError(null)
    try {
      const res = await api<{ look: Look; report: Report }>(`/v1/admin/templates/${slug}/look`, {
        method: 'PUT',
        json: { look },
      })
      setSaved(JSON.stringify(res.look))
      setReport(res.report)
      toast(res.report.passed ? 'Saved. Every check passed.' : 'Saved. Some checks need a fix.')
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : 'That didn’t save.')
    } finally {
      setBusy(null)
    }
  }

  async function send() {
    setBusy('send')
    setError(null)
    try {
      const res = await api<{ design: { version: string } }>(`/v1/admin/templates/${slug}/look/submit`, {
        method: 'POST',
      })
      setSent(res.design.version)
      setReport((r) => (r ? { ...r, sentAs: res.design.version } : r))
      await qc.invalidateQueries({ queryKey: ['admin', 'templates'] })
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : 'That didn’t send.')
    } finally {
      setBusy(null)
    }
  }

  const failed = report?.checks.filter((c) => c.status === 'fail') ?? []
  const anim = current.anim
  return (
    <div className="screen studio">
      <header className="studio-top">
        <div>
          <p className="small muted">
            <Link to="/designs">Designs</Link> · Studio
          </p>
          <h1>{d.design.name}</h1>
          <p className="small muted">
            Version {d.design.version} · your changes are a look file on top of the design
          </p>
        </div>
        <div className="studio-actions">
          <span className={`studio-checks ${report?.passed ? 'ok' : report ? 'bad' : ''}`}>
            <Icon name={report?.passed ? 'check' : 'alert'} size={18} />
            {report ? `${passedCount} of ${report.checks.length} checks passed` : 'Not checked yet'}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={!history.length}
            onClick={() => {
              setLook(history.at(-1)!)
              setHistory((h) => h.slice(0, -1))
            }}
          >
            <Icon name="undo" size={18} /> Undo
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={busy !== null}
            onClick={() => void save()}
          >
            {busy === 'save' ? 'Checking…' : 'Save and check'}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={busy !== null || dirty || !report?.passed || Boolean(report?.sentAs)}
            onClick={() => void send()}
          >
            {busy === 'send' ? 'Sending…' : 'Send for review'}
          </button>
        </div>
      </header>

      {d.dropped.length > 0 && (
        <p className="studio-note" role="status">
          The design is now version {d.design.version}, which has no {d.dropped.join(', ')}. Those changes
          were left out.
        </p>
      )}
      {!dirty && (sent ?? report?.sentAs) && (
        <p className="studio-note ok" role="status">
          Sent for review as version {sent ?? report?.sentAs}. A lead reviewer publishes it in Designs.
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {failed.length > 0 && (
        <div className="studio-note bad" role="alert">
          <strong>Fix these, then save and check again:</strong>
          <ul>
            {failed.flatMap((c) =>
              (c.messages.length ? c.messages : [c.name]).map((m) => <li key={`${c.id}${m}`}>{m}</li>),
            )}
          </ul>
        </div>
      )}

      {d.parts.length === 0 ? (
        <p className="studio-note">This design has no parts to edit yet. Add data-part markers in code.</p>
      ) : (
        <div className="studio-body">
          <nav className="studio-parts" aria-label="Parts">
            <h2 className="small muted">Parts</h2>
            <ul>
              {d.parts.map((p) => (
                <li key={p.id}>
                  <button type="button" aria-pressed={p.id === part} onClick={() => setPart(p.id)}>
                    {p.name}
                    {look.parts[p.id] && (
                      <span className="changed-dot" aria-hidden="true">
                        {' '}
                        ·
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <section className="studio-preview" aria-label="Preview">
            <div className="row-wrap">
              <div className="seg" role="group" aria-label="Screen size">
                {DEVICES.map(([w, label]) => (
                  <button key={w} type="button" aria-pressed={width === w} onClick={() => setWidth(w)}>
                    {label}
                  </button>
                ))}
              </div>
              {d.palettes.length > 1 && (
                <label className="small">
                  Colours{' '}
                  <select value={palette} onChange={(e) => setPalette(e.target.value)}>
                    {d.palettes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <div className="studio-frame">
              {html ? (
                <iframe
                  title="Preview of the design"
                  sandbox="allow-scripts"
                  srcDoc={html}
                  style={{ width }}
                />
              ) : (
                <Loading />
              )}
            </div>
            <p className="small muted">
              The opening and animations don’t play here: admin runs no page scripts, to stay safe. To see
              them,{' '}
              <Link to={`/designs/${slug}/review?version=${d.design.version}`}>open the live version</Link>.
            </p>
          </section>

          <aside className="studio-panel" aria-label="Changes">
            <div className="tabs" role="tablist" aria-label="What to change">
              <button
                type="button"
                role="tab"
                className="tab-btn"
                aria-selected={tab === 'look'}
                onClick={() => setTab('look')}
              >
                Look
              </button>
              {d.animations && (
                <button
                  type="button"
                  role="tab"
                  className="tab-btn"
                  aria-selected={tab === 'animation'}
                  onClick={() => setTab('animation')}
                >
                  Animation
                </button>
              )}
            </div>
            <p className="small">
              Selected: <strong>{partName}</strong>
            </p>

            {tab === 'look' || !d.animations ? (
              <div className="stack">
                <fieldset className="studio-group">
                  <legend>Colours</legend>
                  {COLOURS.map(([key, label]) => (
                    <div className="studio-row" key={key}>
                      <label className="studio-label" htmlFor={`c-${key}`}>
                        {label} {current[key] ? '' : '· as designed'}
                      </label>
                      <div className="studio-stepper">
                        <input
                          id={`c-${key}`}
                          type="color"
                          value={current[key] ?? '#ffffff'}
                          onChange={(e) => change({ [key]: e.target.value })}
                        />
                        {current[key] && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => change({ [key]: undefined })}
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </fieldset>
                <label className="field">
                  <span>Font</span>
                  <select
                    value={current.font ?? ''}
                    onChange={(e) => change({ font: e.target.value || undefined })}
                  >
                    <option value="">As designed</option>
                    {d.fonts.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </label>
                <Stepper
                  label="Size"
                  value={current.size}
                  min={12}
                  max={120}
                  onChange={(size) => change({ size })}
                />
                <Stepper
                  label="Space around"
                  value={current.space}
                  min={0}
                  max={80}
                  onChange={(space) => change({ space })}
                />
                <div className="studio-row">
                  <span className="studio-label">Line up</span>
                  <div className="seg" role="group" aria-label="Line up">
                    {ALIGN.map(([v, label]) => (
                      <button
                        key={v}
                        type="button"
                        aria-pressed={current.align === v}
                        onClick={() => change({ align: current.align === v ? undefined : v })}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="stack">
                <fieldset className="studio-group">
                  <legend>Animation for: {partName}</legend>
                  {ANIMS.map(([v, label, hint]) => {
                    const on = (anim?.preset ?? 'none') === v
                    return (
                      <button
                        key={v}
                        type="button"
                        className="studio-choice"
                        aria-pressed={on}
                        onClick={() =>
                          change({
                            anim:
                              v === 'none'
                                ? undefined
                                : {
                                    preset: v,
                                    delay: anim?.delay ?? 0.4,
                                    strength: anim?.strength ?? 'normal',
                                  },
                          })
                        }
                      >
                        <strong>{label}</strong>
                        <span className="small muted">{hint}</span>
                      </button>
                    )
                  })}
                </fieldset>
                {anim && (
                  <>
                    <label className="field">
                      <span>Starts after {anim.delay} s</span>
                      <input
                        type="range"
                        min={0}
                        max={3}
                        step={0.1}
                        value={anim.delay}
                        onChange={(e) =>
                          change({ anim: { ...anim, delay: Math.round(Number(e.target.value) * 10) / 10 } })
                        }
                      />
                    </label>
                    <div className="studio-row">
                      <span className="studio-label">Strength</span>
                      <div className="seg" role="group" aria-label="Strength">
                        {STRENGTHS.map(([v, label]) => (
                          <button
                            key={v}
                            type="button"
                            aria-pressed={anim.strength === v}
                            onClick={() => change({ anim: { ...anim, strength: v } })}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setPlay((n) => n + 1)}
                    >
                      <Icon name="eye" size={18} /> Play it
                    </button>
                  </>
                )}
                <p className="small muted">Always off for guests whose phone asks for less motion.</p>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  )
}
