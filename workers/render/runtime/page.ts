/**
 * Linksmyevent's script on every event page (/_lme/page.js). Templates never load anything else
 * except their own script.js. Everything here is an enhancement: the page works without it.
 */

import { initBadge } from './badge'
import { clockParts } from './clock'
import { easyKey, nextEasy } from './easy'
import { downloadName, photoIndexForSrc } from './photos'
import { scratchedShare } from './scratch'
import { replyBlocked } from './reply-mode'
import { rsvpAnswers, type FunctionChoice } from './rsvp-answers'
import { lookAnimAttrs } from './look'
import { songLabel } from './song'
import { openThanks } from './thanks'

interface Runtime {
  eventId: string
  rsvpUrl: string
  turnstileSiteKey: string | null
  pageUrl: string
  preview: boolean
  /** The website's "Try it live" sample: nothing is sent or reported. */
  demo?: boolean
  /** The couple turned on easy mode: show the "Bigger text" button. */
  easyButton?: boolean
  album?: Album
}

interface Album {
  allowDownload: boolean
  watermark: boolean
  /** "Anu & Rahul · 14 Feb 2027", drawn on photos when `watermark`. */
  line: string
  photos: { id: string; src: string; alt: string; w: number; h: number }[]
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

// ---- the website's design pages: a tap on the phone there opens the sample's invitation ----
// The sample is boxed in as a stranger to the website, so the website asks for it (apps/site try-live.ts).
if (runtime.demo && window.parent !== window)
  addEventListener('message', (ev) => {
    if (ev.source === window.parent && ev.data === 'lme:open')
      document.querySelector<HTMLElement>('[data-part="envelope"] button')?.click()
  })

// ---- opening animation, then the template's data-anim presets ----
// Loaded after this script runs, so the error reporter and countdowns never wait on it. The cover
// over the page lifts once the animation has started, or at once if the animation can't load.
const intro = document.body.dataset.intro
import('@linksmyevent/motion')
  .then(({ animate, prefersReducedMotion, scan }) => {
    if (intro && !prefersReducedMotion()) animate(document.body, intro)
    document.body.classList.add('lme-ready')
    // The design's look animations (Part 8) become data-anim attributes before the presets run.
    for (const a of lookAnimAttrs(document.getElementById('lme-look-anim')?.textContent ?? ''))
      document.querySelectorAll<HTMLElement>(`[data-part="${a.part}"]`).forEach((el) => {
        el.dataset.anim = a.anim
        el.dataset.animDelay = a.delay
        el.dataset.animStrength = a.strength
      })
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

/**
 * The person check (Turnstile) for a form: it loads only once a guest starts filling the form in. Without an
 * error-callback, every failed check throws an uncaught error. Turnstile retries by itself: stay quiet for two
 * failures, then tell the guest once (same rule as @linksmyevent/ui).
 */
function personCheck(form: HTMLFormElement, say: (text: string, error?: boolean) => void) {
  const box = form.querySelector<HTMLElement>('[data-turnstile]')
  const check = { token: '', start, reset, wait }
  let widget: string | undefined
  // Sends waiting for a token (a guest who pressed the button before the check finished).
  let waiting: ((token: string) => void)[] = []
  const hand = (token: string) => {
    const w = waiting
    waiting = []
    w.forEach((done) => done(token))
  }
  /** The token as soon as the check has one, or '' if it takes longer than `ms`. */
  function wait(ms: number): Promise<string> {
    if (check.token) return Promise.resolve(check.token)
    start()
    return new Promise((resolve) => {
      waiting.push(resolve)
      setTimeout(() => {
        waiting = waiting.filter((w) => w !== resolve)
        resolve(check.token)
      }, ms)
    })
  }
  function start() {
    if (!runtime.turnstileSiteKey || !box || widget !== undefined || runtime.preview || runtime.demo) return
    let failures = 0
    loadTurnstile()
      .then(() => {
        widget = window.turnstile?.render(box, {
          sitekey: runtime.turnstileSiteKey!,
          callback: (t) => {
            check.token = t
            failures = 0
            hand(t)
          },
          'expired-callback': () => (check.token = ''),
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
  function reset() {
    if (widget === undefined) return
    window.turnstile?.reset(widget)
    check.token = ''
  }
  form.addEventListener('focusin', start, { once: true })
  return check
}

/** Writes a form's status line ("Sending…", the answer, or what to fix). */
function sayer(status: HTMLElement | null) {
  return (text: string, error = false) => {
    if (!status) return
    status.textContent = text
    status.dataset.state = error ? 'error' : 'ok'
  }
}

const CHECKING = 'One moment: we’re checking you’re not a robot…'
const NEEDS_CHECK = 'We couldn’t finish the check. Please press the button again.'

/** Waits (up to 20 seconds) for the person check, so a quick guest doesn't have to press twice. */
async function checked(
  check: ReturnType<typeof personCheck>,
  button: HTMLButtonElement | null,
  say: (text: string, error?: boolean) => void,
): Promise<boolean> {
  if (!runtime.turnstileSiteKey || check.token) return true
  if (button) button.disabled = true
  say(CHECKING)
  const token = await check.wait(20_000)
  if (button) button.disabled = false
  if (!token) say(NEEDS_CHECK, true)
  return Boolean(token)
}

document.querySelectorAll<HTMLFormElement>('form[data-rsvp]').forEach((form) => {
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')
  const say = sayer(form.querySelector<HTMLElement>('[data-rsvp-status]'))
  const check = personCheck(form, say)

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

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const data = new FormData(form)
    const name = String(data.get('name') ?? '').trim()
    const blocked = replyBlocked(runtime)
    if (blocked) {
      say(blocked)
      return openThanks(name, 'yes', true)
    }
    if (!name) {
      form.querySelector<HTMLInputElement>('input[name="name"]')?.focus()
      return say('Please add your name.', true)
    }
    const choices = perFunction()
    const answers = choices.length ? rsvpAnswers(choices) : null
    if (answers && answers.missing.length) {
      form.querySelector<HTMLInputElement>(`input[data-fn="${answers.missing[0]}"]`)?.focus()
      return say('Please answer for each function.', true)
    }
    if (!(await checked(check, button, say))) return
    const body = {
      eventId: runtime.eventId,
      name,
      phone: String(data.get('phone') ?? '').trim() || undefined,
      attending: answers ? answers.attending : String(data.get('attending') ?? 'yes'),
      functions: answers ? answers.functions : data.getAll('functions').map(String),
      guestCount: Number(data.get('guestCount') ?? 1),
      food: data.get('food') ? String(data.get('food')) : undefined,
      message: String(data.get('message') ?? '').trim() || undefined,
      turnstileToken: check.token || undefined,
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
        openThanks(name, body.attending === 'no' ? 'no' : 'yes')
      } else {
        say(json.error?.message ?? 'Something went wrong. Please try again.', true)
      }
    } catch {
      say('No internet connection. Please try again when you’re back online.', true)
    } finally {
      if (button) button.disabled = false
      check.reset()
    }
  })
})

// ---- "Leave a wish" (build roadmap Part 8): JSON to /_wish, with the person check ----
document.querySelectorAll<HTMLFormElement>('form[data-wish]').forEach((form) => {
  form.hidden = false
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')
  const say = sayer(form.querySelector<HTMLElement>('[data-wish-status]'))
  const check = personCheck(form, say)
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const data = new FormData(form)
    const name = String(data.get('name') ?? '').trim()
    const blocked = replyBlocked(runtime, 'Wishes')
    if (blocked) {
      say(blocked)
      return openThanks(name, 'wish', true)
    }
    const message = String(data.get('message') ?? '').trim()
    if (!name) {
      form.querySelector<HTMLInputElement>('input[name="name"]')?.focus()
      return say('Please add your name.', true)
    }
    if (!message) {
      form.querySelector<HTMLTextAreaElement>('textarea[name="message"]')?.focus()
      return say('Please write your wish.', true)
    }
    if (!(await checked(check, button, say))) return
    if (button) button.disabled = true
    say('Sending…')
    try {
      const res = await fetch(form.getAttribute('action') || '/_wish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: runtime.eventId,
          name,
          message,
          turnstileToken: check.token || undefined,
        }),
      })
      const json = (await res.json().catch(() => ({}))) as { message?: string; error?: { message?: string } }
      if (res.ok) {
        say(json.message ?? 'Thank you! Your wish is sent.')
        form.querySelector<HTMLTextAreaElement>('textarea[name="message"]')!.value = ''
        openThanks(name, 'wish')
      } else say(json.error?.message ?? 'Something went wrong. Please try again.', true)
    } catch {
      say('No internet connection. Please try again when you’re back online.', true)
    } finally {
      if (button) button.disabled = false
      check.reset()
    }
  })
})

// ---- "Play our song": only on a tap; the audio loads nothing before (preload="none") ----
const songButton = document.querySelector<HTMLButtonElement>('[data-lme-song]')
const songAudio = document.querySelector<HTMLAudioElement>('[data-lme-song-audio]')
if (songButton && songAudio) {
  const label = songButton.querySelector<HTMLElement>('[data-lme-song-label]')
  const show = (playing: boolean) => {
    songButton.setAttribute('aria-pressed', String(playing))
    if (label) label.textContent = songLabel(playing)
  }
  songButton.hidden = false
  songButton.addEventListener('click', () => {
    if (songAudio.paused) void songAudio.play().catch(() => show(false))
    else songAudio.pause()
  })
  songAudio.addEventListener('play', () => show(true))
  songAudio.addEventListener('pause', () => show(false))
  songAudio.addEventListener('ended', () => show(false))
}

// ---- "Bigger text": the couple shows the button, each guest decides (plan 2026-12-02-page-features) ----
if (runtime.easyButton) {
  const root = document.documentElement
  const key = easyKey(runtime.eventId)
  let on = false
  try {
    on = localStorage.getItem(key) === '1'
  } catch {
    // storage blocked: the button still works for this visit
  }
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'lme-easy'
  button.innerHTML = '<b aria-hidden="true">Aa</b> Bigger text'
  const apply = () => {
    if (on) root.dataset.easy = 'true'
    else delete root.dataset.easy
    button.setAttribute('aria-pressed', String(on))
  }
  button.addEventListener('click', () => {
    on = nextEasy(on)
    try {
      localStorage.setItem(key, on ? '1' : '0')
    } catch {
      // kept for this visit only
    }
    apply()
  })
  apply()
  document.body.append(button)
}

initBadge()

// ---- photo viewer: tap a photo to see it large, with Back, Next and (if allowed) Download ----
function barButton(label: string) {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = label
  return b
}

/** Saves the photo as a JPEG, with the couple's names in the corner when they asked for it. */
async function savePhoto(album: Album, index: number) {
  const photo = album.photos[index]
  if (!photo) return
  try {
    const bitmap = await createImageBitmap(await (await fetch(photo.src)).blob())
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const g = canvas.getContext('2d')
    if (!g) return
    g.drawImage(bitmap, 0, 0)
    if (album.watermark && album.line) {
      const size = Math.max(14, Math.round(canvas.width / 40))
      g.font = `500 ${size}px system-ui, sans-serif`
      g.textAlign = 'right'
      g.textBaseline = 'bottom'
      g.fillStyle = 'rgba(0,0,0,0.45)'
      g.fillText(album.line, canvas.width - size + 1, canvas.height - size + 1)
      g.fillStyle = '#ffffff'
      g.fillText(album.line, canvas.width - size, canvas.height - size)
    }
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('photo_save_failed'))), 'image/jpeg', 0.9),
    )
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = downloadName(album.line, index)
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  } catch (error) {
    report(error, '/_lme/page.js')
  }
}

function openViewer(album: Album, start: number) {
  let index = start
  const total = album.photos.length
  const dialog = document.createElement('dialog')
  dialog.className = 'lme-viewer'
  dialog.setAttribute('aria-label', 'Photos')
  const figure = document.createElement('figure')
  const img = document.createElement('img')
  figure.append(img)
  if (album.watermark && album.line) {
    const line = document.createElement('span')
    line.className = 'lme-line'
    line.textContent = album.line
    figure.append(line)
  }
  const bar = document.createElement('div')
  bar.className = 'lme-bar'
  const back = barButton('Back')
  const count = document.createElement('span')
  count.className = 'lme-count'
  count.setAttribute('aria-live', 'polite')
  const next = barButton('Next')
  const close = barButton('Close')
  const save = album.allowDownload ? barButton('Download') : null
  bar.append(back, count, next, ...(save ? [save] : []), close)
  dialog.append(figure, bar)
  const show = () => {
    const photo = album.photos[index]!
    img.src = photo.src
    img.alt = photo.alt
    img.width = photo.w
    img.height = photo.h
    count.textContent = `${index + 1} of ${total}`
    back.disabled = next.disabled = total < 2
  }
  back.addEventListener('click', () => {
    index = (index - 1 + total) % total
    show()
  })
  next.addEventListener('click', () => {
    index = (index + 1) % total
    show()
  })
  save?.addEventListener('click', () => void savePhoto(album, index))
  close.addEventListener('click', () => dialog.close())
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') back.click()
    if (e.key === 'ArrowRight') next.click()
  })
  dialog.addEventListener('close', () => dialog.remove())
  document.body.append(dialog)
  show()
  dialog.showModal()
}

const album = runtime.album
if (album?.photos.length) {
  document.getElementById('album')?.addEventListener('click', (e) => {
    const img = (e.target as Element | null)?.closest('img')
    if (!img) return
    const index = photoIndexForSrc(album.photos, img.currentSrc || img.src)
    if (index < 0) return
    e.preventDefault()
    openViewer(album, index)
  })
}

// ---- save-the-date: scratch the card to see the date (the date is in the page; this only covers it) ----
const card = document.querySelector<HTMLElement>('[data-lme-scratch]')
const again = document.querySelector<HTMLButtonElement>('[data-lme-cover]')
if (card && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#c2410c'
  const ink = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#ffffff'
  const g = canvas.getContext('2d')
  let scratching = false
  const cover = () => {
    if (!g) return
    const box = card.getBoundingClientRect()
    canvas.width = Math.max(1, Math.round(box.width))
    canvas.height = Math.max(1, Math.round(box.height))
    g.globalCompositeOperation = 'source-over'
    g.fillStyle = accent
    g.fillRect(0, 0, canvas.width, canvas.height)
    g.fillStyle = ink
    g.font = '600 17px system-ui, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('Scratch to see the date', canvas.width / 2, canvas.height / 2)
    canvas.hidden = false
    canvas.style.opacity = '1'
    if (again) again.hidden = true
    card.append(canvas)
  }
  const scratch = (e: PointerEvent) => {
    if (!scratching || !g) return
    const box = canvas.getBoundingClientRect()
    g.globalCompositeOperation = 'destination-out'
    g.beginPath()
    g.arc(e.clientX - box.left, e.clientY - box.top, 22, 0, Math.PI * 2)
    g.fill()
  }
  canvas.addEventListener('pointerdown', (e) => {
    scratching = true
    canvas.setPointerCapture(e.pointerId)
    scratch(e)
  })
  canvas.addEventListener('pointermove', scratch)
  canvas.addEventListener('pointerup', () => {
    scratching = false
    if (!g) return
    if (scratchedShare(g.getImageData(0, 0, canvas.width, canvas.height).data) > 0.45) {
      canvas.remove()
      if (again) again.hidden = false
    }
  })
  // A keyboard or screen reader can't scratch: the date is in the page, and Enter clears the card.
  canvas.tabIndex = 0
  canvas.setAttribute('role', 'button')
  canvas.setAttribute('aria-label', 'Show the date')
  canvas.removeAttribute('aria-hidden')
  canvas.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    canvas.remove()
    if (again) again.hidden = false
  })
  again?.addEventListener('click', cover)
  cover()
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
