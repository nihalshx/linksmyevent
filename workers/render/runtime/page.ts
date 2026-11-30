/**
 * Linksmyevent's script on every event page (/_lme/page.js). Templates never load anything else
 * except their own script.js. Everything here is an enhancement: the page works without it.
 */

import { clockParts } from './clock'
import { deviceId, guestTokenFrom, type GuestAnswer } from './guest'
import { replyBlocked } from './reply-mode'
import { rsvpAnswers, type FunctionChoice } from './rsvp-answers'

interface Runtime {
  eventId: string
  rsvpUrl: string
  turnstileSiteKey: string | null
  pageUrl: string
  preview: boolean
  /** The website's "Try it live" sample: nothing is sent or reported. */
  demo?: boolean
}

const runtime: Runtime = JSON.parse(document.getElementById('lme-runtime')?.textContent ?? '{}')

// ---- errors on guests' phones reach our team (task 1.24) ----
// Only errors from our own scripts (/_lme/, /_t/), not browser extensions; at most 3 per visit.
// The worker blanks out emails and phone numbers before anything goes to Sentry.
let reported = 0
function report(error: unknown, file = '') {
  if (runtime.preview || runtime.demo || reported >= 3) return
  const e = error instanceof Error ? error : new Error(String(error))
  const stack = e.stack ?? ''
  if (!/\/_(lme|t)\//.test(`${file} ${stack}`)) return
  reported++
  const body = JSON.stringify({
    m: e.message,
    s: stack.slice(0, 4000),
    t: document.documentElement.dataset.template,
  })
  try {
    if (!navigator.sendBeacon?.('/_err', body)) void fetch('/_err', { method: 'POST', body, keepalive: true })
  } catch {
    // reporting must never break the page
  }
}
addEventListener('error', (ev) => report(ev.error ?? ev.message, ev.filename))
addEventListener('unhandledrejection', (ev) => report(ev.reason))

// ---- opening animation, then the template's data-anim presets ----
// Loaded after this script runs, so the error reporter and countdowns never wait on it. The cover
// over the page lifts once the animation has started, or at once if the animation can't load.
const intro = document.body.dataset.intro
import('@linksmyevent/motion')
  .then(({ animate, prefersReducedMotion, scan }) => {
    if (intro && !prefersReducedMotion()) animate(document.body, intro)
    document.body.classList.add('lme-ready')
    scan()
  })
  .catch((error: unknown) => {
    document.body.classList.add('lme-ready')
    report(error, '/_lme/motion.js')
  })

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

// Live clocks (the new designs): <div data-countdown-clock="ISO"> with [data-unit="days|hours|mins|secs"].
const clocks = Array.from(document.querySelectorAll<HTMLElement>('[data-countdown-clock]'))
  .map((el) => ({ el, target: Date.parse(el.dataset.countdownClock ?? '') }))
  .filter((c) => Number.isFinite(c.target))
if (clocks.length) {
  const tick = () => {
    let running = false
    for (const { el, target } of clocks) {
      const parts = clockParts(target, Date.now())
      for (const unit of ['days', 'hours', 'mins', 'secs'] as const) {
        const box = el.querySelector<HTMLElement>(`[data-unit="${unit}"]`)
        if (box) box.textContent = unit === 'days' ? String(parts.days) : String(parts[unit]).padStart(2, '0')
      }
      if (parts.done) el.dataset.done = 'true'
      else running = true
    }
    if (!running) clearInterval(timer)
  }
  const timer = setInterval(tick, 1000)
  tick()
}

// "How many people?" − / + (the new designs): <div data-stepper> with [data-step] buttons and an input.
document.querySelectorAll<HTMLElement>('[data-stepper]').forEach((box) => {
  const input = box.querySelector<HTMLInputElement>('input')
  if (!input) return
  box.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((button) =>
    button.addEventListener('click', () => {
      const min = Number(input.min || 1)
      const max = Number(input.max || 20)
      const next = Math.min(max, Math.max(min, Number(input.value || min) + Number(button.dataset.step)))
      input.value = String(next)
      input.dispatchEvent(new Event('change', { bubbles: true }))
    }),
  )
})

// ---- a guest's own link (?g=, task 2.6): set once the page server knows the guest ----
const linkToken = runtime.preview || runtime.demo ? null : guestTokenFrom(location.search)
let guestToken: string | null = null

// ---- RSVP form ----
declare global {
  interface Window {
    turnstile?: {
      render(
        el: HTMLElement,
        options: {
          sitekey: string
          callback: (token: string) => void
          'expired-callback'?: () => void
          'error-callback'?: (code: string) => boolean
        },
      ): string
      reset(id?: string): void
    }
  }
}

let turnstileLoading: Promise<void> | null = null
function loadTurnstile(): Promise<void> {
  turnstileLoading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('turnstile'))
    document.head.appendChild(s)
  })
  return turnstileLoading
}

document.querySelectorAll<HTMLFormElement>('form[data-rsvp]').forEach((form) => {
  const status = form.querySelector<HTMLElement>('[data-rsvp-status]')
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')
  const box = form.querySelector<HTMLElement>('[data-turnstile]')
  let token = ''
  let widget: string | undefined

  function say(text: string, error = false) {
    if (!status) return
    status.textContent = text
    status.dataset.state = error ? 'error' : 'ok'
  }

  // Designs that ask "Coming / Can't come" for each function (radios with data-fn).
  const perFunction = () =>
    Array.from(form.querySelectorAll<HTMLInputElement>('input[data-fn]')).map((i): FunctionChoice => ({
      fn: i.dataset.fn ?? '',
      value: i.value,
      checked: i.checked,
    }))
  // Hide "which functions / how many / food" when the guest can't come.
  const sync = () => {
    const choices = perFunction()
    if (choices.length) {
      const answers = rsvpAnswers(choices)
      // Until every function is answered, keep the questions visible.
      form.dataset.coming = answers.missing.length === 0 && answers.attending === 'no' ? 'no' : 'yes'
    } else {
      const choice = form.querySelector<HTMLInputElement>('input[name="attending"]:checked')
      form.dataset.coming = choice?.value ?? 'yes'
    }
    form
      .querySelectorAll<HTMLElement>('[data-when-coming]')
      .forEach((el) => (el.hidden = form.dataset.coming === 'no'))
  }
  form.addEventListener('change', sync)
  sync()

  // Turnstile loads only once a guest starts filling in the form.
  const startTurnstile = () => {
    if (!runtime.turnstileSiteKey || !box || widget !== undefined || runtime.preview || runtime.demo) return
    // Without an error-callback, every failed check throws an uncaught error. Turnstile retries by
    // itself: stay quiet for two failures, then tell the guest once (same rule as @linksmyevent/ui).
    let failures = 0
    loadTurnstile()
      .then(() => {
        widget = window.turnstile?.render(box, {
          sitekey: runtime.turnstileSiteKey!,
          callback: (t) => {
            token = t
            failures = 0
          },
          'expired-callback': () => (token = ''),
          'error-callback': (code) => {
            failures++
            if (!/^(110|400)/.test(String(code)) && failures <= 2) return false
            if (failures === 3 || /^(110|400)/.test(String(code)))
              say('We couldn’t check this browser. Refresh the page, or try another browser.', true)
            return true
          },
        })
      })
      .catch(() => say('We couldn’t load the spam check. Please check your connection.', true))
  }
  form.addEventListener('focusin', startTurnstile, { once: true })

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const blocked = replyBlocked(runtime)
    if (blocked) return say(blocked)
    const data = new FormData(form)
    const name = String(data.get('name') ?? '').trim()
    if (!name) {
      form.querySelector<HTMLInputElement>('input[name="name"]')?.focus()
      return say('Please add your name.', true)
    }
    if (runtime.turnstileSiteKey && !token) {
      startTurnstile()
      return say('One moment: we’re checking you’re not a robot. Then press the button again.', true)
    }
    const choices = perFunction()
    const answers = choices.length ? rsvpAnswers(choices) : null
    if (answers && answers.missing.length) {
      form.querySelector<HTMLInputElement>(`input[data-fn="${answers.missing[0]}"]`)?.focus()
      return say('Please answer for each function.', true)
    }
    const body = {
      eventId: runtime.eventId,
      name,
      phone: String(data.get('phone') ?? '').trim() || undefined,
      attending: answers ? answers.attending : String(data.get('attending') ?? 'yes'),
      functions: answers ? answers.functions : data.getAll('functions').map(String),
      guestCount: Number(data.get('guestCount') ?? 1),
      food: data.get('food') ? String(data.get('food')) : undefined,
      message: String(data.get('message') ?? '').trim() || undefined,
      turnstileToken: token || undefined,
      guestToken: guestToken ?? undefined,
    }
    if (button) button.disabled = true
    say('Sending…')
    try {
      const res = await fetch(runtime.rsvpUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const json = (await res.json().catch(() => ({}))) as { message?: string; error?: { message?: string } }
      if (res.ok) {
        say(json.message ?? 'Thank you! Your reply is saved.')
        form.dataset.sent = 'true'
        if (button) button.textContent = 'Update my reply'
      } else {
        say(json.error?.message ?? 'Something went wrong. Please try again.', true)
      }
    } catch {
      say('No internet connection. Please try again when you’re back online.', true)
    } finally {
      if (button) button.disabled = false
      if (widget !== undefined) {
        window.turnstile?.reset(widget)
        token = ''
      }
    }
  })
})

// The guest's name in the design's greeting, and their reply filled in. Never blocks the page: if the
// link has changed or the phone is offline, the guest simply sees the plain page.
function fillReply(form: HTMLFormElement, guest: GuestAnswer) {
  const name = form.querySelector<HTMLInputElement>('input[name="name"]')
  if (name && !name.value) name.value = guest.name
  const r = guest.reply
  if (r) {
    const coming = new Map(r.functions.map((f) => [f.functionId, r.attending !== 'no' && f.attending]))
    form.querySelectorAll<HTMLInputElement>('input[name="attending"]').forEach((i) => {
      if (i.value === r.attending) i.checked = true
    })
    form.querySelectorAll<HTMLInputElement>('input[name="functions"][type="checkbox"]').forEach((i) => {
      if (coming.has(i.value)) i.checked = Boolean(coming.get(i.value))
    })
    form.querySelectorAll<HTMLInputElement>('input[data-fn]').forEach((i) => {
      const fn = i.dataset.fn ?? ''
      if (coming.has(fn)) i.checked = i.value === (coming.get(fn) ? 'coming' : 'no')
    })
    const count = form.querySelector<HTMLInputElement | HTMLSelectElement>('[name="guestCount"]')
    if (count && r.guestCount > 0) count.value = String(r.guestCount)
    const food = form.querySelector<HTMLSelectElement>('select[name="food"]')
    if (food && r.food && Array.from(food.options).some((o) => (o.value || o.text) === r.food))
      food.value = r.food
    const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')
    if (button) button.textContent = 'Update my reply'
  }
  form.dispatchEvent(new Event('change', { bubbles: true }))
}

if (linkToken) {
  const device = deviceId(
    () => localStorage,
    () => crypto.randomUUID?.() ?? `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`,
  )
  fetch('/_guest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eventId: runtime.eventId, token: linkToken, device }),
  })
    .then((res) => (res.ok ? (res.json() as Promise<GuestAnswer>) : null))
    .then((guest) => {
      if (!guest || typeof guest.name !== 'string') return
      guestToken = linkToken
      document
        .querySelectorAll<HTMLElement>('[data-lme-guest-name]')
        .forEach((el) => (el.textContent = guest.name))
      document.querySelectorAll<HTMLElement>('[data-lme-guest]').forEach((el) => (el.hidden = false))
      document.querySelectorAll<HTMLFormElement>('form[data-rsvp]').forEach((form) => fillReply(form, guest))
    })
    .catch(() => {})
}

// ---- share: the phone's share sheet when there is one, WhatsApp otherwise ----
document.querySelectorAll<HTMLAnchorElement>('[data-share]').forEach((a) => {
  if (!navigator.share) return
  a.addEventListener('click', (e) => {
    e.preventDefault()
    navigator.share({ title: document.title, url: runtime.pageUrl }).catch(() => {})
  })
})

export {}
