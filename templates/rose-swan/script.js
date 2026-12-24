// Rosé Swan: the moments the motion presets don't cover, taken from the approved preview: the opening film,
// the cover lines rising after it, the schedule rose, the gold leaves, the reply seal and its sheet.
// The swans (float), the vine (sway) and the section reveals (fade-on-scroll) are data-anim presets.
// Nothing moves when the guest prefers reduced motion.
import { prefersReducedMotion } from '@linksmyevent/motion'

const reduce = prefersReducedMotion()
const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const EASE = 'cubic-bezier(.6,0,.2,1)'
const canAnimate = typeof Element !== 'undefined' && 'animate' in Element.prototype
const play = (el, frames, opts) =>
  el && canAnimate ? el.animate(frames, { fill: 'forwards', easing: EASE, ...opts }) : null
// Scroll this page only. (scrollIntoView would also scroll the website around the phone in "Try it live".)
const scrollToEl = (el) => el && scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: 'auto' })

root.classList.add('rs-js')

// ---------------------------------------------------------------- cover lines rise in
const coverLines = $$('.rs-cover [data-words]')
const hideCover = () => {
  if (!reduce && canAnimate) for (const el of coverLines) el.style.opacity = '0'
}
const riseCover = () => {
  if (reduce || !canAnimate) return
  coverLines.forEach((el, i) =>
    play(
      el,
      [
        { opacity: 0, transform: 'translateY(18px)', filter: 'blur(3px)' },
        { opacity: 1, transform: 'none', filter: 'blur(0)' },
      ],
      { duration: 1200, delay: i * 260, easing: 'cubic-bezier(.2,.7,.2,1)' },
    ),
  )
}

// ---------------------------------------------------------------- the schedule rose
// The rose steps to the event nearest 58% of the screen, and that event's words darken.
let placeRose = () => {}
const tl = $('[data-rs="timeline"]')
if (tl) {
  const rose = $('.rs-trose', tl)
  const list = $('.rs-evs', tl)
  const rows = $$('.rs-ev', tl)
  const setRose = (k) => {
    const el = rows[k]
    if (!el || !rose || !list) return
    rose.style.top = `${el.offsetTop + el.offsetHeight / 2 + list.offsetTop}px`
    rows.forEach((r, i) => r.classList.toggle('now', i === k))
  }
  placeRose = () => {
    if (reduce) return setRose(0)
    const line = innerHeight * 0.58
    let k = 0
    rows.forEach((el, i) => {
      if (el.getBoundingClientRect().top + el.offsetHeight / 2 < line) k = i
    })
    setRose(k)
  }
  if (!reduce) addEventListener('scroll', placeRose, { passive: true })
  addEventListener('resize', placeRose)
  placeRose()
}

// ---------------------------------------------------------------- the reply seal and sheet
const sheet = $('[data-rs="sheet"]')
const scrim = $('[data-rs="scrim"]')
const rseal = $('[data-rs="rseal"]')
let sheetOpen = false
const openSheet = (byTap) => {
  if (!sheet || sheetOpen) return
  sheetOpen = true
  if (byTap && !reduce)
    play(rseal, [{ transform: 'scale(1)' }, { transform: 'scale(.9)' }, { transform: 'scale(1)' }], {
      duration: 380,
      easing: 'ease-out',
      fill: 'none',
    })
  sheet.classList.add('is-open')
  scrim?.classList.add('is-open')
  rseal?.setAttribute('aria-expanded', 'true')
  setTimeout(() => $('input[name="name"]', sheet)?.focus({ preventScroll: true }), reduce ? 0 : 450)
}
const closeSheet = () => {
  if (!sheet || !sheetOpen) return
  sheetOpen = false
  sheet.classList.remove('is-open')
  scrim?.classList.remove('is-open')
  rseal?.setAttribute('aria-expanded', 'false')
  rseal?.focus({ preventScroll: true })
}
if (sheet) {
  sheet.setAttribute('role', 'dialog')
  sheet.setAttribute('aria-modal', 'true')
  rseal?.addEventListener('click', () => openSheet(true))
  $('[data-rs="close"]', sheet)?.addEventListener('click', closeSheet)
  scrim?.addEventListener('click', closeSheet)
  // Keep the keyboard inside the open sheet.
  sheet.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || !sheetOpen) return
    const stops = $$(
      'a[href],button:not([disabled]),input:not([disabled]),select,textarea,iframe',
      sheet,
    ).filter((el) => el.offsetParent !== null)
    if (!stops.length) return
    const first = stops[0]
    const last = stops[stops.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  })
}
// A reminder link that ends in #rsvp opens the sheet (after the opening, when there is one).
function openFromLink() {
  if (location.hash !== '#rsvp' || !sheet) return
  scrollToEl($('#rsvp'))
  openSheet(false)
}
addEventListener('hashchange', openFromLink)

// ---------------------------------------------------------------- add to calendar: one list open at a time
const cals = $$('details.cal')
const closeCals = (keep) => {
  for (const d of cals) if (d !== keep && d.open) d.open = false
}
for (const d of cals) d.addEventListener('toggle', () => d.open && closeCals(d))
document.addEventListener('click', (e) => {
  closeCals(e.target instanceof Element ? e.target.closest('details.cal') : null)
})
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return
  closeCals()
  closeSheet()
})

// ---------------------------------------------------------------- the couple's song starts on the tap
const startSong = () => {
  const button = $('[data-lme-song]')
  const audio = $('[data-lme-song-audio]')
  if (button && audio && audio.paused) button.click()
}

// ---------------------------------------------------------------- the opening film
// One tap plays the film; the live names then arrive over its last picture. No film, or a stalled one:
// the still fades straight to the page. Reduced motion: no opening at all. Timings are the kit's.
const opening = $('#rs-opening')
if (opening && !reduce) {
  root.classList.add('rs-locked')
  hideCover()
  const film = $('video', opening)
  const still = $('.rs-still', opening)
  const mono = $('.rs-mono', opening)
  const tip = $('.rs-tip', opening)
  // The seconds of the film to play; the file itself is untouched.
  const [IN, OUT] = (film?.dataset.cut ?? '0 0').split(' ').map(Number)
  let started = false
  let revealed = false
  if (film && IN) {
    if (film.readyState) film.currentTime = IN
    else film.addEventListener('loadedmetadata', () => (film.currentTime = IN), { once: true })
  }
  const reveal = () => {
    if (revealed) return
    revealed = true
    root.classList.remove('rs-locked')
    scrollTo(0, 0)
    placeRose()
    riseCover()
  }
  // Keeps the initials on the wax, whatever the screen's shape (the film is 9:16 and covers the screen).
  const placeMono = () => {
    if (!mono) return
    const W = opening.clientWidth
    const H = opening.clientHeight
    const k = Math.max(W / 9, H / 16)
    const [x, y, size] = mono.dataset.at.split(' ').map(Number)
    mono.style.left = W / 2 + (x - 0.5) * 9 * k + 'px'
    mono.style.top = H / 2 + (y - 0.5) * 16 * k + 'px'
    mono.style.fontSize = size * 16 * k + 'px'
  }
  const endOpening = (ms) => {
    opening.style.pointerEvents = 'none'
    opening.classList.add('is-opening')
    reveal()
    const gone = () => {
      removeEventListener('resize', placeMono)
      if (film) {
        film.removeAttribute('src')
        film.load()
      }
      opening.classList.add('is-gone')
      openFromLink()
    }
    const fade = play(opening, [{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-in-out' })
    if (fade) fade.onfinish = gone
    else gone()
  }
  const startOpening = () => {
    if (started) return
    started = true
    startSong()
    if (tip) {
      tip.getAnimations?.().forEach((a) => a.cancel())
      tip.style.opacity = '0'
    }
    if (mono) mono.style.opacity = '0'
    let last = -1
    let moved = performance.now()
    let over = false
    const end = (ms) => {
      if (over) return
      over = true
      endOpening(ms)
    }
    if (!film) return end(700)
    film.addEventListener('error', () => end(700))
    const playing = film.play()
    if (playing?.catch) playing.catch(() => end(700))
    const watch = (now) => {
      if (over) return
      const t = film.currentTime
      if (t !== last) {
        last = t
        moved = now
      }
      if (t > IN + 0.02 && still) still.style.opacity = '0'
      if (film.ended || t >= OUT - 0.35) return end(900)
      // The network stalled: don't keep the guest waiting.
      if (now - moved > 4000) return end(700)
      requestAnimationFrame(watch)
    }
    requestAnimationFrame(watch)
  }
  placeMono()
  addEventListener('resize', placeMono)
  $('button', opening)?.addEventListener('click', startOpening)
  play(tip, [{ opacity: 1 }, { opacity: 0.5 }, { opacity: 1 }], {
    duration: 2600,
    iterations: Infinity,
    easing: 'ease-in-out',
    fill: 'none',
  })
} else {
  opening?.classList.add('is-gone')
  if (!opening) {
    hideCover()
    riseCover()
  }
  openFromLink()
}

// ---------------------------------------------------------------- small loops (only with motion)
if (!reduce) {
  // Six gold leaves drift and turn in Location, paused while it is off screen.
  const host = $('[data-rs="leaves"]')
  if (host) {
    const leaves = $$('.rs-leaf', host)
    const anims = leaves
      .map((el, i) => {
        el.hidden = false
        const a = play(
          el,
          [
            { transform: 'translate(0,0) rotate(0deg)' },
            { transform: `translate(${i % 2 ? -26 : 24}px,40px) rotate(${i % 2 ? -40 : 50}deg)` },
            { transform: `translate(${i % 2 ? 10 : -12}px,86px) rotate(${i % 2 ? 20 : -25}deg)` },
            { transform: 'translate(0,0) rotate(0deg)' },
          ],
          {
            duration: 9000 + i * 1300,
            iterations: Infinity,
            easing: 'ease-in-out',
            delay: -i * 1700,
            fill: 'none',
          },
        )
        a?.pause()
        return a
      })
      .filter(Boolean)
    if (anims.length && typeof IntersectionObserver !== 'undefined')
      new IntersectionObserver(([e]) =>
        anims.forEach((a) => (e.isIntersecting ? a.play() : a.pause())),
      ).observe(host.parentElement || host)
  }
  // "Scroll down" bobs; the reply seal breathes.
  play(
    $('[data-rs="chev"]'),
    [{ transform: 'translateY(0)' }, { transform: 'translateY(5px)' }, { transform: 'translateY(0)' }],
    {
      duration: 1800,
      iterations: Infinity,
      easing: 'ease-in-out',
      fill: 'none',
    },
  )
  play(rseal, [{ transform: 'scale(1)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }], {
    duration: 2600,
    iterations: Infinity,
    easing: 'ease-in-out',
    fill: 'none',
  })
}
