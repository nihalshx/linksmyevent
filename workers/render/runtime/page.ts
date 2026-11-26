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
document.querySelectorAll<HTMLElement>('[data-countdown-to]').forEach((el) => {
  const value = el.dataset.countdownTo ?? ''
  const day = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : value.slice(0, 10)
  const today = new Date()
  const local = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const days = Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${local}T00:00:00Z`)) / 86_400_000)
  if (Number.isFinite(days)) el.textContent = label(days)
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
