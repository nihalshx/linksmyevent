/**
 * Linksmyevent's script on every event page (/_lme/page.js). Templates never load anything else
 * except their own script.js. Everything here is an enhancement: the page works without it.
 */
import { animate, prefersReducedMotion, scan } from '@linksmyevent/motion'

interface Runtime {
  eventId: string
  rsvpUrl: string
  turnstileSiteKey: string | null
  pageUrl: string
  preview: boolean
}

const runtime: Runtime = JSON.parse(document.getElementById('lme-runtime')?.textContent ?? '{}')

// ---- opening animation, then the template's data-anim presets ----
const intro = document.body.dataset.intro
if (intro && !prefersReducedMotion()) animate(document.body, intro)
document.body.classList.add('lme-ready')
scan()

// ---- countdowns: the page may be cached for a day, so recount on the guest's phone ----
function label(days: number) {
  if (days > 1) return `In ${days} days`
  if (days === 1) return 'Tomorrow'
  if (days === 0) return 'Today'
  return 'Done'
}
function daysUntil(value: string) {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : value.slice(0, 10)
  const today = new Date()
  const local = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  return Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${local}T00:00:00Z`)) / 86_400_000)
}
document.querySelectorAll<HTMLElement>('[data-countdown-to]').forEach((el) => {
  const days = daysUntil(el.dataset.countdownTo ?? '')
  if (Number.isFinite(days)) el.textContent = label(days)
})
document.querySelectorAll<HTMLElement>('[data-countdown-days]').forEach((el) => {
  const days = daysUntil(el.dataset.countdownDays ?? '')
  if (Number.isFinite(days) && days > 0) el.textContent = String(days)
})

// ---- RSVP form: hide "which functions / how many / food" when the guest can't come ----
document.querySelectorAll<HTMLFormElement>('form[data-rsvp]').forEach((form) => {
  const sync = () => {
    const choice = form.querySelector<HTMLInputElement>('input[name="attending"]:checked')
    form.dataset.coming = choice?.value ?? 'yes'
    form
      .querySelectorAll<HTMLElement>('[data-when-coming]')
      .forEach((el) => (el.hidden = form.dataset.coming === 'no'))
  }
  form.addEventListener('change', sync)
  sync()
})

// ---- share: the phone's share sheet when there is one, WhatsApp otherwise ----
document.querySelectorAll<HTMLAnchorElement>('[data-share]').forEach((a) => {
  if (!navigator.share) return
  a.addEventListener('click', (e) => {
    e.preventDefault()
    navigator.share({ title: document.title, url: runtime.pageUrl }).catch(() => {})
  })
})

export {}
