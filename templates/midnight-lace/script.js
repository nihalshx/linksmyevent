// Midnight Lace: the motion of the owner's kit page, with its own pieces, timings and easing: the envelope
// that parts along its flap over "You are cordially Invited", each card's lines fading up as the card
// comes on screen, the timeline's dividers drawing in, the dress-code dots popping in, the lace border
// fading in, "Thank You" writing on over a slow zoom, and the reply sheet. Nothing moves when the guest
// prefers reduced motion.
import { prefersReducedMotion } from '@linksmyevent/motion'

const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const canAnimate = typeof Element !== 'undefined' && 'animate' in Element.prototype
const canWatch = typeof IntersectionObserver !== 'undefined'
// Without these the page is simply shown, complete and still.
const reduce = prefersReducedMotion() || !canAnimate || !canWatch
const play = (el, frames, opts) =>
  el ? el.animate(frames, { fill: 'forwards', easing: 'cubic-bezier(.6,0,.2,1)', ...opts }) : null
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
// Scroll this page only. (Other ways to scroll would also move the website around the phone in "Try it live".)
const scrollToEl = (el) => el && scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: 'auto' })

root.classList.add('ml-js')
if (!reduce) root.classList.add('ml-move')

// ---------------------------------------------------------------- reveals
// Card content, timeline lines, dress-code dots, lace border, thank-you write-on: each once, when 35% of
// the card is on screen (for a card much taller than the screen: when it fills most of the screen).
const cover = $('#cover')
const showCover = () => $$('#cover, #cover .ml-rv').forEach((el) => el.classList.add('on'))
const arrive = (t) => {
  t.classList.add('on')
  const part = t.dataset.ml
  if (part === 'timeline') $('[data-ml="tl"]', t)?.classList.add('on')
  if (part === 'details') setTimeout(() => $('[data-ml="dots"]', t)?.classList.add('on'), 500)
  if (part === 'thanks') {
    play($('[data-ml="thx"]', t), [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }], {
      duration: 1800,
      delay: 300,
      easing: 'cubic-bezier(.45,.05,.3,1)',
    })
    play($('[data-ml="tyimg"]', t), [{ transform: 'scale(1)' }, { transform: 'scale(1.09)' }], {
      duration: 14000,
      easing: 'linear',
    })
  }
}
if (!reduce) {
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.intersectionRatio < 0.35 && e.intersectionRect.height < innerHeight * 0.7) return
        arrive(e.target)
        io.unobserve(e.target)
      }),
    { threshold: Array.from({ length: 36 }, (_, i) => i / 100) },
  )
  $$('.ml-rv, .ml-card').forEach((el) => {
    if (!el.closest('#cover')) io.observe(el)
  })
}

// ---------------------------------------------------------------- the reply sheet
const sheet = $('[data-ml="sheet"]')
const scrim = $('[data-ml="scrim"]')
const opener = $('[data-ml="open"]')
let sheetOpen = false
const openSheet = () => {
  if (!sheet || sheetOpen) return
  sheetOpen = true
  sheet.classList.add('is-used', 'is-open')
  scrim?.classList.add('is-used', 'is-open')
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
  $('[data-ml="close"]', sheet)?.addEventListener('click', closeSheet)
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
  if (e.key === 'Escape') closeSheet()
})
// A reminder link that ends in #rsvp opens the sheet (after the envelope, when there is one).
function openFromLink() {
  if (location.hash !== '#rsvp' || !sheet) return
  scrollToEl($('#rsvp'))
  openSheet()
}
addEventListener('hashchange', openFromLink)

// ---------------------------------------------------------------- the couple's song starts on the tap
const startSong = () => {
  const button = $('[data-lme-song]')
  const audio = $('[data-lme-song-audio]')
  if (button && audio && audio.paused) button.click()
}

// ---------------------------------------------------------------- the opening
// The seal breathes until the tap. Then it presses in, the flap and its seal glide off to the right with a
// slight tilt while the rest is drawn away to the left, uncovering the words that lie underneath; after a
// moment to read them the envelope fades into the cover card. All numbers are the kit's.
const intro = $('#ml-intro')
if (intro && !reduce) {
  root.classList.add('ml-locked')
  // A guest who reloads starts at the top again: the opening always ends on the cover.
  history.scrollRestoration = 'manual'
  scrollTo(0, 0)
  const seal = $('[data-ml="seal"]', intro)
  const T = 'translate(-50%,-50%)'
  const breathe = play(
    seal,
    [{ transform: `${T} scale(1)` }, { transform: `${T} scale(1.04)` }, { transform: `${T} scale(1)` }],
    { duration: 2400, iterations: Infinity, easing: 'ease-in-out', fill: 'none' },
  )
  const finish = () => {
    intro.classList.add('is-gone')
    root.classList.remove('ml-locked')
    openFromLink()
  }
  let opened = false
  const open = async () => {
    if (opened) return
    opened = true
    // The page may be painted now: it stays covered by the envelope until the fade.
    intro.classList.add('is-opening')
    startSong()
    breathe?.cancel()
    play($('[data-ml="hint"]', intro), [{ opacity: 1 }, { opacity: 0 }], { duration: 300 })
    // 1. the seal presses in
    play(
      seal,
      [{ transform: `${T} scale(1)` }, { transform: `${T} scale(.9)` }, { transform: `${T} scale(1)` }],
      { duration: 420, easing: 'ease-out', fill: 'none' },
    )
    await wait(420)
    // 2. the envelope parts along the flap's edge
    play(
      $('[data-ml="glint"]', intro),
      [
        { opacity: 0, backgroundPosition: '130% 0' },
        { opacity: 1, offset: 0.3 },
        { opacity: 0, backgroundPosition: '-30% 0' },
      ],
      { duration: 1300, easing: 'ease-out' },
    )
    const stage = $('[data-ml="stage"]', intro)
    if (stage) stage.style.perspective = '1400px'
    play(
      $('[data-ml="flapg"]', intro),
      [
        { transform: 'translateX(0) rotateY(0deg)' },
        { transform: 'translateX(14%) rotateY(-9deg)', offset: 0.28 },
        { transform: 'translateX(84%) rotateY(-3deg)', offset: 0.72 },
        { transform: 'translateX(104%) rotateY(0deg)' },
      ],
      { duration: 2300, easing: 'cubic-bezier(.4,0,.15,1)' },
    )
    play(seal, [{ rotate: '0deg' }, { rotate: '5deg', offset: 0.35 }, { rotate: '12deg' }], {
      duration: 2300,
      easing: 'cubic-bezier(.4,0,.15,1)',
    })
    play($('[data-ml="env"]', intro), [{ transform: 'translateX(0)' }, { transform: 'translateX(-104%)' }], {
      duration: 2000,
      delay: 90,
      easing: 'cubic-bezier(.45,0,.2,1)',
    })
    // 3. a moment to read "You are cordially Invited"
    await wait(3500)
    // 4. cross-fade into the cover card
    showCover()
    play(intro, [{ opacity: 1 }, { opacity: 0 }], { duration: 1100, easing: 'ease-in-out' })
    await wait(1100)
    finish()
  }
  $('button', intro)?.addEventListener('click', open)
} else {
  intro?.classList.add('is-gone')
  if (cover) showCover()
  openFromLink()
}
