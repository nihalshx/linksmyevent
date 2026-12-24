// Peony: the motion of the owner's kit, with its own timings: the opening film, the photo and names arriving
// over its last picture, the bud that opens on the date, the blocks fading up, the letter settling, the ribbon
// lines, the dotted connectors, the swatches, the reply card rising out of its envelope, the reply sheet and
// the four petals drifting at the page edges. Nothing moves when the guest prefers reduced motion.
import { prefersReducedMotion } from '@linksmyevent/motion'

const reduce = prefersReducedMotion()
const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const EASE = 'cubic-bezier(.6,0,.2,1)'
const SOFT = 'cubic-bezier(.2,.7,.2,1)'
const canAnimate = typeof Element !== 'undefined' && 'animate' in Element.prototype
const play = (el, frames, opts) =>
  el && canAnimate ? el.animate(frames, { fill: 'forwards', easing: EASE, ...opts }) : null
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
// Scroll this page only. (scrollIntoView would also scroll the website around the phone in "Try it live".)
const scrollToEl = (el) => el && scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: 'auto' })

root.classList.add('pe-js')

// ---------------------------------------------------------------- words stay inside their picture
// The card, the letter and the plaques are pictures of a fixed shape. When a couple's words are longer than
// the kit's, the words shrink (never below 55%) until they fit. data-pe-fit is how far down they may reach.
const fitted = $$('[data-pe-fit]')
const fit = () => {
  for (const el of fitted) {
    const box = el.offsetParent
    if (!box) continue
    const limit = box.clientHeight * Number(el.dataset.peFit)
    let k = 1
    el.style.removeProperty('--pe-fit')
    while (k > 0.55 && el.offsetTop + el.offsetHeight > limit) {
      k -= 0.03
      el.style.setProperty('--pe-fit', k.toFixed(2))
    }
  }
}
fit()
document.fonts?.ready.then(fit)
addEventListener('load', fit)
let fitWidth = innerWidth
addEventListener('resize', () => {
  if (innerWidth === fitWidth) return
  fitWidth = innerWidth
  fit()
})

// ---------------------------------------------------------------- blocks come in as they are scrolled to
const letter = $('[data-pe="letter"]')
const blocks = $$('.pe-rv, [data-pe="link"], [data-pe="swatches"], [data-pe="env"]')
if (reduce || typeof IntersectionObserver === 'undefined') {
  for (const el of blocks) el.classList.add('on')
} else {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        e.target.classList.add('on')
        io.unobserve(e.target)
      }
    },
    { threshold: 0.22 },
  )
  for (const el of blocks) io.observe(el)
  // The letter settles from a small tilt.
  if (letter && canAnimate) {
    letter.style.opacity = '0'
    const lo = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        lo.disconnect()
        play(
          letter,
          [
            { opacity: 0, transform: 'translateY(40px) rotate(-4deg)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 1400, easing: SOFT },
        )
      },
      { threshold: letter.classList.contains('is-flow') ? 0.05 : 0.22 },
    )
    lo.observe(letter)
  }
}

// ---------------------------------------------------------------- four petals drift at the page edges
const drift = $('[data-pe="drift"]')
if (drift && !reduce && canAnimate) {
  const src = (drift.dataset.petals ?? '').split(' ')
  const petals = [
    [1, 34, -8, 18],
    [3, 28, 88, 42],
    [0, 40, 92, 66],
    [2, 26, -6, 84],
  ]
  petals.forEach(([file, w, x, y], i) => {
    if (!src[file]) return
    const im = new Image()
    im.src = src[file]
    im.alt = ''
    im.style.cssText = `width:${w}px;left:${x}%;top:${y}%`
    drift.append(im)
    play(
      im,
      [
        { transform: 'translate(0,0) rotate(0deg)' },
        { transform: `translate(${i % 2 ? -14 : 14}px,36px) rotate(${i % 2 ? -24 : 24}deg)` },
        { transform: 'translate(0,0) rotate(0deg)' },
      ],
      { duration: 9000 + i * 2300, iterations: Infinity, easing: 'ease-in-out', fill: 'none' },
    )
  })
}

// ---------------------------------------------------------------- the bud opens on the date
const bud = $('[data-pe="bud"]')
if (bud && !reduce && canAnimate) {
  const T = 'translate(-50%,-50%)'
  const pearl = $('[data-pe="pearl"]', bud)
  const dc = $('[data-pe="datecard"]', bud)
  const touch = $('[data-pe="touch"]', bud)
  let bloomed = false
  bud.classList.add('is-shut')
  const bloom = async () => {
    if (bloomed) return
    bloomed = true
    if (touch) touch.style.opacity = '0'
    const gone = play(
      pearl,
      [
        { transform: `${T} scale(1)`, opacity: 1 },
        { transform: `${T} scale(1.25)`, opacity: 1, offset: 0.3 },
        { transform: `${T} scale(.6)`, opacity: 0 },
      ],
      { duration: 700, easing: 'ease-in' },
    )
    if (gone)
      gone.onfinish = () => {
        dc?.setAttribute('tabindex', '-1')
        dc?.focus({ preventScroll: true })
        pearl.hidden = true
      }
    const E = 'cubic-bezier(.45,0,.2,1)'
    play(
      $('[data-pe="petal-l"]', bud),
      [
        { transform: 'none', opacity: 1 },
        { transform: 'translateX(-30%) rotate(-12deg)', opacity: 1, offset: 0.5 },
        { transform: 'translateX(-75%) rotate(-24deg) scale(.95)', opacity: 0 },
      ],
      { duration: 1500, delay: 200, easing: E },
    )
    play(
      $('[data-pe="petal-r"]', bud),
      [
        { transform: 'none', opacity: 1 },
        { transform: 'translateX(30%) rotate(12deg)', opacity: 1, offset: 0.5 },
        { transform: 'translateX(75%) rotate(24deg) scale(.95)', opacity: 0 },
      ],
      { duration: 1500, delay: 200, easing: E },
    )
    play(
      $('[data-pe="ruffle"]', bud),
      [
        { opacity: 0, transform: `${T} scale(.75) rotate(-6deg)` },
        { opacity: 1, transform: `${T} scale(1) rotate(0)` },
      ],
      { duration: 1500, delay: 450, easing: SOFT },
    )
    play(
      dc,
      [
        { opacity: 0, transform: 'translate(-50%,-38%) scale(.85)' },
        { opacity: 1, transform: `${T} scale(1)` },
      ],
      { duration: 1300, delay: 750, easing: SOFT },
    )
    $$('.pe-fly', bud).forEach((f, i) => {
      const [x, y, r] = (f.dataset.fly ?? '0,0,0').split(',').map(Number)
      play(
        f,
        [
          { opacity: 0, transform: `${T} scale(.6)` },
          {
            opacity: 0.95,
            transform: `translate(calc(-50% + ${x * 0.35}px),calc(-50% + ${y * 0.35}px)) scale(.9) rotate(${r / 2}deg)`,
            offset: 0.3,
          },
          {
            opacity: 0,
            transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) scale(1) rotate(${r}deg)`,
          },
        ],
        { duration: 2000, delay: 400 + i * 90, easing: 'ease-out' },
      )
    })
    await wait(1500)
    dc?.classList.add('on')
  }
  pearl?.addEventListener('click', bloom)
}

// ---------------------------------------------------------------- keep this date: closes on a tap outside or Escape
const adds = $$('details.pe-add')
document.addEventListener('click', (e) => {
  const keep = e.target instanceof Element ? e.target.closest('details.pe-add') : null
  for (const d of adds) if (d !== keep && d.open) d.open = false
})

// ---------------------------------------------------------------- the reply card and its sheet
const sheet = $('[data-pe="sheet"]')
const scrim = $('[data-pe="scrim"]')
const opener = $('[data-pe="open"]')
let sheetOpen = false
const openSheet = () => {
  if (!sheet || sheetOpen) return
  sheetOpen = true
  sheet.classList.add('is-open')
  scrim?.classList.add('is-open')
  opener?.setAttribute('aria-expanded', 'true')
  setTimeout(() => $('input[name="name"]', sheet)?.focus({ preventScroll: true }), reduce ? 0 : 500)
}
const closeSheet = () => {
  if (!sheet || !sheetOpen) return
  sheetOpen = false
  sheet.classList.remove('is-open')
  scrim?.classList.remove('is-open')
  opener?.setAttribute('aria-expanded', 'false')
  opener?.focus({ preventScroll: true })
}
if (sheet) {
  sheet.setAttribute('role', 'dialog')
  sheet.setAttribute('aria-modal', 'true')
  opener?.addEventListener('click', openSheet)
  $('[data-pe="close"]', sheet)?.addEventListener('click', closeSheet)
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
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return
  for (const d of adds) d.open = false
  closeSheet()
})
// A reminder link that ends in #rsvp opens the sheet (after the opening, when there is one).
function openFromLink() {
  if (location.hash !== '#rsvp' || !sheet) return
  scrollToEl($('#rsvp'))
  openSheet()
}
addEventListener('hashchange', openFromLink)

// ---------------------------------------------------------------- the photo and the names arrive
const coverText = $('[data-pe="cover-text"]')
const photo = $('[data-pe="photo"]')
const arrive = () => {
  coverText?.classList.add('on')
  photo?.classList.add('on')
  if (!reduce)
    play(
      photo,
      [
        { opacity: 0, transform: 'translate(-50%,-50%) scale(1.06)' },
        { opacity: 1, transform: 'translate(-50%,-50%)' },
      ],
      { duration: 1200, delay: 200, easing: 'ease-out', fill: 'backwards' },
    )
}

// ---------------------------------------------------------------- the couple's song starts on the tap
const startSong = () => {
  const button = $('[data-lme-song]')
  const audio = $('[data-lme-song-audio]')
  if (button && audio && audio.paused) button.click()
}

// ---------------------------------------------------------------- the opening film
// One tap plays the film; the live photo and names then arrive over its last picture. No film, or a stalled
// one: the still fades straight to the page. Reduced motion: no opening at all. Timings are the kit's.
const opening = $('#pe-opening')
if (opening && !reduce) {
  root.classList.add('pe-locked')
  const film = $('video', opening)
  const still = $('.pe-still', opening)
  const tip = $('.pe-tip', opening)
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
    root.classList.remove('pe-locked')
    scrollTo(0, 0)
    fit()
    arrive()
  }
  const endOpening = (ms) => {
    opening.style.pointerEvents = 'none'
    opening.classList.add('is-opening')
    reveal()
    const gone = () => {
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
  $('button', opening)?.addEventListener('click', startOpening)
  play(tip, [{ opacity: 1 }, { opacity: 0.5 }, { opacity: 1 }], {
    duration: 2600,
    iterations: Infinity,
    easing: 'ease-in-out',
    fill: 'none',
  })
} else {
  opening?.classList.add('is-gone')
  arrive()
  openFromLink()
}
