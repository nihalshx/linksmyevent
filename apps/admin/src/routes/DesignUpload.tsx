import { Icon } from '@linksmyevent/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useOutletContext } from 'react-router'
import { CheckList } from '../components/CheckList'
import type { Me, UploadReport } from '../lib/types'

type Outcome =
  | { ok: true; design: { id: string; name: string; version: string; status: string }; report: UploadReport }
  | { ok: false; message: string; report?: UploadReport }

/**
 * Upload a design (spec 2026-11-29-studio-upload): the server runs checks 1-6 and 8; 7, 9 and 10 come from
 * the designer's own pnpm check, whose report must be in the zip. Nothing is saved unless all ten pass.
 */
export default function DesignUpload() {
  const me = useOutletContext<Me>()
  const qc = useQueryClient()
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<Outcome | null>(null)

  if (!me.can['templates.publish'])
    return (
      <div className="screen">
        <p>Only designers and super admins can upload designs.</p>
      </div>
    )

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!file) return
    setBusy(true)
    setOutcome(null)
    const form = new FormData()
    form.set('file', file)
    try {
      const res = await fetch('/api/v1/admin/designs/upload', {
        method: 'POST',
        body: form,
        credentials: 'include',
      })
      const data = (await res.json().catch(() => ({}))) as {
        design?: { id: string; name: string; version: string; status: string }
        report?: UploadReport
        error?: { message?: string }
      }
      if (res.ok && data.design && data.report) {
        setOutcome({ ok: true, design: data.design, report: data.report })
        await qc.invalidateQueries({ queryKey: ['admin'] })
      } else {
        setOutcome({
          ok: false,
          message: data.error?.message ?? 'The upload didn’t work. Please try again.',
          ...(data.report ? { report: data.report } : {}),
        })
      }
    } catch {
      setOutcome({ ok: false, message: 'No internet connection. Please try again when you’re back online.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen stack-lg">
      <header className="page-head">
        <div>
          <p className="eyebrow">
            <Link to="/designs">Designs</Link>
          </p>
          <h1>Upload a design</h1>
          <p className="muted">
            In the design’s folder, run <code>pnpm check</code> first, then zip the folder. The zip must
            include check-report.json: it gives the speed, reduced motion and phone width results.
          </p>
        </div>
      </header>

      <form className="card upload-form stack" onSubmit={submit}>
        <label className="field">
          <span>Design zip</span>
          <input
            type="file"
            accept=".zip,application/zip"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null)
              setOutcome(null)
            }}
          />
        </label>
        <div>
          <button type="submit" className="btn btn-primary" disabled={!file || busy}>
            <Icon name="upload" size={18} /> {busy ? 'Checking…' : 'Upload and check'}
          </button>
        </div>
      </form>

      {outcome && (
        <section className="stack" aria-live="polite">
          {outcome.ok ? (
            <div className="card card-mint upload-result">
              <p className="upload-title">
                Sent for review: {outcome.design.name} {outcome.design.version}
              </p>
              <p className="small">
                All ten checks passed. Look at it with every sample couple, then publish it.
              </p>
              <div>
                <Link
                  className="btn btn-primary btn-sm"
                  to={`/designs/${outcome.design.id}/review?version=${encodeURIComponent(outcome.design.version)}`}
                >
                  Review it
                </Link>
              </div>
            </div>
          ) : (
            <div className="card card-warn upload-result" role="alert">
              <p className="upload-title">{outcome.message}</p>
            </div>
          )}
          {outcome.report && <CheckList checks={outcome.report.checks} />}
        </section>
      )}
    </div>
  )
}
