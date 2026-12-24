// Blue Florence: every motion of the owner's kit page, with its timings. The opening film, the hero
// arriving as the film fades, blocks fading up, the watercolour stroke wiping in, the wreath opening,
// the initials writing on, the moments photos sliding in, the marquee, the grid lines, the route and the pin.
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
// Scroll this page only. (Scrolling an element into view would also move the website around the phone
// in "Try it live".)
const scrollToEl = (el, smooth) =>
  el &&
  scrollTo({
    top: el.getBoundingClientRect().top + scrollY,
    behavior: smooth && !reduce ? 'smooth' : 'auto',
  })
const moving = !reduce && canAnimate && typeof IntersectionObserver !== 'undefined'

// ---------------------------------------------------------------- blocks arrive as they come on screen
if (moving) {
  root.classList.add('bf-js')
  // What waits out of sight until its block is a quarter on screen.
  for (const el of $$('.bf-stroke')) el.style.clipPath = 'inset(0 100% 0 0)'
  for (const el of $$('[data-bf="wreath"] img')) el.style.clipPath = 'circle(0% at 50% 50%)'
  for (const el of $$('.bf-wreath .bf-o, .bf-wreath .bf-j')) el.style.clipPath = 'inset(-40% 100% -40% -40%)'
  for (const el of $$('[data-bf="moments"] img, .bf-pin')) el.style.opacity = '0'
  for (const el of $$('.bf-route')) {
    el.style.strokeDasharray = '400'
    el.style.strokeDashoffset = '400'
  }
  const arrive = (t) => {
    t.classList.add('on')
    const kind = t.dataset.bf
    if (kind === 'names')
      play(
        $('.bf-stroke', t),
        [
          { clipPath: 'inset(0 100% 0 0)', transform: 'translateX(-50%) rotate(-4deg)' },
          { clipPath: 'inset(0 0% 0 0)', transform: 'translateX(-50%) rotate(0deg)' },
        ],
        { duration: 1400, easing: 'cubic-bezier(.3,.7,.3,1)' },
      )
    if (kind === 'wreath') {
      play(
        $('img', t),
        [
          { clipPath: 'circle(0% at 50% 50%)', transform: 'rotate(-40deg)' },
          { clipPath: 'circle(72% at 50% 50%)', transform: 'rotate(0deg)' },
        ],
        { duration: 1600, easing: 'cubic-bezier(.3,.7,.3,1)' },
      )
      const write = [{ clipPath: 'inset(-40% 100% -40% -40%)' }, { clipPath: 'inset(-40% -40% -40% -40%)' }]
      play($('.bf-o', t), write, { duration: 900, delay: 700, easing: 'ease-out' })
      play($('.bf-j', t), write, { duration: 1100, delay: 1300, easing: 'ease-out' })
    }
    if (kind === 'moments') {
      play(
        $('.bf-a', t),
        [
          { opacity: 0, transform: 'translateX(-60px) rotate(-6deg)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 1300, easing: 'cubic-bezier(.2,.7,.2,1)' },
      )
      play(
        $('.bf-b', t),
        [
          { opacity: 0, transform: 'translateX(60px) rotate(6deg)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 1300, delay: 250, easing: 'cubic-bezier(.2,.7,.2,1)' },
      )
    }
    if (kind === 'map') {
      const route = $('.bf-route', t)
      if (route) {
        const length = route.getTotalLength()
        route.style.strokeDasharray = String(length)
        play(route, [{ strokeDashoffset: length }, { strokeDashoffset: 0 }], {
          duration: 1800,
          easing: 'ease-in-out',
        })
      }
      play(
        $('.bf-pin', t),
        [
          { opacity: 0, transform: 'translate(-50%,-160%)' },
          { opacity: 1, transform: 'translate(-50%,-100%)', offset: 0.7 },
          { opacity: 1, transform: 'translate(-50%,-112%)', offset: 0.85 },
          { opacity: 1, transform: 'translate(-50%,-100%)' },
        ],
        { duration: 900, delay: 1500, easing: 'ease-out' },
      )
    }
  }
  // A quarter of the block on screen, as in the kit; a block taller than the screen counts by the screen.
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        if (e.intersectionRatio < 0.25 && e.intersectionRect.height < innerHeight * 0.25) continue
        io.unobserve(e.target)
        arrive(e.target)
      }
    },
    { threshold: [0, 0.05, 0.1, 0.15, 0.2, 0.25] },
  )
  for (const el of $$(
    '.bf-rv, [data-bf="names"], [data-bf="wreath"], [data-bf="moments"], [data-bf="map"], .bf-grid',
  ))
    io.observe(el)
}

// ---------------------------------------------------------------- the marquee slides left in a loop
const track = $('[data-bf="marquee"]')
if (track && !reduce && canAnimate) {
  // 28 ms for each pixel of half the track (three of its six repeats), measured once the script font is in.
  const run = () =>
    requestAnimationFrame(() => {
      const w = track.scrollWidth / 2
      if (w > 0)
        play(track, [{ transform: 'translateX(0)' }, { transform: `translateX(${-w}px)` }], {
          duration: w * 28,
          iterations: Infinity,
          easing: 'linear',
          fill: 'none',
        })
    })
  if (document.fonts?.ready) document.fonts.ready.then(run, run)
  else run()
}

// ---------------------------------------------------------------- Reply and Details jump down the page
for (const a of $$('[data-bf-jump]'))
  a.addEventListener('click', (e) => {
    const target = $(a.getAttribute('href'))
    if (!target) return
    e.preventDefault()
    scrollToEl(target, true)
  })
// A reminder link that ends in #rsvp goes to the reply form (after the opening, when there is one).
function goToLink() {
  if (location.hash.length < 2) return
  let target = null
  try {
    target = $(location.hash)
  } catch {
    // not a part of this page
  }
  scrollToEl(target, false)
}

// ---------------------------------------------------------------- the hero arrives as the film fades
const heroLines = $$('.bf-ht > *, .bf-hb > *')
const hideHero = () => {
  if (!reduce && canAnimate) for (const el of heroLines) el.style.opacity = '0'
}
const showHero = () => {
  if (reduce || !canAnimate) return
  play($('.bf-ph'), [{ transform: 'scale(1.08)' }, { transform: 'scale(1)' }], {
    duration: 3200,
    easing: 'cubic-bezier(.2,.7,.2,1)',
  })
  play(
    $('.bf-sprig.bf-tl'),
    [
      { opacity: 0, transform: 'rotate(180deg) scaleX(-1) translateY(30px)' },
      { opacity: 0.9, transform: 'rotate(180deg) scaleX(-1)' },
    ],
    { duration: 1800, delay: 200, easing: 'ease-out', fill: 'both' },
  )
  play(
    $('.bf-sprig.bf-br'),
    [
      { opacity: 0, transform: 'translateY(30px)' },
      { opacity: 0.9, transform: 'none' },
    ],
    { duration: 1800, delay: 400, easing: 'ease-out', fill: 'both' },
  )
  heroLines.forEach((el, i) =>
    play(
      el,
      [
        { opacity: 0, transform: 'translateY(10px)', filter: 'blur(4px)' },
        { opacity: 1, transform: 'none', filter: 'blur(0)' },
      ],
      { duration: 1100, delay: 200 + i * 300, easing: 'ease-out' },
    ),
  )
}

// ---------------------------------------------------------------- the couple's song starts on the tap
const startSong = () => {
  const button = $('[data-lme-song]')
  const audio = $('[data-lme-song-audio]')
  if (button && audio && audio.paused) button.click()
}

// ---------------------------------------------------------------- the opening film
// One tap plays the film; the hero then arrives over its last picture (plain blue mist). No film, or a
// stalled one: the still fades straight to the page. Reduced motion: no opening at all. Timings are the kit's.
const opening = $('#bf-opening')
if (opening && !reduce) {
  root.classList.add('bf-locked')
  hideHero()
  const film = $('video', opening)
  const still = $('.bf-still', opening)
  const mono = $('.bf-mono', opening)
  const tip = $('.bf-tip', opening)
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
    root.classList.remove('bf-locked')
    scrollTo(0, 0)
    showHero()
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
      goToLink()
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
    hideHero()
    showHero()
  }
  goToLink()
}
addEventListener('hashchange', goToLink)
