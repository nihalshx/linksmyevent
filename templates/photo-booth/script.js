// Photo Booth: every motion of the owner's kit page, with its timings. The opening is code, not a film: the
// heart breathes; a press drops it away, the plate flashes blush and steps back, the names arrive and the photo
// strip prints out of the slot in four steps; "Open invitation" lets 13 rose petals fall while the booth fades
// into the page. Then the collage lands piece by piece, lines rise as they come on screen, the reply card pops
// out of its envelope, the disc spins while the couple's song plays, and "Go back" returns to the booth.
// Nothing moves when the guest prefers reduced motion: there is no opening and the page simply shows.
import { prefersReducedMotion } from '@linksmyevent/motion'

const reduce = prefersReducedMotion()
const root = document.documentElement
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s))
const EASE = 'cubic-bezier(.6,0,.2,1)'
const canAnimate = typeof Element !== 'undefined' && 'animate' in Element.prototype
const canWatch = typeof IntersectionObserver !== 'undefined'
const moving = !reduce && canAnimate && canWatch
const play = (el, frames, opts) =>
  el && canAnimate ? el.animate(frames, { fill: 'forwards', easing: EASE, ...opts }) : null
const stop = (el) => el?.getAnimations?.().forEach((a) => a.cancel())
const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms))
const rnd = (a, b) => a + Math.random() * (b - a)
// Scroll this page only. (Scrolling an element into view would also move the website around the phone
// in "Try it live".)
const scrollToEl = (el) => el && scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: 'auto' })
const page = $('main.page')
// The design's own pictures (the rose petals are made on the fly).
const assets = page?.dataset.pbAssets ?? ''
// A layer over the screen, added to the end of the page.
const overlay = (name) => {
  const box = document.createElement('div')
  box.className = name
  box.setAttribute('aria-hidden', 'true')
  document.body.appendChild(box)
  return box
}

root.classList.add('pb-js')
if (moving) root.classList.add('pb-move')

// ---------------------------------------------------------------- the collage lands piece by piece
const land = (el, from, dur = 800) => {
  if (!el) return null
  el.style.opacity = '1'
  const base = getComputedStyle(el).transform
  const t = base === 'none' ? '' : base
  return play(
    el,
    [
      { opacity: 0, transform: `${from} ${t}` },
      { opacity: 1, transform: t || 'none' },
    ],
    { duration: dur, easing: 'cubic-bezier(.2,.7,.2,1)' },
  )
}
const PIECES = [
  ['.pb-c-plate', 'scale(.92)', 900],
  ['.pb-c-calla', 'translate(8%,-12%)', 700],
  ['.pb-c-mimosa', 'translate(14%,0)', 700],
  ['.pb-c-strip', 'translateY(-12%)', 800],
  ['.pb-c-carn', 'translate(-10%,-6%) scale(.95)', 800],
  ['.pb-c-s1', 'translateX(-20%)', 600],
  ['.pb-c-s3', 'scale(.6)', 500],
  ['.pb-c-s2', 'translateX(16%)', 600],
  ['.pb-c-heart', 'translateY(18%) scale(.9)', 800],
  ['.pb-c-disc', 'scale(.6) rotate(-60deg)', 900],
]
async function buildCollage() {
  if (!moving) return
  for (const [s, from, dur] of PIECES) {
    land($(s), from, dur)
    await wait(240)
  }
}

// ---------------------------------------------------------------- lines rise into place as they come on screen
// Four tenths on screen, as in the kit; a block taller than the screen counts by the screen.
const io = moving
  ? new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          if (e.intersectionRatio < 0.4 && e.intersectionRect.height < innerHeight * 0.4) continue
          const el = e.target
          io.unobserve(el)
          el.style.opacity = '1'
          play(
            el,
            [
              { opacity: 0, transform: 'translateY(14px)', filter: 'blur(4px)' },
              { opacity: 1, transform: 'none', filter: 'blur(0)' },
            ],
            { duration: 1100, easing: 'ease-out' },
          )
        }
      },
      { threshold: [0, 0.1, 0.2, 0.3, 0.4] },
    )
  : null
const watchReveals = () => {
  if (!io) return
  for (const el of $$('.pb-rv')) {
    el.style.opacity = ''
    io.observe(el)
  }
}

// ---------------------------------------------------------------- the couple's song: the disc is its button
// The page's own "Play our song" button does the playing; the disc presses it and spins while the song plays.
const disc = $('[data-pb="disc"]')
const discButton = $('[data-pb="disc-btn"]')
const songButton = $('[data-lme-song]')
const song = $('[data-lme-song-audio]')
let spin = null
function setPlaying(on) {
  if (!disc) return
  disc.classList.toggle('playing', on)
  discButton?.setAttribute('aria-label', on ? 'Pause our song' : 'Play our song')
  if (on && !reduce) {
    if (spin) spin.forEach((a) => a?.play())
    else
      spin = [$('img', disc), $('.pb-ini', disc)].map((el) =>
        play(el, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], {
          duration: 6000,
          iterations: Infinity,
          easing: 'linear',
          fill: 'none',
        }),
      )
  }
  if (!on && spin) spin.forEach((a) => a?.pause())
}
const pauseSong = () => {
  if (songButton && song && !song.paused) songButton.click()
}
if (disc && discButton && songButton && song) {
  disc.classList.add('has-song')
  discButton.hidden = false
  root.classList.add('pb-own-song')
  discButton.addEventListener('click', () => songButton.click())
  song.addEventListener('play', () => setPlaying(true))
  song.addEventListener('pause', () => setPlaying(false))
  song.addEventListener('ended', () => setPlaying(false))
}

// ---------------------------------------------------------------- RSVP: the card pops up out of the envelope
const env = $('[data-pb="env"]')
const ecard = $('[data-pb="ecard"]')
const sheet = $('[data-pb="sheet"]')
const formCard = $('[data-pb="card"]')
const form = sheet ? $('form[data-rsvp]', sheet) : null
const replyButton = $('[data-pb="reply"]')
const doneLine = $('[data-pb="done"]')
const thanks = $('[data-pb="thanks"]')
let cardY = 0
let bob = null
let sheetOpen = false
let opener = null
function moveCard(to, dur, ease) {
  if (!ecard) return
  stop(ecard)
  const from = cardY
  cardY = to
  if (reduce || !canAnimate) {
    ecard.style.transform = `translateY(${to}%)`
    return
  }
  play(ecard, [{ transform: `translateY(${from}%)` }, { transform: `translateY(${to}%)` }], {
    duration: dur,
    easing: ease || 'cubic-bezier(.3,1.5,.5,1)',
  })
}
// ...then it bobs a little every 3.6 s while it waits.
function idleBob() {
  if (reduce || bob) return
  bob = setInterval(() => {
    if (sheetOpen) return
    play(
      ecard,
      [
        { transform: `translateY(${cardY}%)` },
        { transform: `translateY(${cardY - 2.4}%)` },
        { transform: `translateY(${cardY}%)` },
      ],
      { duration: 1100, easing: 'ease-in-out' },
    )
  }, 3600)
}
let cardWatched = false
function watchCard() {
  if (cardWatched || !env || !ecard) return
  cardWatched = true
  const rise = () =>
    setTimeout(() => {
      moveCard(-13, 1100)
      setTimeout(idleBob, 1400)
    }, 450)
  if (!canWatch) return rise()
  const rio = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return
      rio.disconnect()
      rise()
    },
    { threshold: 0.6 },
  )
  rio.observe(env)
}
async function openRsvp(e) {
  if (!sheet || sheetOpen) return
  sheetOpen = true
  opener = e?.currentTarget ?? null
  moveCard(-30, 650, 'cubic-bezier(.3,1.4,.5,1)')
  await wait(520)
  formCard?.classList.remove('done')
  sheet.classList.add('on')
  sheet.scrollTop = 0
  if (!reduce)
    play(
      formCard,
      [
        { opacity: 0, transform: 'translateY(40px) scale(.96)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 550, easing: 'cubic-bezier(.2,.8,.2,1)' },
    )
  formCard?.focus({ preventScroll: true })
}
function closeRsvp() {
  if (!sheet || !sheetOpen) return
  sheetOpen = false
  sheet.classList.remove('on')
  moveCard(-13, 800, 'cubic-bezier(.5,0,.3,1)')
  opener?.focus?.({ preventScroll: true })
}
if (sheet && formCard) {
  sheet.setAttribute('role', 'dialog')
  sheet.setAttribute('aria-modal', 'true')
  formCard.tabIndex = -1
  env?.addEventListener('click', openRsvp)
  replyButton?.addEventListener('click', openRsvp)
  $('[data-pb="close"]', sheet)?.addEventListener('click', closeRsvp)
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) closeRsvp()
  })
  // Keep the keyboard inside the open form.
  sheet.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || !sheetOpen) return
    const stops = $$(
      'a[href],button:not([disabled]),input:not([disabled]),select,textarea,iframe',
      sheet,
    ).filter((el) => el.offsetParent !== null)
    if (!stops.length) return
    const first = stops[0]
    const last = stops[stops.length - 1]
    if (e.shiftKey && (document.activeElement === first || document.activeElement === formCard)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  })
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeRsvp()
  })
}
// After the reply is saved: thank the guest in the sheet, close it, and leave a line on the page.
if (form && formCard && typeof MutationObserver !== 'undefined') {
  new MutationObserver(() => {
    if (form.dataset.sent !== 'true') return
    delete form.dataset.sent
    const coming = form.dataset.coming !== 'no'
    const name = String(form.elements.name?.value ?? '').trim()
    const guests = form.elements.guestCount ? Number(form.elements.guestCount.value) : 0
    const count = coming && guests ? ` (${guests} ${guests === 1 ? 'guest' : 'guests'})` : ''
    if (thanks)
      thanks.textContent = coming
        ? 'Thank you! We can’t wait to celebrate with you.'
        : 'Thank you for letting us know. You will be missed.'
    if (doneLine)
      doneLine.textContent = coming
        ? `Thank you, ${name}. We’ll see you there${count}.`
        : `Thank you, ${name}. You will be missed.`
    if (replyButton) replyButton.textContent = 'Change reply'
    if (!sheetOpen) return
    formCard.classList.add('done')
    setTimeout(closeRsvp, 2400)
  }).observe(form, { attributes: true, attributeFilter: ['data-sent'] })
}
// A reminder link that ends in #rsvp opens the reply form (after the opening, when there is one).
function openFromLink() {
  if (location.hash !== '#rsvp' || !sheet) return
  scrollToEl($('#rsvp'))
  openRsvp()
}
addEventListener('hashchange', () => {
  if (!root.classList.contains('pb-locked')) openFromLink()
})

// ---------------------------------------------------------------- rose petals drift down the frame and fade away
// Each petal follows one continuous path, sampled 72 times with linear timing so it flows without stops: it
// sinks at an even pace while it sways on a slow sine wave, leaning into each sway and turning over softly.
function petalFall(n) {
  if (!moving) return
  const box = overlay('pb-petals')
  const W = box.offsetWidth
  const H = innerHeight
  let left = n
  for (let i = 0; i < n; i++) {
    const el = new Image()
    el.src = `${assets}petal${1 + (i % 10)}.webp`
    el.alt = ''
    const size = rnd(0.1, 0.16) * W
    el.style.width = `${size}px`
    box.appendChild(el)
    const x0 = ((i + rnd(0.15, 0.85)) / n) * W * 1.05 - W * 0.05
    const y0 = -size * 1.3
    const y1 = H + size * 0.3
    const sway = rnd(0.07, 0.12) * W
    const cycles = rnd(1.6, 2.6)
    const ph = rnd(0, Math.PI * 2)
    const drift = rnd(-0.08, 0.08) * W
    const r0 = rnd(0, 360)
    const tilt = rnd(18, 32)
    const turn = rnd(-50, 50)
    const flip = rnd(25, 45)
    const axis = `${rnd(0.2, 1).toFixed(2)},${rnd(0.2, 1).toFixed(2)},0`
    const N = 72
    const frames = []
    for (let k = 0; k <= N; k++) {
      const t = k / N
      const a = ph + t * cycles * Math.PI * 2
      frames.push({
        transform: `translate(${x0 + drift * t + Math.sin(a) * sway}px,${y0 + (y1 - y0) * t}px) rotate(${r0 + turn * t + Math.cos(a) * tilt}deg) rotate3d(${axis},${Math.sin(a + 0.6) * flip}deg)`,
        opacity: t < 0.08 ? t / 0.08 : t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1,
        offset: t,
      })
    }
    const gone = () => {
      el.remove()
      if (--left === 0) box.remove()
    }
    const timing = { duration: rnd(6000, 7600), delay: rnd(0, 1600), easing: 'linear', fill: 'both' }
    el.animate(frames, timing).finished.then(gone, gone)
  }
}

// ---------------------------------------------------------------- the opening: the photo booth
const booth = $('#pb-booth')
const backButton = $('[data-pb="back"]')
// What happens once the page is on show, with or without an opening before it.
const showPage = () => {
  watchReveals()
  watchCard()
  return buildCollage()
}

if (booth && moving) {
  const stage = $('[data-pb="stage"]', booth)
  const heart = $('[data-pb="heart"]', booth)
  const tint = $('[data-pb="tint"]', booth)
  const strip = $('[data-pb="strip"]', booth)
  const openB = $('[data-pb="open"]', booth)
  const header = $('[data-pb="top"]', booth)
  const HEART = 'translate(-50%,-50%) rotate(-9deg)'
  let idle = null
  let busy = false
  let opened = false

  root.classList.add('pb-locked')
  const breathe = () => {
    idle = play(
      heart,
      [
        { transform: `${HEART} scale(1)` },
        { transform: `${HEART} scale(1.035)` },
        { transform: `${HEART} scale(1)` },
      ],
      { duration: 2600, iterations: Infinity, easing: 'ease-in-out', fill: 'none' },
    )
  }
  breathe()
  play(stage, [{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease-out', fill: 'none' })

  // The strip prints out of the slot in small steps, like a real booth.
  const printStrip = async () => {
    const clip = strip.parentNode.offsetHeight
    const H = strip.offsetHeight
    // How much of the strip shows below the slot.
    const end = Math.min(H, clip * 0.8)
    const steps = 4
    const frames = [{ transform: 'translateY(-100%)' }]
    for (let i = 1; i <= steps; i++) {
      const y = -(H - (end * i) / steps)
      frames.push(
        { transform: `translateY(${y}px)`, offset: (i - 0.45) / steps },
        { transform: `translateY(${y}px)`, offset: i / steps },
      )
    }
    frames[frames.length - 1].offset = 1
    play(strip, frames, { duration: 3600, easing: 'ease-out' })
    await wait(3500)
  }
  const pressButton = async () => {
    if (busy || opened) return
    busy = true
    idle?.cancel()
    // The heart dips, then drops away to the lower right.
    play(
      heart,
      [
        { transform: `${HEART} scale(1)`, opacity: 1 },
        { transform: 'translate(-50%,-46%) rotate(-9deg) scale(.94)', opacity: 1, offset: 0.18 },
        { transform: 'translate(-30%,120%) rotate(18deg) scale(.9)', opacity: 0 },
      ],
      { duration: 1100, easing: 'cubic-bezier(.5,0,.75,.3)' },
    )
    heart.style.pointerEvents = 'none'
    heart.tabIndex = -1
    // The plate flashes blush and settles back to gold while it steps back to make room.
    play(
      tint,
      [{ opacity: 0 }, { opacity: 0.9, offset: 0.25 }, { opacity: 0.75, offset: 0.6 }, { opacity: 0 }],
      { duration: 2600, easing: 'ease-in-out' },
    )
    await wait(450)
    stage.classList.add('is-booth')
    await wait(500)
    header.style.opacity = '1'
    play(
      header,
      [
        { opacity: 0, transform: 'translateY(-8px)', filter: 'blur(5px)' },
        { opacity: 1, transform: 'none', filter: 'blur(0)' },
      ],
      { duration: 1300, easing: 'ease-out' },
    )
    await wait(900)
    await printStrip()
    openB.style.opacity = '1'
    openB.classList.add('on')
    play(
      openB,
      [
        { opacity: 0, transform: 'translate(-50%,8px)' },
        { opacity: 1, transform: 'translate(-50%,0)' },
      ],
      { duration: 900, easing: 'ease-out' },
    )
    play(openB, [{ opacity: 1 }, { opacity: 0.6 }, { opacity: 1 }], {
      duration: 2400,
      delay: 1200,
      iterations: Infinity,
      easing: 'ease-in-out',
      fill: 'none',
    })
    busy = false
  }
  heart.addEventListener('click', pressButton)
  $('[data-pb="press"]', booth)?.addEventListener('click', pressButton)
  stage.addEventListener('click', (e) => {
    if (!opened && !busy && !openB.classList.contains('on') && e.target === stage) pressButton()
  })

  // Open invitation: petals float in over the booth, then the booth fades out and the page fades in.
  openB.addEventListener('click', async () => {
    if (opened || busy) return
    busy = true
    stop(openB)
    play(
      openB,
      [
        { transform: 'translateX(-50%) scale(1)' },
        { transform: 'translateX(-50%) scale(.92)' },
        { transform: 'translateX(-50%) scale(1)' },
      ],
      { duration: 320, easing: 'ease-out', fill: 'none' },
    )
    petalFall(13)
    await wait(1500)
    const fade = play(stage, [{ opacity: 1 }, { opacity: 0 }], { duration: 1100, easing: 'ease-in-out' })
    await fade?.finished.catch(() => {})
    booth.classList.add('is-gone')
    stop(stage)
    root.classList.remove('pb-locked')
    scrollTo(0, 0)
    opened = true
    play(page, [{ opacity: 0 }, { opacity: 1 }], { duration: 1100, easing: 'ease-out', fill: 'none' })
    openFromLink()
    await showPage()
    busy = false
  })

  // Go back: crimson covers the screen, the booth returns with the plate flashing blush and the heart coming back.
  if (backButton) {
    backButton.hidden = false
    backButton.addEventListener('click', async () => {
      if (busy) return
      busy = true
      const flash = overlay('pb-flash')
      const red = document.createElement('div')
      red.className = 'pb-red'
      flash.appendChild(red)
      play(flash, [{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: 'ease-in' })
      play(red, [{ opacity: 0 }, { opacity: 1 }], { duration: 450 })
      await wait(460)
      pauseSong()
      closeRsvp()
      for (const el of $$('.pb-pc')) {
        stop(el)
        el.style.opacity = ''
      }
      io?.disconnect()
      for (const el of $$('.pb-rv')) {
        stop(el)
        el.style.opacity = ''
      }
      booth.classList.remove('is-gone')
      stage.classList.remove('is-booth')
      root.classList.add('pb-locked')
      scrollTo(0, 0)
      for (const el of [header, strip, openB, heart]) stop(el)
      header.style.opacity = '0'
      openB.style.opacity = '0'
      openB.classList.remove('on')
      heart.style.pointerEvents = ''
      heart.tabIndex = 0
      opened = false
      play(red, [{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' })
      play(tint, [{ opacity: 0.85 }, { opacity: 0 }], { duration: 1500, delay: 200, easing: 'ease-in-out' })
      play(
        heart,
        [
          { opacity: 0, transform: `${HEART} scale(1.15)` },
          { opacity: 1, transform: `${HEART} scale(1)` },
        ],
        { duration: 900, delay: 500, easing: 'ease-out', fill: 'none' },
      )
      await wait(1500)
      flash.remove()
      breathe()
      busy = false
    })
  }
} else {
  // No opening (the editor's preview, reduced motion, an old browser): the page simply shows.
  booth?.classList.add('is-gone')
  showPage()
  openFromLink()
}
