// Rosé Swan: the moments the motion presets don't cover, taken from the approved preview: the envelope,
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
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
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
// A reminder link that ends in #rsvp opens the sheet (after the envelope, when there is one).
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

// ---------------------------------------------------------------- the envelope
const intro = $('#rs-intro')
if (intro && !reduce) {
  root.classList.add('rs-locked')
  hideCover()
  // The gold glow shows only after the tap, so it loads after the page, never ahead of the envelope.
  const goldImg = $('.rs-gold', intro)
  const loadGold = () => goldImg && !goldImg.src && goldImg.dataset.src && (goldImg.src = goldImg.dataset.src)
  if (document.readyState === 'complete') loadGold()
  else addEventListener('load', loadGold, { once: true })
  let opened = false
  const finish = () => {
    intro.classList.add('is-gone')
    root.classList.remove('rs-locked')
    placeRose()
    openFromLink()
  }
  const open = async () => {
    if (opened) return
    opened = true
    intro.classList.add('is-opening')
    loadGold()
    startSong()
    const stage = $('.rs-stage', intro)
    const seal = $('.rs-seal', intro)
    const gold = $('.rs-gold', intro)
    const card = $('.rs-card', intro)
    const flap = $('.rs-flap', intro)
    const T = 'translate(-50%,-50%)'
    // 1. tap: the seal presses in
    play($('.rs-hint', intro), [{ opacity: 1 }, { opacity: 0 }], { duration: 300 })
    play(
      seal,
      [{ transform: `${T} scale(1)` }, { transform: `${T} scale(.9)` }, { transform: `${T} scale(1)` }],
      {
        duration: 450,
        easing: 'ease-out',
        fill: 'none',
      },
    )
    await wait(400)
    // 2. the embossed roses glow gold, then fade
    play(gold, [{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease-out' })
    await wait(1300)
    play(gold, [{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: 'ease-in' })
    // 3. the envelope eases back to make room for the flap
    play(stage, [{ transform: T }, { transform: `${T} translateY(15%) scale(.72)` }], { duration: 1000 })
    await wait(900)
    // 4. the flap swings open on its hinge, seal and all
    play(flap, [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-180deg)' }], {
      duration: 1200,
      easing: 'cubic-bezier(.5,0,.25,1)',
    })
    await wait(1200)
    if (flap) flap.style.zIndex = '2'
    // 5. the invitation card slides up out of the envelope
    play(card, [{ transform: 'translateY(0)' }, { transform: 'translateY(-62%)' }], {
      duration: 1200,
      easing: 'cubic-bezier(.5,0,.2,1)',
    })
    await wait(1300)
    // 6. the card grows to fill the screen and becomes the cover
    scrollToEl($('#cover'))
    if (card) card.style.zIndex = '7'
    play(
      card,
      [
        { transform: 'translateY(-62%) scale(1)', opacity: 1 },
        { transform: 'translateY(-30%) scale(1.9)', opacity: 0 },
      ],
      { duration: 1100, easing: 'cubic-bezier(.6,0,.3,1)' },
    )
    play(intro, [{ opacity: 1 }, { opacity: 0 }], { duration: 1000, delay: 150 })
    setTimeout(riseCover, 450)
    await wait(1200)
    finish()
  }
  intro.addEventListener('click', open)
  addEventListener('keydown', (e) => {
    if (!opened && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      open()
    }
  })
} else {
  intro?.classList.add('is-gone')
  if (!intro) {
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
