import { badgeOn } from '@linksmyevent/content'
import { errorMessage, ErrorState, Loading, TextField, Toggle, useToast } from '@linksmyevent/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { useCurrentEventId, useEvent } from '../lib/queries'
import type { EventView } from '../lib/types'
import { names } from '../lib/words'
import { PlansLink } from '../components/PlansLink'

/**
 * Page settings (boards AccountSettings, AccountSettingsDesk; plan 2026-12-02-page-features): what guests
 * can do with photos, a password, the "Bigger text" button and Google. They change the live page at once.
 * The password is stored hashed, so a set password is never shown again; typing a new one replaces it.
 */
interface Form {
  allowDownload: boolean
  watermark: boolean
  password: boolean
  newPassword: string
  easyMode: boolean
  indexable: boolean
  badge: boolean
}

/** "Anu & Rahul · 14 Feb 2027", as the names line on guests' photos. */
function photoLine(event: EventView) {
  const day = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${event.content.mainDate}T12:00:00Z`))
  return `${names(event.content)} · ${day}`
}

export default function PageSettings() {
  const { id } = useCurrentEventId()
  const event = useEvent(id)
  const qc = useQueryClient()
  const toast = useToast()
  const [form, setForm] = useState<Form | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const e = event.data
    if (!e || form) return
    setForm({
      allowDownload: e.content.album.allowDownload,
      watermark: e.content.album.watermark,
      password: e.hasPassword,
      newPassword: '',
      easyMode: e.content.settings.easyMode,
      indexable: e.content.settings.indexable ?? false,
      badge: badgeOn(e.content),
    })
  }, [event.data, form])

  if (event.isLoading || (event.data && !form)) return <Loading />
  if (!event.data || !form) return <ErrorState error={event.error} retry={() => void event.refetch()} />
  const e = event.data
  const owner = e.role === 'owner'
  const set = (patch: Partial<Form>) => setForm({ ...form, ...patch })

  async function save(ev: FormEvent) {
    ev.preventDefault()
    if (!form) return
    if (owner && form.password && !e.hasPassword && !form.newPassword.trim())
      return setError('Please type the password guests will use.')
    setBusy(true)
    setError(null)
    try {
      let fresh = (
        await api<{ event: EventView }>(`/v1/events/${e.id}/settings`, {
          method: 'PUT',
          json: {
            allowDownload: form.allowDownload,
            watermark: form.watermark,
            easyMode: form.easyMode,
            indexable: form.indexable,
            // Only a paid page may turn the badge off; Free never sends the switch.
            ...(e.limits.badge ? {} : { badge: form.badge }),
          },
        })
      ).event
      if (owner && form.password && form.newPassword.trim()) {
        fresh = (
          await api<{ event: EventView }>(`/v1/events/${e.id}/password`, {
            method: 'PUT',
            json: { password: form.newPassword },
          })
        ).event
      } else if (owner && !form.password && e.hasPassword) {
        fresh = (
          await api<{ event: EventView }>(`/v1/events/${e.id}/password`, {
            method: 'PUT',
            json: { password: null },
          })
        ).event
      }
      qc.setQueryData(['event', e.id], fresh)
      setForm({ ...form, password: fresh.hasPassword, newPassword: '' })
      toast('Saved. Your page has the new settings.')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="screen settings-screen" onSubmit={save} noValidate>
      <div className="stack" style={{ gap: 6 }}>
        <h1>Page settings</h1>
        <p className="muted">Who can open your page, and what guests can do with your photos.</p>
      </div>

      <section className="card settings-group" aria-labelledby="h-photos">
        <h2 id="h-photos">Photo album</h2>
        <Toggle
          label="Guests can download photos"
          hint="A Download button under each photo."
          checked={form.allowDownload}
          onChange={(v) => set({ allowDownload: v })}
        />
        <Toggle
          label="Add your names on each photo"
          hint="A small line in the corner, so shared photos stay yours."
          checked={form.watermark}
          onChange={(v) => set({ watermark: v })}
        />
        {form.watermark && <p className="settings-sample">{photoLine(e)}</p>}
      </section>

      {owner && (
        <section className="card settings-group" aria-labelledby="h-pw">
          <h2 id="h-pw">Password</h2>
          {!e.limits.passwordPage && !e.hasPassword ? (
            <>
              <p className="small muted">A password page comes with a paid plan.</p>
              <PlansLink className="btn btn-secondary" plan="plus" />
            </>
          ) : (
            <>
              <Toggle
                label="Ask guests for a password"
                hint="They type it once on each phone. A page with a password never shows on Google."
                checked={form.password}
                onChange={(v) => set({ password: v })}
              />
              {form.password && (
                <TextField
                  label="The password"
                  value={form.newPassword}
                  placeholder={e.hasPassword ? 'A password is set. Type a new one to change it.' : 'marigold'}
                  hint="Send it with your invitation, for example “Password: marigold”. Change it any time."
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={40}
                  onChange={(ev) => set({ newPassword: ev.target.value })}
                />
              )}
            </>
          )}
        </section>
      )}

      <section className="card settings-group" aria-labelledby="h-easy">
        <h2 id="h-easy">Easy mode</h2>
        <Toggle
          label="Show the “Bigger text” button"
          hint="Elderly guests tap it on your page to make words and buttons bigger."
          checked={form.easyMode}
          onChange={(v) => set({ easyMode: v })}
        />
      </section>

      <section className="card settings-group" aria-labelledby="h-google">
        <h2 id="h-google">Google</h2>
        <Toggle
          label="Let Google show my page"
          hint="Off: only people with your link can find it. Replies and guest names are never shown."
          checked={form.indexable}
          onChange={(v) => set({ indexable: v })}
        />
      </section>

      <section className="card settings-group" aria-labelledby="h-badge">
        <h2 id="h-badge">Linksmyevent badge</h2>
        {e.limits.badge ? (
          <>
            <p className="small muted">
              Your page ends with a small “Made with linksmyevent” line. With Plus you can turn it off.
            </p>
            <PlansLink className="btn btn-secondary" plan="plus" />
          </>
        ) : (
          <Toggle
            label="Show “Made with linksmyevent”"
            hint="One small line at the very end of your page. Turn it off to hide it."
            checked={form.badge}
            onChange={(v) => set({ badge: v })}
          />
        )}
      </section>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="settings-save">
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
          {busy ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}
